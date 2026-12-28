// Lamp posts, wires, bins, hydrants, boxes, sheds and what shops put out on the sidewalk. All INVENTED, by rules for each city: no source here records them. What stands in the parks is the map's: see parks.ts. They stand on the sidewalk, never in a lane, and mean nothing for how a street scores.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { Grid, inside } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { Edge } from '../world/graph.ts'
import type { PackTile } from '../world/pack.ts'
import { pavementOf } from '../world/pavement.ts'
import { mannerOf, soldAt } from './names.ts'
import { stand } from './place.ts'
import type { Item } from './pool.ts'

/** What instances there are, by the name of their pool in things.ts. */
export type Kind = 'lamps' | 'poles' | 'bins' | 'hydrants' | 'mail' | 'racks' | 'news' | 'bags' | 'cans' | 'cabinets' | 'sheds' | 'benches' | 'plants' | 'planters' | 'bushes' | 'crates' | 'fruit' | 'cartons' | 'chalk' | 'cafes'
export type Furniture = Record<Kind, Item[]> & { /** Ends of each stretch of wire, in the drawing's axes. */ wires: number[] }
const KINDS: Kind[] = ['lamps', 'poles', 'bins', 'hydrants', 'mail', 'racks', 'news', 'bags', 'cans', 'cabinets', 'sheds', 'benches', 'plants', 'planters', 'bushes', 'crates', 'fruit', 'cartons', 'chalk', 'cafes']
type Place = (p: Vec, z: number, heading: number) => THREE.Matrix4
const PAINT = ['#b3261e', '#1f4e9c', '#d8a319', '#1c6b43', '#e8e6df', '#26282b'], FRUIT = ['#d9731a', '#b3261e', '#7fa32b', '#d8b01c', '#5d2f4f', '#3f7a2a'], CRATE = ['#2f6b3f', '#22242a', '#2b5c9e', '#a83224', '#8a8f92']

