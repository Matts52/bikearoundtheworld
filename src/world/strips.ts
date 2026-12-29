// The ground between a street and a bikeway of its own beside it, in a city where it is a strip on the level of the road and no sidewalk (BUG-39). People walk on the far side of the bikeway there.
// The rule: a street has such strips where the gap to its bikeway is, for most of its length, too narrow to walk in. It is asked once for each street by name, so that a sidewalk does not come and go along it. INFERRED from how the map draws the two, but for the one place a photo shows.
import { boxOf } from '../geo/polyline.ts'
import type { City } from './city.ts'
import type { Edge } from './graph.ts'
import { walksOf } from './walks.ts'

/** Metres: a gap narrower than this is no sidewalk; how finely to look; and how far off a bikeway may run and still be beside the street. */
const NARROW = 5, STEP = 2
export const BESIDE = 12
/** By street and side as in pavement.ts: metres from the kerb to the edge of the bikeway, every STEP metres along the street, 0 where there is no strip. */
type Strips = Map<number, Float32Array>
const middle = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1]
const known = new WeakMap<City, Strips>(), NONE: Strips = new Map(), keyOf = (e: Edge, side: 1 | -1) => e.id * 2 + (side > 0 ? 1 : 0)
function look(city: City): Strips {
  const g = city.graph, all: { key: number; street: string; gaps: Float32Array }[] = [], by = new Map<string, number[]>(), out: Strips = new Map()
  for (const e of g.edges) {
    if (e.src.kind !== 'street' || e.src.cls === 'service' || e.inner) continue
    const [x0, y0, x1, y1] = boxOf(e.src.pts); if (![...g.near(x0 - 30, y0 - 30, x1 + 30, y1 + 30)].some((o) => o.src.kind === 'path')) continue
    for (const side of [1, -1] as const) {
      const gaps = new Float32Array(Math.ceil(e.line.length / STEP) + 1), found: number[] = [], gapAt = (i: number) => {
        const { p, heading } = e.line.place(Math.min(i * STEP, e.line.length - 1e-6), side * e.section.left); let gap = Infinity
        for (const o of g.around(p, BESIDE)) if (o.src.kind === 'path') {
          const h = o.line.nearest(p), out = (-(h.p[0] - p[0]) * Math.sin(heading) + (h.p[1] - p[1]) * Math.cos(heading)) * side
          if (out > 0 && Math.abs(Math.cos(h.heading - heading)) > 0.9 && h.s > 0 && h.s < o.line.length) gap = Math.min(gap, h.d - o.section.left - 0.25)
        }
        return gap
      }
      // Seven looks settle most streets: nothing beside them.
      if ([0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.94].filter((t) => gapAt(Math.floor(gaps.length * t)) < BESIDE).length < 2 || walksOf(g).median(e, side)) continue // the middle of a road is no sidewalk anyway
      for (let i = 0; i < gaps.length; i++) { const gap = gapAt(i); if (gap < BESIDE) { gaps[i] = Math.max(0.01, gap); found.push(gap) } }
      // Where a bikeway only crosses or comes near for a while there is nothing to decide.
      if (found.length < gaps.length / 2) continue
      // Its line may stop short of the corner: the strip goes on as far as the street does.
      for (const way of [1, -1]) for (let k = 0, i = way > 0 ? 0 : gaps.length - 1, last = 0; k < gaps.length; k++, i += way) { if (gaps[i]) last = gaps[i]; else if (last && k > gaps.length / 2) gaps[i] = last }
      const street = e.src.name || `way ${e.src.way}`; all.push({ key: keyOf(e, side), street, gaps }); const l = by.get(street); if (l) l.push(...found); else by.set(street, found)
    }
  }
  for (const { key, street, gaps } of all) if (middle(by.get(street)!) < NARROW) out.set(key, gaps)
  return out
}
/** Metres from the kerb to the bikeway, `s` metres along a street, where only a strip lies between them; else 0. */
export function stripAt(city: City, e: Edge, side: 1 | -1, s: number): number {
  if (!city.settings.flushStrips) return 0
  let all = known.get(city); if (!all) { known.set(city, NONE); known.set(city, (all = look(city))) }
  return all.get(keyOf(e, side))?.[Math.round(s / STEP)] ?? 0
}
