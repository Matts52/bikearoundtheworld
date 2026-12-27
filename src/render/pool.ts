// Many copies of one small model, of which only those near the rider are drawn: detailed ones close by, simple ones further off.
// One draw call for each model and detail, however many copies the open tiles hold.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { Level } from './presets.ts'

export interface Item { p: Vec; m: THREE.Matrix4; c?: THREE.Color }
export interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; /** Takes the colour of each copy. */ tinted?: boolean }
export interface Options { reach: number; /** The most ever drawn at once, nearest squares first, for things the city holds very many of. */ most?: number; far?: Part[]; shadow?: boolean; /** Whether the simple model casts one too. */ farShadow?: boolean; /** Stretches the distance at which the detailed model is used. */ detail?: number }
/** The copies drawn with one set of parts. Room for them doubles when it runs out, which takes new meshes. */
class Drawn {
  private meshes: THREE.InstancedMesh[] = []
  private room = 0
  private group: THREE.Group
  private parts: Part[]
  private shadow: boolean
  constructor(group: THREE.Group, parts: Part[], shadow: boolean) { this.group = group; this.parts = parts; this.shadow = shadow }
  show(items: Item[]) {
    if (items.length > this.room) this.grow(items.length)
    const [first] = this.meshes, tinted = this.meshes.find((m) => m.instanceColor)
    if (items.length) items.forEach((it, i) => { it.m.toArray(first.instanceMatrix.array, i * 16); if (tinted && it.c) it.c.toArray(tinted.instanceColor!.array, i * 3) })
    for (const m of this.meshes) { m.count = items.length; m.visible = items.length > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true } }
  }
  private grow(n: number) {
    for (this.room ||= 64; this.room < n;) this.room *= 2
    for (const m of this.meshes) { this.group.remove(m); m.dispose() }
    // Not marked as dynamic: three.js would then send every copy to the graphics card in every frame, not only after a refill.
    const matrices = new THREE.InstancedBufferAttribute(new Float32Array(this.room * 16), 16), colours = new THREE.InstancedBufferAttribute(new Float32Array(this.room * 3).fill(1), 3)
    this.meshes = this.parts.map((p) => { const mesh = new THREE.InstancedMesh(p.geometry, p.material, 1); mesh.instanceMatrix = matrices; if (p.tinted) mesh.instanceColor = colours; mesh.frustumCulled = false; mesh.castShadow = this.shadow; mesh.matrixAutoUpdate = false; this.group.add(mesh); return mesh })
  }
}
/** Adds an empty pool to the scene. */
export type AddPool = (fine: Part[], o: Options) => Pool
export class Pool {
  private tiles = new Map<string, { items: Item[]; box: [number, number, number, number] }>()
  private near: Drawn
  private far: Drawn | null
  private reach: number
  private detail: number
  private most: number
  /** Without `far` parts the detailed model is used throughout. */
  constructor(group: THREE.Group, fine: Part[], o: Options) {
    this.reach = o.reach; this.most = o.most ?? Infinity; this.detail = o.far ? o.detail ?? 1 : Infinity
    this.near = new Drawn(group, fine, o.shadow ?? true); this.far = o.far ? new Drawn(group, o.far, o.farShadow ?? true) : null
  }
  /** Both say whether anything changed. */
  put(key: string, items: Item[]): boolean {
    if (!items.length) return this.drop(key)
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const { p } of items) { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]) }
    this.tiles.set(key, { items, box }); return true
  }
  drop(key: string): boolean { return this.tiles.delete(key) }
  /** Chooses again what to draw around a place. */
  fill(p: Vec, level: Level) {
    const reach = this.reach * level.reach, fine = this.detail === Infinity ? Infinity : level.fine * this.detail, close: Item[] = [], rest: Item[] = []
    const off = ({ box }: { box: [number, number, number, number] }) => Math.hypot(Math.max(box[0] - p[0], 0, p[0] - box[2]), Math.max(box[1] - p[1], 0, p[1] - box[3]))
    let tiles = [...this.tiles.values()].filter((t) => off(t) <= reach)
    if (this.most < Infinity) tiles = tiles.sort((a, b) => off(a) - off(b))
    for (const { items } of tiles) {
      if (close.length + rest.length >= this.most) break
      for (const it of items) { const d = Math.hypot(it.p[0] - p[0], it.p[1] - p[1]); if (d <= reach) (d < fine ? close : rest).push(it) }
    }
    this.near.show(close); this.far?.show(rest)
  }
}
/** Refills pools a few at a time as the rider moves, so no single frame pays for all of them. */
export class Pools {
  private list: Pool[] = []
  private at: Vec[] = []
  private level: Level | null = null
  private turn = 0
  add(p: Pool): Pool { this.list.push(p); this.at.push([Infinity, Infinity]); return p }
  /** Puts what stands on a tile into a pool, to be drawn at the pool's next turn. */
  put(p: Pool, key: string, items: Item[]) { if (p.put(key, items)) this.at[this.list.indexOf(p)] = [Infinity, Infinity] }
  drop(key: string) { this.list.forEach((p, i) => { if (p.drop(key)) this.at[i] = [Infinity, Infinity] }) }
  update(p: Vec, level: Level, all: boolean) {
    if (level !== this.level) { this.level = level; all = true }
    for (let k = 0, done = 0, from = this.turn; k < this.list.length && (all || done < 2); k++) {
      const i = all ? k : (from + k) % this.list.length
      if (!all && Math.hypot(p[0] - this.at[i][0], p[1] - this.at[i][1]) < 9) continue
      this.list[i].fill(p, level); this.at[i] = [p[0], p[1]]; done++
      if (!all) this.turn = i + 1
    }
  }
}
