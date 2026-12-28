// Cars, buses and other cyclists near the rider. Kinematic, seeded, fixed step. Volumes are ASSUMED: the city publishes no turning counts here.
// Cars follow the one ahead (IDM), stop for signals and stop signs, wait their turn, and leave a rider room when they pass.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, Line } from '../geo/polyline.ts'
import { type Rng, rng } from '../geo/random.ts'
import type { Approach, Dir, Edge, LaneGraph } from '../world/graph.ts'
import { apart, type Ground } from '../world/ground.ts'
import { walksOf } from '../world/walks.ts'
import { type Coming, FADE, gapTo, People } from './people.ts'
import { light } from './signals.ts'

export type Kind = 'car' | 'van' | 'bus' | 'bike'
/** Who asks where they may go: some streets take buses and no cars. */
type Who = 'bike' | 'bus' | 'car'
const whoIs = (kind: Kind): Who => (kind === 'van' ? 'car' : kind)
interface Run { edge: Edge; dir: Dir }
interface Turn extends Run { turn: number }
/** One stretch of path: along a lane, or across a junction. */
interface Leg { key: string; line: Line; run: Run | null; stopAt: number; limit: number; approach: Approach | undefined; to: Turn | null }
export interface Vehicle {
  id: number; kind: Kind; len: number; width: number; tint: number; bold: number
  leg: Leg; next: Leg | null; s: number; v: number; lat: number; latGoal: number
  waited: number; arrived: number; cleared: boolean; stuck: number
  /** Until this time, creep past people who are standing still: two cannot wait for each other for ever. */
  creep: number
  /** Seconds stopped because of someone on a bike, not a light or a queue. */
  held: number; byRider: boolean
  p: Vec; heading: number; was: Vec; wasHeading: number; braking: boolean; blink: -1 | 0 | 1; passing: boolean
  /** Height, in a city with bridges: someone below one is not in the way of someone on it. */
  z?: number
  /** 1 is fully there. `going` is on the way out. */
  fade: number; going: boolean
}
/** A crosswalk on a vehicle's way: `to` from its front to the near side, `at` where its path crosses. */
interface Meet extends Coming { key: string; at: Vec; half: number; entry: boolean }
export interface Rider { p: Vec; heading: number; v: number; z?: number }

export const SIZE: Record<Kind, [number, number]> = { car: [4.6, 1.8], van: [5.5, 2], bus: [12, 2.55], bike: [1.8, 0.6] }
const BUSY: Record<string, number> = { trunk: 7, primary: 6, secondary: 5, tertiary: 3, residential: 1, unclassified: 1, living_street: 0.2, service: 0.05 }
/** Traffic on a street that takes buses and taxis but no private cars. Taxis are few, and are left out. */
const BUSES_ONLY = 0.6
const KEEP = 290
/** No vehicle appears nearer to the rider than this, metres, and none nearer than this goes without fading. */
export const NEAR = 130
/** A vehicle stuck this long, in seconds, is taken away. Longer than the longest red. */
const GIVE_UP = 90
/** Clear space a passing driver leaves beside a cyclist. California requires at least three feet (0.9 m). */
export const PASS_GAP = 1.2

const ahead = (rider: Rider, p: Vec) => Math.abs(angleDiff(Math.atan2(p[1] - rider.p[1], p[0] - rider.p[0]), rider.heading)) < 0.8
export class Traffic {
  readonly vehicles: Vehicle[] = []
  time = 0
  private graph: LaneGraph
  private chance: Rng
  private ids = 0
  private legs = new Map<string, Leg>()
  private exits = new Map<string, Turn[]>()
  private clashes = new Map<string, boolean>()
  private byLeg = new Map<string, Vehicle[]>()
  private inside = new Map<number, Vehicle[]>()
  private into = new Map<string, Vehicle[]>()
  private leaving = new Map<string, Vehicle[]>()
  private starts: { run: Run; weight: number }[] = []
  private startsAt: Vec = [Infinity, Infinity]
  private crosswalks = new Map<string, ReturnType<ReturnType<typeof walksOf>['over']>>()
  private meets = new Map<number, Meet[]>()
  /** How many there should be. These may change during a ride; the streets then fill or empty out of sight. */
  cars: number
  bikes: number
  readonly people: People

  private ground: Ground | null
  constructor(graph: LaneGraph, seed: number, cars: number, bikes: number, people = 0, ground?: Ground) { this.ground = ground?.decks.size ? ground : null; this.graph = graph; this.chance = rng(seed); this.cars = cars; this.bikes = bikes; this.people = new People(graph, seed, people, this.ground) }

