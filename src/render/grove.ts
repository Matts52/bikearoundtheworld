// Draws grown trees: every copy near the rider with all its leaves, further off with fewer and larger sprays, and far away as a flat picture.
// One draw for the leaves and one for the wood of each kind and level, and a single one for everything far off, however many trees stand there.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { BAND, type Edges, edges, FAR, farLayer, farMaterial, hangPortrait, leafMaterial, openLeaves, pictures, woodMaterial } from './leaves.ts'
import { type FormName, FORMS, grow, type Grown, type Tree3 } from './grow.ts'
import { type Item, Pool } from './pool.ts'
import type { Level } from './presets.ts'
import { arrived, sheets } from './stock.ts'

/** One tree or shrub, in metres: its foot, crown width and height, the bare trunk below, the trunk's radius. */
export interface Sprout { form: FormName; look: number; p: Vec; foot: number; wide: number; high: number; clear: number; r: number; turn: number; lean: [number, number]; /** How far its leaves have turned, and how many are gone, 0 to 1. */ gone: number; bare: number; /** It keeps its leaves in winter. */ ever?: boolean; green: THREE.Color; turned: THREE.Color }
export interface Planted extends Item { own: Float32Array; key: string }
const NONE = new THREE.Matrix4(), EACH = 20, /** Stands for no leaves gone, and none to go. */ EVER = -0.001
export function planted(s: Sprout): Planted {
  // Sprays are as large as life. Only on a young tree they are smaller, or it would be all leaf, and on a giant a little larger, to fill it.
  const f = FORMS[s.form], size = Math.min(1.5, Math.max(0.42, Math.sqrt((s.wide * s.high) / (f.wide * f.high)) ** 0.85))
  return { p: s.p, m: NONE, key: `${s.form} ${s.look}`, own: new Float32Array([s.p[0], s.foot, -s.p[1], s.turn, s.wide / 2, s.high, s.clear, s.r, s.gone, s.ever ? EVER : s.bare, size, farLayer(s.form, s.look), s.green.r, s.green.g, s.green.b, s.lean[0], s.turned.r, s.turned.g, s.turned.b, s.lean[1]]) }
}

const geometryOf = (g: Grown) => { const o = new THREE.InstancedBufferGeometry(), n = g.at.length / 3, data = new Float32Array(n * 15), b = new THREE.InterleavedBuffer(data, 15); for (let i = 0; i < n; i++) { data.set(g.at.subarray(i * 3, i * 3 + 3), i * 15); data.set(g.arm.subarray(i * 3, i * 3 + 3), i * 15 + 3); data.set(g.face.subarray(i * 3, i * 3 + 3), i * 15 + 6); data.set(g.uv.subarray(i * 2, i * 2 + 2), i * 15 + 9); data.set(g.more.subarray(i * 4, i * 4 + 4), i * 15 + 11) } for (const [name, size, at] of [['position', 3, 0], ['arm', 3, 3], ['normal', 3, 6], ['uv', 2, 9], ['more', 4, 11]] as const) o.setAttribute(name, new THREE.InterleavedBufferAttribute(b, size, at)); o.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(g.ids) : g.ids, 1)); return o }
/** A card with the picture of a whole tree: bare trunk below, crown above. */
function card() { const g = new THREE.InstancedBufferGeometry(), rows: [number, number][] = [[-1, 0], [0, FAR.trunk], [FAR.over, 1]]; g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flatMap(([y]) => [-1, y, 0, 1, y, 0]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(rows.flatMap(() => [0, 0, 1, 0, 0, 1]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flatMap(([, v]) => [0, v, 1, v]), 2)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]); return g }

