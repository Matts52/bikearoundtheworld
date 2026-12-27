// Rides a line by itself, stopping for lights, signs and traffic. For the title screen, demos and tests.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, Line } from '../geo/polyline.ts'
import type { Approach, Junction, LaneGraph } from '../world/graph.ts'
import type { Bike, Input } from './bike.ts'
import { light } from './signals.ts'
import type { Traffic } from './traffic.ts'

export class Pilot {
  readonly line: Line
  s = 0
  /** As fast as it rides on a clear street, m/s. */
  top = 6.8
  private still = 0
  /** Metres left of the line, to get round someone who will not move. */
  private dodge = 0
  private until = 0
  /** Every stop line on the way, known from the start, so one just past a corner is no surprise. */
  private lines: { at: number; ap: Approach; j: Junction; waited: number }[] = []
  private graph: LaneGraph
  constructor(graph: LaneGraph, pts: Vec[]) {
    this.graph = graph
    this.line = new Line(pts)
    const seen = new Map<Approach, number>()
    for (let s = 0; s < this.line.length; s += 1.5) {
      const q = this.line.place(s), on = graph.locate(q.p, q.heading, (e) => !e.inner)
      if (!on || on.d > on.edge.section.left) continue
      const cos = Math.cos(angleDiff(on.heading, q.heading)), dir = cos > 0 ? 1 : -1, ap = graph.approachOf(on.edge.id, dir), j = ap && graph.junctions[ap.junction]
      const left = dir === 1 ? on.edge.line.length - on.edge.trimB - on.s : on.s - on.edge.trimA
      if (!ap || !j || j.approaches.length <= 2 || ap.control === 'none' || Math.abs(cos) < 0.8 || left < -0.5 || left > 40) continue
      const at = Math.max(0, s + left - (j.marked ? 5 : 2)), known = seen.get(ap)
      if (known === undefined) { seen.set(ap, this.lines.length); this.lines.push({ at, ap, j, waited: 0 }) } else if (at - this.lines[known].at < 60) this.lines[known].at = at
    }
  }
  private paved(p: Vec) { return [...this.graph.around(p, 0)].some((e) => e.src.kind !== 'freeway' && e.line.nearest(p).d < e.section.left) }
  get done() { return this.s > this.line.length - 3 }
  input(b: Bike, traffic: Traffic, dt: number): Input {
    const near = this.line.nearest(b.p)
    if (Math.abs(near.s - this.s) < 40 || near.d < 4) this.s = Math.max(this.s, Math.min(near.s, this.s + 12))
    if (this.dodge && this.s > this.until) this.dodge = 0
    const aim = this.line.place(Math.min(this.line.length, this.s + 3 + b.v * 0.55), this.dodge).p, want = Math.atan2(aim[1] - b.p[1], aim[0] - b.p[0]), off = angleDiff(want, b.heading)
    // Slow for bends ahead.
    let top = this.top
    for (let d = 4; d < 26; d += 4) { const h = this.line.place(Math.min(this.line.length, this.s + d)).heading, turn = Math.abs(angleDiff(h, b.heading)); top = Math.min(top, Math.sqrt((turn > 0.5 ? 2.6 : turn > 0.2 ? Math.min(5.5, this.top) : this.top) ** 2 + 2 * 1.5 * Math.max(0, d - 5))) }
    let stop = this.line.length - this.s
    for (const x of this.lines) {
      const to = x.at - this.s
      if (to < -1.5 || to > 40) continue
      if (x.ap.control === 'signal') { const l = light(x.j, x.ap.group, traffic.time).light; if (l === 'red' || (l === 'yellow' && to > (b.v * b.v) / 5)) stop = Math.min(stop, to) }
      if (x.ap.control === 'stop' && x.waited < 1) { stop = Math.min(stop, to + 0.3); if (b.v < 0.6 && to < 2.5) x.waited += dt }
    }
    const held = stop < 1.5
    for (const v of traffic.vehicles) for (let d = 1.5; d < 14; d += 1.5) {
      const q = this.line.place(Math.min(this.line.length, this.s + d), this.dodge).p, t = d / Math.max(2, b.v), cos = Math.cos(v.heading), sin = Math.sin(v.heading), x = q[0] - v.p[0] - cos * v.v * t, y = q[1] - v.p[1] - sin * v.v * t
      if (Math.abs(x * cos + y * sin) < v.len / 2 + 0.8 && Math.abs(-x * sin + y * cos) < v.width / 2 + 0.6) { stop = Math.min(stop, d - 2.5); break }
    }
    // Hardly moving: let a car that is creeping past get right by before turning in behind it. Setting off takes longer than the guess above.
    if (b.v < 2.5) for (const v of traffic.vehicles) if (v.v > 0.3 && v.kind !== 'bike' && Math.hypot(v.p[0] - b.p[0], v.p[1] - b.p[1]) < 14) for (let k = 1; k < 5; k++) {
      const dx = b.p[0] + ((aim[0] - b.p[0]) * k) / 4 - v.p[0], dy = b.p[1] + ((aim[1] - b.p[1]) * k) / 4 - v.p[1], cos = Math.cos(v.heading), sin = Math.sin(v.heading)
      if (Math.abs(dx * cos + dy * sin) < v.len / 2 + 0.5 && Math.abs(-dx * sin + dy * cos) < v.width / 2 + 0.5) { stop = 0; break }
    }
    // Two people each waiting for the other: after a while, go round.
    this.still = b.v < 0.2 && !held && stop < 2.5 ? this.still + dt : 0
    if (this.still > 7) {
      const free = (side: number) => Math.min(...traffic.vehicles.filter((v) => Math.hypot(v.p[0] - b.p[0], v.p[1] - b.p[1]) < 16).map((v) => { let gap = 9; for (let d = 1; d < 8; d += 1) { const q = this.line.place(Math.min(this.line.length, this.s + d), side * Math.min(1, d / 2)).p, x = Math.abs((q[0] - v.p[0]) * Math.cos(v.heading) + (q[1] - v.p[1]) * Math.sin(v.heading)) - v.len / 2, y = Math.abs(-(q[0] - v.p[0]) * Math.sin(v.heading) + (q[1] - v.p[1]) * Math.cos(v.heading)) - v.width / 2; gap = Math.min(gap, Math.max(x, y)) } return gap }), 9)
      const way = [1.2, -1.2, 2, -2, 3, -3, 4, -4].find((side) => free(side) > 0.65 && [2, 4, 6, 8].every((d) => this.paved(this.line.place(Math.min(this.line.length, this.s + d), side).p)))
      if (way !== undefined) { this.dodge = way; this.until = this.s + 9 }
      this.still = 0
    }
    // Keep a gap behind anyone ahead going the same way.
    if (this.dodge) top = Math.min(top, 1.8)
    const here = this.line.place(this.s).heading
    for (const v of traffic.vehicles) {
      const dx = v.p[0] - b.p[0], dy = v.p[1] - b.p[1], fore = dx * Math.cos(here) + dy * Math.sin(here), side = Math.abs(-dx * Math.sin(here) + dy * Math.cos(here)), gap = fore - v.len / 2 - 0.9
      if (fore > 0.5 && gap < 14 && side < v.width / 2 + 0.6 && Math.cos(angleDiff(v.heading, here)) > 0.5) top = Math.min(top, Math.max(0, v.v + (gap - 1 - v.v * 0.6) * 0.7))
    }
    top = Math.min(top, Math.sqrt(2 * 1.8 * Math.max(0, stop)))
    return { steer: clamp(off * 2.2, -1, 1), pedal: b.v < top && stop > 0.4 ? 1 : 0, brake: b.v > top + 0.5 ? clamp((b.v - top) * 0.6, 0.15, 1) : stop < 0.4 && b.v > 0.05 ? 0.45 : 0, push: false }
  }
}
