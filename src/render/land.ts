// Ground near and far. Near ground is a tree of square tiles, each with its own painted picture, finer close to the rider.
import * as THREE from 'three/webgpu'
import { mix, positionWorld, texture as sample, vec3 } from 'three/tsl'
import { groundLayer, leaning, surface } from './stock.ts'
import { inCore } from '../world/area.ts'
import type { City } from '../world/city.ts'
import type { Vec } from '../geo/coords.ts'
import { boxOf, Grid, within } from '../geo/polyline.ts'
import type { Ground } from '../world/ground.ts'
import type { PackTile } from '../world/pack.ts'
import { air } from './air.ts'
import { COLOUR, Painter } from './paint.ts'
import { lookOf } from './parkland.ts'

const TOP = 512, LEAF = 32
/** Beyond this many metres the ground is plain colours. */
const REACH = 1500
/** Width of a tile's picture. */
const dots = (size: number) => (size === LEAF ? 1024 : 512)
interface Tile { x: number; y: number; size: number; mesh: THREE.Mesh; texture: THREE.CanvasTexture; used: number; /** Painted before all that stands here was known. */ stale: boolean }

/** Road paint throws light back at dusk, as the real thing does, so lanes stay plain to see. Dark asphalt hardly changes. */
export function roadMaterial(map: THREE.Texture, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshStandardNodeMaterial({ map, side }), own = sample(map)
  const at = positionWorld.xz, s = surface('ground', groundLayer('asphalt'), at), o = surface('ground', groundLayer('asphaltOld'), at.mul(0.31))
  m.colorNode = own.rgb.mul(s.colour.div(s.mean)).mul(mix(vec3(1), o.colour.div(o.mean), 0.5)); m.roughnessNode = s.rough; m.normalNode = leaning(s.lean, at)
  m.emissiveNode = own.rgb.mul(own.r).mul(air.night).mul(0.42)
  return m
}
export class Land {
  readonly group = new THREE.Group()
  private city: City
  readonly painter: Painter
  private tiles = new Map<string, Tile>()
  /** Squares of the lattice where the pack has fine heights. The one at `x0`, `y0` fixes the lattice. */
  private roots: { x: number; y: number; plain: THREE.Mesh | null }[] = []
  private x0 = 0
  private y0 = 0
  private frame = 0
  private unmade = true
  private grids = new Map<number, THREE.BufferAttribute>()
  /** The pieces of a mapped shore whose sea has a level, by place. */
  private shore: Grid<[Vec, Vec]> | null = null
  painted = 0
  constructor(city: City, anisotropy: number) {
    this.city = city; this.painter = new Painter(city); this.anisotropy = anisotropy
    const grids = city.info.ground, x = (this.x0 = Math.min(...grids.map((g) => g.x))), y = (this.y0 = Math.min(...grids.map((g) => g.y))), sea = city.ground.shore
    if (sea && 'rings' in sea && sea.level !== undefined) { this.shore = new Grid(64); for (const ring of sea.rings) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], box = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; if (grids.some((g) => box[0] < g.x + g.nx * g.step && box[2] > g.x && box[1] < g.y + g.ny * g.step && box[3] > g.y)) this.shore!.add([a, b], box[0], box[1], box[2], box[3]) }) }
    for (let i = x; i < Math.max(...grids.map((g) => g.x + g.nx * g.step)); i += TOP) for (let j = y; j < Math.max(...grids.map((g) => g.y + g.ny * g.step)); j += TOP) if (grids.some((g) => i < g.x + g.nx * g.step && i + TOP > g.x && j < g.y + g.ny * g.step && j + TOP > g.y)) this.roots.push({ x: i, y: j, plain: null })
    const have = new Set(this.roots.map((r) => `${Math.floor((r.x - x) / TOP)},${Math.floor((r.y - y) / TOP)}`))
    this.group.add(farLand(city, (px, py) => have.has(`${Math.floor((px - x) / TOP)},${Math.floor((py - y) / TOP)}`)))
  }
  private anisotropy: number
  /** Something now stands here: ground already painted finely enough to show it is painted again, when there is time. */
  open(key: string, tile: PackTile) {
    const box = this.painter.put(key, tile)
    if (box) for (const t of this.tiles.values()) if (this.painter.shows(t.size, dots(t.size)) && box[0] < t.x + t.size && box[2] > t.x && box[1] < t.y + t.size && box[3] > t.y) t.stale = true
  }
  close(key: string) { this.painter.drop(key) }
  /** Chooses tiles for a viewpoint and paints at most `budget` new ones. Returns how many are still missing. */
  update(px: number, py: number, budget: number): number {
    this.frame++
    let missing = 0
    const want: [number, number, number][] = []
    const visit = (x: number, y: number, size: number) => {
      const dx = Math.max(x - px, 0, px - x - size), dy = Math.max(y - py, 0, py - y - size), d = Math.hypot(dx, dy)
      if (size > LEAF && d < size * 1.25) { const h = size / 2; for (const [i, j] of [[0, 0], [h, 0], [0, h], [h, h]]) visit(x + i, y + j, h) } else want.push([x, y, size])
    }
    const close = new Set(this.roots.filter(({ x, y }) => Math.hypot(Math.max(x - px, 0, px - x - TOP), Math.max(y - py, 0, py - y - TOP)) < REACH)), bare = new Set<string>()
    for (const { x, y } of close) visit(x, y, TOP)
    want.sort((a, b) => a[2] - b[2] || Math.hypot(a[0] + a[2] / 2 - px, a[1] + a[2] / 2 - py) - Math.hypot(b[0] + b[2] / 2 - px, b[1] + b[2] / 2 - py))
    const show = new Set<Tile>()
    for (const [x, y, size] of want) {
      let t = this.tiles.get(`${x},${y},${size}`)
      if (!t) {
        if (budget > 0) { budget--; t = this.make(x, y, size) } else {
          missing++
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
      const far = (r: { x: number; y: number }) => Math.hypot(r.x + TOP / 2 - px, r.y + TOP / 2 - py), todo = this.roots.filter((r) => !r.plain).sort((a, b) => far(a) - far(b))
      for (const r of todo.slice(0, 1)) { r.plain = this.plain(r.x, r.y); this.group.add(r.plain) }
      this.unmade = todo.length > 1; if (todo.length > 1 && far(todo[1]) < REACH + TOP * 2) missing++
    }
    for (const r of this.roots) { if (!r.plain) continue; const gap = bare.has(`${(r.x - this.x0) / TOP},${(r.y - this.y0) / TOP}`); r.plain.visible = !close.has(r) || gap; r.plain.position.y = close.has(r) ? -0.6 : 0 }
    for (const t of this.tiles.values()) { t.mesh.visible = show.has(t); if (t.mesh.visible) t.used = this.frame; t.mesh.position.y = 0 }
    // Where a stand-in larger tile overlaps finer ones, sink it a little so the finer picture wins.
    if (missing) for (const t of show) if (t.size > LEAF) t.mesh.position.y = -0.02 * Math.log2(t.size / LEAF)
    if (budget > 0) for (const t of show) if (t.stale && budget-- > 0) this.repaint(t)
    if (this.tiles.size > 220) for (const [k, t] of [...this.tiles].sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - 180)) if (!t.mesh.visible) { this.group.remove(t.mesh); t.mesh.dispose(); t.mesh.geometry.dispose(); (t.mesh.material as THREE.Material).dispose(); t.texture.dispose(); this.tiles.delete(k) }
    return missing
  }
  private make(x: number, y: number, size: number): Tile {
    const px = dots(size), canvas = document.createElement('canvas')
    canvas.width = canvas.height = px
    this.painter.paint(canvas.getContext('2d')!, x, y, size, px)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = this.anisotropy; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter
    const mesh = new THREE.Mesh(this.geometry(x, y, size), roadMaterial(texture))
    mesh.receiveShadow = true; mesh.matrixAutoUpdate = true
    this.group.add(mesh); this.painted++
    const t = { x, y, size, mesh, texture, used: this.frame, stale: false }
    this.tiles.set(`${x},${y},${size}`, t)
    return t
  }
  private repaint(t: Tile) {
    this.painter.paint((t.texture.image as HTMLCanvasElement).getContext('2d')!, t.x, t.y, t.size, dots(t.size)); t.texture.needsUpdate = true; t.stale = false; this.painted++
  }
  /** A square of ground without a picture: parks, water and town in one colour each. */
  private boxed: { a: City['streets']['areas'][number]; box: [number, number, number, number] }[] | null = null
  private plain(x0: number, y0: number): THREE.Mesh {
    const geo = this.geometry(x0, y0, TOP), p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), near = (this.boxed ??= this.city.streets.areas.filter((a) => a.kind !== 'pitch' && a.kind !== 'playground').map((a) => ({ a, box: boxOf(a.ring) }))).filter(({ box: [w, s, e, n] }) => w < x0 + TOP && e > x0 && s < y0 + TOP && n > y0)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = -p.getZ(i), over = near.findLast(({ a, box: [w, s, e, n] }) => x >= w && x <= e && y >= s && y <= n && within([x, y], a.ring))?.a
      const wet = geo.userData.wet as Uint8Array | undefined
      c.set(wet?.[i] ? COLOUR.water : over ? lookOf(over).base : !wet && this.city.ground.isSea(x, y) ? COLOUR.water : inCore(this.city.info, [x, y]) ? COLOUR.paved : '#a8a595'); col.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return new THREE.Mesh(geo, this.tint)
  }
  private tint = new THREE.MeshStandardNodeMaterial({ vertexColors: true })
  private geometry(x0: number, y0: number, size: number) {
    const n = size === LEAF ? 16 : 32, step = size / n, w = n + 3, g = this.city.ground, level = levelOf(g), near = level === undefined || !this.shore ? [] : [...this.shore.near(x0, y0, x0 + size, y0 + size)], wet = level === undefined ? null : new Uint8Array(w * w)
    let pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), uv = new Float32Array(w * w * 2)
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      // The outer ring is a skirt that hides cracks between tiles of different sizes.
      const u = Math.min(n, Math.max(0, i - 1)), v = Math.min(n, Math.max(0, j - 1)), skirt = u !== i - 1 || v !== j - 1, x = x0 + u * step, y = y0 + v * step, k = j * w + i, flat = wet !== null && g.isSea(x, y), m = flat ? UP : g.normal(x, y)
      if (flat) wet![k] = 1
      pos.set([x, (flat ? level! : g.height(x, y)) - (skirt ? size / 40 : 0), -y], k * 3); nor.set([m[0], m[2], -m[1]], k * 3); uv.set([u / n, v / n], k * 2)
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
    const cut = near.length ? brink(g, near, x0, y0, step, n, level!) : null
    if (cut) {
      const more = cut.at.length / 3, old = w * w, ids = Array.from(index.array), keep: number[] = [], grow = (a: Float32Array, b: number[]) => { const out = new Float32Array(a.length + b.length); out.set(a); out.set(b, a.length); return out }
      for (let q = 0; q < ids.length; q += 6) {
        const i = (q / 6) % (w - 1), j = Math.floor(q / 6 / (w - 1)), a = ids[q], b = ids[q + 1], d = ids[q + 2], c = ids[q + 5]
        // A piece of the skirt that would run from the land down to the water stands in the air: left out.
        if (i > 0 && j > 0 && i <= n && j <= n ? !cut.cells.has((j - 1) * n + i - 1) : wet![a] + wet![b] + wet![c] + wet![d] === 0 || wet![a] + wet![b] + wet![c] + wet![d] === 4) keep.push(...ids.slice(q, q + 6))
      }
      pos = grow(pos, cut.at.flatMap((v, i) => (i % 3 ? [] : [v, cut.at[i + 1], -cut.at[i + 2]]))); nor = grow(nor, cut.nor); uv = grow(uv, cut.uv.map((v, i) => (v - (i % 2 ? y0 : x0)) / size))
      geo.userData.wet = Uint8Array.from([...wet!, ...cut.wet]); index = new THREE.BufferAttribute(Uint16Array.from([...keep, ...Array.from({ length: more }, (_, i) => old + i)]), 1)
    } else if (wet) geo.userData.wet = wet
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geo.setIndex(index)
    geo.computeBoundingSphere()
    return geo
  }
}

