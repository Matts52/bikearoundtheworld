// The skyline: tall buildings across the city, before their tiles are open. Outlines and the heights of their roofs are the map's and the laser survey's; what the fronts are made of is INVENTED.
// The same plan serves a tile near the rider and the skyline, so little changes when one takes over from the other.
import * as THREE from 'three/webgpu'
import type { City } from '../world/city.ts'
import type { Tall } from '../world/pack.ts'
import { Solids, solidMaterial, wallMaterial, Walls } from './facade.ts'
import { planOf, shape } from './facade-plan.ts'

export { hazy } from './facade.ts'

const NONE = new Set<string>()
/** The tall buildings whose tiles are not open: seen from the hills and across the bay. A few draw calls, whatever the number of buildings. */
export class Skyline {
  readonly group = new THREE.Group()
  private parts: { mesh: THREE.Mesh; runs: Map<string, [number, number][]>; all: Uint32Array }[] = []
  private open = new Set<string>()
  /** Built a few at a time: all of it at once would hold up a frame of the ride for a fifth of a second. */
  static *build(city: City, tall: Tall[]): Generator<void, Skyline> { const s = new Skyline(); yield* s.raise(city, tall); return s }
  private *raise(city: City, tall: Tall[]): Generator<void> {
    let n = 0
    const looks = { walls: wallMaterial(true), solid: solidMaterial(true) }, kinds = ['walls', 'solid'] as const, m = { walls: new Walls(), solid: new Solids() }, runs = { walls: new Map<string, [number, number][]>(), solid: new Map<string, [number, number][]>() }
    // Landmarks with a model of their own have the survey's shape while they are far away. Nobody asks here which street a wall looks onto: that takes long, and from afar it does not show.
    for (const b of tall) {
      const was = kinds.map((k) => m[k].count)
      shape(city, planOf(city, { id: b.id, ring: b.ring, h: b.top - b.foot, look: b.look, tiers: b.tiers?.map((t) => ({ ring: t.ring, h: t.top - b.foot })) }, NONE, b.top), m)
      if (++n % 3 === 0) yield
      kinds.forEach((k, i) => { const now = m[k].count; if (now > was[i]) { const l = runs[k].get(b.tile); if (l) l.push([was[i], now]); else runs[k].set(b.tile, [[was[i], now]]) } })
    }
    for (const k of kinds) if (m[k].count) {
      const geo = m[k].geometry(), all = Uint32Array.from(geo.index!.array); geo.setIndex(new THREE.BufferAttribute(all.slice(), 1))
      const mesh = new THREE.Mesh(geo, looks[k]); mesh.matrixAutoUpdate = false; mesh.name = 'skyline'
      this.parts.push({ mesh, runs: runs[k], all }); this.group.add(mesh); yield
    }
  }
  /** A tile now draws its own towers, or no longer does. */
  hide(tile: string, open: boolean) {
    if (open === this.open.has(tile) || !this.parts.some((p) => p.runs.has(tile))) return
    if (open) this.open.add(tile); else this.open.delete(tile)
    for (const p of this.parts) {
      if (!p.runs.has(tile)) continue
      const index = p.mesh.geometry.index!, into = index.array as Uint32Array
      let n = 0
      for (const [key, runs] of p.runs) if (!this.open.has(key)) for (const [a, b] of runs) { into.set(p.all.subarray(a, b), n); n += b - a }
      index.needsUpdate = true; p.mesh.geometry.setDrawRange(0, n); p.mesh.visible = n > 0
    }
  }
}
