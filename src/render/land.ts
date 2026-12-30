// Ground near and far. Near ground is a tree of square tiles, each with small pictures that say what lies where, finer close to the rider. One material shows them all (ground.ts).
import * as THREE from 'three/webgpu'
import { inCore } from '../world/area.ts'
import type { City } from '../world/city.ts'
import type { Vec } from '../geo/coords.ts'
import { boxOf, Grid, within } from '../geo/polyline.ts'
import type { Ground } from '../world/ground.ts'
import type { PackTile } from '../world/pack.ts'
import { crew, DRY, dressGround, dressWater, groundMaterial, type Pictures, pictures, plainMaterial, waterline } from './ground.ts'
import { COLOUR, Painter } from './paint.ts'
import { riverSheet } from './river.ts'
import { inkOf, NAMES, Pen, SURFACES } from './pen.ts'
import { lookOf } from './parkland.ts'

const TOP = 512, LEAF = 16
/** From this far off squares without a picture are drawn nine at a time and show one point in four each way, metres: a twelfth of the triangles and a ninth of the draw calls. */
const COARSE = 2000, SIDE = 3
/** Beyond this many metres the ground is plain colours. */
const REACH = 1500
/** Width of a tile's picture: 3 cm a dot under the wheels. Edges are drawn between the dots, so they stay sharp. */
const dots = (size: number) => (size > 256 ? 256 : 512)
/** Squares larger than this show no dirt and no leaves. */
const DIRTY = 128
/** Squares kept beyond those in sight, in case the rider turns back. */
const SPARE = 24
const CLOSE = 350
/** Script time for writing down what lies on new squares, milliseconds: in a frame of a ride, and while nobody rides yet. */
const RIDING = 1.2, WAITING = 25
interface Tile { x: number; y: number; size: number; mesh: THREE.Mesh; own: Pictures; used: number; /** Painted before all that stands here was known. */ stale: boolean }
/** A square on its way: written down a little in each frame, then drawn by a worker. */
interface Job { key: string; x: number; y: number; size: number; work: Generator<void, THREE.BufferGeometry | null>; pen: Pen }