const UP = [0, 0, 1]
/** How high the sea stands, where the pack says so. Elsewhere water lies as high as the ground says, as in San Francisco. */
const levelOf = ({ shore }: Ground) => (shore && 'rings' in shore ? shore.level : undefined)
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
function brink(g: Ground, near: [Vec, Vec][], x0: number, y0: number, step: number, n: number, level: number) {
  const cells = new Map<number, [Vec, Vec][]>(), at: number[] = [], nor: number[] = [], uv: number[] = [], wet: number[] = [], tops = new Map<number, number>()
  for (const l of near) {
    const [a, b] = l, lo = (p: number, q: number, o: number) => Math.max(0, Math.floor((Math.min(p, q) - o) / step - 1e-6)), hi = (p: number, q: number, o: number) => Math.min(n - 1, Math.floor((Math.max(p, q) - o) / step + 1e-6))
    for (let j = lo(a[1], b[1], y0); j <= hi(a[1], b[1], y0); j++) for (let i = lo(a[0], b[0], x0); i <= hi(a[0], b[0], x0); i++) if (through(l, x0 + i * step, y0 + j * step, step)) { const k = j * n + i, had = cells.get(k); if (had) had.push(l); else cells.set(k, [l]) }
  }
  // A corner in the water has the height of the land at the nearest place on the shore, so that the land ends as high as it came.
  const top = (i: number, j: number) => {
    const k = j * (n + 1) + i; let z = tops.get(k); if (z !== undefined) return z
    const x = x0 + i * step, y = y0 + j * step
    if (!g.isSea(x, y)) z = g.height(x, y); else { let best = Infinity, q: Vec = [x, y]; for (const [a, b] of near) { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1))), p: Vec = [a[0] + vx * t, a[1] + vy * t], d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; q = p } } z = Math.max(level, g.height(...q)) }
    tops.set(k, z); return z
  }
  const put = (p: Vec, z: number, m: readonly number[], from: Vec, sea: number) => { at.push(p[0], z, p[1]); nor.push(m[0], m[2], -m[1]); uv.push(...from); wet.push(sea) }
  for (const [k, lines] of cells) {
    const i = k % n, j = Math.floor(k / n), c = (u: number, v: number): Corner => [x0 + (i + u) * step, y0 + (j + v) * step, top(i + u, j + v)], a = c(0, 0), b = c(1, 0), d = c(1, 1), e = c(0, 1)
    let pieces: Corner[][] = [[a, b, d], [a, d, e]]
    for (const [p, q] of lines) pieces = pieces.flatMap((l) => [half(l, p, q, 1), half(l, p, q, -1)]).filter((l) => l.length > 2 && area(l) > 1e-5)
    for (const l of pieces) {
      const sea = g.isSea(...middle(l)), look = (p: Corner) => (sea ? UP : g.normal(p[0], p[1]))
      for (let t = 1; t + 1 < l.length; t++) for (const p of [l[0], l[t], l[t + 1]]) put([p[0], p[1]], sea ? level : p[2], look(p), [p[0], p[1]], +sea)
      if (sea) continue
      // The drop, wherever an edge of the land lies on the shore.
      l.forEach((p, t) => {
        const q = l[(t + 1) % l.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-4) return
        const out = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0], h: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
        if (!lines.some(([a, b]) => { const M = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p, q].every((o) => Math.abs((b[0] - a[0]) * (o[1] - a[1]) - (b[1] - a[1]) * (o[0] - a[0])) / M < 1e-3) }) || !g.isSea(h[0] + out[0] * 0.02, h[1] + out[1] * 0.02)) return
        // Coloured by the brink that is painted along the edge.
        const from = (o: Corner): Vec => { const s = 0.15; return [o[0] - out[0] * s, o[1] - out[1] * s] }, foot = level - 0.4
        for (const [o, z] of [[q, q[2]], [p, p[2]], [p, foot], [q, q[2]], [p, foot], [q, foot]] as [Corner, number][]) put([o[0], o[1]], z, out, from(o), 0)
      })
    }
  }
  return cells.size ? { cells: new Set(cells.keys()), at, nor, uv, wet } : null
}