  // ---------- Paths
  private side(run: Run, bike: boolean, lane: number): number {
    if (bike) return this.graph.rideSide(run.edge, run.dir)
    const lanes = this.graph.lanes(run.edge, run.dir), l = lanes[clamp(lane, 0, lanes.length - 1)]
    return l ? (l.from + l.to) / 2 : 0
  }
  private shares(run: Run) { return this.graph.carMay(run.edge, run.dir) && !this.graph.lanes(run.edge, run.dir, 'bike').length }
  /** Lanes counted from the kerb on the right of travel. */
  private laneFor(run: Run, turn: number, from: Leg, bend: number): number {
    const lanes = this.graph.lanes(run.edge, run.dir), n = lanes.length // strips run left to right in the a-to-b direction
    if (Math.abs(bend) < 0.5 && this.graph.lanes(from.run!.edge, from.run!.dir).length === n && from.run!.dir === run.dir) return Number(from.key.split(':')[2]) // going straight keeps the lane
    const fromRight = turn < -0.6 ? 0 : turn > 0.6 ? n - 1 : Math.floor(this.chance() * n)
    return run.dir === 1 ? n - 1 - fromRight : fromRight
  }
  private lane(run: Run, bike: boolean, lane: number): Leg {
    if (bike && this.shares(run)) { bike = false; lane = run.dir === 1 ? this.graph.lanes(run.edge, run.dir).length - 1 : 0 } // no bike lane: ride in the right-hand lane
    const key = `${bike ? 'b' : 'c'}${run.edge.id}:${run.dir}:${bike ? 0 : lane}`
    let leg = this.legs.get(key)
    if (!leg) {
      const { edge, dir } = run, side = this.side(run, bike, lane), pts = edge.line.offset(side, edge.trimA, Math.max(edge.trimA + 0.5, edge.line.length - edge.trimB))
      if (dir === -1) pts.reverse()
      const line = new Line(pts), approach = this.graph.approachOf(edge.id, dir), j = approach && this.graph.junctions[approach.junction]
      const back = j && j.approaches.length > 2 ? (j.marked ? 4.6 : 1.6) : 0
      leg = { key, line, run, stopAt: Math.max(0.2, line.length - back), limit: ((edge.speed?.mph ?? this.graph.rules.speed) * 0.447) * (edge.src.cls === 'service' ? 0.5 : 1), approach, to: null }
      this.legs.set(key, leg)
    }
    return leg
  }
  private link(from: Leg, to: Leg, turn: Turn): Leg {
    const key = `${from.key}>${to.key}`
    let leg = this.legs.get(key)
    if (!leg) {
      const a = from.line.place(from.line.length), b = to.line.place(0), d = dist(a.p, b.p), pts: Vec[] = []
      const bend = Math.abs(angleDiff(b.heading, a.heading)), k = d * (bend > 0.6 ? 0.42 : 0.33)
      const c1: Vec = [a.p[0] + Math.cos(a.heading) * k, a.p[1] + Math.sin(a.heading) * k], c2: Vec = [b.p[0] - Math.cos(b.heading) * k, b.p[1] - Math.sin(b.heading) * k]
      const n = Math.max(2, Math.ceil(d / 1.5))
      for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, f = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; pts.push([f[0] * a.p[0] + f[1] * c1[0] + f[2] * c2[0] + f[3] * b.p[0], f[0] * a.p[1] + f[1] * c1[1] + f[2] * c2[1] + f[3] * b.p[1]]) }
      const line = new Line(pts)
      leg = { key, line, run: null, stopAt: Infinity, limit: bend < 0.35 ? Math.min(from.limit, to.limit) : clamp(Math.sqrt(2.2 * (d / Math.max(0.5, bend))), 2.8, 8), approach: from.approach, to: turn }
      this.legs.set(key, leg)
    }
    return leg
  }
  /** Where a vehicle can go at the end of a street, looking through the short pieces inside a junction. */
  private exitsOf(run: Run, who: Who): Turn[] {
    const key = `${who}${run.edge.id}:${run.dir}`, bike = who === 'bike'
    let out = this.exits.get(key)
    if (out) return out
    out = []
    const g = this.graph, end = g.end(run.edge, run.dir), into = g.leaving(run.edge, end) + Math.PI
    const may = (e: Edge, d: Dir) => (bike ? g.bikeMay(e, d) : who === 'bus' ? g.carMay(e, d) : g.privateMay(e, d))
    const seen = new Set<number>([run.edge.id]), stack = [{ node: end, depth: 0, by: run.edge.id }]
    while (stack.length) {
      const { node, depth, by } = stack.pop()!
      for (const id of g.at[node]) {
        const e = g.edges[id], dir: Dir = e.a === node ? 1 : -1
        if (seen.has(id) || !may(e, dir) || g.banned(node, by, id, bike)) continue
        seen.add(id)
        if (e.inner && depth < 4) { stack.push({ node: g.end(e, dir), depth: depth + 1, by: id }); continue }
        const turn = angleDiff(g.leaving(e, node), into)
        if (Math.abs(turn) < 2.5) out.push({ edge: e, dir, turn })
      }
    }
    this.exits.set(key, out)
    return out
  }
  private choose(run: Run, who: Who, lane?: number): Turn | null {
    const bike = who === 'bike'
    let all = this.exitsOf(run, who)
    if (!all.length) return null
    const n = this.graph.lanes(run.edge, run.dir).length
    if (lane !== undefined && n > 1) { // turn right only from the right lane, left only from the left one
      const fromRight = run.dir === 1 ? n - 1 - lane : lane, fits = all.filter((t) => Math.abs(t.turn) < 0.5 || (t.turn < 0 ? fromRight === 0 : fromRight === n - 1))
      if (fits.length) all = fits
    }
    // Nobody drives into a dead end or off the map if there is another way.
    const open = all.filter((t) => this.exitsOf(t, who).length)
    if (open.length) all = open
    const weigh = (t: Turn) => (Math.abs(t.turn) < 0.5 ? 6 : 1.3) * (0.15 + (bike ? (this.graph.bike(t.edge, t.dir) ? 4 : 0.6) : BUSY[t.edge.src.cls] ?? 1))
    let r = this.chance() * all.reduce((s, t) => s + weigh(t), 0)
    for (const t of all) { r -= weigh(t); if (r <= 0) return t }
    return all[all.length - 1]
  }
  /** Plans the way out of the current lane: which street, and which of its lanes suits the turn after that. */
  private plan(v: Vehicle) {
    const run = v.leg.run!, who = whoIs(v.kind), bike = who === 'bike', turn = v.leg.approach || this.exitsOf(run, who).length ? this.choose(run, who, bike ? undefined : Number(v.leg.key.split(':')[2])) : null
    if (!turn) { v.next = null; v.blink = 0; return }
    const after = this.choose(turn, who)
    v.next = this.link(v.leg, this.lane(turn, bike, bike ? 0 : this.laneFor(turn, after?.turn ?? 0, v.leg, turn.turn)), turn)
    v.blink = turn.turn > 0.6 ? 1 : turn.turn < -0.6 ? -1 : 0
  }

  // ---------- Comings and goings
  private refreshStarts(at: Vec) {
    if (dist(at, this.startsAt) < 40) return
    this.startsAt = [at[0], at[1]]; this.starts = []
    for (const e of this.graph.near(at[0] - KEEP, at[1] - KEEP, at[0] + KEEP, at[1] + KEEP)) for (const dir of [1, -1] as Dir[]) {
      const L = e.line.length - e.trimA - e.trimB
      if (!e.inner && L > 25 && this.graph.carMay(e, dir)) this.starts.push({ run: { edge: e, dir }, weight: L * (e.src.noCars ? BUSES_ONLY : BUSY[e.src.cls] ?? 1) * this.graph.lanes(e, dir).length })
    }
  }
  private spawn(rider: Rider, bike: boolean, minimum: number, seen: (p: Vec) => boolean) {
    const pool = bike ? this.starts.filter((s) => this.graph.bikeMay(s.run.edge, s.run.dir)) : this.starts
    const weigh = (s: (typeof pool)[number]) => (bike ? s.run.edge.line.length * (this.graph.bike(s.run.edge, s.run.dir) ? 6 : 0.4) : s.weight)
    let r = this.chance() * pool.reduce((sum, x) => sum + weigh(x), 0)
    const pick = pool.find((x) => (r -= weigh(x)) <= 0)
    if (!pick) return
    const kindRoll = this.chance(), big = (BUSY[pick.run.edge.src.cls] ?? 1) >= 3
    const kind: Kind = bike ? 'bike' : pick.run.edge.src.noCars ? 'bus' : big && kindRoll < 0.05 ? 'bus' : kindRoll < 0.17 ? 'van' : 'car'
    const lanes = this.graph.lanes(pick.run.edge, pick.run.dir).length, n = bike ? 0 : Math.floor(this.chance() * lanes)
    const leg = this.lane(pick.run, bike, n), [len, width] = SIZE[kind], s = len + this.chance() * Math.max(0, leg.stopAt - len - 6), at = leg.line.place(s)
    const d = dist(at.p, rider.p)
    if (d > KEEP - 10 || d < minimum || (d < 220 && seen(at.p))) return
    if ((this.byLeg.get(leg.key) ?? []).some((o) => Math.abs(o.s - s) < (o.len + len) / 2 + 7)) return
    const v: Vehicle = {
      id: ++this.ids, kind, len, width, tint: this.chance(), bold: 0.85 + this.chance() * 0.25, leg, next: null, s, v: leg.limit * (bike ? 0.4 : 0.7), lat: 0, latGoal: 0,
      waited: 0, arrived: 0, cleared: false, stuck: 0, creep: -1, held: 0, byRider: false, p: at.p, heading: at.heading, was: at.p, wasHeading: at.heading, braking: false, blink: 0, passing: false, fade: 1, going: false, ...(this.ground ? { z: this.ground.on(pick.run.edge.id, at.p) } : {}),
    }
    this.plan(v)
    this.vehicles.push(v)
    this.byLeg.set(leg.key, [...(this.byLeg.get(leg.key) ?? []), v])
  }
  /** Fills the streets at the start of a ride, or after a jump. */
  fill(rider: Rider) {
    this.vehicles.length = 0; this.byLeg.clear(); this.inside.clear(); this.startsAt = [Infinity, Infinity]
    this.refreshStarts(rider.p)
    for (let i = 0; i < this.cars * 4 && this.vehicles.length < this.cars; i++) this.spawn(rider, false, 28, () => false)
    for (let i = 0; i < this.bikes * 6 && this.vehicles.length < this.cars + this.bikes; i++) this.spawn(rider, true, 28, () => false)
    this.people.fill(rider)
  }

  /** Changes how full the streets are, at once, also while the ride is paused. The farthest go first; new ones come in where the rider is not looking. */
  setLevel(cars: number, bikes: number, people: number, rider: Rider) {
    this.cars = cars; this.bikes = bikes
    this.thin(rider, false, cars); this.thin(rider, true, bikes)
    this.byLeg.clear()
    for (const v of this.vehicles) this.byLeg.set(v.leg.key, [...(this.byLeg.get(v.leg.key) ?? []), v])
    this.refreshStarts(rider.p)
    for (let i = 0; i < cars * 4 && this.count(false) < cars; i++) this.spawn(rider, false, NEAR, (p) => ahead(rider, p))
    for (let i = 0; i < bikes * 6 && this.count(true) < bikes; i++) this.spawn(rider, true, NEAR, (p) => ahead(rider, p))
    this.people.setLevel(people, rider)
  }
  /** Lets whoever is leaving fade, and takes away whoever has. Part of every step, and all that happens while paused. */
  fade(dt: number, rider: Rider) {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i], d = dist(v.p, rider.p)
      if (v.going) v.fade = Math.max(0, v.fade - dt / FADE)
      if (d > KEEP + 30 || (v.going && (d > NEAR || v.fade === 0))) this.vehicles.splice(i, 1)
    }
    this.people.fade(dt, rider)
  }

  /** A copy of the traffic for rewinding after a crash. */
  save() { return { time: this.time, vehicles: this.vehicles.map((v) => ({ ...v })), people: this.people.save() } }
  restore(was: ReturnType<Traffic['save']>) { this.time = was.time; this.vehicles.splice(0, this.vehicles.length, ...was.vehicles.map((v) => ({ ...v }))); this.people.restore(was.people) }

  remove(id: number) { const i = this.vehicles.findIndex((v) => v.id === id); if (i >= 0) this.vehicles.splice(i, 1) }

  // ---------- One step
  step(dt: number, rider: Rider) {
    this.time += dt
    this.refreshStarts(rider.p)
    // Two people waiting for each other: the driver finds another way. And nobody stands for ever, or at the edge of the map.
    for (const v of this.vehicles) if (v.held > 45 || (v.stuck > GIVE_UP && (dist(v.p, rider.p) > 60 || (!v.next && v.leg.run) || v.stuck > GIVE_UP + 30))) v.going = true
    this.fade(dt, rider)
    this.thin(rider, false, this.cars); this.thin(rider, true, this.bikes)
    this.byLeg.clear(); this.inside.clear(); this.into.clear(); this.leaving.clear()
    const put = <K>(map: Map<K, Vehicle[]>, key: K, v: Vehicle) => { const l = map.get(key); if (l) l.push(v); else map.set(key, [v]) }
    for (const v of this.vehicles) {
      put(this.byLeg, v.leg.key, v)
      const link = v.leg.run ? v.next : v.leg
      if (link) put(this.into, link.key.split('>')[1], v)
      if (!v.leg.run) { put(this.leaving, v.leg.key.split('>')[0], v); if (v.leg.approach) put(this.inside, v.leg.approach.junction, v) }
    }
    const seen = (p: Vec) => ahead(rider, p)
    this.meet()
    this.people.step(dt, this.time, rider, this.coming(), this.vehicles)
    const wheels = this.count(true)
    if (this.count(false) < this.cars) this.spawn(rider, false, NEAR, seen)
    if (wheels < this.bikes) this.spawn(rider, true, NEAR, seen)

    const riders: (Rider & { self?: Vehicle })[] = [rider, ...this.vehicles.filter((v) => v.kind === 'bike').map((v) => ({ p: v.p, heading: v.heading, v: v.v, z: v.z, self: v }))]
    for (const v of this.vehicles) v.was = v.p, v.wasHeading = v.heading
    const accel = this.vehicles.map((v) => this.decide(v, riders, rider))
    this.vehicles.forEach((v, i) => this.move(v, accel[i], dt))
  }
  private count(bikes: boolean) { return this.vehicles.reduce((n, v) => n + (!v.going && (v.kind === 'bike') === bikes ? 1 : 0), 0) }
  /** Turned down during a ride: the farthest go first, so the ones close by mostly drive on. */
  private thin(rider: Rider, bikes: boolean, want: number) {
    const over = this.count(bikes) - want
    if (over <= 0) return
    const far = this.vehicles.filter((v) => !v.going && (v.kind === 'bike') === bikes).map((v) => ({ v, d: dist(v.p, rider.p) })).sort((a, b) => b.d - a.d || a.v.id - b.v.id).slice(0, over)
    for (const { v } of far) v.going = true
    const gone = new Set(far.filter((x) => x.d > NEAR).map((x) => x.v))
    if (gone.size) this.vehicles.splice(0, this.vehicles.length, ...this.vehicles.filter((v) => !gone.has(v)))
  }

  // ---------- People on foot
  /** Finds the crosswalks each vehicle is over or will come to. */
  private meet() {
    this.meets.clear()
    if (!this.people.list.length && !this.people.want) return
    for (const v of this.vehicles) {
      const list: Meet[] = [], add = (leg: Leg, before: number) => {
        if (before - v.s > 60) return
        let over = this.crosswalks.get(leg.key)
        if (!over) this.crosswalks.set(leg.key, (over = walksOf(this.graph).over(leg.line)))
        for (const { cross, s, at, square } of over) { // a slanting path is over the crosswalk for longer
          const half = Math.min(6, (cross.half + (v.width / 2) * Math.sqrt(1 - square * square)) / Math.max(0.2, square)), to = before + s - half - v.s - v.len / 2
          if (to < 60 && to + 2 * half + v.len > 0 && !list.some((m) => m.key === cross.key)) list.push({ key: cross.key, at, to, half, entry: leg.run !== null && before === 0, p: v.p, heading: v.heading, v: v.v, len: v.len, width: v.width })
        }
      }
      add(v.leg, 0)
      const link = v.leg.run ? v.next : v.leg
      if (link !== v.leg && link) add(link, v.leg.line.length)
      if (link) add(this.legs.get(link.key.split('>')[1])!, (v.leg.run ? v.leg.line.length : 0) + link.line.length)
      if (list.length) this.meets.set(v.id, list)
    }
  }
  private coming(): Map<string, Coming[]> {
    const out = new Map<string, Coming[]>()
    for (const list of this.meets.values()) for (const m of list) { const l = out.get(m.key); if (l) l.push(m); else out.set(m.key, [m]) }
    return out
  }
  private walked(v: Vehicle, m: Meet) { const pace = Math.max(v.v, 2.5); return this.people.inWay(m.key, m.at, v.width / 2 + 0.9, Math.max(0, m.to) / pace, (m.to + 2 * m.half + v.len) / pace) }
  /** Stop before a crosswalk while someone is in the way, and never drive at anyone. */
  private footRule(v: Vehicle, top: number): number {
    let a = 9
    for (const m of this.meets.get(v.id) ?? []) {
      const near = this.people.on.get(m.key)
      if (!near) continue
      if (m.to > -0.3 && m.to < 45 && this.walked(v, m)) a = Math.min(a, idm(v.v, top, Math.max(0.05, m.to + 1.3), 0, false))
      if (m.to < 12) for (const w of near) {
        if (dist(w.p, v.p) > v.len / 2 + 10) continue
        for (let d = 0; d <= Math.max(1.5, v.v * 1.6); d += 0.75) {
          const q = this.lookahead(v, d + v.len / 2)
          if (!q) break
          const dx = w.p[0] - q.p[0], dy = w.p[1] - q.p[1]
          if (Math.abs(dx * Math.cos(q.heading) + dy * Math.sin(q.heading)) < 0.6 && Math.abs(-dx * Math.sin(q.heading) + dy * Math.cos(q.heading)) < v.width / 2 + 0.45) { a = Math.min(a, d < 1 ? -7 : idm(v.v, top, Math.max(0.1, d), 0, false)); break }
        }
      }
    }
    return a
  }
  private decide(v: Vehicle, riders: (Rider & { self?: Vehicle })[], player: Rider): number {
    const bike = v.kind === 'bike', want = bike ? 5.2 * v.bold : v.leg.limit * v.bold
    const top = v.next && v.leg.run ? Math.min(want, Math.sqrt(v.next.limit ** 2 + 2 * 1.4 * Math.max(0, v.leg.line.length - v.s))) : want
    let a = idm(v.v, top, Infinity, 0, bike)
    // The one ahead: on this leg, then through the junction, then on the next lane.
    const lead = this.leader(v)
    if (lead) a = Math.min(a, idm(v.v, top, lead.gap, lead.v, bike))
    // The line at the end of the street.
    // Let through, but still waiting behind the line for the queue ahead: ask again, the light may have changed.
    if (v.leg.run && v.cleared && v.v < 0.5 && v.leg.stopAt - v.s - v.len / 2 > 0) v.cleared = false
    if (v.leg.run && !v.cleared) {
      const to = v.leg.stopAt - v.s - v.len / 2 // front bumper to stop line
      if (v.next && to < 45) { if (this.mayGo(v, to)) { if (to < 1.5) v.cleared = true } else a = Math.min(a, idm(v.v, top, Math.max(0.05, to + 1.6), 0, bike)) }
    }
    // Where streets are short, the next light is close behind this one: brake for it before reaching its street.
    const link = v.leg.run ? v.next : v.leg
    if (link) {
      const on = this.legs.get(link.key.split('>')[1])!, ap = on.approach, j = ap && this.graph.junctions[ap.junction], to = (v.leg.run ? v.leg.line.length + link.line.length : link.line.length) - v.s + on.stopAt - v.len / 2
      if (ap && j && to < 45 && j.approaches.length > 2 && ap.control === 'signal') {
        const l = light(j, ap.group, this.time).light
        if (l === 'red' || (l === 'yellow' && to > (v.v * v.v) / 6.4)) a = Math.min(a, idm(v.v, top, Math.max(0.05, to + 1.6), 0, bike))
      }
    }
    if (!bike) a = Math.min(a, this.riderRule(v, riders, top))
    else if (dist(v.p, player.p) < 25) a = Math.min(a, this.riderRule(v, [player], top))
    a = Math.min(a, this.footRule(v, top))
    v.braking = a < -0.6 || v.v < 0.2
    return a
  }
  private leader(v: Vehicle): { gap: number; v: number } | null {
    let best: { gap: number; v: number } | null = null
    // Drivers handle cyclists in riderRule, which can pass them; here they only see other vehicles.
    const see = (o: Vehicle, gap: number) => { if (o !== v && (o.kind !== 'bike' || v.kind === 'bike') && (!best || gap < best.gap)) best = { gap, v: o.v } }
    for (const o of this.byLeg.get(v.leg.key) ?? []) if (o.s > v.s || (o.s === v.s && o.id < v.id)) see(o, o.s - v.s - (o.len + v.len) / 2)
    const link = v.leg.run ? v.next : v.leg
    if (!link) return best
    const target = link.key.split('>')[1], rest = (v.leg.run ? v.leg.line.length + link.line.length : link.line.length) - v.s
    if (rest > 60) return best
    for (const o of this.byLeg.get(target) ?? []) see(o, rest + o.s - (o.len + v.len) / 2)
    // Zip with everyone heading into the same lane: whoever is nearer to it goes first.
    for (const o of this.into.get(target) ?? []) {
      if (o === v) continue
      const theirs = (o.leg.run ? o.leg.line.length + o.next!.line.length : o.leg.line.length) - o.s
      if (o.leg.run && (o.leg === v.leg || !this.plain(o))) continue // waiting at a junction: not yet in the way
      if (theirs < rest || (theirs === rest && o.id < v.id)) see(o, Math.max(0.3, rest - theirs - (o.len + v.len) / 2))
    }
    if (v.leg.run && v.next && v.leg.line.length - v.s < 30) for (const o of this.leaving.get(v.leg.key) ?? []) // still leaving the same lane
      if (o.leg !== v.next && o.s < 7) see(o, v.leg.line.length - v.s + o.s - (o.len + v.len) / 2)
    return best
  }
  /** At a join of two streets with nothing to control, not a junction. */
  private plain(v: Vehicle) { return !v.leg.approach || this.graph.junctions[v.leg.approach.junction].approaches.length <= 2 }
  /** Do two ways across a junction touch? */
  private clash(a: Leg, b: Leg): boolean {
    if (a.key === b.key) return false
    const [a0, a1] = a.key.split('>'), [b0, b1] = b.key.split('>')
    if (a0 === b0) return false
    if (a1 === b1) return true
    const key = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`
    let hit = this.clashes.get(key)
    if (hit === undefined) {
      hit = false
      for (let s = 0; s <= a.line.length && !hit; s += 1.2) if (b.line.nearest(a.line.place(s).p).d < 2.3) hit = true
      this.clashes.set(key, hit)
    }
    return hit
  }
  private mayGo(v: Vehicle, to: number): boolean {
    const ap = v.leg.approach, next = v.next!
    if (!ap) return true
    const j = this.graph.junctions[ap.junction]
    if (j.approaches.length <= 2) return true
    if (to > 1.5 && v.arrived === 0) { /* still coming */ } else if (v.arrived === 0) v.arrived = this.time
    const brake = (v.v * v.v) / (2 * 3.2)
    if (ap.control === 'signal') {
      const l = light(j, ap.group, this.time)
      if (l.light === 'red') return false
      if (l.light === 'yellow' && to > brake) return false
    }
    if (ap.control === 'stop') {
      if (v.v > 0.4 || to > 1.6) { if (v.waited === 0) return false } else v.waited += 1 / 30
      if (v.waited < 0.7) return false
    }
    // Do not enter unless there is room to leave.
    const outKey = next.key.split('>')[1]
    for (const o of this.byLeg.get(outKey) ?? []) if (o.s - o.len / 2 < v.len + 1.5 && o.v < 1.5) return false
    for (const o of this.inside.get(j.id) ?? []) if (o !== v && this.clash(next, o.leg)) return false
    // Wait here, not half way round the corner, while people cross the street this one turns into.
    if (to < 12) for (const m of this.meets.get(v.id) ?? []) if (!m.entry && m.to > to && this.walked(v, m)) return false
    if (to > Math.max(12, brake + 4)) return true
    const mine = { rank: this.rank(ap), at: v.arrived || this.time + to / Math.max(1, v.v) }
    for (const b of j.approaches) {
      if (b.edge === ap.edge && b.dir === ap.dir) continue
      if (ap.control === 'signal' && (b.group !== ap.group || (next.to!.turn < 0.6))) continue // With a green light only left turns give way.
      for (const o of this.vehicles) {
        if (o.leg.approach !== b || !o.leg.run || !o.next || o === v) continue
        const far = o.leg.stopAt - o.s - o.len / 2
        if (far > 40 || !this.clash(next, o.next)) continue
        const eta = far / Math.max(0.5, o.v)
        if (ap.control === 'signal') { if (o.next.to!.turn < 0.6 && eta < 5 && o.v > 1) return false; continue }
        const theirs = { rank: this.rank(b), at: o.arrived || this.time + eta }
        if (theirs.rank > mine.rank ? eta < 5 : theirs.rank === mine.rank && (theirs.at < mine.at - 0.05 || (Math.abs(theirs.at - mine.at) <= 0.05 && o.id < v.id)) && eta < 4) return false
      }
    }
    return true
  }
  private rank(a: Approach) { return a.control === 'stop' || a.control === 'yield' ? 0 : BUSY[this.graph.edges[a.edge].src.cls] >= 3 ? 2 : 1 }

  /** Never drive into someone on a bike: follow them, wait for them to cross, or pass with room. */
  private riderRule(v: Vehicle, riders: (Rider & { self?: Vehicle })[], top: number): number {
    let a = 9, goal = 0, passing = false
    const reach = Math.max(12, v.v * 3.2)
    // About to bear right: anyone riding on that side goes first. Follow them to the corner instead of cutting across.
    const hook = v.kind !== 'bike' && v.leg.run && v.next && v.leg.line.length - v.s < 32 && angleDiff(v.next.line.place(v.next.line.length).heading, v.leg.line.place(v.leg.line.length).heading) < -0.2
    if (v.held > 14) v.creep = this.time + 7
    for (const r of riders) {
      if (r.self === v || apart(r.z, v.z)) continue
      const dx = r.p[0] - v.p[0], dy = r.p[1] - v.p[1]
      if (dx * dx + dy * dy > 45 * 45) continue
      const cos = Math.cos(v.heading), sin = Math.sin(v.heading), fore = dx * cos + dy * sin
      if (fore < -v.len / 2 - 3) continue
      const tight = this.time < v.creep && r.v < 0.5
      if (hook && r.v > 1 && Math.abs(angleDiff(r.heading, v.heading)) < 0.6 && fore > -v.len / 2 && fore < 25) {
        const right = dx * sin - dy * cos
        if (right > 0.5 && right < 6) a = Math.min(a, fore > v.len / 2 ? idm(v.v, top, Math.max(0.1, fore - v.len / 2 - 0.5), r.v, false) : v.v > r.v - 1 ? -2.5 : 0)
      }
      const same = Math.abs(angleDiff(r.heading, v.heading)) < 0.7 || r.v < 0.4
      // Whatever the rules above allow, a slow vehicle stops before its body reaches someone: long ones swing wide as they turn.
      if (v.kind !== 'bike' && v.v < 3.5 && r.v < 2 && dx * dx + dy * dy < (v.len / 2 + 3) ** 2) {
        const q = this.lookahead(v, 0.15 + v.v * 0.5), now = gapTo(r.p, v.p, v.heading, v.len, v.width)
        if (q) { const then = Math.min(gapTo(r.p, q.p, q.heading, v.len, v.width), gapTo(r.p, q.p, v.heading, v.len, v.width)); if (then < 0.55 && then < now - 0.01) a = Math.min(a, v.v > 0.05 ? -7 : -0.1) }
      }
      if (tight && fore < v.len / 2 + 8) a = Math.min(a, idm(v.v, 1.2, Infinity, 0, false))
      // Going by someone with less than three feet, where there is no room to give more: at walking pace.
      if (v.kind !== 'bike' && same && !v.passing && Math.abs(-dx * sin + dy * cos) < v.width / 2 + 0.3 + 0.95) {
        const most = Math.sqrt(Math.max(1.8, r.v) ** 2 + 2 * 2 * Math.max(0, fore - v.len / 2 - 1.5))
        if (v.v > most) a = Math.min(a, Math.max(-5, (most - v.v) * 4))
        else a = Math.min(a, (most - v.v) * 2)
      }
      for (let d = 0; d <= reach; d += 1.5) {
        const q = this.lookahead(v, d + v.len / 2)
        if (!q) break
        const side = -(r.p[0] - q.p[0]) * Math.sin(q.heading) + (r.p[1] - q.p[1]) * Math.cos(q.heading), along = (r.p[0] - q.p[0]) * Math.cos(q.heading) + (r.p[1] - q.p[1]) * Math.sin(q.heading)
        if (Math.abs(along) < 1 && Math.abs(side - 0) < v.width / 2 + 0.35 + (tight ? 0.12 : v.kind === 'bike' ? 0.1 : 0.55)) {
          a = Math.min(a, idm(v.v, top, Math.max(0.1, d - 1.4), same ? Math.max(0, r.v * Math.cos(angleDiff(r.heading, q.heading))) : 0, false))
          break
        }
        const t = d / Math.max(v.v, 2.5)
        if (r.v > 0.7 && Math.abs(angleDiff(r.heading, q.heading)) > 0.3) { // someone who will cross or cut in front
          const fx = r.p[0] + Math.cos(r.heading) * r.v * t - q.p[0], fy = r.p[1] + Math.sin(r.heading) * r.v * t - q.p[1]
          if (fx * fx + fy * fy < (v.width / 2 + 1.5) ** 2) { a = Math.min(a, idm(v.v, top, Math.max(0.1, d - 2.5), 0, false)); break }
        }
        if ((!v.leg.run || v.s + v.len / 2 + d > v.leg.line.length) && r.v > 0.7 && same && d < Math.max(14, v.v * 2.4)) { // turning across someone going straight on (the right hook), or two lanes becoming one past the junction
          const fx = r.p[0] + Math.cos(r.heading) * r.v * t - q.p[0], fy = r.p[1] + Math.sin(r.heading) * r.v * t - q.p[1]
          if (fx * fx + fy * fy < (v.width / 2 + 1.2) ** 2) { a = Math.min(a, idm(v.v, top, Math.max(0.1, d - 2.5), 0, false)); break }
        }
      }
      // Someone level with this vehicle: where lanes merge or bend toward them, let them go first.
      if (!tight && Math.abs(fore) < v.len / 2 + 1.5 && Math.cos(angleDiff(r.heading, v.heading)) > 0.3) for (let t = 0.4; t <= 2.4; t += 0.4) {
        const q = this.lookahead(v, Math.max(v.v, 1) * t)
        if (!q) break
        const go = Math.max(r.v, 0), p: Vec = [r.p[0] + Math.cos(r.heading) * go * t, r.p[1] + Math.sin(r.heading) * go * t], x = (p[0] - q.p[0]) * Math.cos(q.heading) + (p[1] - q.p[1]) * Math.sin(q.heading), y = -(p[0] - q.p[0]) * Math.sin(q.heading) + (p[1] - q.p[1]) * Math.cos(q.heading), now = Math.abs(-dx * sin + dy * cos)
        if (Math.abs(x) < v.len / 2 + 0.6 && Math.abs(y) < v.width / 2 + 0.8 && Math.abs(y) < (now < v.width / 2 + 0.8 ? now - 0.02 : now - 0.3)) { a = Math.min(a, v.v > 0.2 ? -3.5 : -0.5); break }
      }
      // Crossing a junction beside a rider: hold the line until clear of them.
      if (v.kind !== 'bike' && !v.leg.run && same && v.lat > 0.2 && Math.abs(fore) < v.len / 2 + 2.5) goal = Math.max(goal, v.lat)
      // Passing: move over only when there is room, no junction close by and nobody coming.
      if (v.kind !== 'bike' && v.leg.run && same && fore > -v.len / 2 - 2 && fore < 32) {
        const { edge, dir } = v.leg.run, q = v.leg.line.nearest(r.p), riderSide = q.side
        const need = riderSide + 0.35 + PASS_GAP + v.width / 2
        if (riderSide < 1.2 && need > 0 && q.d < 4) {
          const base = this.side(v.leg.run, false, Number(v.leg.key.split(':')[2])), own = dir * base + need + v.width / 2 // metres left of the centre line, seen in the direction of travel
          const lanes = this.graph.lanes(edge, dir), leftEdge = Math.max(...lanes.map((l) => (dir === 1 ? l.to : -l.from)))
          const over = own - leftEdge, speed = clamp(v.v + 2, r.v + 1.5, Math.max(r.v + 1.5, top)), rest = fore + v.len / 2 + 3
          // Start only what can be finished: past the rider and back in before the junction.
          const room = v.leg.stopAt - v.s > (rest * speed) / (speed - r.v) + 8
          if ((room || need < 0.6) && over < 0.1 ? this.freeBeside(v, need) : room && !edge.src.oneway && over < 2.4 && this.oncomingClear(v, riders)) { goal = Math.max(goal, need); passing = true }
          else if (v.passing && (fore < v.len / 2 + 1.5 || (fore < 6 && this.oncomingClear(v, riders)))) // never cut back in while alongside
            { goal = Math.max(goal, v.latGoal); passing = true }
          else if (v.lat <= 0.3 && need > 0.2 && fore > v.len / 2 && !tight) a = Math.min(a, idm(v.v, top, Math.max(0.1, fore - v.len / 2 - 1.6), r.v, false)) // no room to give them three feet: stay behind
          else if (v.lat > 0.3 && fore > 0) { // gave up: drop back behind the rider first, then move in
            a = Math.min(a, idm(v.v, top, Math.max(0.1, fore - v.len / 2 - 1.6), r.v, false))
            if (v.v > r.v - 0.3 || fore < v.len / 2 + 1.5) goal = Math.max(goal, v.lat)
          }
        }
      }
    }
    if (v.kind !== 'bike') { v.latGoal = goal; v.passing = passing }
    const ap = v.leg.approach, waiting = ap?.control === 'signal' && light(this.graph.junctions[ap.junction], ap.group, this.time).light !== 'green'
    v.byRider = a < 0.05 && !waiting
    return a
  }
  private freeBeside(v: Vehicle, need: number) {
    if (need < 0.7) return true
    const { edge, dir } = v.leg.run!
    return !this.vehicles.some((o) => o !== v && o.kind !== 'bike' && o.leg.run?.edge === edge && o.leg.run.dir === dir && o.leg !== v.leg && Math.abs(o.s - v.s) < 14)
  }
  private oncomingClear(v: Vehicle, riders: Rider[]) {
    const { edge, dir } = v.leg.run!, mine = v.s + (dir === 1 ? edge.trimA : edge.trimB)
    for (const r of riders) { // someone on a bike coming the other way has the same right to the lane
      if (apart(r.z, v.z)) continue
      const dx = r.p[0] - v.p[0], dy = r.p[1] - v.p[1], fore = dx * Math.cos(v.heading) + dy * Math.sin(v.heading), side = Math.abs(-dx * Math.sin(v.heading) + dy * Math.cos(v.heading))
      if (fore > -4 && fore < 75 && side < 7 && Math.cos(angleDiff(r.heading, v.heading)) < -0.5) return false
    }
    return !this.vehicles.some((o) => {
      if (o === v || o.kind === 'bike') return false
      if (o.leg.run?.edge === edge && o.leg.run.dir !== dir) { const theirs = edge.line.length - (o.s + (dir === 1 ? edge.trimB : edge.trimA)); return theirs > mine - 8 && theirs < mine + 70 }
      return !o.leg.run && o.leg.to?.edge === edge && o.leg.to.dir !== dir && edge.line.length - mine < 60
    })
  }
  /** Where a vehicle will be after so many metres, round the corner it is taking. */
  later(v: Vehicle, metres: number) { return this.lookahead(v, metres) ?? { p: v.p, heading: v.heading } }
  private lookahead(v: Vehicle, d: number): { p: Vec; heading: number } | null {
    const s = v.s + d
    if (s <= v.leg.line.length) return v.leg.line.place(s, v.lat)
    const over = s - v.leg.line.length
    if (v.leg.run) { if (!v.next) return null; return over <= v.next.line.length ? v.next.line.place(over) : null }
    const out = this.legs.get(v.leg.key.split('>')[1])!
    return out.line.place(Math.min(over, out.line.length))
  }
  /** How far left a vehicle can lean before its side meets the kerb. */
  private roomLeft(v: Vehicle): number {
    const leg = v.leg.run ? v.leg : this.legs.get(v.leg.key.split('>')[1])!, { edge, dir } = leg.run!
    return Math.max(0, (dir === 1 ? edge.section.left : edge.section.right) - dir * this.side(leg.run!, false, Number(leg.key.split(':')[2])) - v.width / 2 - 0.2)
  }
  private move(v: Vehicle, a: number, dt: number) {
    v.v = Math.max(0, v.v + clamp(a, -7, 2.5) * dt)
    v.s += v.v * dt
    v.stuck = v.v < 0.1 ? v.stuck + dt : 0; v.held = v.v < 0.1 && v.byRider ? v.held + dt : 0
    if (v.kind !== 'bike' && v.latGoal > 0) v.latGoal = Math.min(v.latGoal, this.roomLeft(v))
    v.lat += clamp(v.latGoal - v.lat, -1.3 * dt, 1.3 * dt) * Math.max(Math.abs(v.latGoal) < Math.abs(v.lat) ? 0.3 : 0, Math.min(1, v.v / 2)) // a stopped driver can still tuck back in
    while (v.s > v.leg.line.length) {
      if (v.leg.run) {
        if (!v.next) { v.s = v.leg.line.length; v.v = 0; v.stuck = Math.max(v.stuck, GIVE_UP + 1); break } // edge of the map
        v.s -= v.leg.line.length; v.leg = v.next; v.next = null
      } else {
        v.s -= v.leg.line.length
        v.leg = this.legs.get(v.leg.key.split('>')[1])!
        v.cleared = false; v.waited = 0; v.arrived = 0
        this.plan(v)
      }
    }
    if (v.kind === 'bike') v.latGoal = v.leg.key[0] === 'c' ? -0.35 : 0
    const q = v.leg.line.place(v.s, v.lat)
    v.p = q.p
    if (this.ground) v.z = this.ground.height(q.p[0], q.p[1], v.z)
    // Turn smoothly over corners in the path.
    v.heading = angleDiff(v.heading + clamp(angleDiff(q.heading, v.heading), -2.5 * dt, 2.5 * dt), 0)
  }
}

/** Intelligent Driver Model: speed up towards `top`, keep a gap that grows with speed. */
export function idm(v: number, top: number, gap: number, lead: number, bike: boolean): number {
  const A = bike ? 0.9 : 1.6, B = bike ? 1.8 : 2.2, s0 = bike ? 1 : 2, T = 1.2
  const free = 1 - (v / Math.max(0.1, top)) ** 4
  if (gap === Infinity) return A * Math.max(-2, free)
  const want = s0 + Math.max(0, v * T + (v * (v - lead)) / (2 * Math.sqrt(A * B)))
  return A * (Math.max(-2, free) - (want / Math.max(0.05, gap)) ** 2)
}
