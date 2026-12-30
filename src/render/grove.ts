// Draws grown trees: every copy near the rider with all its leaves, further off with fewer and larger sprays, and far away as a flat picture.
// One draw for the leaves and one for the wood of each kind and level, and a single one for everything far off, however many trees stand there.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { BAND, type Edges, edges, FAR, farLayer, farMaterial, hangPortrait, leafMaterial, openLeaves, pictures, woodMaterial } from './leaves.ts'
import { type FormName, FORMS, grow, type Grown, type Tree3 } from './grow.ts'
import { boxOf, furthest, type Item, type Kept, kept, nearest, Pool, Slots } from './pool.ts'
import { once } from './firsts.ts'
import type { Level } from './presets.ts'
import { arrived, sheets } from './stock.ts'

/** One tree or shrub, in metres: its foot, crown width and height, the bare trunk below, the trunk's radius. */
export interface Sprout { form: FormName; look: number; p: Vec; foot: number; wide: number; high: number; clear: number; r: number; turn: number; lean: [number, number]; /** How far its leaves have turned, and how many are gone, 0 to 1. */ gone: number; bare: number; /** It keeps its leaves in winter. */ ever?: boolean; green: THREE.Color; turned: THREE.Color }
export interface Planted extends Item { own: Float32Array; key: string; /** Metres from the rider when the trees were last sorted. */ off: number }
const NONE = new THREE.Matrix4(), EACH = 20, /** Metres before a kind of tree is needed at which its meshes are made. */ SOON = 60, /** Stands for no leaves gone, and none to go. */ EVER = -0.001
export function planted(s: Sprout): Planted {
  // Sprays are as large as life. Only on a young tree they are smaller, or it would be all leaf, and on a giant a little larger, to fill it.
  const f = FORMS[s.form], size = Math.min(1.5, Math.max(0.42, Math.sqrt((s.wide * s.high) / (f.wide * f.high)) ** 0.85))
  return { p: s.p, m: NONE, off: 0, key: `${s.form} ${s.look}`, own: new Float32Array([s.p[0], s.foot, -s.p[1], s.turn, s.wide / 2, s.high, s.clear, s.r, s.gone, s.ever ? EVER : s.bare, size, farLayer(s.form, s.look), s.green.r, s.green.g, s.green.b, s.lean[0], s.turned.r, s.turned.g, s.turned.b, s.lean[1]]) }
}