/** The hills beyond the pack: real heights, plain colour. */
function farLand(city: City, fine: (x: number, y: number) => boolean) {
  const { x, y, stepX, stepY, nx, ny } = city.info.far, z = city.far, base = city.info.base ?? 0, level = levelOf(city.ground), water = city.streets.areas.filter((a) => a.kind === 'water' && a.ring.length > 40), pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), c = new THREE.Color()
  const covered = (px: number, py: number, pad: number) => (pad ? [[pad, pad], [pad, -pad], [-pad, pad], [-pad, -pad]].every(([a, b]) => fine(px + a, py + b)) : fine(px, py))
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, px = x + i * stepX, py = y + j * stepY, own = z[k] / 100 + base, sea = city.ground.isSea(px, py, own), h = sea ? level ?? own : own, up = (z[Math.min(k + 1, j * nx + nx - 1)] - z[k]) / 100 / stepX, side = j + 1 < ny ? (z[k + nx] - z[k]) / 100 / stepY : 0
    pos.set([px, covered(px, py, 0) ? h - 25 : h - 1.5, -py], k * 3)
    if (sea || water.some((a) => within([px, py], a.ring))) c.set(sea && level !== undefined ? COLOUR.water : '#86a9bd'); else if (Math.hypot(up, side) > 0.17) c.set(city.settings.bare ? '#a59f90' : '#8b9a68'); else c.set('#b7b3a6')
    col.set([c.r, c.g, c.b], k * 3)
  }
  const ids: number[] = []
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i
    if (covered(x + i * stepX, y + j * stepY, 90) && covered(x + (i + 1) * stepX, y + (j + 1) * stepY, 90)) continue
    ids.push(a, a + 1, a + nx + 1, a, a + nx + 1, a + nx)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(ids); geo.computeVertexNormals()
  return new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ vertexColors: true }))
}
