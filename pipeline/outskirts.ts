// The town past the edge of the riding area: outlines from OpenStreetMap, for the view from far away and nothing else. Nobody rides there.
// Heights are the map's, or its floors, or INFERRED from known buildings, and every one says which. Where the map has no buildings there are none here.
import type { Vec } from '../src/geo/coords.ts'
import { area, dist, Grid, inside, simplify } from '../src/geo/polyline.ts'
import type { HeightHow } from '../src/world/pack.ts'
import { closeRings, giveHeights, type Known, REACH, STOREY } from './baku.ts'
import { cm, count, type Osm, type Report } from './frame.ts'

/** `outskirts.json` of a pack, which the game never fetches: what `overview.ts` draws beyond the riding area. */
export interface Outskirts { taken: string; buildings: { id: number; ring: Vec[]; h: number; how: HeightHow }[] }

/** A closed outline with fewer corners, counter-clockwise. It is thinned in two halves, so that no corner is where it happens to begin. */
export function plainRing(ring: Vec[], tol: number, most = 200): Vec[] {
  let out = ring, t = tol
  do {
    let far = 0; ring.forEach((p, i) => { if (Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) > Math.hypot(ring[far][0] - ring[0][0], ring[far][1] - ring[0][1])) far = i })
    out = [...simplify(ring.slice(0, far + 1), t).slice(0, -1), ...simplify([...ring.slice(far), ring[0]], t).slice(0, -1)]; t *= 1.6
  } while (out.length > most)
  return out.length < 3 ? ring.slice(0, most) : area(out) > 0 ? out : out.reverse()
}

/** What all of them together may cost, whichever way one looks (docs/frq/frq-64-the-city-beyond-the-boxes.md). A house with four corners makes ten. */
export const TRIANGLES = 60_000
/** Two for each wall, and the roof. */
export const trianglesOf = (ring: Vec[]) => 3 * ring.length - 2
/** Smallest outline worth a block, square metres, and how many buildings of a kind and size must be known before others are given their height. */
const LEAST = 20, ENOUGH = 5
/** Metres: buildings at the edge of the riding area are about this far from an eye inside it. */
const EYE = 300
const metres = (v?: string) => { const x = parseFloat(v ?? ''); return Number.isFinite(x) && x > 0 ? x : null }
const middle = (l: number[]) => l.slice().sort((a, b) => a - b)[l.length >> 1]
const centre = (r: Vec[]): Vec => r.reduce((a, q): Vec => [a[0] + q[0] / r.length, a[1] + q[1] / r.length], [0, 0] as Vec)

