// Many copies of one small model, of which only those near the rider are drawn: detailed ones close by, simple ones further off.
// One draw call for each model and detail, however many copies the open tiles hold.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { Level } from './presets.ts'

export interface Item { p: Vec; m: THREE.Matrix4; c?: THREE.Color }
export interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; /** Takes the colour of each copy. */ tinted?: boolean }
export interface Options { reach: number; /** The most ever drawn at once, nearest squares first, for things the city holds very many of. */ most?: number; far?: Part[]; shadow?: boolean; /** Whether the simple model casts one too. */ farShadow?: boolean; /** Stretches the distance at which the detailed model is used. */ detail?: number }
/** Copies that may be drawn, with their numbers packed for the card, one list for each kind of number; and the slot that each has while it is drawn. */
export interface Kept { slot: Int32Array; from: Float32Array<ArrayBuffer>[] }
export const kept = (n: number, sizes: number[]): Kept => ({ slot: new Int32Array(n), from: sizes.map((k) => new Float32Array(n * k)) })
/** Slots apart that are still sent in one piece, and the most pieces: beyond that all between the first and the last goes. */
const GAP = 6, PIECES = 12
/** Lists for the card in which each copy keeps its slot for as long as it is drawn, so only what changed is written and sent. (For the smoothing between frames three.js also keeps where each copy was, and sends that list whole after a change.) The last one takes the place of one that leaves. */
export class Slots {
  n = 0
  lists: Float32Array<ArrayBuffer>[]
  room = 0
  private sizes: number[]; private who: Kept[] = []; private which: number[] = []; private touched: number[] = []; private was = 0
  constructor(sizes: number[]) { this.sizes = sizes; this.lists = sizes.map(() => new Float32Array(0)) }
  /** True when the lists had to be made anew, with twice the room. */
  add(s: Kept, i: number): boolean {
    const k = this.n++, grew = k >= this.room; if (grew) { this.room = this.room * 2 || 64; this.lists = this.lists.map((l, q) => { const m = new Float32Array(this.room * this.sizes[q]); m.set(l); return m }) }
    this.who[k] = s; this.which[k] = i; s.slot[i] = k; this.touched.push(k)
    for (let q = 0; q < this.sizes.length; q++) { const w = this.sizes[q], to = this.lists[q], from = s.from[q]; for (let o = k * w, j = i * w, end = o + w; o < end;) to[o++] = from[j++] }
    return grew
  }
  remove(s: Kept, i: number) {
    const k = s.slot[i], last = --this.n; if (k === last) return
    const o = (this.who[k] = this.who[last]), j = (this.which[k] = this.which[last]); o.slot[j] = k; this.touched.push(k)
    this.lists.forEach((l, q) => { const w = this.sizes[q]; l.copyWithin(k * w, last * w, last * w + w) })
  }
  /** Notes for the renderer what changed since the last time, in lists that stand for ours in the same order. False when nothing did. */
  send(sent: (THREE.BufferAttribute | THREE.InterleavedBuffer | null)[]): boolean {
    const { n } = this; if (!this.touched.length && n === this.was) return false
    const slots = this.touched.filter((k) => k < n).sort((a, b) => a - b), runs: [number, number][] = []; this.touched.length = 0; this.was = n; this.who.length = this.which.length = n
    for (const k of slots) { const r = runs[runs.length - 1]; if (r && k - r[1] <= GAP) r[1] = k; else runs.push([k, k]) }
    if (runs.length) sent.forEach((a, q) => {
      if (!a) return
      const w = this.sizes[q]
      // What was asked for before and has not been drawn yet must go too.
      if (a.updateRanges.length || runs.length > PIECES) { a.clearUpdateRanges(); a.addUpdateRange(0, n * w) } else for (const [from, to] of runs) a.addUpdateRange(from * w, (to - from + 1) * w)
      a.needsUpdate = true
    })
    return true
  }
}
type Box = [number, number, number, number]
/** Metres from a place to the nearest and to the furthest point of a box. */
export const nearest = (b: Box, p: Vec) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3])), furthest = (b: Box, p: Vec) => Math.hypot(Math.max(p[0] - b[0], b[2] - p[0]), Math.max(p[1] - b[1], b[3] - p[1]))
/** The copies drawn with one set of parts. When their room grows they take new meshes. */
class Drawn {
  private meshes: THREE.InstancedMesh[] = []
  private slots = new Slots([16, 3])
  private group: THREE.Group
  private parts: Part[]
  private shadow: boolean
  constructor(group: THREE.Group, parts: Part[], shadow: boolean) { this.group = group; this.parts = parts; this.shadow = shadow }
  private grew = false
  add(s: Kept, i: number) { if (this.slots.add(s, i)) this.grew = true }
  remove(s: Kept, i: number) { this.slots.remove(s, i) }
  /** Tells the renderer what changed. */
  send() {
    if (this.grew) this.renew()
    if (!this.slots.send([this.meshes[0]?.instanceMatrix ?? null, this.meshes.find((m) => m.instanceColor)?.instanceColor ?? null])) return
    for (const m of this.meshes) { m.count = this.slots.n; m.visible = m.count > 0 }
  }
  private renew() {
    this.grew = false; for (const m of this.meshes) { this.group.remove(m); m.dispose() }
    // Not marked as dynamic: three.js would then send every copy to the graphics card in every frame, not only after a change.
    const [matrices, colours] = [new THREE.InstancedBufferAttribute(this.slots.lists[0], 16), new THREE.InstancedBufferAttribute(this.slots.lists[1], 3)]
    this.meshes = this.parts.map((p) => { const mesh = new THREE.InstancedMesh(p.geometry, p.material, 1); mesh.instanceMatrix = matrices; if (p.tinted) mesh.instanceColor = colours; mesh.frustumCulled = false; mesh.castShadow = this.shadow; mesh.matrixAutoUpdate = false; this.group.add(mesh); return mesh })
  }
}
/** What stands on one tile. `state` by copy: 0 not drawn, 1 with the detailed model, 2 with the simple one. `all`: what all of them are, or -1 when they differ. */
interface Stand extends Kept { n: number; at: Float64Array; box: Box; state: Uint8Array; all: number }
/** Adds an empty pool to the scene. */
export type AddPool = (fine: Part[], o: Options) => Pool
export const boxOf = (items: { p: Vec }[]): Box => { const b: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (const { p } of items) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]) } return b }
export class Pool {
  private tiles = new Map<string, Stand>()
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
    this.drop(key); const n = items.length, s: Stand = { ...kept(n, [16, 3]), n, at: new Float64Array(n * 2), box: boxOf(items), state: new Uint8Array(n), all: 0 }, [turns, colours] = s.from
    items.forEach(({ p, m, c }, i) => { s.at[i * 2] = p[0]; s.at[i * 2 + 1] = p[1]; m.toArray(turns, i * 16); if (c) c.toArray(colours, i * 3); else colours.fill(1, i * 3, i * 3 + 3) })
    this.tiles.set(key, s); return true
  }
  /** What stood there goes from the picture at the next filling. */
  drop(key: string): boolean { const s = this.tiles.get(key); if (!s) return false; this.tiles.delete(key); if (s.all !== 0) this.gone.push(s); return true }
  private gone: Stand[] = []
  private move(s: Stand, i: number, to: number) {
    const from = s.state[i]; if (from === to) return
    if (from) (from === 1 ? this.near : this.far!).remove(s, i)
    s.state[i] = to; if (to) (to === 1 ? this.near : this.far!).add(s, i)
  }
  private every(s: Stand, to: number) { if (s.all === to) return; for (let i = 0; i < s.n; i++) this.move(s, i, to); s.all = to }
  /** Chooses again what to draw around a place. Tiles that are wholly in or out of reach, as they were, cost one look. */
  fill(p: Vec, level: Level) {
    const reach = this.reach * level.reach, fine = this.detail === Infinity ? Infinity : level.fine * this.detail
    for (const s of this.gone) this.every(s, 0)
    this.gone.length = 0; let tiles = [...this.tiles.values()], drawn = 0
    if (this.most < Infinity) tiles = tiles.sort((a, b) => nearest(a.box, p) - nearest(b.box, p))
    for (const s of tiles) {
      const from = nearest(s.box, p), to = furthest(s.box, p)
      if (from > reach || drawn >= this.most) { this.every(s, 0); continue }
      if (to <= reach && (to < fine || from >= fine)) { this.every(s, this.far && to >= fine ? 2 : 1); drawn += s.n; continue }
      let all = -1
      for (let i = 0; i < s.n; i++) { const d = Math.hypot(s.at[i * 2] - p[0], s.at[i * 2 + 1] - p[1]), now = d > reach ? 0 : d < fine || !this.far ? 1 : 2; this.move(s, i, now); if (now) drawn++; all = i === 0 || all === now ? now : -2 }
      s.all = all < 0 ? -1 : all
    }
    this.near.send(); this.far?.send()
  }
}
/** Milliseconds after which no other pool is begun in the same frame. */
const ENOUGH = 0.7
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
    const end = performance.now() + ENOUGH
    for (let k = 0, done = 0, from = this.turn; k < this.list.length && (all || (done < 2 && performance.now() < end)); k++) {
      const i = all ? k : (from + k) % this.list.length
      if (!all && Math.hypot(p[0] - this.at[i][0], p[1] - this.at[i][1]) < 9) continue
      this.list[i].fill(p, level); this.at[i] = [p[0], p[1]]; done++
      if (!all) this.turn = i + 1
    }
  }
}
