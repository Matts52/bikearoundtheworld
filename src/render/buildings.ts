// Buildings, tile by tile. Footprints and roof heights are the city's (2010), or downtown the map's and a laser survey's (2023), or the map's in Baku. What their fronts look like is chosen from a style sheet (world/house-style.ts) and worked out in world/house.ts: INVENTED, but for what records say of a house.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import { muralWall, type Wall } from '../world/fronts.ts'
import { noteSteps } from '../world/furniture.ts'
import type { PackTile } from '../world/pack.ts'
import { Solids, solidMaterial, wallMaterial, Walls } from './facade.ts'
import { type Plan, planOf, shape, trimmings } from './facade-plan.ts'
import { wallsOf } from './bounce.ts'
import { once } from './firsts.ts'
import { paintMural } from './mural.ts'

/** `walls` have windows and doors cut into them by the shader, `solid` is all else. */
export interface Looks { walls: THREE.Material; solid: THREE.Material }
export const materials = (): Looks => ({ walls: wallMaterial(), solid: solidMaterial() })
const still = (geo: THREE.BufferGeometry, look: THREE.Material, name: string) => { const m = new THREE.Mesh(once(geo), look); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = name; return m }
const signed = (tile: PackTile) => new Set((tile.signs ?? []).map((s) => s.wall))

/** The buildings of one tile, a few at a time: the caller decides how long to go on before drawing the next frame. Walls with a named shop always get a shop front. `skip` are buildings drawn elsewhere, as landmarks. `told` is handed the walls that sunlight comes back from. */
export function* raise(city: City, tile: PackTile, looks: Looks, anisotropy: number, skip: Set<number>, told?: (walls: Float32Array) => void): Generator<void, THREE.Mesh[]> {
  const out: THREE.Mesh[] = [], walls = new Walls(), solid = new Solids(), named = signed(tile), painted = muralWall(city, tile.buildings), bright: number[] = []
  for (const b of tile.buildings) { if (skip.has(b.id)) continue; const plan = planOf(city, b, named); noteSteps(city, plan); shape(city, plan, { walls, solid }); if (told) wallsOf(plan, bright); yield }
  told?.(Float32Array.from(bright))
  if (walls.count) out.push(still(walls.geometry(), looks.walls, 'walls')); yield
  if (solid.count) out.push(still(solid.geometry(), looks.solid, 'roofs and cornices')); yield
  if (painted) out.push(muralMesh(city, painted, anisotropy))
  return out
}

/** Metres: how near a patch of houses gets its small parts, how far it keeps them, and how wide a patch is. */
const NEAR = 170, KEEP = 220, PATCH = 64
interface Patch { x: number; y: number; r: number; list: PackTile['buildings']; named: Set<string>; mesh: THREE.Mesh | null; work: Generator<void, THREE.Mesh | null> | null; done: boolean }
/** Sills, brackets, steps, fire escapes and awnings, for the houses round the eye only: over the whole of what is open they would be hundreds of megabytes. */
export class Trimmings {
  readonly group = new THREE.Group()
  private patches = new Map<string, Patch[]>()
  private city: City
  private look: THREE.Material
  constructor(city: City, look: THREE.Material) { this.city = city; this.look = look; this.group.matrixAutoUpdate = false }
  open(key: string, tile: PackTile, skip: Set<number>) {
    this.close(key)
    const by = new Map<string, PackTile['buildings']>(), named = signed(tile)
    for (const b of tile.buildings) { if (skip.has(b.id) || b.lift) continue; const k = `${Math.floor(b.ring[0][0] / PATCH)},${Math.floor(b.ring[0][1] / PATCH)}`, l = by.get(k); if (l) l.push(b); else by.set(k, [b]) }
    this.patches.set(key, [...by.values()].map((list) => { const xs = list.flatMap((b) => b.ring.map((p) => p[0])), ys = list.flatMap((b) => b.ring.map((p) => p[1])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2, list, named, mesh: null, work: null, done: false } }))
  }
  close(key: string) { for (const p of this.patches.get(key) ?? []) this.drop(p); this.patches.delete(key) }
  private drop(p: Patch) { if (p.mesh) { this.group.remove(p.mesh); p.mesh.geometry.dispose() } p.mesh = null; p.work = null; p.done = false }
  private *build(p: Patch): Generator<void, THREE.Mesh | null> {
    const solid = new Solids()
    for (const b of p.list) { const plan: Plan = planOf(this.city, b, p.named); yield; trimmings(plan, solid); yield }
    return solid.count ? still(solid.geometry(), this.look, 'trimmings') : null
  }
  /** Goes on building round a place for some milliseconds. `reach` is the quality's share of the distance. True when nothing is left to do. */
  tend(at: Vec, high: number, reach: number, ms: number): boolean {
    const end = performance.now() + ms; let next: Patch | null = null, least = NEAR * reach
    for (const list of this.patches.values()) for (const p of list) {
      const d = Math.max(0, Math.hypot(p.x - at[0], p.y - at[1], high) - p.r)
      if (d > KEEP * reach) { if (p.done || p.work) this.drop(p) } else if (!p.done && d < least) { least = d; next = p }
    }
    if (!next) return true
    next.work ??= this.build(next)
    for (;;) {
      const step = next.work.next()
      if (step.done) { next.done = true; next.work = null; next.mesh = step.value; if (step.value) this.group.add(step.value); return false }
      if (performance.now() >= end) return false
    }
  }
}
function muralMesh(city: City, { a, b, top }: Wall, anisotropy: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, off = 0.05, steps = Math.ceil(L / 2), at = (s: number): Vec => [a[0] + ux * s + uy * off, a[1] + uy * s - ux * off]
  const lows = Array.from({ length: steps + 1 }, (_, i) => { const p = at((L * i) / steps); return city.ground.height(p[0] + uy * 0.4, p[1] - ux * 0.4) + 0.25 }), tall = Math.min(5.5, top - 0.3 - Math.min(...lows)), pos: number[] = [], uv: number[] = [], hi = Math.min(...lows) + tall
  for (let i = 0; i < steps; i++) { const lo0 = Math.min(hi - 0.5, lows[i]), lo1 = Math.min(hi - 0.5, lows[i + 1]); for (const [s, z] of [[i, lo0], [i + 1, lo1], [i + 1, hi], [i, lo0], [i + 1, hi], [i, hi]]) { const p = at((L * s) / steps); pos.push(p[0], z, -p[1]); uv.push(s / steps, 1 - (hi - z) / tall) } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals()
  const c = document.createElement('canvas'), k = 4096 / L; c.width = 4096; c.height = Math.round(tall * k)
  paintMural(c.getContext('2d')!, L, tall, k)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy
  const own = new THREE.MeshStandardNodeMaterial({ map }), mesh = new THREE.Mesh(geo, own); mesh.receiveShadow = true; mesh.userData.own = own // goes with its tile
  return mesh
}
