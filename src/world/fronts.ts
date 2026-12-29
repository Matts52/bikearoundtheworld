// Which wall of which building a shop looks out of, and where its name goes. The names and points are OpenStreetMap's, the walls the city's (2010); joining them is INFERRED.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, area, boxOf, clamp, Grid, inside, Line } from '../geo/polyline.ts'
import type { City } from './city.ts'
import type { LaneGraph } from './graph.ts'
import type { Ground } from './ground.ts'
import type { PackStreets, PackTile } from './pack.ts'
import type { Place } from './places.ts'

/** A building's outline, always counter-clockwise, so a wall from one corner to the next has the outside on its right. */
export const outline = (ring: Vec[]) => (area(ring) > 0 ? ring : ring.slice().reverse())
export const wallKey = (building: number, wall: number) => `${building}:${wall}`
/** Metres of a ground floor with shops in it: what a city's mostly have, the least and the most taken for true, and a floor over it. ASSUMED, from photos of each city's streets and general knowledge: no source here gives a storey's height. */
const SHOPS: Record<string, { usual: number; least: number; most: number; over: number }> = {
  'new-york': { usual: 4.3, least: 3.8, most: 4.8, over: 3.15 }, saskatoon: { usual: 3.8, least: 3.5, most: 4.2, over: 3.2 }, baku: { usual: 3.8, least: 3.5, most: 4.6, over: 3.2 },
}
const USUAL = { usual: 3.8, least: 3.5, most: 4.4, over: 3.1 }
/** How high the ground floor of a building is where it has a shop. The pack's own number goes first, as its signs hang by it. Else INFERRED: what the floors on record leave of the measured height. */
export function shopFloor(city: string, b: Pick<PackTile['buildings'][number], 'h' | 'facts' | 'shop'>): number {
  if (b.shop) return b.shop
  return Math.round(from(city, b) * 10) / 10
}
function from(city: string, b: Pick<PackTile['buildings'][number], 'h' | 'facts'>): number {
  const { usual, least, most, over } = SHOPS[city] ?? USUAL, n = b.facts?.floors ?? 0, storey = b.h / (n || 1)
  // Without a count that can be true, no floor may be left too low to stand in.
  if (!n || storey < 2.3 || storey > 6.5) return b.h > usual + 2.6 ? usual : b.h > 5.7 ? b.h - 2.6 : Math.min(b.h, usual)
  return n === 1 ? Math.min(b.h, most) : Math.min(most, Math.max(Math.min(least, storey * 1.15), b.h - (n - 1) * over))
}
/** The band over a shop that is left for its name, of a ground floor so high. */
export const band = (room: number) => Math.min(1.05, room * 0.3)
/** One level of a wall's ground floor, from s0 to s1 along it: the ground at its foot, low and high, and where the next floor begins. */
export interface Stand { s0: number; s1: number; foot: number; ground: number; floor: number }
/** Metres of slope that one level takes up, and the least width of a level: a shop. */
const RISE = 0.45, SHOP = 3.4
/** The levels of a wall's ground floor, `tall` metres high. On flat ground there is one. A long front on a slope steps down with the street, as rows of shops do. */
export function standsOf(ground: Ground, a: Vec, c: Vec, top: number, tall: number): Stand[] {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), at = (s: number) => ground.height(a[0] + ((c[0] - a[0]) * s) / (L || 1), a[1] + ((c[1] - a[1]) * s) / (L || 1)), za = at(0), zc = at(L), n = Math.max(1, Math.min(Math.ceil(Math.abs(za - zc) / RISE - 0.35), Math.floor(L / SHOP)))
  return Array.from({ length: n }, (_, i) => { const s0 = (L * i) / n, s1 = (L * (i + 1)) / n, p = i ? at(s0) : za, q = i < n - 1 ? at(s1) : zc, high = Math.max(p, q); return { s0, s1, foot: Math.min(p, q), ground: high, floor: Math.min(top - 0.3, high + tall) } })
}
export function roofOf(ground: Ground, ring: Vec[], h: number) {
  let low = Infinity, high = -Infinity, mean = 0
  for (const p of ring) { const z = ground.height(p[0], p[1]); low = Math.min(low, z); high = Math.max(high, z); mean += z / ring.length }
  return { low, top: Math.max(mean + h, high + 2.2) }
}
/** Streets and squares for walking, to ask which walls look onto them. */
export type Strolls = Grid<Line>
const strolled = new WeakMap<PackStreets['walks'], Strolls>()
export function strollsOf(walks: PackStreets['walks']): Strolls {
  let g = strolled.get(walks); if (g) return g
  g = new Grid<Line>(25); for (const w of walks) if (w.shape) g.add(new Line(w.pts), ...boxOf(w.pts)); strolled.set(walks, g); return g
}
/** The class of street a wall looks onto, or null for back and side walls. With `strolls`, a street or square for walking counts too, as `pedestrian`, where no other street is nearer: the main shopping street of Baku is one. */
export function facing(graph: LaneGraph, p: Vec, out: number, strolls?: Strolls): string | null {
  let best: string | null = null, near = 24
  for (const e of graph.around(p, 24)) {
    if (e.src.kind !== 'street') continue
    const h = e.line.nearest(p)
    if (h.d < near && Math.abs(angleDiff(Math.atan2(h.p[1] - p[1], h.p[0] - p[0]), out)) < 1.15) { near = h.d; best = e.src.cls }
  }
  if (strolls) for (const l of strolls.around(p, 24)) { const h = l.nearest(p); if (h.d < near && Math.abs(angleDiff(Math.atan2(h.p[1] - p[1], h.p[0] - p[0]), out)) < 1.15) { near = h.d; best = 'pedestrian' } }
  return best
}

