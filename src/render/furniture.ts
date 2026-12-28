// Lamp posts, wires, bins and hydrants on the streets. All INVENTED: no source here records them. What stands in the parks is the map's: see parks.ts. They stand on the sidewalk, never in a lane, and mean nothing for how a street scores.
import type * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { Grid, inside } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { Edge } from '../world/graph.ts'
import type { PackTile } from '../world/pack.ts'
import { pavementOf } from '../world/pavement.ts'
import { stand } from './place.ts'
import type { Item } from './pool.ts'

export interface Furniture { lamps: Item[]; poles: Item[]; bins: Item[]; hydrants: Item[]; /** Ends of each stretch of wire, in the drawing's axes. */ wires: number[] }
type Place = (p: Vec, z: number, heading: number) => THREE.Matrix4

/** Whether a thing may stand here: clear of every lane, path, tree and building. */
function standable(city: City, trees: Grid<Vec>, walls: Grid<Vec[]>, p: Vec, own: Edge | null, gap = 0.35): boolean {
  for (const e of city.graph.around(p, 9)) { if (e.src.kind === 'freeway') continue; const h = e.line.nearest(p); if (h.d < e.section.left + (e === own ? 0.3 : gap)) return false }
  for (const t of trees.around(p, 1.6)) if (Math.hypot(t[0] - p[0], t[1] - p[1]) < 1.6) return false
  for (const ring of walls.around(p, 0)) if (inside(p, ring)) return false
  return true
}
/** What stands on one tile: along the streets whose middle is in it. */
export function furniture(city: City, tile: PackTile, edges: Edge[], place: Place): Furniture {
  const out: Furniture = { lamps: [], poles: [], bins: [], hydrants: [], wires: [] }, trees = new Grid<Vec>(8), walls = new Grid<Vec[]>(30), ground = city.ground, american = city.settings.wires !== false
  for (const t of [...tile.trees, ...(tile.parkTrees ?? [])]) trees.add([t[0], t[1]], t[0], t[1])
  for (const { ring } of tile.buildings) { const x = ring.map((p) => p[0]), y = ring.map((p) => p[1]); walls.add(ring, Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)) }
  // Where there are bridges, nothing stands under one, in the water or on a freeway.
  const water = city.streets.areas.filter((a) => a.kind === 'water')
  const clear = (p: Vec) => !ground.decks.size || (ground.height(p[0], p[1], Infinity) - ground.height(p[0], p[1]) < 0.5 && !water.some((a) => inside(p, a.ring)) && ![...city.graph.around(p, 9)].some((e) => e.src.kind === 'freeway' && e.line.nearest(p).d < e.section.left + 0.35))
  const put = (list: Item[], p: Vec, heading: number, own: Edge | null) => { if (!clear(p) || pavementOf(city).clear(p) !== p || !standable(city, trees, walls, p, own)) return false; list.push({ p, m: place(p, stand(city, p).z, heading).clone() }); return true }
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
    if (busy) for (const s of [s0 + 1, s1 - 1]) { const q = e.line.place(s, kerb(chance() < 0.5 ? 1 : -1, 0.7)); if (chance() < 0.7) put(out.bins, q.p, q.heading, e) }
    if (american && chance() < 0.4) { const q = e.line.place(s0 + chance() * 3, kerb(chance() < 0.5 ? 1 : -1, 0.5)); put(out.hydrants, q.p, q.heading, e) }
  }
  return out
}
