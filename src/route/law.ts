// What the traffic law of a city asks of a rider on a route. Each rule is a dated setting in src/world/cities.ts, never a city's name, and does nothing where it is left out.
import { angleDiff } from '../geo/polyline.ts'
import type { Dir, Edge, LaneGraph } from '../world/graph.ts'
import { ownBikeway } from '../world/graph.ts'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import type { Onto } from '../world/pack.ts'
import { isMain } from './stress.ts'

/** Getting off and pushing across the street before a turn that may not be ridden: seconds it costs. An opinion, not measured. */
export const PUSH = 25
/** The same for the shortest way, which counts metres: what one rides in that time at 18 km/h. */
export const PUSH_METRES = PUSH * 5

/** From here on, radians, a bend is a turn. */
export const TURN = 0.6
/** Pushing a bike, metres a second. ASSUMED: a usual walking speed. */
export const WALK = 1.4
/** The law's bikeway may make a way this many times as long, and no longer. docs/design/baku-safety-ruling.md, amendment 2. */
export const CAP = 1.25
/** Up to this many metres beside a bikeway are pushed: a choice of the ruling. */
export const SHORT = 150

/** Lanes your way, those for buses counted. Where nobody counted them: two on main roads and one-way streets, one on small streets with traffic both ways. */
export function lanesYourWay(e: Edge, dir: Dir): { lanes: number; counted: boolean } {
  const lanes = e.src.kind !== 'street' ? 0 : dir === 1 ? e.src.fwd + e.src.busF : e.src.back + e.src.busB
  return { lanes: e.src.lanesKnown || !lanes || e.src.cls === 'service' ? lanes : Math.max(lanes, isMain(e) || e.src.oneway ? 2 : 1), counted: e.src.lanesKnown }
}
/** May a left turn or a U-turn off this street not be ridden? `maybe`: nobody counted its lanes, and there are probably two. */
export function pushLeft(g: LaneGraph, e: Edge, dir: Dir): 'yes' | 'maybe' | null {
  if (!g.rules.law?.rules.pushLeft) return null
  const { lanes, counted } = lanesYourWay(e, dir)
  return lanes < 2 ? null : counted ? 'yes' : 'maybe'
}

/** Does your own bikeway on this street lie past the cars, seen as you ride: on the left of a one-way street? Whoever comes from the right crosses their lanes to reach it, and again to leave it. */
export const farSide = (g: LaneGraph, e: Edge, dir: Dir) => e.src.kind === 'street' && ownBikeway(g.bike(e, dir)) && g.rideSide(e, dir) * dir > 0

