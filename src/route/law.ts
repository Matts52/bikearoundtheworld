// What the traffic law of a city asks of a rider on a route. Each rule is a dated setting in src/world/cities.ts, never a city's name, and does nothing where it is left out.
import { angleDiff } from '../geo/polyline.ts'
import type { Dir, Edge, LaneGraph } from '../world/graph.ts'
import { ownBikeway } from '../world/graph.ts'
import { isMain } from './stress.ts'

/** Getting off and pushing across the street before a turn that may not be ridden: seconds it costs. An opinion, not measured. */
export const PUSH = 25
/** The same for the shortest way, which counts metres: what one rides in that time at 18 km/h. */
export const PUSH_METRES = PUSH * 5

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
/** No bikeway your way, and the lane at the kerb is for buses, where the law lets no bike in. */
export const busLaneInTheWay = (g: LaneGraph, e: Edge, dir: Dir) => !!g.rules.law?.rules.busLanesClosed && e.src.kind === 'street' && (dir === 1 ? e.src.busF : e.src.busB) > 0 && !ownBikeway(g.bike(e, dir))