/** `pack`: the buildings the riding area has already, whose heights serve as examples. `edge`: metres from a place to the riding area, 0 inside it. `within`: is it on the ground seen from afar? */
export function outskirts(osm: Osm[], pt: (lonLat: number[]) => Vec, pack: { ring: Vec[]; h: number; how?: HeightHow }[], edge: (p: Vec) => number, within: (p: Vec) => boolean, most = TRIANGLES): { buildings: Outskirts['buildings']; report: Report } {
  const left = { 'only a roof, or under the ground': 0, 'no closed outline': 0, 'in the riding area': 0, 'smaller than 20 square metres': 0, 'past the far ground': 0 }
  const line = (g: { lat: number; lon: number }[]) => g.filter((q) => q !== null).map((q) => pt([q.lon, q.lat]))
  const own = new Grid<Vec[]>(25), first = new Map(pack.map((b) => [b.ring[0].join(), b]))
  for (const { ring } of pack) { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); own.add(ring, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
  // ---------- Every outline, the riding area's too: those with a height are examples for the others
  interface One extends Known { kind: string; way: number }
  const all: One[] = [], examples = new Map<string, number[]>(), sized = (size: number) => Math.round(Math.log2(size)), teach = (key: string, h: number) => { const l = examples.get(key); if (l) l.push(h); else examples.set(key, [h]) }
  const learn = (kind: string, size: number, h: number) => { teach(`${kind} ${sized(size)}`, h); teach(`${sized(size)}`, h) }
  for (const o of osm.filter((x) => x.tags?.building && x.tags.building !== 'no').sort((a, b) => a.id - b.id || (a.type < b.type ? -1 : 1))) {
    const t = o.tags!
    if (['roof', 'carport'].includes(t.building) || t.location === 'underground') { left['only a roof, or under the ground']++; continue }
    const { rings, open } = closeRings(o.type === 'way' ? [line(o.geometry ?? [])] : (o.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => line(m.geometry!)))
    left['no closed outline'] += open
    rings.forEach((ring, i) => {
      const size = Math.abs(area(ring)), p = centre(ring), here = first.get(ring[0].join()), h = metres(t.height), floors = metres(t['building:levels'])
      // What was measured or counted for the riding area is known; what was inferred there teaches nothing.
      if (here) { if (here.how !== 'inferred' && here.how !== 'unknown') learn(t.building, size, here.h); left['in the riding area']++; return }
      if (edge(ring[0]) === 0 || edge(p) === 0 || [...own.around(p, 0)].some((r) => inside(p, r))) { left['in the riding area']++; return }
      if (size < LEAST) { left['smaller than 20 square metres']++; return }
      if (!within(p)) { left['past the far ground']++; return }
      if (h || floors) learn(t.building, size, h ?? floors! * STOREY)
      all.push({ id: `${o.type[0]}${o.id}${i ? `.${i}` : ''}`, way: o.id, kind: t.building, p, size, ring, holes: [], h: h ? cm(h) : floors ? cm(floors * STOREY) : 0, how: h ? 'mapped' : floors ? 'floors' : 'unknown' })
    })
  }
  // ---------- Heights: as in the riding area, from known neighbours of a like size; failing that, from known buildings of the same kind and size in the city
  const told = new Grid<One>(60); for (const b of all) if (b.how !== 'unknown') told.add(b, b.p[0], b.p[1])
  const asked = all.filter((b) => b.how !== 'unknown' || told.around(b.p, REACH).size > 0); if (asked.length) giveHeights(asked)
  const from = { neighbours: all.filter((b) => b.how === 'inferred').length, 'known buildings of the same kind and size': 0 }
  const usual = new Map([...examples].map(([key, l]) => [key, l.length >= ENOUGH ? cm(middle(l)) : null])), every = cm(middle([...examples.values()].flat()) ?? STOREY)
  for (const b of all) if (b.how === 'unknown') {
    const h = b.kind === 'yes' ? null : usual.get(`${b.kind} ${sized(b.size)}`)
    if (h) { b.h = h; b.how = 'inferred'; from['known buildings of the same kind and size']++ } else b.h = usual.get(`${sized(b.size)}`) ?? every // only the size to go by: drawn, and still marked as not known
  }
  // ---------- What is large enough to see from inside, until the triangles are used up. The rest is counted, not hidden
  const show = all.map((b) => { const away = edge(b.p); return { b, ring: plainRing(b.ring, 1 + away / 400, 24), seen: (b.h * Math.sqrt(b.size)) / (away + EYE) ** 2 } }).sort((x, y) => y.seen - x.seen || (x.b.id < y.b.id ? -1 : 1)), kept: typeof show = []
  let used = 0
  for (const s of show) { if (used + trianglesOf(s.ring) > most) break; used += trianglesOf(s.ring); kept.push(s) }
  const round = (v: number) => Math.round(v * 4) / 4, square = (p: Vec) => Math.floor(p[0] / 512) * 1000 + Math.floor(p[1] / 512)
  const say = (list: One[]) => count(list, (b) => b.how)
  const buildings = kept.sort((x, y) => square(x.b.p) - square(y.b.p) || (x.b.id < y.b.id ? -1 : 1)).map(({ b, ring }) => ({ id: b.way, ring: ring.map(([x, y]): Vec => [round(x), round(y)]), h: b.h, how: b.how }))
  return { buildings, report: { 'on the map': all.length, 'drawn from afar': kept.length, 'too small and too far to be drawn': all.length - kept.length, 'heights of all': say(all), 'heights of those drawn': say(kept.map((s) => s.b)), 'inferred from': from, 'farthest drawn, metres past the edge': Math.round(kept.reduce((m, s) => Math.max(m, edge(s.b.p)), 0)), 'left out': left } as unknown as Report }
}
/** Metres from a place to the nearest of some boxes. */
export const toBoxes = (boxes: readonly (readonly number[])[]) => (p: Vec) => Math.min(...boxes.map(([w, s, e, n]) => dist(p, [Math.min(e, Math.max(w, p[0])), Math.min(n, Math.max(s, p[1]))])))
