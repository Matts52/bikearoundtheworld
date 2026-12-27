// Moves street trees off the road. Records and surveys are a few metres out, and our street widths are INFERRED, so a tree at the kerb can land on the asphalt.
import type { Vec } from '../src/geo/coords.ts'
import { dist, Grid, inside } from '../src/geo/polyline.ts'
import type { City } from '../src/world/city.ts'
import { pavementOf } from '../src/world/pavement.ts'
import type { PackTile } from '../src/world/pack.ts'
import { cm } from './frame.ts'

/** Metres: from the kerb to a trunk, the least there may be on a thin median or beside a path, how far a tree may go straight out to a kerb, and how far any other way: not across a carriageway. */
const KERB = 0.8, LEAST = 0.3, REACH = 8, AROUND = 5
/** Gives a tree's own place if it is clear of every street, path and track as the game draws them, or else the nearest place that is. Null if there is none within reach. */
export function roadside(city: City, buildings: Omit<PackTile['buildings'][number], 'id'>[]): (p: Vec) => Vec | null {
  const pavement = pavementOf(city), walls = new Grid<Vec[]>(25)
  pavement.open('all', { buildings: buildings.map((b, id) => ({ id, ...b })) })
  for (const { ring } of buildings) { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); walls.add(ring, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
  const clear = (p: Vec, pad: number) => { const s = pavement.at(...p); return s.road >= pad && !s.open }
  const free = (p: Vec, pad: number) => clear(p, pad) && ![...walls.around(p, 0)].some((ring) => inside(p, ring))
  const round = (p: Vec): Vec => [cm(p[0]), cm(p[1])]
  const search = (p: Vec, pad: number, reach: number): Vec | null => {
    for (let r = 0.25; r <= reach; r += 0.25) for (let k = 0; k < 24; k++) { const q = round([p[0] + r * Math.cos((k * Math.PI) / 12), p[1] + r * Math.sin((k * Math.PI) / 12)]); if (free(q, pad)) return q }
    return null
  }
  return (p) => {
    const kerbs: Vec[] = []
    for (const e of city.graph.around(p, 0)) {
      if (e.src.kind === 'freeway' || city.ground.decks.has(e.id)) continue
      const h = e.line.nearest(p), out = e.section.left + KERB
      if (h.d < out) kerbs.push(round(e.line.place(h.s, (Math.sign(h.side) || 1) * out).p))
    }
    if (!kerbs.length && clear(p, LEAST)) return p
    // Straight out to the kerb if that is clear; then a thin median close by; then anywhere near.
    return kerbs.sort((a, b) => dist(a, p) - dist(b, p)).find((q) => dist(p, q) <= REACH && free(q, LEAST)) ?? search(p, LEAST, 1.5) ?? search(p, KERB, AROUND)
  }
}
