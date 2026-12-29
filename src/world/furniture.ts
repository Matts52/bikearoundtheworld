// Lamp posts, wires, bins, hydrants, boxes, sheds and what shops put out on the sidewalk. All INVENTED, by rules for each city: no source here records them. What stands in the parks is the map's: see render/parks.ts. They stand on the sidewalk, never in a lane, and mean nothing for how a street scores.
// This list is the only one: src/render/things.ts draws it and solid.ts stops the bike at it.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, boxOf, Grid, inside } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from './city.ts'
import { mannerOf, soldAt } from './fronts.ts'
import type { Approach, Edge, Junction } from './graph.ts'
import { houseOf, type House } from './house.ts'
import { masonryOf } from './masonry.ts'
import { noLight } from './mouths.ts'
import { type PackTile, tileOf } from './pack.ts'
import { pavementOf } from './pavement.ts'
import { stripAt } from './strips.ts'

/** What instances there are, by the name of their pool in render/things.ts. */
export type Kind = 'lamps' | 'poles' | 'bins' | 'hydrants' | 'mail' | 'racks' | 'news' | 'bags' | 'cans' | 'cabinets' | 'sheds' | 'benches' | 'plants' | 'planters' | 'bushes' | 'crates' | 'fruit' | 'cartons' | 'chalk' | 'cafes'
/** Where one stands: its foot, the way it is turned, how much larger than its model, and its colour. */
export interface Placed { p: Vec; z: number; h: number; size?: number; c?: string }
export type Furniture = Record<Kind, Placed[]> & { /** Ends of each stretch of wire, in the drawing's axes. */ wires: number[] }
const KINDS: Kind[] = ['lamps', 'poles', 'bins', 'hydrants', 'mail', 'racks', 'news', 'bags', 'cans', 'cabinets', 'sheds', 'benches', 'plants', 'planters', 'bushes', 'crates', 'fruit', 'cartons', 'chalk', 'cafes']
const PAINT = ['#b3261e', '#1f4e9c', '#d8a319', '#1c6b43', '#e8e6df', '#26282b'], FRUIT = ['#d9731a', '#b3261e', '#7fa32b', '#d8b01c', '#5d2f4f', '#3f7a2a'], CRATE = ['#2f6b3f', '#22242a', '#2b5c9e', '#a83224', '#8a8f92']