const NEAR = 20, SHARE = 0.8, STEP = 5 // metres, share of a street piece, metres
/** Streets a rider may not use, by street and direction as `key` numbers them: a cycleway drawn apart runs beside them, their way. One that runs only the other way binds nobody (our reading), and a street with a bikeway of its own is already obeyed. */
export function besideBikeway(g: LaneGraph, key: (edge: number, dir: Dir) => number): Set<number> {
  const out = new Set<number>()
  if (!g.rules.law?.rules.useBikeway) return out
  for (const e of g.edges) {
    if (e.src.kind !== 'street' || !e.src.bikeOk || e.inner) continue
    const n = Math.max(1, Math.round(e.line.length / STEP)), hits = { 1: 0, [-1]: 0 } as Record<Dir, number>
    for (let i = 0; i < n; i++) {
      const q = e.line.place(((i + 0.5) / n) * e.line.length), served = new Set<Dir>()
      for (const o of g.around(q.p, NEAR)) {
        if (o.src.cls !== 'cycleway' || !o.src.bikeOk) continue
        const h = o.line.nearest(q.p), cos = Math.cos(angleDiff(h.heading, q.heading))
        if (h.d > NEAR || Math.abs(cos) < 0.9) continue
        for (const dir of [1, -1] as Dir[]) if (g.bikeMay(o, (cos > 0 ? dir : -dir) as Dir)) served.add(dir)
      }
      for (const dir of served) hits[dir]++
    }
    for (const dir of [1, -1] as Dir[]) if (hits[dir] >= SHARE * n && g.bikeMay(e, dir) && !ownBikeway(g.bike(e, dir))) out.add(key(e.id, dir))
  }
  return out
}
/** The bikeway a street has beside it: how far from where one rides, and on which hand. */
export function bikewayAt(g: LaneGraph, e: Edge, dir: Dir): { metres: number; side: 'left' | 'right' } | null {
  const mid = e.line.length / 2, q = e.line.place(mid), own = e.line.offset(g.rideSide(e, dir), mid, mid + 0.1, 12)[0]
  let best: { metres: number; side: 'left' | 'right' } | null = null
  for (const o of g.around(q.p, NEAR)) {
    if (o.src.cls !== 'cycleway' || !o.src.bikeOk) continue
    const h = o.line.nearest(q.p), metres = dist(o.line.nearest(own).p, own)
    if (h.d <= NEAR && Math.abs(Math.cos(angleDiff(h.heading, q.heading))) >= 0.9 && (!best || metres < best.metres)) best = { metres, side: e.line.nearest(h.p).side * dir > 0 ? 'left' : 'right' }
  }
  return best
}
const JOIN = 25, AT_STREET = 20 // metres: from the street to the bikeway and from the bikeway to the crossing, and from the street to the crossing
export interface Join { edge: Edge; dir: Dir; metres: number }
/** Does this place lie to the right of a street, seen as you ride it? */
export const right = (e: Edge, dir: Dir, p: Vec) => e.line.nearest(p).side * dir < -2
/** Where a rider may push from the end of a street onto the bikeway beside it, or back, though no way that may be ridden joins the two there: at a mapped crossing, or where the bikeway is on the right, so that no lane is crossed. And from one bikeway to another over a street, where the map shows a crossing with a bikeway at each end (`onto`). By street and direction, as `key` numbers them. */
export function joins(g: LaneGraph, crossings: Vec[], onto: Onto[], key: (edge: number, dir: Dir) => number): Map<number, Join[]> {
  const out = new Map<number, Join[]>()
  if (!g.rules.law?.rules.useBikeway) return out
  const way = (n: number) => g.at[n].some((i) => g.edges[i].src.cls === 'cycleway'), street = (n: number) => g.at[n].some((i) => g.edges[i].src.kind === 'street'), nodes = g.nodes.map((_, n) => n), ways = nodes.filter(way) // also those on a side street: a few metres of it, one-way against the rider, are pushed
  const link = (from: number, onto: number, metres: number, may: (e: Edge, dir: Dir, o: Edge, d: Dir) => boolean) => {
    for (const i of g.at[from]) for (const j of g.at[onto]) {
      const e = g.edges[i], dir: Dir = e.b === from ? 1 : -1, o = g.edges[j], d: Dir = o.a === onto ? 1 : -1
      if (g.bikeMay(e, dir) && g.bikeMay(o, d) && may(e, dir, o, d)) { const k = key(i, dir); out.set(k, [...(out.get(k) ?? []), { edge: o, dir: d, metres }]) }
    }
  }
  for (const a of onto) for (const b of onto) if (a.street === b.street && a.bikeway !== b.bikeway && [a, b].every((o) => o.crossing === 'street' && o.reaches)) link(a.bikeway, b.bikeway, dist(g.nodes[a.bikeway], g.nodes[a.street]) + dist(g.nodes[a.street], g.nodes[b.bikeway]), (e, _, o) => e !== o && e.src.kind === 'path' && o.src.kind === 'path')
  for (const n of nodes) {
    if (!street(n) || way(n)) continue
    let to = -1, near = JOIN
    for (const m of ways) { const d = dist(g.nodes[n], g.nodes[m]); if (d <= near && (to < 0 || d < near)) { near = d; to = m } }
    if (to < 0) continue
    const marked = crossings.some((c) => dist(c, g.nodes[n]) <= AT_STREET && dist(c, g.nodes[to]) <= JOIN)
    link(n, to, near, (e, dir, o) => o.src.kind === 'path' && (marked || right(e, dir, g.nodes[to])))
    link(to, n, near, (e, _, o, d) => e.src.kind === 'path' && o.src.kind === 'street' && (marked || right(o, d, g.nodes[to])))
  }
  return out
}
/** No bikeway your way, and the lane at the kerb is for buses, where the law lets no bike in. */
export const busLaneInTheWay = (g: LaneGraph, e: Edge, dir: Dir) => !!g.rules.law?.rules.busLanesClosed && e.src.kind === 'street' && (dir === 1 ? e.src.busF : e.src.busB) > 0 && !ownBikeway(g.bike(e, dir))
