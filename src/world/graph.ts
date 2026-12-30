// The lane graph: the one model that drawing, traffic, scores and routing all read.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, Grid, Line } from '../geo/polyline.ts'
import type { CitySettings } from './cities.ts'
import type { PackBike, PackCity, PackEdge, PackStreets } from './pack.ts'
import { type Section, sectionOf, type Strip } from './section.ts'

export type Dir = 1 | -1
export interface Edge {
  id: number; a: number; b: number; src: PackEdge; line: Line; section: Section
  bikeF: PackBike | null; bikeB: PackBike | null
  speed: { mph: number; assumedDefault: boolean; date: string } | null
  /** Distance from each end at which the junction starts. */
  trimA: number; trimB: number
  /** Lies wholly inside a junction or just beside one, so has no markings of its own. */
  inner: boolean
  /** Travel lanes from kerb to kerb, counting the other side of a divided street, which the map draws as a line of its own. */
  whole: number; divided: boolean
  /** The left kerb is the middle of a divided street. */
  median: boolean
}
export type Control = 'signal' | 'stop' | 'yield' | 'none'
/** `button`: a signal stands there that only turns red when someone presses a button. The game does not run it. */
/** `unsure`: nobody knows whether there is a sign, because the pack lists this end or because the city's settings say so of every end without one. It is driven like 'none' and never shown as one. */
export interface Approach { edge: number; dir: Dir; heading: number; control: Control; unsure: boolean; button: boolean; group: number; junction: number }
export type Rules = Pick<CitySettings, 'units' | 'speed'> & Partial<Pick<CitySettings, 'id' | 'facts' | 'law' | 'crossHeld'>>
/** A bikeway of its own: a path, a track or a lane, not a mark on the lane of the cars. */
export const ownBikeway = (b: PackBike | null) => b !== null && b.type !== 'shared' && b.type !== 'none'
export interface Junction { id: number; nodes: number[]; p: Vec; radius: number; signal: boolean; groups: number; approaches: Approach[]; marked: boolean }
export interface OnStreet { edge: Edge; s: number; side: number; d: number; heading: number }

export class LaneGraph {
  readonly nodes: Vec[]
  readonly edges: Edge[] = []
  readonly at: number[][]
  readonly junctionOf: number[]
  readonly junctions: Junction[] = []
  private grid = new Grid<Edge>(40)
  private approach = new Map<string, Approach>()
  private bans = new Map<string, boolean>()

  /** What the signs show here, and the speed to assume where no limit is recorded. */
  readonly rules: Rules
  /** The city records street ends without a sign too, so 'none' there is a fact and not a gap. */
  readonly complete: boolean
  /** Streets whose bikeway the map shows without saying which way it runs. */
  readonly unstated: ReadonlySet<number>
  private untold: Set<number>
  /** Streets where the city lists a path beside the road. */
  readonly beside: Set<number>
  constructor(streets: PackStreets, city: PackCity, rules: Rules = { units: 'mph', speed: 25 }) {
    this.unstated = new Set(city.bikeInferred)
    this.rules = rules; this.complete = city.unsure !== undefined && !city.partial; this.untold = new Set(city.bikeUnsure); this.beside = new Set(city.beside)
    this.nodes = streets.nodes
    for (const b of city.bans) { const k = `${b.node}:${b.from}>${b.to}`; this.bans.set(k, b.bikes || !!this.bans.get(k)) }
    this.at = streets.nodes.map(() => [])
    streets.edges.forEach((src, id) => {
      const bikeF = city.bike[id]?.f ?? null, bikeB = city.bike[id]?.b ?? null, line = new Line(src.pts)
      const e: Edge = { id, a: src.a, b: src.b, src, line, section: sectionOf(src, bikeF, bikeB), bikeF, bikeB, speed: city.speed[id] ?? null, trimA: 0, trimB: 0, inner: false, whole: src.fwd + src.back + src.mid + src.busF + src.busB, divided: false, median: false }
      this.edges.push(e)
      this.at[e.a].push(id)
      if (e.b !== e.a) this.at[e.b].push(id)
      const xs = src.pts.map((p) => p[0]), ys = src.pts.map((p) => p[1])
      this.grid.add(e, Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12)
    })
    this.pair()
    this.trim()
    this.junctionOf = this.nodes.map(() => -1)
    this.buildJunctions(city)
  }