/** Whether a thing may stand here: clear of every lane, path, tree and building. */
function standable(city: City, trees: Grid<Vec>, walls: Grid<Vec[]>, p: Vec, own: Edge | null, gap = 0.35): boolean {
  for (const e of city.graph.around(p, 9)) { if (e.src.kind === 'freeway') continue; const h = e.line.nearest(p); if (h.d < e.section.left + (e === own ? 0.3 : gap)) return false }
  for (const t of trees.around(p, 1.6)) if (Math.hypot(t[0] - p[0], t[1] - p[1]) < 1.6) return false
  for (const ring of walls.around(p, 0)) if (inside(p, ring)) return false
  return true
}
/** A place for something that stands on the sidewalk: clear of the road if there is room, and as high as the slab. On a bridge, given by its street, it stays where it is, on the deck. */
export const stand = (city: City, at: Vec, edge?: number): { p: Vec; z: number } => {
  if (edge !== undefined && city.ground.decks.has(edge)) return { p: at, z: city.ground.on(edge, at) }
  const walk = pavementOf(city), p = walk.clear(at) ?? at
  return { p, z: city.ground.height(...p) + walk.lift(...p) }
}
/** What stands on one tile: along the streets whose middle is in it. Stops for breath after each street. */
export function* furnish(city: City, tile: PackTile, edges: Edge[]): Generator<void, Furniture> {
  const out = { ...Object.fromEntries(KINDS.map((k) => [k, []])), wires: [] } as unknown as Furniture, taken = new Grid<Vec>(4), trees = new Grid<Vec>(8), walls = new Grid<Vec[]>(30), ground = city.ground, american = city.settings.wires !== false
  for (const t of [...tile.trees, ...(tile.parkTrees ?? [])]) trees.add([t[0], t[1]], t[0], t[1])
  for (const { ring } of tile.buildings) { const x = ring.map((p) => p[0]), y = ring.map((p) => p[1]); walls.add(ring, Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)) }
  // Where there are bridges, nothing stands under one, in the water or on a freeway.
  const water = city.streets.areas.filter((a) => a.kind === 'water')
  const clear = (p: Vec) => !ground.decks.size || (ground.height(p[0], p[1], Infinity) - ground.height(p[0], p[1]) < 0.5 && !water.some((a) => inside(p, a.ring)) && !(city.streets.flow && ground.isSea(p[0], p[1])) && ![...city.graph.around(p, 9)].some((e) => e.src.kind === 'freeway' && e.line.nearest(p).d < e.section.left + 0.35))
  /** Stands a thing somewhere if the place is free: `room` metres to whatever stands there already. */
  const put = (list: Placed[], p: Vec, heading: number, own: Edge | null, room = 0.9, o: { c?: string; size?: number } = {}) => {
    if (own && city.settings.flushStrips) { const n = own.line.nearest(p); if (stripAt(city, own, n.side > 0 ? 1 : -1, n.s)) return false }
    if (!clear(p) || pavementOf(city).clear(p) !== p || !standable(city, trees, walls, p, own)) return false
    for (const q of taken.around(p, room)) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < room) return false
    taken.add(p, p[0], p[1]); list.push({ p, z: stand(city, p).z, h: heading, ...(o.size ? { size: o.size } : {}), ...(o.c ? { c: o.c } : {}) }); return true
  }
  for (const e of edges) {
    yield
    if (e.src.kind !== 'street' || e.inner || e.src.cls === 'service' || e.src.bridge || ground.decks.has(e.id)) continue
    const s0 = e.trimA + 5, s1 = e.line.length - e.trimB - 5, chance = rng(hash(`furniture${e.src.way}:${e.id}`)), busy = ['primary', 'secondary', 'tertiary', 'trunk'].includes(e.src.cls)
    if (s1 - s0 < 14 || Math.min(e.section.sidewalkL, e.section.sidewalkR) < 1.5) continue
    const kerb = (side: number, out: number) => (side > 0 ? e.section.left + out : -e.section.right - out)
    // Lamps on both sides in turn, their arms over the street.
    for (let s = s0 + 4, side = chance() < 0.5 ? 1 : -1; s < s1; s += busy ? 24 : 31, side = -side) { const q = e.line.place(s, kerb(side, 0.62)); put(out.lamps, q.p, q.heading + (side > 0 ? -Math.PI / 2 : Math.PI / 2), e) }
    // About half of the smaller streets still have their wires overhead, and hydrants stand here and there: both only where the city has them.
    if (american && !city.settings.walkUps && !busy && hash(`wires${e.src.name}`) % 100 < 50) {
      const side = hash(`side${e.src.name}`) % 2 ? 1 : -1, n = Math.max(1, Math.round((s1 - s0) / 33))
      let last: [Vec, number, number] | null = null
      for (let i = 0; i <= n; i++) {
        const q = e.line.place(s0 + ((s1 - s0) * i) / n, kerb(side, 0.8)), { z } = stand(city, q.p)
        if (!put(out.poles, q.p, q.heading, e)) continue
        if (last && Math.hypot(q.p[0] - last[0][0], q.p[1] - last[0][1]) < 75) for (const w of [-0.95, 0, 0.95]) for (let k = 0; k < 6; k++) for (const t of [k / 6, (k + 1) / 6]) {
          const mix = (a: number, b: number) => a + (b - a) * t, x = mix(last[0][0] - Math.sin(last[2]) * -w, q.p[0] - Math.sin(q.heading) * -w), y = mix(last[0][1] + Math.cos(last[2]) * -w, q.p[1] + Math.cos(q.heading) * -w)
          out.wires.push(x, mix(last[1], z) + 8.94 - 4 * 0.55 * t * (1 - t), -y)
        }
        last = [q.p, z, q.heading]
      }
    }
    const ny = city.info.id === 'new-york'
    if (busy) for (const s of [s0 + 1, s1 - 1]) { const q = e.line.place(s, kerb(chance() < 0.5 ? 1 : -1, 0.7)); if (chance() < 0.7) put(out.bins, q.p, q.heading, e) }
    if (american && chance() < 0.4) { const q = e.line.place(s0 + chance() * 3, kerb(chance() < 0.5 ? 1 : -1, 0.5)); put(out.hydrants, q.p, q.heading + Math.PI / 2, e) }
    // From here on, what only some streets have. Fronts look at the houses or at the street.
    const spot = (from = 6): [number, 1 | -1] => [s0 + from + chance() * Math.max(0, s1 - s0 - 2 * from), chance() < 0.5 ? 1 : -1], inward = (side: number, h: number) => h + (side > 0 ? Math.PI / 2 : -Math.PI / 2), beside = (s: number, side: 1 | -1, off: number) => e.line.place(s, kerb(side, off))
    // A shed over the sidewalk, in New York, where a front is being mended: first, so that nothing else stands in it.
    if (ny && s1 - s0 > 34 && chance() < 0.1) {
      const [s, side] = spot(10), n = 5 + Math.floor(chance() * 6), wide = side > 0 ? e.section.sidewalkL : e.section.sidewalkR, bays: Placed[] = []
      if (wide >= 2.9) for (let i = 0; i < n; i++) { const at = s + i * 2.4; if (at > s1 - 4) break; const q = beside(at, side, 0.45), inner = beside(at, side, 3); if (![q.p, inner.p].every((p) => clear(p) && standable(city, trees, walls, p, e, 0.2) && ![...taken.around(p, 1.6)].some((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) < 1.6))) break; bays.push({ p: q.p, z: stand(city, q.p).z, h: side > 0 ? q.heading : q.heading + Math.PI }) }
      if (bays.length > 2) { out.sheds.push(...bays); for (const b of bays) taken.add(b.p, b.p[0], b.p[1]) }
    }
    if (busy || ny) {
      if (american && chance() < 0.3) { const [s, side] = spot(3), q = beside(s, side, 0.62); put(out.mail, q.p, inward(side, q.heading) + Math.PI, e, 1.2) }
      if (american && busy && chance() < 0.4) { const [s, side] = spot(4), n = 1 + Math.floor(chance() * 4); for (let i = 0; i < n; i++) { const q = beside(s + i * 0.52, side, 0.55); put(out.news, q.p, inward(side, q.heading), e, 0.5, { c: PAINT[Math.floor(chance() * PAINT.length)] }) } }
      for (let s = s0 + 8 + chance() * 14; s < s1 - 6; s += 18 + chance() * 34) { const side = chance() < 0.5 ? 1 : -1, n = 1 + Math.floor(chance() * 3); for (let i = 0; i < n; i++) { const q = beside(s + i * 1.05, side, 0.6); put(out.racks, q.p, q.heading, e, 0.95) } }
      if (busy && chance() < 0.22) { const [s, side] = spot(8), q = beside(s, side, 0.75); put(out.benches, q.p, inward(side, q.heading), e, 1.6) }
    }
    // Rubbish waits at the kerb in New York, in black bags and some cartons.
    if (ny) for (let s = s0 + 5 + chance() * 20; s < s1 - 4; s += 16 + chance() * 46) {
      const side = chance() < 0.5 ? 1 : -1, n = 2 + Math.floor(chance() * 5); for (let i = 0; i < n; i++) { const q = beside(s + i * 0.52 + chance() * 0.1, side, 0.42 + chance() * 0.4); put(out.bags, q.p, chance() * 7, e, 0.42, { size: 0.85 + chance() * 0.35 }) }
      if (chance() < 0.5) { const q = beside(s - 0.6, side, 0.55); put(out.cartons, q.p, q.heading + chance(), e, 0.5, { size: 1 + chance() * 0.4 }) } if (!busy && chance() < 0.5) { const q = beside(s + n * 0.55 + 0.4, side, 0.6); put(out.cans, q.p, chance() * 7, e, 0.5) }
    }
    if (american && e.trimA + e.trimB > 8 && busy && chance() < 0.3) { const q = beside(s0 + 2, 1, 0.75); put(out.cabinets, q.p, inward(1, q.heading), e, 1.1) }
  }
  // What shops put out before their fronts, by what the map says they sell.
  for (const s of tile.signs ?? []) {
    const chance = rng(hash(`front${s.id}`)), what = soldAt(city, s.id), kind = mannerOf(what), n: Vec = [Math.cos(s.heading), Math.sin(s.heading)], at = (along: number, off: number): Vec => [s.p[0] - n[1] * along + n[0] * off, s.p[1] + n[0] * along + n[1] * off], half = s.width / 2
    if (/grocer|corner|supermarket|deli/.test(what) && chance() < 0.6) for (let i = 0, k = 2 + Math.floor(chance() * 3), from = -half + 0.4; i < k; i++) { const p = at(from + i * 0.56, 0.5), c = CRATE[Math.floor(chance() * CRATE.length)]; for (let up = 0, high = 1 + Math.floor(chance() * 3); up < high; up++) { if (up === 0 ? !put(out.crates, p, s.heading + Math.PI / 2, null, 0.45, { c }) : (out.crates.push({ p, z: stand(city, p).z + up * 0.24, h: s.heading + Math.PI / 2 + (chance() - 0.5) * 0.1, c }), false)) break; if (up === high - 1) out.fruit.push({ p, z: stand(city, p).z + up * 0.24, h: s.heading + Math.PI / 2, c: FRUIT[Math.floor(chance() * FRUIT.length)] }) } }
    if (what === 'florist') for (let i = 0; i < 5; i++) put(out.plants, at(-half + 0.4 + i * 0.7, 0.42 + (i % 2) * 0.4), chance() * 7, null, 0.5, { size: 0.55 + chance() * 0.3 })
    else if (['cafe', 'food', 'bar', 'cloth', 'beauty', 'bank'].includes(kind) && chance() < 0.3) for (const side of [-1, 1]) put(out.plants, at(side * (half - 0.35), 0.4), chance() * 7, null, 0.6, { size: 0.75 + chance() * 0.25 })
    if (['cafe', 'food', 'bar', 'fast'].includes(kind)) {
      if (chance() < 0.28) for (let i = 0, k = 1 + Math.floor(chance() * 2); i < k; i++) put(out.cafes, at((i - (k - 1) / 2) * 2, 0.72), s.heading, null, 1.5)
      else if (chance() < 0.12) for (const side of [-0.7, 0.7]) { const p = at(side, 0.55); if (put(out.planters, p, s.heading + Math.PI / 2, null, 1.2)) for (const k of [-0.32, 0.3]) { const q = at(side + k, 0.55); out.bushes.push({ p: q, z: stand(city, q).z + 0.05, h: chance() * 7 }) } }
      if (chance() < 0.3) put(out.chalk, at((chance() - 0.5) * half, 1.35), s.heading + Math.PI / 2 + (chance() - 0.5) * 0.4, null, 1)
    }
  }
  return out
}