/** The copies drawn with one or two meshes. */
class Copies {
  private room = 0
  private data = new Float32Array(0)
  private buffer: THREE.InstancedInterleavedBuffer | null = null
  private meshes: THREE.Mesh<THREE.InstancedBufferGeometry>[] = []
  private group: THREE.Group; private make: () => [THREE.InstancedBufferGeometry, THREE.Material][]; private shadow: boolean
  count = 0
  constructor(group: THREE.Group, make: () => [THREE.InstancedBufferGeometry, THREE.Material][], shadow: boolean) { this.group = group; this.make = make; this.shadow = shadow }
  show(list: Planted[]) {
    this.count = list.length
    if (list.length > this.room) this.widen(list.length)
    list.forEach((s, i) => this.data.set(s.own, i * EACH)); if (this.buffer && list.length) { this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, list.length * EACH); this.buffer.needsUpdate = true }
    for (const m of this.meshes) { m.geometry.instanceCount = list.length; m.visible = list.length > 0 }
  }
  private widen(n: number) {
    for (this.room ||= 8; this.room < n;) this.room *= 2
    const parts = this.meshes.length ? this.meshes.map((m) => [m.geometry, m.material as THREE.Material] as const) : this.make()
    for (const m of this.meshes) this.group.remove(m)
    this.data = new Float32Array(this.room * EACH); this.buffer = new THREE.InstancedInterleavedBuffer(this.data, EACH)
    this.meshes = parts.map(([old, material]) => {
      const g = new THREE.InstancedBufferGeometry(); g.setIndex(old.index); for (const [k, a] of Object.entries(old.attributes)) if (!k.startsWith('own')) g.setAttribute(k, a); for (let i = 0; i < 5; i++) g.setAttribute(`own${i}`, new THREE.InterleavedBufferAttribute(this.buffer!, 4, i * 4))
      const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); return m
    })
  }
}
/** Models are the same in every grove. */
const grown = new Map<string, Tree3>()
const model = (key: string) => { let t = grown.get(key); if (!t) { const [form, look] = key.split(' '); grown.set(key, (t = grow(form as FormName, Number(look)))) } return t }
/** Flat pictures still to be painted. A worker paints them, once the photographs of leaves have come or are known not to come. */
const toPaint = new Set<string>(); let painting = false, asked = false, leaves = false
async function paintAll() {
  if (painting || !leaves) return
  painting = true
  try { for (let n = 1; toPaint.size; n++) { const [key] = toPaint, [form, look] = key.split(' '); toPaint.delete(key); hangPortrait(form as FormName, Number(look), await sheets.portrait(form as FormName, Number(look))); if (!toPaint.size || n % 6 === 0) arrived() } } catch (e) { console.warn('No trees far off', e) }
  painting = false
}
/** Asks for the photographs, once for the page. */
function ask() {
  if (asked) return
  asked = true; const paint = () => { leaves = true; void paintAll() }
  openLeaves().then(() => { arrived(); paint() }, (e) => { console.warn('No photographed leaves', e); const { data, width } = pictures.sprays.image as { data: Uint8Array; width: number }; if (typeof Worker !== 'undefined') { sheets.ovals(data, width); paint() } })
}