/** Whether a thing may stand here: clear of every lane, path, tree and building. */
function standable(city: City, trees: Grid<Vec>, walls: Grid<Vec[]>, p: Vec, own: Edge | null, gap = 0.35): boolean {
  for (const e of city.graph.around(p, 9)) { if (e.src.kind === 'freeway') continue; const h = e.line.nearest(p); if (h.d < e.section.left + (e === own ? 0.3 : gap)) return false }
  for (const t of trees.around(p, 1.6)) if (Math.hypot(t[0] - p[0], t[1] - p[1]) < 1.6) return false
  for (const ring of walls.around(p, 0)) if (inside(p, ring)) return false
  return true
}
const S = new THREE.Vector3()
/** What stands on one tile: along the streets whose middle is in it. */
export function furniture(city: City, tile: PackTile, edges: Edge[], place: Place): Furniture {
  const out = { ...Object.fromEntries(KINDS.map((k) => [k, []])), wires: [] } as unknown as Furniture, taken = new Grid<Vec>(4), trees = new Grid<Vec>(8), walls = new Grid<Vec[]>(30), ground = city.ground, american = city.settings.wires !== false
  for (const t of [...tile.trees, ...(tile.parkTrees ?? [])]) trees.add([t[0], t[1]], t[0], t[1])
  for (const { ring } of tile.buildings) { const x = ring.map((p) => p[0]), y = ring.map((p) => p[1]); walls.add(ring, Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)) }
  // Where there are bridges, nothing stands under one, in the water or on a freeway.
  const water = city.streets.areas.filter((a) => a.kind === 'water')
  const clear = (p: Vec) => !ground.decks.size || (ground.height(p[0], p[1], Infinity) - ground.height(p[0], p[1]) < 0.5 && !water.some((a) => inside(p, a.ring)) && ![...city.graph.around(p, 9)].some((e) => e.src.kind === 'freeway' && e.line.nearest(p).d < e.section.left + 0.35))
  /** Stands a thing somewhere if the place is free: `room` metres to whatever stands there already. */
  const put = (list: Item[], p: Vec, heading: number, own: Edge | null, room = 0.9, o: { c?: string; size?: number; up?: number } = {}) => {
    if (!clear(p) || pavementOf(city).clear(p) !== p || !standable(city, trees, walls, p, own)) return false
    for (const q of taken.around(p, room)) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < room) return false
    taken.add(p, p[0], p[1]); const m = place(p, stand(city, p).z + (o.up ?? 0), heading).clone(); if (o.size) m.scale(S.setScalar(o.size)); list.push({ p, m, ...(o.c ? { c: new THREE.Color(o.c) } : {}) }); return true
  }
  for (const e of edges) {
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
      const [s, side] = spot(10), n = 5 + Math.floor(chance() * 6), wide = side > 0 ? e.section.sidewalkL : e.section.sidewalkR, bays: Item[] = []
      if (wide >= 2.9) for (let i = 0; i < n; i++) { const at = s + i * 2.4; if (at > s1 - 4) break; const q = beside(at, side, 0.45), inner = beside(at, side, 3); if (![q.p, inner.p].every((p) => clear(p) && standable(city, trees, walls, p, e, 0.2) && ![...taken.around(p, 1.6)].some((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) < 1.6))) break; bays.push({ p: q.p, m: place(q.p, stand(city, q.p).z, side > 0 ? q.heading : q.heading + Math.PI).clone() }) }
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
    if (/grocer|corner|supermarket|deli/.test(what) && chance() < 0.6) for (let i = 0, k = 2 + Math.floor(chance() * 3), from = -half + 0.4; i < k; i++) { const p = at(from + i * 0.56, 0.5), c = CRATE[Math.floor(chance() * CRATE.length)]; for (let up = 0, high = 1 + Math.floor(chance() * 3); up < high; up++) { if (up === 0 ? !put(out.crates, p, s.heading + Math.PI / 2, null, 0.45, { c }) : (out.crates.push({ p, m: place(p, stand(city, p).z + up * 0.24, s.heading + Math.PI / 2 + (chance() - 0.5) * 0.1).clone(), c: new THREE.Color(c) }), false)) break; if (up === high - 1) out.fruit.push({ p, m: place(p, stand(city, p).z + up * 0.24, s.heading + Math.PI / 2).clone(), c: new THREE.Color(FRUIT[Math.floor(chance() * FRUIT.length)]) }) } }
    if (what === 'florist') for (let i = 0; i < 5; i++) put(out.plants, at(-half + 0.4 + i * 0.7, 0.42 + (i % 2) * 0.4), chance() * 7, null, 0.5, { size: 0.55 + chance() * 0.3 })
    else if (['cafe', 'food', 'bar', 'cloth', 'beauty', 'bank'].includes(kind) && chance() < 0.3) for (const side of [-1, 1]) put(out.plants, at(side * (half - 0.35), 0.4), chance() * 7, null, 0.6, { size: 0.75 + chance() * 0.25 })
    if (['cafe', 'food', 'bar', 'fast'].includes(kind)) {
      if (chance() < 0.28) for (let i = 0, k = 1 + Math.floor(chance() * 2); i < k; i++) put(out.cafes, at((i - (k - 1) / 2) * 2, 0.72), s.heading, null, 1.5)
      else if (chance() < 0.12) for (const side of [-0.7, 0.7]) { const p = at(side, 0.55); if (put(out.planters, p, s.heading + Math.PI / 2, null, 1.2)) for (const k of [-0.32, 0.3]) { const q = at(side + k, 0.55); out.bushes.push({ p: q, m: place(q, stand(city, q).z + 0.05, chance() * 7).clone() }) } }
      if (chance() < 0.3) put(out.chalk, at((chance() - 0.5) * half, 1.35), s.heading + Math.PI / 2 + (chance() - 0.5) * 0.4, null, 1)
    }
  }
  return out
}
