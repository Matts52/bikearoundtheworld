// Ground near and far. Near ground is a tree of square tiles, each with its own painted picture, finer close to the rider.
import * as THREE from 'three/webgpu'
import { texture as sample } from 'three/tsl'
import { inCore } from '../world/area.ts'
import type { City } from '../world/city.ts'
import { boxOf, within } from '../geo/polyline.ts'
import { SEA } from '../world/ground.ts'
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
  const m = new THREE.MeshLambertNodeMaterial({ map, side }), own = sample(map)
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
  painted = 0
  constructor(city: City, anisotropy: number) {
    this.city = city; this.painter = new Painter(city); this.anisotropy = anisotropy
    const grids = city.info.ground, x = (this.x0 = Math.min(...grids.map((g) => g.x))), y = (this.y0 = Math.min(...grids.map((g) => g.y)))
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
    if (this.tiles.size > 220) for (const [k, t] of [...this.tiles].sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - 180)) if (!t.mesh.visible) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); (t.mesh.material as THREE.Material).dispose(); t.texture.dispose(); this.tiles.delete(k) }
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
      c.set(over ? lookOf(over).base : this.city.ground.height(x, y) < SEA ? COLOUR.water : inCore(this.city.info, [x, y]) ? COLOUR.paved : '#a8a595'); col.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return new THREE.Mesh(geo, this.tint)
  }
  private tint = new THREE.MeshLambertNodeMaterial({ vertexColors: true })
  private geometry(x0: number, y0: number, size: number) {
    const n = size === LEAF ? 16 : 32, step = size / n, w = n + 3, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), uv = new Float32Array(w * w * 2), g = this.city.ground
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      // The outer ring is a skirt that hides cracks between tiles of different sizes.
      const u = Math.min(n, Math.max(0, i - 1)), v = Math.min(n, Math.max(0, j - 1)), skirt = u !== i - 1 || v !== j - 1, x = x0 + u * step, y = y0 + v * step, k = j * w + i, m = g.normal(x, y)
      pos.set([x, g.height(x, y) - (skirt ? size / 40 : 0), -y], k * 3); nor.set([m[0], m[2], -m[1]], k * 3); uv.set([u / n, v / n], k * 2)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    let index = this.grids.get(w)
    if (!index) {
      const ids = new Uint16Array((w - 1) * (w - 1) * 6)
      let o = 0
      for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; ids.set([a, b, d, a, d, c], o); o += 6 }
      this.grids.set(w, (index = new THREE.BufferAttribute(ids, 1)))
    }
    geo.setIndex(index)
    geo.computeBoundingSphere()
    return geo
  }
}

/** The hills beyond the pack: real heights, plain colour. */
function farLand(city: City, fine: (x: number, y: number) => boolean) {
  const { x, y, stepX, stepY, nx, ny } = city.info.far, z = city.far, base = city.info.base ?? 0, water = city.streets.areas.filter((a) => a.kind === 'water' && a.ring.length > 40), pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3), c = new THREE.Color()
  const covered = (px: number, py: number, pad: number) => (pad ? [[pad, pad], [pad, -pad], [-pad, pad], [-pad, -pad]].every(([a, b]) => fine(px + a, py + b)) : fine(px, py))
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, px = x + i * stepX, py = y + j * stepY, h = z[k] / 100 + base, up = (z[Math.min(k + 1, j * nx + nx - 1)] - z[k]) / 100 / stepX, side = j + 1 < ny ? (z[k + nx] - z[k]) / 100 / stepY : 0
    pos.set([px, covered(px, py, 0) ? h - 25 : h - 1.5, -py], k * 3)
    if ((h < SEA && !base) || water.some((a) => within([px, py], a.ring))) c.set('#86a9bd'); else if (Math.hypot(up, side) > 0.17) c.set('#8b9a68'); else c.set('#b7b3a6')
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
  return new THREE.Mesh(geo, new THREE.MeshLambertNodeMaterial({ vertexColors: true }))
}