export interface Span { near: number; mid: number; reach: number; far: boolean }
/** It stands among the pools of `things.ts` and is filled when they are. */
export class Grove extends Pool {
  private stand = new Map<string, { list: Planted[]; box: [number, number, number, number] }>()
  /** Told when the trees of a tile have come, so that what lies under them can follow. */
  came: (box: [number, number, number, number]) => void = () => {}
  private kinds = new Map<string, { near: Copies; mid: Copies; a: Planted[]; b: Planted[] }>()
  private group2: THREE.Group; private span: Span; private edge: Edges
  private use: Record<'near' | 'mid', { leaf: THREE.Material; wood: THREE.Material }>
  private away: Copies | null = null
  constructor(group: THREE.Group, span: Span) {
    super(group, [], { reach: span.reach }); this.group2 = group; this.span = span; this.edge = edges(span.near, span.mid, span.reach); ask()
    this.use = { near: { leaf: leafMaterial('near', this.edge), wood: woodMaterial('near', this.edge) }, mid: { leaf: leafMaterial('mid', this.edge), wood: woodMaterial('mid', this.edge) } }
    if (span.far) this.away = new Copies(group, () => [[card(), farMaterial(this.edge)]], false)
  }
  /** Grows the kinds a tile needs, one at each turn, before they are asked for. */
  *ready(list: Planted[]): Generator<void, void> { for (const k of new Set(list.map((s) => s.key))) if (!grown.has(k)) { model(k); if (this.away) { toPaint.add(k); void paintAll() } yield } }
  override put(key: string, items: Item[]): boolean {
    if (!items.length) return this.drop(key)
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]; for (const { p } of items) { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]) }
    this.stand.set(key, { list: items as Planted[], box }); this.came(box); return true
  }
  override drop(key: string): boolean { return this.stand.delete(key) }
  /** Trees whose tiles touch a square. */
  *around(x0: number, y0: number, x1: number, y1: number): Generator<Planted, void> { for (const { list, box } of this.stand.values()) if (box[0] < x1 && box[2] > x0 && box[1] < y1 && box[3] > y0) for (const s of list) if (s.p[0] > x0 && s.p[0] < x1 && s.p[1] > y0 && s.p[1] < y1) yield s }
  private kind(key: string) {
    let k = this.kinds.get(key)
    if (!k) {
      const parts = (level: 'near' | 'mid') => (): [THREE.InstancedBufferGeometry, THREE.Material][] => { const t = model(key)[level]; return [...(t.wood.ids.length ? [[geometryOf(t.wood), this.use[level].wood] as [THREE.InstancedBufferGeometry, THREE.Material]] : []), [geometryOf(t.leaves), this.use[level].leaf]] }
      this.kinds.set(key, (k = { near: new Copies(this.group2, parts('near'), true), mid: new Copies(this.group2, parts('mid'), true), a: [], b: [] }))
    }
    return k
  }
  /** What a level overlaps: the band in which two melt into each other, and the way a rider goes before the next filling. */
  override fill(p: Vec, level: Level) {
    const less = level.fine / 90, { near, mid, reach } = this.edge; near.value = less > 0 ? this.span.near * less : -99; mid.value = this.span.mid * (less > 0 ? 0.55 + 0.45 * less : 0.42); reach.value = this.span.reach * level.reach
    const wait = 13, n1 = near.value + wait, m0 = near.value - BAND - wait, m1 = mid.value + wait, f0 = mid.value - BAND - wait, far: Planted[] = []
    for (const k of this.kinds.values()) k.a.length = k.b.length = 0
    for (const { list, box } of this.stand.values()) {
      if (Math.hypot(Math.max(box[0] - p[0], 0, p[0] - box[2]), Math.max(box[1] - p[1], 0, p[1] - box[3])) > reach.value) continue
      for (const s of list) { const d = Math.hypot(s.p[0] - p[0], s.p[1] - p[1]); if (d < n1) this.kind(s.key).a.push(s); if (d > m0 && d < m1) this.kind(s.key).b.push(s); if (this.away && d > f0 && d < reach.value + wait) far.push(s) }
    }
    // The nearest first: what stands behind it is then not painted twice.
    const off = (a: Planted, b: Planted) => Math.hypot(a.p[0] - p[0], a.p[1] - p[1]) - Math.hypot(b.p[0] - p[0], b.p[1] - p[1])
    for (const k of this.kinds.values()) { k.near.show(k.a.sort(off)); k.mid.show(k.b.sort(off)) }
    this.away?.show(far)
  }
  /** For measuring: how many copies each level draws, and triangles, without shadows. */
  tally() { let near = 0, mid = 0, triangles = (this.away?.count ?? 0) * 4, draws = this.away?.count ? 1 : 0; for (const [key, k] of this.kinds) { const t = model(key), n = (g: Tree3['near']) => (g.wood.ids.length + g.leaves.ids.length) / 3; near += k.near.count; mid += k.mid.count; triangles += k.near.count * n(t.near) + k.mid.count * n(t.mid); draws += (k.near.count ? 2 : 0) + (k.mid.count ? 2 : 0) } return { near, mid, far: this.away?.count ?? 0, triangles, draws } }
}