const geometryOf = (g: Grown) => { const o = new THREE.InstancedBufferGeometry(), n = g.at.length / 3, data = new Float32Array(n * 15), b = new THREE.InterleavedBuffer(data, 15); for (let i = 0; i < n; i++) { data.set(g.at.subarray(i * 3, i * 3 + 3), i * 15); data.set(g.arm.subarray(i * 3, i * 3 + 3), i * 15 + 3); data.set(g.face.subarray(i * 3, i * 3 + 3), i * 15 + 6); data.set(g.uv.subarray(i * 2, i * 2 + 2), i * 15 + 9); data.set(g.more.subarray(i * 4, i * 4 + 4), i * 15 + 11) } for (const [name, size, at] of [['position', 3, 0], ['arm', 3, 3], ['normal', 3, 6], ['uv', 2, 9], ['more', 4, 11]] as const) o.setAttribute(name, new THREE.InterleavedBufferAttribute(b, size, at)); o.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(g.ids) : g.ids, 1)); return once(o) }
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
  /** Makes the meshes before the first copy comes: worked out in the frame that needs them, one kind of tree took 4 to 9 ms. */
  prepare() { this.room = 64; this.renew(new Float32Array(this.room * EACH)) }
  get made() { return this.room > 0 }
  /** Draws what `slots` hold. */
  showSlots(slots: Slots) {
    if (slots.room !== this.room) { this.room = slots.room; this.renew(slots.lists[0]) }
    if (!slots.send([this.buffer])) return
    this.count = slots.n; for (const m of this.meshes) { m.geometry.instanceCount = slots.n; m.visible = slots.n > 0 }
  }
  show(list: Planted[]) {
    this.count = list.length
    if (list.length > this.room) { for (this.room ||= 64; this.room < list.length;) this.room *= 2; this.renew(new Float32Array(this.room * EACH)) }
    list.forEach((s, i) => this.data.set(s.own, i * EACH)); if (this.buffer && list.length) { this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, list.length * EACH); this.buffer.needsUpdate = true }
    for (const m of this.meshes) { m.geometry.instanceCount = list.length; m.visible = list.length > 0 }
  }
  private renew(data: Float32Array<ArrayBuffer>) {
    const parts = this.meshes.length ? this.meshes.map((m) => [m.geometry, m.material as THREE.Material] as const) : this.make()
    for (const m of this.meshes) this.group.remove(m)
    this.data = data; this.buffer = new THREE.InstancedInterleavedBuffer(this.data, EACH)
    this.meshes = parts.map(([old, material]) => {
      const g = new THREE.InstancedBufferGeometry(); g.userData.once = old.userData.once; g.boundingSphere = old.boundingSphere; g.setIndex(old.index); for (const [k, a] of Object.entries(old.attributes)) if (!k.startsWith('own')) g.setAttribute(k, a); for (let i = 0; i < 5; i++) g.setAttribute(`own${i}`, new THREE.InterleavedBufferAttribute(this.buffer!, 4, i * 4))
      const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; g.instanceCount = 0; this.group.add(m); return m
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

interface Trees extends Kept { list: Planted[]; box: [number, number, number, number]; /** By tree, whether it is drawn as a flat picture; and what all of them are, or -1 when they differ. */ drawn: Uint8Array; all: number }
export interface Span { near: number; mid: number; reach: number; far: boolean }
/** It stands among the pools of `things.ts` and is filled when they are. */
export class Grove extends Pool {
  private stand = new Map<string, Trees>()
  /** Those far off, thousands of them: a flat picture each. */
  private distant = new Slots([EACH]); private felled: Trees[] = []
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
    this.drop(key); const list = items as Planted[], box = boxOf(list), t: Trees = { ...kept(list.length, [EACH]), list, box, drawn: new Uint8Array(list.length), all: 0 }; if (this.away) list.forEach((s, i) => t.from[0].set(s.own, i * EACH))
    this.stand.set(key, t); this.came(box); return true
  }
  override drop(key: string): boolean { const t = this.stand.get(key); if (!t) return false; this.stand.delete(key); if (t.all !== 0) this.felled.push(t); return true }
  private set(t: Trees, i: number, on: number) { if (t.drawn[i] === on) return; t.drawn[i] = on; if (on) this.distant.add(t, i); else this.distant.remove(t, i) }
  private setAll(t: Trees, on: number) { if (t.all === on) return; for (let i = 0; i < t.list.length; i++) this.set(t, i, on); t.all = on }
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
    let soon: Copies | null = null; const wait = 13, n1 = near.value + wait, m0 = near.value - BAND - wait, m1 = mid.value + wait, f0 = mid.value - BAND - wait, f1 = reach.value + wait
    for (const k of this.kinds.values()) k.a.length = k.b.length = 0
    for (const t of this.felled) this.setAll(t, 0)
    this.felled.length = 0
    for (const t of this.stand.values()) {
      const { list, box } = t, from = nearest(box, p), to = furthest(box, p)
      if (from > reach.value) { this.setAll(t, 0); continue }
      const far = this.away !== null, whole = from > f0 && to < f1
      if (far && whole) this.setAll(t, 1)
      if (from >= m1 + SOON && (whole || !far)) continue
      for (let i = 0; i < list.length; i++) {
        const s = list[i], d = (s.off = Math.hypot(s.p[0] - p[0], s.p[1] - p[1])); if (d < n1) this.kind(s.key).a.push(s); if (d > m0 && d < m1) this.kind(s.key).b.push(s)
        if (!soon && d < m1 + SOON) { const k = this.kind(s.key); if (d < n1 + SOON && !k.near.made) soon = k.near; else if (!k.mid.made) soon = k.mid }
        if (far && !whole) this.set(t, i, d > f0 && d < f1 ? 1 : 0)
      }
      if (far && !whole) t.all = -1
    }
    // The nearest first: what stands behind it is then not painted twice.
    const off = (a: Planted, b: Planted) => a.off - b.off
    for (const k of this.kinds.values()) { k.near.show(k.a.sort(off)); k.mid.show(k.b.sort(off)) }
    // One at each filling: the rider goes 9 m between two. Those needed at once are made where they are shown.
    if (soon && !soon.made) soon.prepare()
    this.away?.showSlots(this.distant)
  }
  /** For measuring: how many copies each level draws, and triangles, without shadows. */
  tally() { let near = 0, mid = 0, triangles = (this.away?.count ?? 0) * 4, draws = this.away?.count ? 1 : 0; for (const [key, k] of this.kinds) { const t = model(key), n = (g: Tree3['near']) => (g.wood.ids.length + g.leaves.ids.length) / 3; near += k.near.count; mid += k.mid.count; triangles += k.near.count * n(t.near) + k.mid.count * n(t.mid); draws += (k.near.count ? 2 : 0) + (k.mid.count ? 2 : 0) } return { near, mid, far: this.away?.count ?? 0, triangles, draws } }
}