/** The colour that a surface has from far away. */
const seen = (colour: string) => { const i = inkOf(colour); return i && i.sheet === 0 && colour !== COLOUR.water ? SURFACES[NAMES[i.n]].tint : colour }
export class Land {
  readonly group = new THREE.Group()
  private city: City
  readonly painter: Painter
  private tiles = new Map<string, Tile>()
  /** Squares of the lattice where the pack has fine heights. The one at `x0`, `y0` fixes the lattice. */
  private roots: { x: number; y: number; plain: THREE.Mesh | null }[] = []
  /** Nine squares at a time, for when they are far off. `few` leaves out those that the shore cuts: they stay as they are. */
  private blocks = new Map<string, { squares: Land['roots']; few: THREE.Mesh | null; in: Set<Land['roots'][number]> }>()
  private x0 = 0
  private y0 = 0
  private frame = 0
  private unmade = true
  private grids = new Map<number, THREE.BufferAttribute>()
  /** The pieces of a mapped shore whose sea has a level, by place. */
  private shore: Grid<[Vec, Vec]> | null = null
  painted = 0
  /** How many of the missing squares lie within `CLOSE` metres: the start of a ride waits for these and no others. */
  lacking = 0
  /** The longest single stretch of script that ground work took in a frame, milliseconds, and the bytes its pictures hold. Read by the probes. */
  worst = 0
  bytes = 0
  private drawers = crew()
  private job: Job | null = null
  /** Squares that a worker has, or whose pictures have come and wait to be hung. */
  private away = new Set<string>()
  private came: { job: Job; geometry: THREE.BufferGeometry | null; own: Pictures }[] = []
  private material = groundMaterial()
  constructor(city: City, anisotropy: number) {
    dressGround(city.settings.id); dressWater(city.settings.id); this.city = city; this.painter = new Painter(city); this.anisotropy = anisotropy
    const grids = city.info.ground, x = (this.x0 = Math.min(...grids.map((g) => g.x))), y = (this.y0 = Math.min(...grids.map((g) => g.y))), sea = city.ground.shore
    if (sea && 'rings' in sea && (sea.level !== undefined || sea.flow)) { this.shore = new Grid(64); for (const ring of sea.rings) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], box = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; if (grids.some((g) => box[0] < g.x + g.nx * g.step + TOP && box[2] > g.x - TOP && box[1] < g.y + g.ny * g.step + TOP && box[3] > g.y - TOP)) this.shore!.add([a, b], box[0], box[1], box[2], box[3]) }) }
    for (let i = x; i < Math.max(...grids.map((g) => g.x + g.nx * g.step)); i += TOP) for (let j = y; j < Math.max(...grids.map((g) => g.y + g.ny * g.step)); j += TOP) if (grids.some((g) => i < g.x + g.nx * g.step && i + TOP > g.x && j < g.y + g.ny * g.step && j + TOP > g.y)) this.roots.push({ x: i, y: j, plain: null })
    for (const r of this.roots) { const k = `${Math.floor((r.x - x) / TOP / SIDE)},${Math.floor((r.y - y) / TOP / SIDE)}`, b = this.blocks.get(k); if (b) b.squares.push(r); else this.blocks.set(k, { squares: [r], few: null, in: new Set() }) }
    waterline.value = sea && 'rings' in sea && sea.flow ? sea.level ?? DRY : DRY
    const cols = Math.max(...this.roots.map((r) => Math.floor((r.x - x) / TOP))) + 1, have = new Uint8Array(cols * (Math.max(...this.roots.map((r) => Math.floor((r.y - y) / TOP))) + 1)); for (const r of this.roots) have[Math.floor((r.y - y) / TOP) * cols + Math.floor((r.x - x) / TOP)] = 1
    this.group.add(farLand(city, (px, py) => { const i = Math.floor((px - x) / TOP), j = Math.floor((py - y) / TOP); return i >= 0 && i < cols && j >= 0 && have[j * cols + i] === 1 }))
    if (sea && 'rings' in sea && sea.flow) this.group.add(riverSheet(sea.rings, sea.flow))
  }
  private anisotropy: number
  /** Something now stands here: ground already painted finely enough to show it is painted again, when there is time. */
  open(key: string, tile: PackTile) {
    const box = this.painter.put(key, tile)
    if (box) for (const t of this.tiles.values()) if (this.painter.shows(t.size, dots(t.size)) && box[0] < t.x + t.size && box[2] > t.x && box[1] < t.y + t.size && box[3] > t.y) t.stale = true
  }
  close(key: string) { this.painter.drop(key) }
  /** Chooses tiles for a viewpoint and gets on with the missing ones, nearest first: a little for a `budget` of 1, more for a larger one. Returns how many are still missing. */
  update(px: number, py: number, budget: number): number {
    this.frame++
    const since = performance.now(), end = since + (budget > 1 ? WAITING : RIDING), todo: [number, number, number][] = []
    for (const c of this.came.splice(0, budget > 1 ? Infinity : 2)) this.hang(c)
    let missing = 0; this.lacking = 0
    const want: [number, number, number][] = []
    const visit = (x: number, y: number, size: number) => {
      const dx = Math.max(x - px, 0, px - x - size), dy = Math.max(y - py, 0, py - y - size), d = Math.hypot(dx, dy)
      if (size > LEAF && d < (size === LEAF * 2 ? size * 0.45 : size * 1.25)) { const h = size / 2; for (const [i, j] of [[0, 0], [h, 0], [0, h], [h, h]]) visit(x + i, y + j, h) } else want.push([x, y, size])
    }
    const close = new Set(this.roots.filter(({ x, y }) => Math.hypot(Math.max(x - px, 0, px - x - TOP), Math.max(y - py, 0, py - y - TOP)) < REACH)), bare = new Set<string>()
    for (const { x, y } of close) visit(x, y, TOP)
    want.sort((a, b) => a[2] - b[2] || Math.hypot(a[0] + a[2] / 2 - px, a[1] + a[2] / 2 - py) - Math.hypot(b[0] + b[2] / 2 - px, b[1] + b[2] / 2 - py))
    const show = new Set<Tile>()
    for (const [x, y, size] of want) {
      let t = this.tiles.get(`${x},${y},${size}`)
      if (!t) {
        {
          missing++; todo.push([x, y, size]); if (Math.hypot(Math.max(x - px, 0, px - x - size), Math.max(y - py, 0, py - y - size)) < CLOSE) this.lacking++
          // Until it is painted, keep whatever already covers this place: a larger tile, or smaller ones.
          for (let s = size * 2; s <= TOP && !t; s *= 2) { const bx = this.x0 + Math.floor((x - this.x0) / s) * s, by = this.y0 + Math.floor((y - this.y0) / s) * s; t = this.tiles.get(`${bx},${by},${s}`) }
          if (!t) bare.add(`${Math.floor((x - this.x0) / TOP)},${Math.floor((y - this.y0) / TOP)}`)
          if (!t) for (const o of this.tiles.values()) if (o.size < size && o.x >= x && o.y >= y && o.x < x + size && o.y < y + size) show.add(o)
        }
      }
      if (t) show.add(t)
    }
    // Plain ground stands in where nothing is painted yet, a little lower so that painted tiles beside it win.
    // Its squares are made as they are needed, the nearest first: all of them at once held up the start for most of a second.
    if (this.unmade) {
      const far = (r: { x: number; y: number }) => Math.hypot(r.x + TOP / 2 - px, r.y + TOP / 2 - py), bald = this.roots.filter((r) => !r.plain).sort((a, b) => far(a) - far(b))
      for (const r of bald.slice(0, 1)) { r.plain = this.plain(r.x, r.y); this.group.add(r.plain) }
      this.unmade = bald.length > 1; if (bald.length > 1 && far(bald[1]) < REACH + TOP * 2) missing++
    }
    const distant = new Set<Land['roots'][number]>()
    for (const b of this.blocks.values()) {
      const off = Math.min(...b.squares.map(({ x, y }) => Math.hypot(Math.max(x - px, 0, px - x - TOP), Math.max(y - py, 0, py - y - TOP)))) > COARSE
      if (off && !b.few && b.squares.every((r) => r.plain)) this.thin(b)
      if (b.few) b.few.visible = off
      if (off && b.few) for (const r of b.in) distant.add(r)
    }
    for (const r of this.roots) { if (!r.plain) continue; const gap = bare.has(`${(r.x - this.x0) / TOP},${(r.y - this.y0) / TOP}`); r.plain.visible = !distant.has(r) && (!close.has(r) || gap); r.plain.position.y = close.has(r) ? -0.6 : 0 }
    for (const t of this.tiles.values()) { t.mesh.visible = show.has(t); if (t.mesh.visible) t.used = this.frame; t.mesh.position.y = 0 }
    // Where a stand-in larger tile overlaps finer ones, sink it a little so the finer picture wins.
    if (missing) for (const t of show) if (t.size > LEAF) t.mesh.position.y = -0.02 * Math.log2(t.size / LEAF)
    if (!missing) for (const t of show) if (t.stale) todo.push([t.x, t.y, t.size])
    if (this.tiles.size > show.size + SPARE) for (const [k, t] of [...this.tiles].sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - show.size - SPARE)) if (!t.mesh.visible) { this.forget(t); this.tiles.delete(k) }
    this.toil(todo, end); if (budget <= 1) this.worst = Math.max(this.worst, performance.now() - since)
    return missing
  }
  /** Squares are being painted, for the first time or again. */
  get pending() { return !!this.job || this.away.size > 0 || this.came.length > 0 }
  /** The renderer remembers each mesh, and so its arrays, until the mesh is told to go. The material is everyone's. */
  private forget(t: Tile) { this.group.remove(t.mesh); t.mesh.dispose(); t.mesh.geometry.dispose(); this.strip(t.own) }
  private strip(p: Pictures) { p.what.dispose(); p.grime?.dispose(); this.bytes -= p.bytes }
  private toil(todo: [number, number, number][], end: number) {
    for (let i = 0; this.job || i < todo.length;) {
      if (!this.job) {
        const [x, y, size] = todo[i++]
        const key = `${x},${y},${size}`
        if (this.away.has(key)) continue
        if (this.away.size >= this.drawers.room) return
        const pen = new Pen(), had = this.tiles.get(key); if (had) had.stale = false
        this.job = { key, x, y, size, pen, work: this.write(pen, x, y, size, !had) }; this.away.add(key)
      }
      // One square is begun and ended before the next, whatever the rider has done since.
      for (;;) {
        if (performance.now() >= end) return
        const job = this.job, step = job.work.next()
        if (!step.done) continue
        const px = dots(job.size); this.job = null
        this.drawers.draw(job.pen.done(), px, px, job.size <= DIRTY, (d) => { const own = pictures(d, this.anisotropy); this.bytes += own.bytes; this.came.push({ job, geometry: step.value, own }) }); break
      }
    }
    if (this.drawers.room === Infinity) for (const c of this.came.splice(0)) this.hang(c)
  }
  private *write(pen: Pen, x: number, y: number, size: number, shape: boolean): Generator<void, THREE.BufferGeometry | null> {
    yield* this.painter.steps(pen as unknown as CanvasRenderingContext2D, x, y, size, dots(size)); yield
    return shape ? this.geometry(x, y, size) : null
  }
  /** Puts up a square whose pictures have come, or changes the pictures of one that stands. */
  private hang({ job: { key, x, y, size }, geometry, own }: { job: Job; geometry: THREE.BufferGeometry | null; own: Pictures }) {
    this.away.delete(key); this.painted++
    let t = this.tiles.get(key)
    if (t) { this.strip(t.own); t.own = own; geometry?.dispose() } else {
      const mesh = new THREE.Mesh(geometry ?? this.geometry(x, y, size), this.material); mesh.receiveShadow = true; mesh.visible = false; this.group.add(mesh)
      t = { x, y, size, mesh, own, used: this.frame, stale: false }; this.tiles.set(key, t)
    }
    t.mesh.userData.what = own.what; t.mesh.userData.grime = own.grime ?? undefined
  }
  /** A square of ground without a picture: parks, water and town in one colour each. */
  private boxed: { a: City['streets']['areas'][number]; box: [number, number, number, number] }[] | null = null
  private plain(x0: number, y0: number): THREE.Mesh {
    const geo = this.geometry(x0, y0, TOP), p = geo.attributes.position, col = new Float32Array(p.count * 3), damp = new Float32Array(p.count), c = new THREE.Color(), near = (this.boxed ??= this.city.streets.areas.filter((a) => a.kind !== 'pitch' && a.kind !== 'playground').map((a) => ({ a, box: boxOf(a.ring) }))).filter(({ box: [w, s, e, n] }) => w < x0 + TOP && e > x0 && s < y0 + TOP && n > y0)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = -p.getZ(i), over = near.findLast(({ a, box: [w, s, e, n] }) => x >= w && x <= e && y >= s && y <= n && within([x, y], a.ring))?.a
      const wet = geo.userData.wet as Uint8Array | undefined
      c.set(wet?.[i] ? COLOUR.water : over ? seen(lookOf(over).base) : !wet && this.city.ground.isSea(x, y) ? COLOUR.water : seen(inCore(this.city.info, [x, y]) ? COLOUR.paved : COLOUR.bare)); col.set([c.r, c.g, c.b], i * 3); if (wet?.[i] || over?.kind === 'water' || (!wet && !over && this.city.ground.isSea(x, y))) damp[i] = 1
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('wet', new THREE.BufferAttribute(damp, 1))
    return new THREE.Mesh(geo, plainMaterial())
  }
  /** One mesh of few triangles for the squares of a block. */
  private thin(b: { squares: Land['roots']; few: THREE.Mesh | null; in: Set<Land['roots'][number]> }) {
    const w = 35, pick = [0, 1, 5, 9, 13, 17, 21, 25, 29, 33, 34], n = pick.length, whole = this.grids.get(w), own = b.squares.filter((r) => r.plain!.geometry.index === whole), g = new THREE.BufferGeometry(), ids: number[] = []
    own.forEach((_, q) => { for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) { const a = q * n * n + j * n + i; ids.push(a, a + 1, a + n + 1, a, a + n + 1, a + n) } })
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['wet', 1]] as const) {
      const out = new Float32Array(own.length * n * n * size); let o = 0
      for (const r of own) { const from = r.plain!.geometry.attributes[name].array; for (const j of pick) for (const i of pick) for (let k = 0; k < size; k++) out[o++] = from[(j * w + i) * size + k] }
      g.setAttribute(name, new THREE.BufferAttribute(out, size))
    }
    g.setIndex(ids); if (own.length) g.computeBoundingSphere()
    b.few = new THREE.Mesh(g, plainMaterial()); b.few.visible = false; b.in = new Set(own); if (own.length) this.group.add(b.few)
  }
  private geometry(x0: number, y0: number, size: number) {
    const n = size <= 32 ? 16 : 32, step = size / n, w = n + 3, g = this.city.ground, level = g.water, known = level(x0, y0) !== undefined, river = isRiver(g), near = !known || !this.shore ? [] : [...this.shore.near(x0, y0, x0 + size, y0 + size)], wet = known ? new Uint8Array(w * w) : null
    let pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), uv = new Float32Array(w * w * 2)
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      // The outer ring is a skirt that hides cracks between tiles of different sizes.
      const u = Math.min(n, Math.max(0, i - 1)), v = Math.min(n, Math.max(0, j - 1)), skirt = u !== i - 1 || v !== j - 1, x = x0 + u * step, y = y0 + v * step, k = j * w + i, flat = wet !== null && g.isSea(x, y), m = flat ? UP : g.normal(x, y)
      if (flat) wet![k] = 1
      pos.set([x, (flat ? level(x, y)! : g.height(x, y)) - (skirt ? size / 40 : 0), -y], k * 3); nor.set([m[0], m[2], -m[1]], k * 3); uv.set([u / n, v / n], k * 2)
    }
    const geo = new THREE.BufferGeometry()
    let index = this.grids.get(w)
    if (!index) {
      const ids = new Uint16Array((w - 1) * (w - 1) * 6)
      let o = 0
      for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; ids.set([a, b, d, a, d, c], o); o += 6 }
      this.grids.set(w, (index = new THREE.BufferAttribute(ids, 1)))
    }
    // Where the shore runs through, the squares it crosses are cut along it: land up to the line, a drop, and flat water.
    const cut = near.length ? brink(g, near, x0, y0, step, n) : null
    if (cut) {
      const more = cut.at.length / 3, old = w * w, ids = Array.from(index.array), keep: number[] = [], grow = (a: Float32Array, b: number[]) => { const out = new Float32Array(a.length + b.length); out.set(a); out.set(b, a.length); return out }
      for (let q = 0; q < ids.length; q += 6) {
        const i = (q / 6) % (w - 1), j = Math.floor(q / 6 / (w - 1)), a = ids[q], b = ids[q + 1], d = ids[q + 2], c = ids[q + 5]
        // A piece of the skirt that would run from the land down to the water stands in the air: left out.
        if (i > 0 && j > 0 && i <= n && j <= n ? !cut.cells.has((j - 1) * n + i - 1) : wet![a] + wet![b] + wet![c] + wet![d] === 0 || wet![a] + wet![b] + wet![c] + wet![d] === 4) { if (!river || !(wet![a] && wet![b] && wet![c] && wet![d])) keep.push(...ids.slice(q, q + 6)) }
      }
      pos = grow(pos, cut.at.flatMap((v, i) => (i % 3 ? [] : [v, cut.at[i + 1], -cut.at[i + 2]]))); nor = grow(nor, cut.nor); uv = grow(uv, cut.uv.map((v, i) => (v - (i % 2 ? y0 : x0)) / size))
      geo.userData.wet = Uint8Array.from([...wet!, ...cut.wet]); index = new THREE.BufferAttribute(Uint16Array.from([...keep, ...Array.from({ length: more }, (_, i) => old + i)]), 1)
    } else if (wet) {
      geo.userData.wet = wet
      // All water, or all land.
      if (river && wet.includes(1)) { const ids = Array.from(index.array), keep: number[] = []; for (let q = 0; q < ids.length; q += 3) if (!(wet[ids[q]] && wet[ids[q + 1]] && wet[ids[q + 2]])) keep.push(ids[q], ids[q + 1], ids[q + 2]); index = new THREE.BufferAttribute(Uint16Array.from(keep), 1) }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geo.setIndex(index)
    geo.computeBoundingSphere()
    return geo
  }
}