  /** Does a sign forbid this turn? Part-time bans count all day. */
  banned(node: number, from: number, to: number, bike: boolean) { const b = this.bans.get(`${node}:${from}>${to}`); return b !== undefined && (b || !bike) }
  /** Heading of an edge as it leaves one of its nodes. */
  leaving(e: Edge, node: number): number {
    const L = Math.min(8, e.line.length / 2)
    if (e.a === node) { const p = e.line.place(L).p, q = this.nodes[node]; return Math.atan2(p[1] - q[1], p[0] - q[0]) }
    const p = e.line.place(e.line.length - L).p, q = this.nodes[node]
    return Math.atan2(p[1] - q[1], p[0] - q[0])
  }
  /** Finds the two halves of divided streets: same name, side by side, opposite ways. Where the other half is on the left, no cars are assumed to park between the two. */
  private pair() {
    const own = this.edges.map((e) => e.whole)
    for (const e of this.edges) {
      if (e.src.kind !== 'street' || !e.src.oneway || !e.src.name) continue
      let hits = 0, lanes = 0, left = 0
      for (const share of [0.2, 0.5, 0.8]) {
        const q = e.line.place(e.line.length * share)
        let other = 0, beside = false
        for (const o of this.grid.around(q.p, 35)) {
          if (o === e || !o.src.oneway || o.src.kind !== 'street' || o.src.name !== e.src.name) continue
          const h = o.line.nearest(q.p)
          if (h.d < 35 && h.s > 0 && h.s < o.line.length && Math.cos(angleDiff(h.heading, q.heading)) < -0.9) { other = Math.max(other, own[o.id]); beside ||= Math.cos(q.heading) * (h.p[1] - q.p[1]) > Math.sin(q.heading) * (h.p[0] - q.p[0]) }
        }
        if (beside) left++
        if (other) { hits++; lanes = Math.max(lanes, other) }
      }
      if (hits >= 2) { e.whole = own[e.id] + lanes; e.divided = true }
      if (left < 2) continue
      // Without those cars the street is narrower, and its lanes move towards the middle. Where that would put more of a bike path there under a lane, everything stays.
      const bare = sectionOf(e.src, e.bikeF, e.bikeB, true)
      if (this.pathUnder(e, bare) <= this.pathUnder(e, e.section)) { e.median = true; e.section = bare }
    }
  }
  /** At how many points along a street, 8 m apart, would a bike path beside it lie under the lanes of this section? */
  private pathUnder(e: Edge, { strips }: Section) {
    let n = 0
    for (let s = Math.min(8, e.line.length / 2); s < e.line.length; s += 8) {
      const q = e.line.place(s)
      if ([...this.grid.around(q.p, 16)].some((o) => {
        if (o.src.kind !== 'path' || !o.src.bikeOk) return false
        const h = o.line.nearest(q.p), side = Math.cos(q.heading) * (h.p[1] - q.p[1]) - Math.sin(q.heading) * (h.p[0] - q.p[0])
        return Math.abs(Math.cos(h.heading - q.heading)) > 0.9 && strips.some((x) => (x.kind === 'drive' || x.kind === 'turn' || x.kind === 'bus') && side > x.from - 0.3 && side < x.to + 0.3)
      })) n++
    }
    return n
  }
  private trim() {
    const carries = (e: Edge) => e.src.kind === 'street'
    this.nodes.forEach((_, n) => {
      const around = this.at[n].map((id) => this.edges[id])
      for (const e of around) {
        let t = 0
        for (const o of around) {
          if (o === e || !carries(o)) continue
          const θ = Math.abs(angleDiff(this.leaving(e, n), this.leaving(o, n)))
          if (θ > 2.7) continue
          t = Math.max(t, clamp((o.section.left + e.section.left * Math.cos(θ)) / Math.max(0.3, Math.sin(θ)), 0, 16))
        }
        if (t > 0) t += carries(e) ? 1 : 0.5
        if (e.a === n) e.trimA = t
        if (e.b === n) e.trimB = t
      }
    })
    for (const e of this.edges) if (e.trimA + e.trimB > 0 && e.trimA + e.trimB > e.line.length - 4) {
      e.inner = true
      const over = (e.trimA + e.trimB) / Math.max(1, e.line.length - 1)
      if (over > 1) { e.trimA /= over; e.trimB /= over }
    }
  }
  private buildJunctions(city: PackCity) {
    const up = this.nodes.map((_, i) => i)
    const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])))
    const join = (i: number, j: number) => { up[root(i)] = root(j) }
    const degree = (n: number) => this.at[n].filter((id) => this.edges[id].src.kind !== 'freeway').length
    // A ramp of a freeway is no way for a rider, but its cars have a phase of the light where it meets a street.
    const ramps = (n: number) => this.at[n].filter((id) => { const { src } = this.edges[id]; return src.kind === 'freeway' && !src.bridge })
    for (const e of this.edges) if (e.inner && e.line.length < 30) join(e.a, e.b)
    const nodeGrid = new Grid<number>(30)
    this.nodes.forEach((p, n) => { if (this.at[n].some((id) => this.edges[id].src.kind === 'street')) nodeGrid.add(n, p[0], p[1]) })
    const signalled = new Set<number>()
    for (const p of city.signals) {
      const by = [...nodeGrid.around(p, 24)].filter((n) => dist(this.nodes[n], p) < 24), usual = by.filter((n) => degree(n) >= 3)
      // A light with no such junction stands where a ramp meets a street.
      const close = usual.length ? usual : by.filter((n) => ramps(n).length > 0 && this.at[n].filter((id) => this.edges[id].src.kind === 'street').length >= 2)
      // A wide divided street crosses in two halves, which run opposite ways; the signal is recorded once, for both.
      const halves = (k: number, cross: string) => this.at[k].map((i) => this.edges[i]).filter(({ src: s }) => s.kind === 'street' && s.oneway && s.name && s.name !== cross).map((e) => ({ name: e.src.name, way: this.leaving(e, k) + (e.a === k ? 0 : Math.PI) }))
      const over = (from: number, at: number, cross: string, far: number, first: ReturnType<typeof halves>): number | null => {
        for (const id of this.at[at]) {
          const e = this.edges[id], m = e.a === at ? e.b : e.a, d = far + e.line.length
          if (e.src.kind !== 'street' || e.src.name !== cross || d > 42 || m === from) continue
          if (halves(m, cross).some((x) => first.some((y) => y.name === x.name && Math.abs(angleDiff(x.way, y.way)) > 2.2))) return m
          const on = over(at, m, cross, d, first)
          if (on !== null) return on
        }
        return null
      }
      for (const n of [...close]) for (const cross of new Set(this.at[n].map((id) => this.edges[id].src.name).filter(Boolean))) {
        const m = over(-1, n, cross, 0, halves(n, cross))
        if (m !== null && !close.includes(m)) close.push(m)
      }
      // A cross street that steps sideways on its way over is still one crossing.
      const named = (k: number, but: string) => this.at[k].map((i) => this.edges[i].src).filter((s) => s.kind === 'street' && s.name && s.name !== but).map((s) => s.name)
      for (const n of [...close]) for (const id of this.at[n]) {
        const e = this.edges[id], m = e.a === n ? e.b : e.a
        if (e.src.kind === 'street' && e.src.name && e.line.length < 35 && !close.includes(m) && named(n, e.src.name).some((x) => named(m, e.src.name).includes(x))) close.push(m)
      }
      for (const n of close) { join(close[0], n); signalled.add(n) }
    }
    const members = new Map<number, number[]>()
    this.nodes.forEach((_, n) => { const r = root(n); members.set(r, [...(members.get(r) ?? []), n]) })
    const keys = (list: PackCity['stops'] = []) => new Set(list.map((s) => `${s.edge}:${s.node}`)), stops = keys(city.stops), yields = keys(city.yields), unsure = keys(city.unsure), buttons = keys(city.buttons)
    const roots = new Set([...signalled].map(root))
    for (const [r, nodes] of members) {
      const ends = nodes.flatMap((n) => this.at[n].map((id) => ({ e: this.edges[id], n }))).filter(({ e }) => e.src.kind !== 'freeway' && !(nodes.includes(e.a) && nodes.includes(e.b)))
      if (ends.length < 2) continue
      const id = this.junctions.length
      const p: Vec = [nodes.reduce((s, n) => s + this.nodes[n][0], 0) / nodes.length, nodes.reduce((s, n) => s + this.nodes[n][1], 0) / nodes.length]
      const ramp = roots.has(r) ? nodes.flatMap((n) => ramps(n).map((id) => ({ e: this.edges[id], n }))).filter(({ e }) => !(nodes.includes(e.a) && nodes.includes(e.b))) : []
      const signal = roots.has(r) && ends.length + ramp.length >= 3, silent = this.rules.facts?.signs.silence === 'unknown' && ends.length >= 3
      const axes: number[] = []
      const phase = (heading: number) => {
        const off = (x: number) => Math.min(Math.abs(angleDiff(x, heading)), Math.abs(angleDiff(x + Math.PI, heading))), at = axes.findIndex((x) => off(x) < 0.61)
        return at >= 0 ? at : axes.length < 3 ? axes.push(heading) - 1 : axes.map(off).indexOf(Math.min(...axes.map(off)))
      }
      const approaches = ends.map(({ e, n }): Approach => {
        const heading = this.leaving(e, n) + Math.PI, dir: Dir = e.b === n ? 1 : -1
        const group = signal ? phase(heading) : 0
        const key = `${e.id}:${n}`, control: Control = stops.has(key) ? 'stop' : yields.has(key) ? 'yield' : signal ? 'signal' : 'none' // a side road beside a signal can have its own sign
        return { edge: e.id, dir, heading, control, unsure: unsure.has(key) || (silent && control === 'none' && e.src.kind === 'street'), button: buttons.has(key), group, junction: id }
      })
      if (signal && axes.length < 2) for (const { e, n } of ramp) phase(this.leaving(e, n) + Math.PI)
      const radius = Math.max(...ends.map(({ e, n }) => dist(this.nodes[n], p) + (e.a === n ? e.trimA : e.trimB)))
      const marked = signal || city.crosswalks.some((c) => dist(c, p) < Math.max(14, radius))
      this.junctions.push({ id, nodes, p, radius, signal, groups: Math.max(1, axes.length), approaches, marked })
      for (const n of nodes) this.junctionOf[n] = id
      for (const a of approaches) this.approach.set(`${a.edge}:${a.dir}`, a)
    }
  }

  /** How a street is controlled where it ends, travelling in `dir`. Undefined at dead ends and inside junctions. */
  approachOf(edge: number, dir: Dir) { return this.approach.get(`${edge}:${dir}`) }
  end(e: Edge, dir: Dir) { return dir === 1 ? e.b : e.a }
  start(e: Edge, dir: Dir) { return dir === 1 ? e.a : e.b }
  near(x0: number, y0: number, x1: number, y1: number) { return this.grid.near(x0, y0, x1, y1) }
  around(p: Vec, r: number) { return this.grid.around(p, r) }

  carMay(e: Edge, dir: Dir) { return e.src.kind === 'street' && (dir === 1 ? e.src.fwd > 0 : e.src.back > 0) }
  /** Private cars, that is: `carMay` answers for anything with an engine, buses and taxis too. */
  privateMay(e: Edge, dir: Dir) { return !e.src.noCars && this.carMay(e, dir) }
  /** Not the wrong way, and not where the only lane that way is for buses, unless the city records a bikeway there. The law of a city can ask for a bikeway on every way against the cars. */
  bikeMay(e: Edge, dir: Dir) { return e.src.bikeOk && (dir === 1 ? e.src.fwd > 0 || e.bikeF !== null || e.src.kind !== 'street' : !e.src.oneway ? e.src.back > 0 || e.bikeB !== null || e.src.kind !== 'street' : e.src.bikeBack && (!e.src.busB || e.bikeB !== null) && (!this.rules.law?.rules.againstByBikeway || ownBikeway(e.bikeB))) }
  /** The posted limit, mph, or a guess that never makes a main road look calm: most streets have the city's usual limit, but unposted main roads run faster. */
  speedOf(e: Edge): number {
    if (e.speed) return e.speed.mph
    // Not posted here: the next pieces of the same street are a better guess than its class. The higher of them, and still called assumed.
    const next = e.src.name ? [e.a, e.b].flatMap((n) => this.at[n]).map((id) => this.edges[id]).filter((o) => o !== e && o.speed && o.src.name === e.src.name).map((o) => o.speed!.mph) : []
    return next.length ? Math.max(...next) : Math.max(this.rules.speed, /^(trunk|primary)/.test(e.src.cls) ? 35 : e.src.cls.startsWith('secondary') ? 30 : 0)
  }
  /** The street a bike is riding the wrong way on, or null. Streets and paths run side by side, so one that allows it is enough. */
  against(p: Vec, heading: number, ok: (e: Edge) => boolean = () => true): Edge | null {
    let wrong: Edge | null = null
    for (const e of this.around(p, 0)) for (const n of [e.a, e.b]) if (this.at[n].length > 2 && dist(this.nodes[n], p) < 13) return null // still sorting out a junction
    for (const e of this.around(p, 0)) {
      const h = e.line.nearest(p), cos = Math.cos(angleDiff(h.heading, heading))
      if (e.src.kind === 'freeway' || h.d > e.section.left + 0.5 || !ok(e)) continue
      if (Math.abs(cos) < 0.8 || e.inner || h.s < e.trimA || h.s > e.line.length - e.trimB) { if (Math.abs(cos) < 0.8) return null; continue } // crossing or turning
      if (this.bikeMay(e, cos > 0 ? 1 : -1)) return null
      wrong = e
    }
    return wrong
  }
  lanes(e: Edge, dir: Dir, kind: Strip['kind'] = 'drive') { return e.section.strips.filter((s) => s.kind === kind && s.dir === dir) }
  /** No record could be looked up for this street, so nobody may say that it has no bikeway. */
  bikeUntold(e: Edge) { return this.rules.facts?.bikeways.kind !== 'map' && (!e.src.name || e.src.cls === 'service' || this.untold.has(e.id)) }
  bike(e: Edge, dir: Dir) { return dir === 1 ? e.bikeF : e.bikeB }

  /** How far before the end of a street its bikeway loses its posts. ASSUMED at marked junctions, where turning cars usually cross or share the bikeway: no record says how each one is built. */
  mixing(e: Edge, end: Dir, bikes: Dir): number {
    const ap = this.approachOf(e.id, end), j = ap && this.junctions[ap.junction]
    return j && j.marked && j.approaches.length > 2 && bikes === end && this.carsTurnAcross(e, end) ? Math.min(20, Math.max(5.5, (e.line.length - e.trimA - e.trimB) / 3)) : 5.5
  }
  /** Can a car going this way turn over the bikeway at the end of the street? */
  carsTurnAcross(e: Edge, dir: Dir): boolean {
    if (!this.carMay(e, dir)) return false
    const lane = this.lanes(e, dir, 'bike')[0], drive = this.lanes(e, dir)
    if (!lane || !drive.length) return false
    const left = (lane.from > drive[0].from) === (dir === 1), end = this.end(e, dir), into = this.leaving(e, end) + Math.PI
    const seen = new Set([e.id]), stack: [number, number, number][] = [[end, e.id, 0]]
    while (stack.length) {
      const [node, by, depth] = stack.pop()!
      for (const id of this.at[node]) {
        const o = this.edges[id], d: Dir = o.a === node ? 1 : -1
        if (seen.has(id) || !this.carMay(o, d) || this.banned(node, by, id, false)) continue
        seen.add(id)
        if (o.inner && depth < 4) { stack.push([this.end(o, d), id, depth + 1]); continue }
        const turn = angleDiff(this.leaving(o, node), into)
        if (left ? turn > 0.5 && turn < 2.5 : turn < -0.5 && turn > -2.5) return true
      }
    }
    return false
  }
  /** Where a careful rider belongs: metres left of the centre line. In the bike lane if there is one, and clear of car doors either way: they open about 1.1 m. */
  rideSide(e: Edge, dir: Dir): number {
    if (e.src.kind === 'path') return e.src.oneway ? 0 : -dir * 0.8
    const own = this.lanes(e, dir, 'bike')[0]
    if (own) {
      const cars = e.section.strips.filter((s) => s.kind === 'park')
      if (cars.some((s) => Math.abs(s.from - own.to) < 0.05)) return own.from + 0.35
      if (cars.some((s) => Math.abs(s.to - own.from) < 0.05)) return own.to - 0.35
      return (own.from + own.to) / 2
    }
    const mine = this.lanes(e, dir), drive = mine.length ? mine : e.section.strips.filter((s) => s.kind === 'drive') // against a one-way street, where that is allowed, its left-hand lane is the rider's right
    if (!drive.length) return 0
    return dir === 1 ? Math.min(...drive.map((l) => l.from)) + 1.5 : Math.max(...drive.map((l) => l.to)) - 1.5
  }
  /** The nearest street or path under a point, preferring one that matches the heading when several overlap. */
  locate(p: Vec, heading?: number, ok: (e: Edge) => boolean = (e) => e.src.bikeOk): OnStreet | null {
    let best: OnStreet | null = null, score = Infinity
    for (const e of this.grid.around(p, 14)) {
      if (!ok(e)) continue
      const h = e.line.nearest(p)
      const out = Math.max(0, h.d - Math.max(e.section.left, e.section.right))
      const turn = heading === undefined ? 0 : Math.min(Math.abs(angleDiff(h.heading, heading)), Math.abs(angleDiff(h.heading + Math.PI, heading)))
      const cost = out * 4 + h.d * 0.3 + turn * 5
      if (cost < score) { score = cost; best = { edge: e, s: h.s, side: h.side, d: h.d, heading: h.heading } }
    }
    return best
  }
}