/** The same, all at once. */
export function furniture(city: City, tile: PackTile, edges: Edge[]): Furniture { const work = furnish(city, tile, edges); for (;;) { const s = work.next(); if (s.done) return s.value } }

/** Lengths of the arms that hold traffic lights over a street, metres, and the cities that have them: JUDGED from photos and memory. */
export const ARMS = [4.5, 6.5, 8.5] as const, ARMED = new Set(['new-york', 'saskatoon'])
/** A post of the traffic lights. `far`: the lamps for these riders hang from an arm across the junction; `arm`: this is the post with that arm, by its length in ARMS. */
export interface SignalPost { junction: Junction; approach: Approach; side: 1 | -1; p: Vec; z: number; h: number; path: boolean; far: boolean; arm?: 0 | 1 | 2 }
/** Where the posts of the lights stand at some junctions. WHERE there are signals is the city's record; the posts are INVENTED. */
export function signalPosts(city: City, junctions: Junction[]): SignalPost[] {
  const g = city.graph, out: SignalPost[] = [], arms = ARMED.has(city.info.id)
  /** Beside the street at an approach's own stop line; `side` 1 is on the right of those who come. */
  const beside = (a: Approach, side: number, off = 0.7) => { const e = g.edges[a.edge], d = -a.dir * side; return stand(city, e.line.place(a.dir === 1 ? e.line.length - e.trimB + 0.2 : e.trimA - 0.2, d * ((d > 0 ? e.section.left : e.section.right) + off)).p, e.id) }
  for (const junction of junctions) if (junction.signal) for (const a of junction.approaches) {
    const e = g.edges[a.edge]
    if ((!g.carMay(e, a.dir) && !g.bikeMay(e, a.dir)) || noLight(g, a)) continue // no source has a light for bicycles: BUG-35
    const path = e.src.kind === 'path', off = (b: Approach) => Math.abs(angleDiff(b.heading, a.heading + Math.PI)), far = arms && !path ? junction.approaches.filter((b) => b !== a && off(b) < 0.5 && g.edges[b.edge].src.kind !== 'path').sort((x, y) => off(x) - off(y))[0] : undefined, all = { junction, approach: a, h: a.heading, path, far: !!far }
    for (const side of path ? [1] as const : [1, -1] as const) out.push({ ...all, ...beside(a, side), side })
    // The arm reaches from the far right corner back over the lanes of those who come.
    if (far) { const f = g.edges[far.edge], wide = f.section.left + f.section.right; out.push({ ...all, ...beside(far, -1, 0.9), side: 1, arm: wide < 8.5 ? 0 : wide < 13 ? 1 : 2 }) }
  }
  return out
}

