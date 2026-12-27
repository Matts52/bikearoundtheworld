// Many copies of one small model, of which only those near the rider are drawn: detailed ones close by, simple ones further off.
// One draw call for each model and detail, however many copies the city holds.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { Level } from './presets.ts'

export interface Item { p: Vec; m: THREE.Matrix4; c?: THREE.Color }
export interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; /** Takes the colour of each copy. */ tinted?: boolean }
/** Adds a pool to the scene, unless it would be empty. */
export type AddPool = (items: Item[], fine: Part[], o: ConstructorParameters<typeof Pool>[3]) => void
export class Pool {
  private items: Item[]
  private near: THREE.InstancedMesh[] = []
  private far: THREE.InstancedMesh[] = []
  private reach: number
  private detail: number
  private most: number
  /** `detail` stretches the distance at which the detailed model is used. Without `far` parts the detailed model is used throughout. */
  constructor(group: THREE.Group, items: Item[], fine: Part[], o: { reach: number; far?: Part[]; shadow?: boolean; /** Whether the simple model casts one too. */ farShadow?: boolean; detail?: number; /** The most ever drawn at once, for things the city holds very many of. */ most?: number }) {
    this.items = items; this.reach = o.reach; this.detail = o.far ? o.detail ?? 1 : Infinity
    // Not marked as dynamic: three.js would then send every copy to the graphics card in every frame, not only after a refill.
    const n = Math.max(1, Math.min(items.length, o.most ?? Infinity)), make = (parts: Part[], shadow: boolean) => {
      const matrices = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16), colours = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3)
      return parts.map((p) => { const mesh = new THREE.InstancedMesh(p.geometry, p.material, 1); mesh.instanceMatrix = matrices; if (p.tinted) mesh.instanceColor = colours; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.matrixAutoUpdate = false; group.add(mesh); return mesh })
    }
    this.most = n; this.near = make(fine, o.shadow ?? true); if (o.far) this.far = make(o.far, o.farShadow ?? true)
  }
  /** Chooses again what to draw around a place. */
  fill(p: Vec, level: Level) {
    const reach = this.reach * level.reach, fine = this.detail === Infinity ? Infinity : level.fine * this.detail
    let a = 0, b = 0
    for (const it of this.items) {
      const dx = it.p[0] - p[0], dy = it.p[1] - p[1]
      if (dx > reach || dx < -reach || dy > reach || dy < -reach) continue
      const d = Math.hypot(dx, dy)
      if (d > reach) continue
      const close = d < fine, mesh = (close ? this.near : this.far)[0], i = close ? a++ : b++
      if (i >= this.most) { if (close) a--; else b--; continue }
      it.m.toArray(mesh.instanceMatrix.array, i * 16)
      const tint = (close ? this.near : this.far).find((m) => m.instanceColor)
      if (tint && it.c) it.c.toArray(tint.instanceColor!.array, i * 3)
    }
    for (const [set, count] of [[this.near, a], [this.far, b]] as const) for (const mesh of set) { mesh.count = count; mesh.visible = count > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }
}
/** Refills pools a few at a time as the rider moves, so no single frame pays for all of them. */
export class Pools {
  private list: Pool[] = []
  private at: Vec[] = []
  private level: Level | null = null
  private turn = 0
  add(p: Pool) { this.list.push(p); this.at.push([Infinity, Infinity]) }
  update(p: Vec, level: Level, all: boolean) {
    if (level !== this.level) { this.level = level; all = true }
    for (let k = 0, done = 0; k < this.list.length && (all || done < 2); k++) {
      const i = all ? k : (this.turn + k) % this.list.length
      if (!all && Math.hypot(p[0] - this.at[i][0], p[1] - this.at[i][1]) < 9) continue
      this.list[i].fill(p, level); this.at[i] = [p[0], p[1]]; done++
      if (!all) { this.turn = i + 1; if (done === 2) break }
    }
  }
}