export interface Sign { place: Place; wall: string; /** Middle of the board, on the wall. */ p: Vec; heading: number; z: number; width: number; height: number }
const FAR = 44, NARROW = 1.7, WIDE = 4.6, REACH = 9
/** Names for shop fronts. A place gets one only when a wall that looks onto a street is near its point, and there is room for it. */
export function shopSigns(city: string, graph: LaneGraph, ground: Ground, places: Place[], standing: PackTile['buildings'], strolls?: Strolls): { signs: Sign[]; walls: Set<string>; left: { 'no street wall near': number; 'no room': number } } {
  const buildings = new Map(standing.map((b) => [b.id, b])), grid = new Grid<number>(25), left = { 'no street wall near': 0, 'no room': 0 }
  standing.forEach((b) => { const xs = b.ring.map((p) => p[0]), ys = b.ring.map((p) => p[1]); grid.add(b.id, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) })
  const known = new Map<number, { i: number; a: Vec; c: Vec; L: number }[]>()
  const streetWalls = (id: number) => {
    let list = known.get(id)
    if (!list) {
      const b = buildings.get(id)!, ring = outline(b.ring)
      list = b.h > 3.4 ? ring.flatMap((a, i) => { const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); return L >= NARROW + 0.2 && facing(graph, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.PI / 2, strolls) ? [{ i, a, c, L }] : [] }) : []
      known.set(id, list)
    }
    return list
  }
  const on = new Map<string, { a: Vec; c: Vec; L: number; id: number; at: { place: Place; s: number; d: number }[] }>()
  for (const place of places) {
    if (!['food', 'shop', 'service'].includes(place.kind) && place.what !== 'bike shop') continue
    const p = place.p, near = [...grid.near(p[0] - REACH, p[1] - REACH, p[0] + REACH, p[1] + REACH)], home = near.filter((id) => inside(p, buildings.get(id)!.ring))
    let best: { id: number; w: { i: number; a: Vec; c: Vec; L: number }; s: number; d: number } | null = null
    // A point inside a building belongs to that building, however deep. Outside, the nearest front will do.
    for (const id of home.length ? home : near) for (const w of streetWalls(id)) {
      const ux = (w.c[0] - w.a[0]) / w.L, uy = (w.c[1] - w.a[1]) / w.L, s = clamp((p[0] - w.a[0]) * ux + (p[1] - w.a[1]) * uy, 0, w.L), d = Math.hypot(p[0] - w.a[0] - ux * s, p[1] - w.a[1] - uy * s)
      if ((home.length ? d < 40 : d < REACH) && (!best || d - Math.min(w.L, 5) < best.d - Math.min(best.w.L, 5))) best = { id, w, s, d }
    }
    if (!best) { left['no street wall near']++; continue }
    const key = wallKey(best.id, best.w.i), wall = on.get(key) ?? { a: best.w.a, c: best.w.c, L: best.w.L, id: best.id, at: [] }
    wall.at.push({ place, s: best.s, d: best.d }); on.set(key, wall)
  }
  const signs: Sign[] = []
  for (const [wall, { a, c, L, id, at }] of on) {
    // More names than fit: the ones nearest the street are the ones with a front.
    const most = Math.max(1, Math.floor(L / NARROW)), kept = at.sort((x, y) => x.d - y.d || (x.place.id < y.place.id ? -1 : 1)).slice(0, most).sort((x, y) => x.s - y.s || (x.place.id < y.place.id ? -1 : 1))
    left['no room'] += at.length - kept.length
    const width = Math.min(WIDE, L / kept.length - 0.15), half = width / 2 + 0.07, spot = kept.map((k) => clamp(k.s, half, L - half))
    for (let i = 1; i < spot.length; i++) spot[i] = Math.max(spot[i], spot[i - 1] + 2 * half)
    for (let i = spot.length - 1, end = L - half; i >= 0; i--) { spot[i] = Math.min(spot[i], end); end = spot[i] - 2 * half }
    const b = buildings.get(id)!, stands = standsOf(ground, a, c, roofOf(ground, b.ring, b.h).top, shopFloor(city, b))
    const ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L
    // A sign pushed so far along by its neighbours that nobody would look for the shop there is left out.
    kept.forEach(({ place }, i) => {
      // A name hangs in the band over one shop. Where the front steps down the board keeps to its own level, moved or cut to fit.
      const q = stands.find((o) => spot[i] <= o.s1) ?? stands[stands.length - 1], lo = Math.max(q.s0, i ? spot[i - 1] + half : 0), hi = Math.min(q.s1, i < spot.length - 1 ? spot[i + 1] - half : L), wide = stands.length > 1 ? Math.min(width, Math.max(1.1, hi - lo - 0.14)) : width
      if (stands.length > 1 && hi - lo > wide) spot[i] = clamp(spot[i], lo + wide / 2 + 0.07, hi - wide / 2 - 0.07)
      const p: Vec = [a[0] + ux * spot[i], a[1] + uy * spot[i]], strip = band(q.floor - q.ground); if (Math.hypot(p[0] - place.p[0], p[1] - place.p[1]) > FAR) { left['no room']++; return } signs.push({ place, wall, p, heading: Math.atan2(uy, ux) - Math.PI / 2, z: q.floor - 0.24 - strip / 2, width: wide, height: Math.min(0.8, strip - 0.25) })
    })
  }
  return { signs, walls: new Set(on.keys()), left }
}
export interface Wall { a: Vec; b: Vec; top: number }
/** The Wiggle Bike Mural on the map. */
const MURAL = 'n4013664175'
/** The longest wall among these buildings that faces the mural's point from close by. Which wall it is on is INFERRED. */
export function muralWall(city: City, standing: PackTile['buildings']): Wall | null {
  const place = city.streets.places.find((p) => p.id === MURAL)
  if (!place) return null
  let best: Wall | null = null, long = 15
  for (const b of standing) {
    if (Math.hypot(b.ring[0][0] - place.p[0], b.ring[0][1] - place.p[1]) > 160) continue
    const ring = outline(b.ring), { top } = roofOf(city.ground, ring, b.h)
    ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), t = clamp(((place.p[0] - a[0]) * (c[0] - a[0]) + (place.p[1] - a[1]) * (c[1] - a[1])) / (L * L), 0, 1), dx = place.p[0] - a[0] - (c[0] - a[0]) * t, dy = place.p[1] - a[1] - (c[1] - a[1]) * t; if (L > long && Math.hypot(dx, dy) < 25 && dx * (c[1] - a[1]) - dy * (c[0] - a[0]) > 0) { long = L; best = { a, b: c, top } } })
  }
  return best
}