/** What stops a bike: a round post (`v` is 0 and `u` its radius) or a box turned by `h`, half sizes along and across, metres. `z`: the height it stands at. */
export interface Body { x: number; y: number; z: number; u: number; v: number; h: number }
/** Half sizes of each kind, read off the models. ASSUMED to give way: nothing but what lies on or in another thing. Under a shed one rides between its legs. */
const SIZES: Partial<Record<Kind, [number, number]>> = {
  lamps: [0.13, 0], poles: [0.15, 0], bins: [0.31, 0], hydrants: [0.17, 0], mail: [0.31, 0.3], racks: [0.4, 0.05], news: [0.2, 0.23], bags: [0.24, 0], cans: [0.3, 0], cabinets: [0.26, 0.22], benches: [0.3, 0.86], plants: [0.2, 0], planters: [0.62, 0.23], crates: [0.25, 0.2], cartons: [0.2, 0.25], chalk: [0.42, 0.3], cafes: [0.36, 0.82],
}
const LEGS: Vec[] = [[-1.2, 0], [-1.2, 2.6]]
/** All that stands in one tile and does not move. */
export interface Things { furniture: Furniture; posts: SignalPost[]; bodies: Body[] }
type Box = [number, number, number, number]
interface Sorted { edges: Map<string, Edge[]>; /** The ground the streets of a tile take up: a long one reaches far out of it. */ boxes: Map<string, Box>; junctions: Map<string, Junction[]>; /** Buildings that are drawn as sights, without steps. */ sights: Set<number>; made: WeakMap<PackTile, Map<string, Things>> }
const known = new WeakMap<City, Sorted>()
function sorted(city: City): Sorted {
  let s = known.get(city); if (s) return s
  const size = city.info.tiles.size, put = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }
  known.set(city, (s = { edges: new Map(), boxes: new Map(), junctions: new Map(), sights: new Set((city.streets.landmarks ?? []).flatMap((l) => [l.building, ...(l.also ?? []).map((b) => b.building)]).filter((b) => b !== undefined)), made: new WeakMap() }))
  for (const e of city.graph.edges) { const k = tileOf(e.line.place(e.line.length / 2).p, size), b = boxOf(e.src.pts), o = s.boxes.get(k); put(s.edges, k, e); s.boxes.set(k, o ? [Math.min(o[0], b[0]), Math.min(o[1], b[1]), Math.max(o[2], b[2]), Math.max(o[3], b[3])] : b) }
  for (const j of city.graph.junctions) put(s.junctions, tileOf(j.p, size), j)
  return s
}
/** Whether anything that stands in a tile can be near a place: along its streets, or before a building, which can reach `BUILT` metres out of it. */
const BUILT = 160
export function mayReach(city: City, key: string, p: Vec): boolean {
  const size = city.info.tiles.size, i = key.indexOf(','), x = Number(key.slice(0, i)) * size, y = Number(key.slice(i + 1)) * size, b = sorted(city).boxes.get(key), pad = 15
  return (p[0] > x - BUILT && p[0] < x + size + BUILT && p[1] > y - BUILT && p[1] < y + size + BUILT) || (!!b && p[0] > b[0] - pad && p[0] < b[2] + pad && p[1] > b[1] - pad && p[1] < b[3] + pad)
}
/** Whether a post stands in a lane or path, as some by odd junctions do: then it stops nobody, and a way the game rides stays open. */
const inWay = (city: City, p: Vec) => { for (const e of city.graph.around(p, 1)) if (e.src.bikeOk && e.line.nearest(p).d < e.section.left + 0.1) return true; return false }
/** What stands in a tile, worked out once, a little at a time, by whoever asks first: the drawing, long before a rider gets there, or solid.ts. */
export function* thingsIn(city: City, key: string, tile: PackTile): Generator<void, Things> {
  const s = sorted(city), had = s.made.get(tile)?.get(key); if (had) return had
  const furniture = yield* furnish(city, tile, s.edges.get(key) ?? []); yield
  const posts = signalPosts(city, s.junctions.get(key) ?? []), bodies: Body[] = []; yield
  for (const [kind, size] of Object.entries(SIZES)) for (const o of furniture[kind as Kind]) { const k = o.size ?? 1; bodies.push({ x: o.p[0], y: o.p[1], z: o.z, u: size[0] * k, v: size[1] * k, h: o.h }) }
  for (const o of furniture.sheds) for (const [a, b] of LEGS) bodies.push({ x: o.p[0] + Math.cos(o.h) * a - Math.sin(o.h) * b, y: o.p[1] + Math.sin(o.h) * a + Math.cos(o.h) * b, z: o.z, u: 0.08, v: 0, h: 0 })
  for (const o of posts) if (!inWay(city, o.p)) bodies.push({ x: o.p[0], y: o.p[1], z: o.z, u: o.arm === undefined ? 0.1 : 0.17, v: 0, h: 0 })
  const named = new Set((tile.signs ?? []).map((o) => o.wall)), stone = masonryOf(city)
  for (const b of tile.buildings) if (!s.sights.has(b.id) && !stone?.replaces(b.ring)) { const steps = stepsBy.get(b) ?? noteSteps(city, houseOf(city, b, named)); if (steps.length) bodies.push(...steps); else if (b.id % 8) continue; yield }
  const out: Things = { furniture, posts, bodies }, made = s.made.get(tile) ?? new Map<string, Things>(); if (!made.has(key)) made.set(key, out); s.made.set(tile, made); return made.get(key)!
}
const stepsBy = new WeakMap<PackTile['buildings'][number], Body[]>()
/** Keeps the steps of a house that has been worked out, so that it need not be again. Steps that would reach into a lane or path stop nobody: a way the game rides stays open. */
export function noteSteps(city: City, { b, doors }: House): Body[] {
  const out: Body[] = []
  for (const { side: s, s: at, steps } of doors) if (steps) {
    const on = (d: number, o: number): Vec => [s.p[0] + s.u[0] * d + s.n[0] * o, s.p[1] + s.u[1] * d + s.n[1] * o], { half, out: far } = steps
    if ([-half, half].some((d) => { const p = on(at + d, far); for (const e of city.graph.around(p, 1)) if (e.line.nearest(p).d < e.section.left + 0.4) return true; return false })) continue
    const [x, y] = on(at, far / 2); out.push({ x, y, z: s.ground, u: half, v: far / 2, h: Math.atan2(s.u[1], s.u[0]) })
  }
  stepsBy.set(b, out); return out
}
