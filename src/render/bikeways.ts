// What Baku's bikeways carry, where a dated photo shows it: green paint, a hatched buffer and rubber blocks. The rest have only what cycleMarks stands for: edge lines, bicycles and arrows.
// JUDGED BY EYE from the photos: the width between the edge lines (the map gives none), the shades, the size of the bars and blocks and how far apart they are. The buffer in the photo is about a metre wide; here there is room for less.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Edge } from '../world/graph.ts'
import { Shell, type P3 } from './shell.ts'
import { shareOf } from '../world/masonry.ts'

/** Metres from the middle: the edge lines, the end of the asphalt, and the outer line of a buffer. */
export const TRACK_LINE = 1.2, TRACK_EDGE = 1.4, BUFFER = 1.8
interface Seen { what: 'green' | 'buffer'; from: Vec; to: Vec; /** Which hand of the way from `from` to `to` the cars are on. */ cars?: 'left' | 'right'; photo: string; date: string }
/** Wikimedia Commons. The ends are where the photo stops showing it, so more may be there. */
export const SEEN: Seen[] = [
  // Azərbaycan Avenue by house no. 13, seen from the north-west: green up to and over the side street, bars and blocks before it and beyond.
  { what: 'green', from: [-736.3, 294], to: [-726.5, 266], photo: 'Hacı Mustafa Rəsulovun mülkü (2026).jpg', date: '2026-06-06' },
  { what: 'buffer', from: [-738, 298.5], to: [-732, 283], cars: 'right', photo: 'Hacı Mustafa Rəsulovun mülkü (2026).jpg', date: '2026-06-06' },
  { what: 'buffer', from: [-728, 270], to: [-713, 225], cars: 'right', photo: 'Hacı Mustafa Rəsulovun mülkü (2026).jpg', date: '2026-06-06' },
  // Əziz Əliyev Street where it meets the end of the Old City wall, seen from the east. Green again further on, at a place the photo does not fix, so not drawn.
  { what: 'green', from: [-441, -9], to: [-457, -14.6], photo: 'Əziz Əliyev küçəsinin İçərişəhər qala divarlarına döndüyü hissə.jpg', date: '2025-03-14' },
]
export interface Mark { what: Seen['what']; s0: number; s1: number; side: 1 | -1 }
/** Bikeways that carry marks: their own lines on the map, in a city whose photos show them. */
export const marked = (city: City, e: Edge) => !!city.settings.cycleMarks && e.src.kind === 'path' && e.src.cls === 'cycleway'
const known = new WeakMap<City, Map<number, Mark[]>>()
/** What the photos show on each bikeway, by its number. */
export function marksOf(city: City): Map<number, Mark[]> {
  let out = known.get(city); if (out) return out
  known.set(city, (out = new Map()))
  if (!city.settings.cycleMarks) return out
  for (const { what, from, to, cars } of SEEN) for (const e of city.graph.around(from, 80)) {
    const at = marked(city, e) && shareOf(e.line, from, to); if (!at) continue
    const [s0, s1] = at[0] < at[1] ? at : [at[1], at[0]]; out.set(e.id, [...(out.get(e.id) ?? []), { what, s0, s1, side: (cars === 'left') === at[0] < at[1] ? 1 : -1 }])
  }
  return out
}
const LONG = 1, WIDE = 0.34, HIGH = 0.13, APART = 3.2, ink = new THREE.Color()
/** The blocks in the buffers: black with white ends and middle, rounded a little. One mesh, or none. */
export function rubber(city: City): THREE.Mesh | null {
  let s: Shell | null = null
  for (const [id, marks] of marksOf(city)) for (const m of marks) if (m.what === 'buffer') for (let at = m.s0 + 1.5; at < m.s1 - 1; at += APART) {
    const { line } = city.graph.edges[id], off = (m.side * (TRACK_LINE + BUFFER)) / 2, N = 5; s ??= new Shell()
    const cut = (k: number): P3[] => { const u = k / N, h = HIGH * (k === 0 || k === N ? 0.35 : 1); return ([[-0.5, 0], [-0.36, h], [0.36, h], [0.5, 0]] as const).map(([w, z]) => { const p = line.place(at + (u - 0.5) * LONG, off + w * WIDE).p; return [p[0], p[1], city.ground.on(id, line.nearest(p).p) + z + 0.005] }) }
    for (let k = 0; k < N; k++) { const a = cut(k), b = cut(k + 1); ink.set(k % 2 ? '#e4e2da' : '#26272a'); for (let i = 0; i < 3; i++) s.quad(a[i], a[i + 1], b[i + 1], b[i], ink) }
    for (const [c, turn] of [[cut(0), 0], [cut(N), 1]] as const) if (turn) s.quad(c[0], c[1], c[2], c[3], ink.set('#26272a')); else s.quad(c[3], c[2], c[1], c[0], ink.set('#26272a'))
  }
  return s && s.mesh('Bikeway blocks')
}