const UP = [0, 0, 1]
/** Is the water of the mapped shore a river? It has a sheet of its own (river.ts) from end to end, so the squares of ground leave it out: one water, near and far. */
const isRiver = ({ shore }: Ground) => !!shore && 'rings' in shore && !!shore.flow
type Corner = [number, number, number]
/** The part of a flat piece on one hand of the line through a and b: 1 left, -1 right. */
function half(piece: Corner[], a: Vec, b: Vec, hand: 1 | -1): Corner[] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, off = piece.map((p) => (hand * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]))) / L), out: Corner[] = []
  piece.forEach((p, i) => {
    const j = (i + 1) % piece.length, q = piece[j]
    if (off[i] >= -1e-6) out.push(p)
    if ((off[i] > 1e-6 && off[j] < -1e-6) || (off[i] < -1e-6 && off[j] > 1e-6)) { const t = off[i] / (off[i] - off[j]); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]) }
  })
  return out
}
const middle = (l: Corner[]): Vec => [l.reduce((t, p) => t + p[0], 0) / l.length, l.reduce((t, p) => t + p[1], 0) / l.length]
const area = (l: Corner[]) => Math.abs(l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
/** Does a piece of the shore pass through this square? */
const through = ([a, b]: [Vec, Vec], x: number, y: number, s: number) => {
  let t0 = 0, t1 = 1
  for (const [p, d, lo] of [[a[0], b[0] - a[0], x], [a[1], b[1] - a[1], y]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > lo + s) return false; continue } const u = (lo - p) / d, v = (lo + s - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)) }
  return t0 < t1
}
/** Cuts the squares of a tile that the shore runs through, and says which they are. The land keeps the height of the ground, so wheels stay on what is drawn; the water is flat. */
function brink(g: Ground, near: [Vec, Vec][], x0: number, y0: number, step: number, n: number) {
  const level = (x: number, y: number) => g.water(x, y)!, river = isRiver(g), cells = new Map<number, [Vec, Vec][]>(), at: number[] = [], nor: number[] = [], uv: number[] = [], wet: number[] = [], tops = new Map<number, number>()
  for (const l of near) {
    const [a, b] = l, lo = (p: number, q: number, o: number) => Math.max(0, Math.floor((Math.min(p, q) - o) / step - 1e-6)), hi = (p: number, q: number, o: number) => Math.min(n - 1, Math.floor((Math.max(p, q) - o) / step + 1e-6))
    for (let j = lo(a[1], b[1], y0); j <= hi(a[1], b[1], y0); j++) for (let i = lo(a[0], b[0], x0); i <= hi(a[0], b[0], x0); i++) if (through(l, x0 + i * step, y0 + j * step, step)) { const k = j * n + i, had = cells.get(k); if (had) had.push(l); else cells.set(k, [l]) }
  }
  // A corner in the water has the height of the land at the nearest place on the shore, so that the land ends as high as it came.
  const top = (i: number, j: number) => {
    const k = j * (n + 1) + i; let z = tops.get(k); if (z !== undefined) return z
    const x = x0 + i * step, y = y0 + j * step
    if (!g.isSea(x, y)) z = g.height(x, y); else { let best = Infinity, q: Vec = [x, y]; for (const [a, b] of near) { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1))), p: Vec = [a[0] + vx * t, a[1] + vy * t], d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; q = p } } z = Math.max(level(...q), g.height(...q)) }
    tops.set(k, z); return z
  }
  const put = (p: Vec, z: number, m: readonly number[], from: Vec, sea: number) => { at.push(p[0], z, p[1]); nor.push(m[0], m[2], -m[1]); uv.push(...from); wet.push(sea) }
  for (const [k, lines] of cells) {
    const i = k % n, j = Math.floor(k / n), c = (u: number, v: number): Corner => [x0 + (i + u) * step, y0 + (j + v) * step, top(i + u, j + v)], a = c(0, 0), b = c(1, 0), d = c(1, 1), e = c(0, 1)
    let pieces: Corner[][] = [[a, b, d], [a, d, e]]
    for (const [p, q] of lines) pieces = pieces.flatMap((l) => [half(l, p, q, 1), half(l, p, q, -1)]).filter((l) => l.length > 2 && area(l) > 1e-5)
    for (const l of pieces) {
      const sea = g.isSea(...middle(l)), look = (p: Corner) => (sea ? UP : g.normal(p[0], p[1]))
      if (sea && river) continue
      for (let t = 1; t + 1 < l.length; t++) for (const p of [l[0], l[t], l[t + 1]]) put([p[0], p[1]], sea ? level(p[0], p[1]) : p[2], look(p), [p[0], p[1]], +sea)
      if (sea) continue
      // The drop, wherever an edge of the land lies on the shore.
      l.forEach((p, t) => {
        const q = l[(t + 1) % l.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-4) return
        const out = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0], h: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
        if (!lines.some(([a, b]) => { const M = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p, q].every((o) => Math.abs((b[0] - a[0]) * (o[1] - a[1]) - (b[1] - a[1]) * (o[0] - a[0])) / M < 1e-3) }) || !g.isSea(h[0] + out[0] * 0.02, h[1] + out[1] * 0.02)) return
        // Coloured by the brink that is painted along the edge.
        const from = (o: Corner): Vec => { const s = 0.15; return [o[0] - out[0] * s, o[1] - out[1] * s] }, foot = level(...h) - 0.4
        for (const [o, z] of [[q, q[2]], [p, p[2]], [p, foot], [q, q[2]], [p, foot], [q, foot]] as [Corner, number][]) put([o[0], o[1]], z, out, from(o), 0)
      })
    }
  }
  return cells.size ? { cells: new Set(cells.keys()), at, nor, uv, wet } : null
}