const KINDS: [RegExp, string][] = [[/^(bar|pub|nightclub|liquor|tattoo|casino)/, 'bar'], [/cafe|coffee|bakery|pastry|ice cream|confection|tea|chocolate|florist|bookshop/, 'cafe'], [/fast food/, 'fast'], [/restaurant|food court/, 'food'], [/corner|supermarket|deli|grocer|butcher|seafood|variety|tobacco|convenience|hardware|department/, 'corner'], [/hairdresser|beauty|cosmetic|massage|perfum|nail/, 'beauty'], [/bank|bureau|insurance|estate|hotel|hostel|post office/, 'bank'], [/clothes|jewel|shoe|optician|fashion|furniture|art|gift|boutique|bag|interior|gallery/, 'cloth'], [/laundry|dry clean|phone|electronics|computer|copy|car|fuel|tyres/, 'wash'], [/pharmacy|clinic|dentist|doctor|chemist|hospital|veterinary|social|school/, 'health']]
const kinds = new WeakMap<City, Map<string, string>>()
/** What a place on the map sells, in the map's words: 'restaurant', 'corner shop'. */
export function soldAt(city: City, id: string): string { let m = kinds.get(city); if (!m) kinds.set(city, (m = new Map((city.streets.places ?? []).map((p) => [p.id, p.what])))); return m.get(id) ?? '' }
/** The manner of its front: a bar's, a café's, a bank's. */
export const mannerOf = (what: string) => KINDS.find(([r]) => r.test(what))?.[1] ?? 'other'
