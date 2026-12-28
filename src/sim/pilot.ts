// Rides a line by itself, stopping for lights, signs and traffic. For the title screen, demos and tests.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, Line } from '../geo/polyline.ts'
import { apart } from '../world/ground.ts'
import type { Approach, Junction, LaneGraph } from '../world/graph.ts'
import { type Mouth, mouthsOf, noLight } from '../world/mouths.ts'
import { type Bike, type Input, turnRate } from './bike.ts'
import { light } from './signals.ts'
import type { Traffic } from './traffic.ts'

/** It rides gentler bends than a player may: sharper steering makes it cut corners. */
const GENTLE = { radius: 2.2, grip: 3.1 }

export class Pilot {
  readonly line: Line
  s = 0
  /** As fast as it rides on a clear street, m/s. */
  top = 6.8
  /** Where it gets off and pushes, in metres along its line. */
  pushes: { from: number; to: number }[] = []
  /** The roads its route crosses at lights while their cars are held. Without them it finds those from bikeways. */
  crosses?: Mouth[]
  private still = 0
  /** Metres left of the line, to get round someone who will not move. */
  private dodge = 0
  private until = 0
  /** Every stop line on the way, known from the start, so one just past a corner is no surprise. */
  private lines: { at: number; ap: Approach; j: Junction; waited: number }[] = []
  private graph: LaneGraph
  /** `level`: is this street on the level the line runs on there? Tells a bridge from the path below it. */
  constructor(graph: LaneGraph, pts: Vec[], level: (edge: number, p: Vec, i: number) => boolean = () => true) {
    this.graph = graph
    this.line = new Line(pts)
    const seen = new Map<Approach, number>()
    // Where the map cannot tell "no sign" from "not mapped", an end without one is no promise that anybody waits. Those in a roundabout go first by law.
    const silent = graph.rules.facts?.signs.silence === 'unknown', free = (ap: Approach) => ap.control === 'none' && (!silent || !!graph.edges[ap.edge].src.roundabout)
    for (let s = 0; s < this.line.length; s += 1.5) {
      const q = this.line.place(s), on = graph.locate(q.p, q.heading, (e) => !e.inner && level(e.id, q.p, s))
      if (!on || on.d > on.edge.section.left) continue
      const cos = Math.cos(angleDiff(on.heading, q.heading)), dir = cos > 0 ? 1 : -1, ap = graph.approachOf(on.edge.id, dir), j = ap && graph.junctions[ap.junction]
      const left = dir === 1 ? on.edge.line.length - on.edge.trimB - on.s : on.s - on.edge.trimA
      if (!ap || !j || j.approaches.length <= 2 || free(ap) || noLight(graph, ap) || Math.abs(cos) < 0.8 || left < -0.5 || left > 40) continue
      const at = Math.max(0, s + left - (j.marked ? 5 : 2)), known = seen.get(ap)
      if (known === undefined) { seen.set(ap, this.lines.length); this.lines.push({ at, ap, j, waited: 0 }) } else if (at - this.lines[known].at < 60) this.lines[known].at = at
    }
  }
  /** Who crosses the cars of a junction while they are held does not go by the light of a street whose line they pass on the way. */
  private get roads() { return this.crosses ?? mouthsOf(this.graph).on(this.line) }
  private paved(p: Vec) { return [...this.graph.around(p, 0)].some((e) => e.src.kind !== 'freeway' && e.line.nearest(p).d < e.section.left) }
  get done() { return this.s > this.line.length - 3 }
  input(b: Bike, traffic: Traffic, dt: number): Input {
    // Close to where it was first: a route may pass under a bridge that it crosses later.
    const close = this.line.nearest(b.p, this.s - 15, this.s + 25), near = close.d < 4 ? close : this.line.nearest(b.p)
    if (Math.abs(near.s - this.s) < 40 || near.d < 4) this.s = Math.max(this.s, Math.min(near.s, this.s + 12))
    if (this.dodge && this.s > this.until) this.dodge = 0
    const aim = this.line.place(Math.min(this.line.length, this.s + 3 + b.v * 0.55), this.dodge).p, want = Math.atan2(aim[1] - b.p[1], aim[0] - b.p[0]), off = angleDiff(want, b.heading)
    // Slow for bends ahead.
    let top = this.top
    for (let d = 4; d < 26; d += 4) { const h = this.line.place(Math.min(this.line.length, this.s + d)).heading, turn = Math.abs(angleDiff(h, b.heading)); top = Math.min(top, Math.sqrt((turn > 0.5 ? 2.6 : turn > 0.2 ? Math.min(5.5, this.top) : this.top) ** 2 + 2 * 1.5 * Math.max(0, d - 5))) }
    let stop = this.line.length - this.s
    const mouths = this.roads
    for (const x of this.lines) {
      const to = x.at - this.s
      if (to < -1.5 || to > 40 || mouths.some((m) => m.junction === x.j && x.at > m.from - 12 && x.at < m.to + 12)) continue
      if (x.ap.control === 'signal') { const l = light(x.j, x.ap.group, traffic.time).light; if (l === 'red' || (l === 'yellow' && to > (b.v * b.v) / 5)) stop = Math.min(stop, to) }
      if (x.ap.control === 'stop' && x.waited < 1) { stop = Math.min(stop, to + 0.3); if (b.v < 0.6 && to < 2.5) x.waited += dt }
    }
    // Over a street from a bikeway at lights: while its cars are held, for long enough.
    const roads = traffic.crossings(b, this.line, this.s, mouths), next = roads[0], over = roads.find((x) => !x.on && !(x.held && x.left >= x.need))
    // Half way over it waits in the middle of the room there is. Round a bend the straight way is shorter than the line.
    const short = (x: { to: number }) => { const at = this.s + x.to, last = mouths.findLast((m) => m.to < at); return last ? clamp((at + 0.9 - last.to - 1.8) / 2, 0.3, 1.5) : 1.5 }
    if (over && over.to < 40) { const at = this.line.place(this.s + over.to).p; stop = Math.min(stop, Math.max(0, Math.min(over.to, Math.hypot(at[0] - b.p[0], at[1] - b.p[1])) - short(over))) }
    // Ready to give way: slow enough to stop when someone comes.
    for (const x of this.lines) { const to = x.at - this.s; if ((x.ap.control === 'yield' || x.ap.control === 'none') && to > -1.5 && to < 40) top = Math.min(top, Math.sqrt(2.6 ** 2 + 2 * 1.5 * Math.max(0, to))) }
    // People on a crossing go first: stop short of where they will be.
    const way: Vec[] = []
    for (const w of traffic.people.list) {
      if (w.going || apart(w.z, b.z) || Math.abs(w.p[0] - b.p[0]) > 30 || Math.abs(w.p[1] - b.p[1]) > 30) continue
      if (!way.length) for (let d = 1; d < 26; d++) way.push(this.line.place(Math.min(this.line.length, this.s + d), this.dodge).p)
      if (!w.way.cross && !w.go) continue
      const h = (w.way.cross ? w.way : w.next!).line.place(0).heading, cos = Math.cos(h), sin = Math.sin(h)
      const at = way.findIndex(([px, py], i) => { const x = px - w.p[0], y = py - w.p[1], fore = x * cos + y * sin; return Math.abs(-x * sin + y * cos) < 1 && fore > -1.1 && fore < 1.3 + w.pace * Math.min(4, (i + 1) / Math.max(2, b.v) + 0.8) })
      if (at >= 0) stop = Math.min(stop, Math.max(0, at + 1 - 2.4))
    }
    const held = stop < 1.5
    // On foot, not crossing: on a sidewalk that a bike path crosses, or beside the road. Look along the path, and along the line really ridden, which cuts bends.
    const reach = Math.hypot(aim[0] - b.p[0], aim[1] - b.p[1])
    for (const w of traffic.people.list) {
      if (w.going || apart(w.z, b.z) || w.way.cross || w.go || Math.abs(w.p[0] - b.p[0]) > 30 || Math.abs(w.p[1] - b.p[1]) > 30) continue
      const at = way.findIndex((q) => Math.hypot(q[0] - w.p[0], q[1] - w.p[1]) < 0.85)
      if (at >= 0) stop = Math.min(stop, Math.max(0, at + 1 - 2.4))
      const dx = w.p[0] - b.p[0], dy = w.p[1] - b.p[1], fore = dx * Math.cos(want) + dy * Math.sin(want)
      if (fore > 0 && fore < reach && Math.abs(-dx * Math.sin(want) + dy * Math.cos(want)) < 0.75) stop = Math.min(stop, Math.max(0, fore - 1.6))
    }
    const path = Array.from({ length: 9 }, (_, i) => { const d = 1.5 * (i + 1); return { d, q: this.line.place(Math.min(this.line.length, this.s + d), this.dodge).p } })
    for (const v of traffic.vehicles) {
      if (apart(v.z, b.z) || Math.abs(v.p[0] - b.p[0]) > 60 || Math.abs(v.p[1] - b.p[1]) > 60) continue
      const wide = v.width / 2 + 0.6, long = v.len / 2 + 0.8
      const meets = (q: Vec, p: Vec, heading: number) => { const x = q[0] - p[0], y = q[1] - p[1], cos = Math.cos(heading), sin = Math.sin(heading); return Math.abs(x * cos + y * sin) < long && Math.abs(-x * sin + y * cos) < wide }
      const hit = path.find(({ d, q }) => {
        const far = (v.v * d) / Math.max(2, b.v)
        if (v.leg.run) return meets(q, [v.p[0] + Math.cos(v.heading) * far, v.p[1] + Math.sin(v.heading) * far], v.heading)
        return [1, 0.45].some((k) => { const o = traffic.later(v, far * k); return meets(q, o.p, o.heading) }) // someone turning follows the corner, and may brake half way round it
      })
      if (hit) stop = Math.min(stop, hit.d - 2.5)
      // Someone stands on the road that comes next: wait beside it, not in front of them.
      if (hit && next && !next.on && next.to < 5 && v.v < 0.5 && v.kind !== 'bike') stop = Math.min(stop, Math.max(0, next.to - short(next)))
    }
    // Hardly moving: let a car that is creeping past get right by before turning in behind it. Setting off takes longer than the guess above.
    if (b.v < 2.5) for (const v of traffic.vehicles) if (v.v > 0.3 && v.kind !== 'bike' && Math.hypot(v.p[0] - b.p[0], v.p[1] - b.p[1]) < 14) for (let k = 1; k < 5; k++) {
      const dx = b.p[0] + ((aim[0] - b.p[0]) * k) / 4 - v.p[0], dy = b.p[1] + ((aim[1] - b.p[1]) * k) / 4 - v.p[1], cos = Math.cos(v.heading), sin = Math.sin(v.heading)
      if (Math.abs(dx * cos + dy * sin) < v.len / 2 + 0.5 && Math.abs(-dx * sin + dy * cos) < v.width / 2 + 0.5) { stop = 0; break }
    }
    // Two people each waiting for the other: after a while, go round.
    this.still = b.v < 0.2 && (!held || (next?.on && stop < 0)) && stop < 2.5 ? this.still + dt : 0
    if (this.still > 7) {
      // From where it stands, which may be beside the car already, and not from the line: or the way over to the other side leads through it.
      const to = (side: number, d: number): Vec => { const q = this.line.place(Math.min(this.line.length, this.s + Math.max(3, d)), side).p, k = Math.min(1, d / 3); return [b.p[0] + (q[0] - b.p[0]) * k, b.p[1] + (q[1] - b.p[1]) * k] }
      const free = (side: number) => Math.min(...traffic.vehicles.filter((v) => !apart(v.z, b.z) && Math.hypot(v.p[0] - b.p[0], v.p[1] - b.p[1]) < 16).map((v) => { let gap = 9; for (let d = 1; d < 8; d += 1) { const q = to(side, d), x = Math.abs((q[0] - v.p[0]) * Math.cos(v.heading) + (q[1] - v.p[1]) * Math.sin(v.heading)) - v.len / 2, y = Math.abs(-(q[0] - v.p[0]) * Math.sin(v.heading) + (q[1] - v.p[1]) * Math.cos(v.heading)) - v.width / 2; gap = Math.min(gap, Math.max(x, y)) } return gap }), ...traffic.people.list.filter((w) => !apart(w.z, b.z) && Math.hypot(w.p[0] - b.p[0], w.p[1] - b.p[1]) < 12).map((w) => Math.min(...[1, 2, 3, 4, 5, 6, 7].map((d) => { const q = to(side, d); return Math.hypot(q[0] - w.p[0], q[1] - w.p[1]) - 0.3 }))), 9)
      const way = [1.2, -1.2, 2, -2, 3, -3, 4, -4].find((side) => free(side) > 0.65 && [2, 4, 6, 8].every((d) => this.paved(this.line.place(Math.min(this.line.length, this.s + d), side).p)))
      if (way !== undefined) { this.dodge = way; this.until = this.s + 9 }
      this.still = 0
    }
    // Keep a gap behind anyone ahead going the same way.
    if (this.dodge) top = Math.min(top, 1.8)
    const here = this.line.place(this.s).heading
    for (const v of traffic.vehicles) {
      if (apart(v.z, b.z)) continue
      const dx = v.p[0] - b.p[0], dy = v.p[1] - b.p[1], fore = dx * Math.cos(here) + dy * Math.sin(here), side = Math.abs(-dx * Math.sin(here) + dy * Math.cos(here)), gap = fore - v.len / 2 - 0.9
      if (fore > 0.5 && gap < 26 && side < v.width / 2 + 0.6 && Math.cos(angleDiff(v.heading, here)) > 0.5) { const room = gap - 1.5 - v.v * 0.8; top = Math.min(top, Math.max(0, v.v + room * 0.7), Math.sqrt(v.v * v.v + 2 * 1.8 * Math.max(0, room))) }
    }
    const push = this.pushes.find((p) => this.s < p.to && this.s > p.from - 30), walk = !!push && this.s > push.from - 1.5
    if (push && !b.walking) top = Math.min(top, Math.sqrt(1.2 ** 2 + 2 * 1.5 * Math.max(0, push.from - 1.5 - this.s)))
    top = Math.min(top, Math.sqrt(2 * 1.8 * Math.max(0, stop)))
    return { steer: (clamp(off * 2.2, -1, 1) * turnRate(b.v, GENTLE)) / turnRate(b.v), pedal: b.v < top && stop > 0.4 ? 1 : 0, brake: stop < 0.4 && b.v > 0.05 ? clamp(0.45 + b.v * 0.35, 0, 1) : b.v > top + 0.5 ? clamp((b.v - top) * 0.6, 0.15, 1) : 0, push: false, ...(walk ? { walk } : {}) }
  }
}
