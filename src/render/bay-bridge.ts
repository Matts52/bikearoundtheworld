// The west span of the Bay Bridge, for looking at: no bike may ride it, and most of it lies beyond the map. Its line and the place and height of its first tower are OpenStreetMap's.
// The spans are the published ones, 354, 704 and 354 metres, twice, with an anchorage between. How the parts look is our own simplified model. ASSUMED: the decks stay as high as where the survey leaves them.
import * as THREE from 'three/webgpu'
import { projection, type Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import { hazy } from './towers.ts'
import { box, merge } from './shapes.ts'

const FIRST: [number, number] = [-122.38586, 37.79076], ISLAND: [number, number] = [-122.36729, 37.80807], TOWER = 160, SIDE = 354, MAIN = 704, STEEL = '#8f979b', PALE = '#a5a9a8', ROAD = '#66686b'
/** Way of the upper roadway. */
const UPPER = 8921938
export function bayBridge(city: City): THREE.Mesh | null {
  const own = city.graph.edges.filter((e) => e.src.way === UPPER && city.ground.decks.has(e.id))
  if (!own.length) return null
  const { toLocal } = projection(city.info.origin), a = toLocal(...FIRST), b = toLocal(...ISLAND), L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, along = (p: Vec) => (p[0] - a[0]) * ux + (p[1] - a[1]) * uy
  // From where the freeway in the pack ends.
  const last = own.flatMap((e) => [e.line.pts[0], e.line.pts[e.line.pts.length - 1]].map((p) => ({ s: along(p), z: city.ground.on(e.id, p) }))).sort((x, y) => y.s - x.s)[0], from = last.s, deck = last.z, W = 20
  // x runs along the bridge towards the island, z across it.
  const parts: THREE.BufferGeometry[] = [], bar = (x0: number, y0: number, x1: number, y1: number, z: number, thick: number, colour: string) => { const l = Math.hypot(x1 - x0, y1 - y0); parts.push(box(l, thick, thick, 0, 0, 0, colour).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, z)) }
  if (L > from) { parts.push(box(L - from, 0.8, W, (L + from) / 2, deck - 0.4, 0, ROAD), box(L - from, 0.8, W, (L + from) / 2, deck - 6.9, 0, STEEL)); for (const z of [-W / 2, W / 2]) { parts.push(box(L - from, 0.9, 0.7, (L + from) / 2, deck + 0.5, z, PALE)); let up = true; for (let s = from; s + 9 <= L; s += 9) { bar(s, up ? deck - 6.5 : deck - 0.6, s + 9, up ? deck - 0.6 : deck - 6.5, z, 0.5, STEEL); up = !up } } }
  const tower = (s: number) => {
    for (const z of [-W / 2 - 1.5, W / 2 + 1.5]) parts.push(box(5, TOWER, 4.2, s, TOWER / 2, z, PALE))
    for (const [y, t] of [[TOWER - 4, 5], [118, 3], [92, 3], [deck - 9, 4], [28, 3]] as const) parts.push(box(4, t, W, s, y, 0, PALE))
    for (const [y0, y1] of [[96, 116], [121, TOWER - 7], [31, deck - 11]]) for (const k of [1, -1]) parts.push(box(2.2, Math.hypot(W, y1 - y0), 2.2, 0, 0, 0, PALE).rotateX(k * Math.atan2(W, y1 - y0)).translate(s, (y0 + y1) / 2, 0))
    parts.push(box(16, 12, W + 16, s, 2, 0, '#b9b4a8'))
  }
  /** A cable from one height to another, hanging `sag` below the straight line in the middle, with its ropes. */
  const cable = (s0: number, y0: number, s1: number, y1: number, sag: number) => { const at = (t: number) => y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), n = Math.max(4, Math.round((s1 - s0) / 30)); for (const z of [-W / 2 - 1.5, W / 2 + 1.5]) for (let i = 0; i < n; i++) { const x0 = s0 + ((s1 - s0) * i) / n, x1 = s0 + ((s1 - s0) * (i + 1)) / n; bar(x0, at(i / n), x1, at((i + 1) / n), z, 0.9, PALE); if (i && at(i / n) > deck + 2) parts.push(box(0.25, at(i / n) - deck, 0.25, x0, (at(i / n) + deck) / 2, z, PALE)) } }
  const middle = MAIN + SIDE
  for (const s of [0, MAIN, middle + SIDE, middle + SIDE + MAIN]) tower(s)
  parts.push(box(28, deck + 14, W + 12, middle, (deck + 14) / 2 - 2, 0, '#b9b4a8'))
  cable(-SIDE, deck + 1, 0, TOWER, 22); cable(0, TOWER, MAIN, TOWER, TOWER - deck - 5); cable(MAIN, TOWER, middle, deck + 10, 22); cable(middle, deck + 10, middle + SIDE, TOWER, 22); cable(middle + SIDE, TOWER, middle + SIDE + MAIN, TOWER, TOWER - deck - 5); cable(middle + SIDE + MAIN, TOWER, Math.min(L, 2 * middle + SIDE), deck + 1, 22)
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true }); hazy(material)
  const mesh = new THREE.Mesh(merge(parts), material)
  mesh.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, -uy), new THREE.Vector3(0, 1, 0), new THREE.Vector3(uy, 0, ux)).setPosition(a[0], 0, -a[1])); mesh.matrixAutoUpdate = false; mesh.name = 'Bay Bridge'
  return mesh
}