/** The hills beyond the pack: real heights, plain colour. */
function farLand(city: City, fine: (x: number, y: number) => boolean) {
  const { x, y, stepX, stepY, nx, ny } = city.info.far, z = city.far, base = city.info.base ?? 0, level = city.ground.water, water = city.streets.areas.filter((a) => a.kind === 'water' && a.ring.length > 40), pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), damp = new Float32Array(nx * ny), WET = new THREE.Color(COLOUR.water), STEEP = new THREE.Color(city.settings.bare ? '#8d8471' : '#5f6a40'), FLAT = new THREE.Color('#807b70')
  const covered = (px: number, py: number, pad: number) => (pad ? [[pad, pad], [pad, -pad], [-pad, pad], [-pad, -pad]].every(([a, b]) => fine(px + a, py + b)) : fine(px, py))
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, px = x + i * stepX, py = y + j * stepY, own = z[k] / 100 + base; let c = FLAT; const sea = city.ground.isSea(px, py, own), h = sea ? level(px, py) ?? own : own, up = (z[Math.min(k + 1, j * nx + nx - 1)] - z[k]) / 100 / stepX, side = j + 1 < ny ? (z[k + nx] - z[k]) / 100 / stepY : 0
    pos.set([px, covered(px, py, 0) ? h - 25 : h - 1.5, -py], k * 3)
    if (sea || water.some((a) => within([px, py], a.ring))) { c = WET; damp[k] = 1 } else if (Math.hypot(up, side) > 0.17) c = STEEP
    col.set([c.r, c.g, c.b], k * 3)
  }
  const ids: number[] = []
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i
    if (covered(x + i * stepX, y + j * stepY, 90) && covered(x + (i + 1) * stepX, y + (j + 1) * stepY, 90)) continue
    ids.push(a, a + 1, a + nx + 1, a, a + nx + 1, a + nx)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('wet', new THREE.BufferAttribute(damp, 1)); geo.setIndex(ids); geo.computeVertexNormals()
  return new THREE.Mesh(geo, plainMaterial())
}
