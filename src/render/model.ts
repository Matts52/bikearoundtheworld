// What the models of single sights are built with: the walls and solid pieces every house is made of (facade.ts), put together in the sight's own axes.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { area } from '../geo/polyline.ts'
import { hash } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { outline, roofOf } from '../world/fronts.ts'
import type { Landmark } from '../world/pack.ts'
import { mirror } from './mirror.ts'
import { type Pane, solidMaterial, Solids, type Stuff, wallMaterial, Walls } from './facade.ts'

export type P3 = [number, number, number]
/** What a wall is made of and how its openings lie. Pitch and storey are fitted to whole ones. */
export interface Skin { tint: string; stuff?: Stuff; trim?: string; pitch?: number; tall?: number; /** Width, height and height over the floor of an opening. Left out: a blank wall. */ win?: [number, number, number]; rise?: number; fill?: Pane['fill']; panes?: Pane['panes']; round?: Pane['round']; frame?: number; share?: number; low?: boolean; /** Glass from edge to edge that mirrors the sky (mirror.ts), in panes of pitch by tall. */ mirror?: true; /** Panes keep their exact width and line up from one face to the next in the same upright plane, for a flat wall whose edges are curves. */ grid?: true }
const known = new Map<string, THREE.Color>()
const colour = (c: string) => { let v = known.get(c); if (!v) known.set(c, (v = new THREE.Color(c))); return v }
/** A smooth line through points given from low to high. */
export const curve = (at: [number, number][]) => (x: number) => {
  let i = 0; while (i < at.length - 2 && at[i + 1][0] < x) i++
  const slope = (k: number) => { const a = at[Math.max(0, k - 1)], b = at[Math.min(at.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) }, [x0, y0] = at[i], [x1, y1] = at[i + 1], w = x1 - x0, t = Math.min(1, Math.max(0, (x - x0) / w))
  return y0 + (y1 - y0) * t * t * (3 - 2 * t) + w * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
}
/** The smallest box round an outline: its middle, the way of its long side, and its two sizes. */
export function boxOf(ring: Vec[]): { mid: Vec; turn: number; long: number; wide: number } {
  let best = { mid: [0, 0] as Vec, turn: 0, long: Infinity, wide: Infinity }
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t), X = ring.map((p) => p[0] * c + p[1] * s), Y = ring.map((p) => p[1] * c - p[0] * s), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y)
    if ((x1 - x0) * (y1 - y0) < best.long * best.wide - 1e-6) { const x = (x0 + x1) / 2, y = (y0 + y1) / 2, along = x1 - x0 >= y1 - y0; best = { mid: [x * c - y * s, x * s + y * c], turn: along ? t : t + Math.PI / 2, long: Math.max(x1 - x0, y1 - y0), wide: Math.min(x1 - x0, y1 - y0) } }
  })
  return best
}
/** An angle in degrees turned by quarters until it is nearest to the one asked for: outlines say how a square stands, not which side is its front. */
export const quarter = (turn: number, near: number) => { const q = Math.PI / 2, want = (near * Math.PI) / 180; return turn + Math.round((want - turn) / q) * q }

/** A model that stands square to its box with its front, at the least y, looking about this way, degrees with 0 east; and how far its outline reaches. */
export function fronted(l: Landmark, city: City, looks: number) {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, looks + 90)), xs = m.ring.map((p) => p[0]), ys = m.ring.map((p) => p[1])
  return { m, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

export class Model {
  readonly walls = new Walls()
  readonly mirrors = new Walls()
  readonly solid = new Solids()
  /** The outline, anticlockwise, in the model's own axes. */
  readonly ring: Vec[]
  /** The lowest ground at its foot, over the sea. All heights given to the model are over it. */
  readonly low: number
  /** Its lowest and its highest roof on record. */
  readonly roof: number; readonly top: number
  private c: number; private s: number; private seed: number; private mid: Vec; readonly name: string
  /** `mid`: where its middle is, `turn`: which way its x axis points. */
  constructor(l: Landmark, city: City, mid: Vec, turn: number) {
    const { low, top } = roofOf(city.ground, l.pts, l.h); this.low = low; this.roof = top - low; this.top = this.roof + (l.top ?? l.h) - l.h
    this.mid = mid; this.c = Math.cos(turn); this.s = Math.sin(turn); this.seed = hash(l.id) & 1023; this.name = l.name; this.ring = outline(l.pts).map((p) => this.mine(p))
  }
  /** A place of the world in the model's axes. */
  mine([x, y]: Vec): Vec { const a = x - this.mid[0], b = y - this.mid[1]; return [a * this.c + b * this.s, b * this.c - a * this.s] }
  at(x: number, y: number): Vec { return [this.mid[0] + x * this.c - y * this.s, this.mid[1] + x * this.s + y * this.c] }
  p([x, y, z]: P3): P3 { const q = this.at(x, y); return [q[0], q[1], this.low + z] }
  /** One flat piece between two outlines' edges, anticlockwise from outside: two corners low, then two high. */
  face(a: P3, b: P3, c: P3, d: P3, k: Skin, datum = a[2], storeys?: number) {
    const L = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - d[0], c[1] - d[1])), H = c[2] - datum, n = k.grid ? 1 : Math.max(1, Math.round(L / (k.pitch ?? 3))), floors = storeys ?? Math.max(1, Math.round(H / (k.tall ?? 3.6))), pitch = k.grid ? k.pitch ?? 3 : L / n, tall = H / floors, [w, h, sill] = k.win ?? [0, 0, 0], A = this.p(a), B = same(a, b) ? A : this.p(b), C = this.p(c), D = same(c, d) ? C : this.p(d)
    // An even number of columns has a wall in the middle, an odd one a window.
    ;(k.mirror ? this.mirrors : this.walls).lean(A, B, C, D, { datum: this.low + datum, pitch, tall: tall + 0.0005, wide: Math.min(w, pitch - 0.04), high: Math.min(h, tall - sill - 0.02), sill, rise: k.rise, fill: k.fill, panes: k.panes ?? 'one', round: k.round, frame: k.frame, share: k.win ? k.share ?? 1 : 0, low: k.low, from: k.grid ? along(a, b, c, d) : n % 2 ? pitch / 2 : 0 }, colour(k.tint), k.stuff ?? 'stone', colour(k.trim ?? k.tint), this.seed)
  }
  /** Walls round an outline from one height to another; with `upper`, they lean to that outline. */
  round(ring: Vec[], z0: number, z1: number, k: Skin, upper = ring) { ring.forEach((a, i) => { const j = (i + 1) % ring.length; this.face([...a, z0], [...ring[j], z0], [...upper[j], z1], [...upper[i], z1], k) }) }
  /** A flat roof with a low rim, or a floor. */
  flat(ring: Vec[], z: number, tint: string, stuff: Stuff = 'roof', up = 1) { this.solid.flat(ring.map((p) => this.at(...p)), [], this.low + z, colour(tint), stuff, up) }
  /** Walls and a roof on them. */
  block(ring: Vec[], z0: number, z1: number, k: Skin, roof = '#8b8780') { this.round(ring, z0, z1, k); this.flat(ring, z1, roof) }
  /** A flat piece without openings. */
  quad(a: P3, b: P3, c: P3, d: P3, tint: string, stuff: Stuff = 'stone') { this.solid.quad(this.p(a), this.p(b), this.p(c), this.p(d), colour(tint), stuff) }
  /** Plain faces between two outlines with as many corners. */
  loft(a: Vec[], z0: number, b: Vec[], z1: number, tint: string, stuff: Stuff = 'stone') { a.forEach((p, i) => { const j = (i + 1) % a.length; this.quad([...p, z0], [...a[j], z0], [...b[j], z1], [...b[i], z1], tint, stuff) }) }
  /** A plain box with a lid, for cornices, piers and steps. `under`: it is seen from below. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tint: string, stuff: Stuff = 'stone', under = false) { const r = rect(x0, x1, y0, y1); this.loft(r, z0, r, z1, tint, stuff); this.flat(r, z1, tint, stuff); if (under) this.flat(r, z0, tint, stuff, -1) }
  /** A band that stands out from an outline, with a top and an underside. */
  band(ring: Vec[], z0: number, z1: number, out: number, tint: string, stuff: Stuff = 'stone') { const r = grown(ring, out); this.loft(r, z0, r, z1, tint, stuff); this.flat(r, z1, tint, stuff); this.flat(r, z0, tint, stuff, -1) }
  /** Something round, given as [radius, height] from its foot up. */
  turned(x: number, y: number, line: [number, number][], tint: string, stuff: Stuff = 'stone', sides = 20) { for (let i = 1; i < line.length; i++) { const [r0, z0] = line[i - 1], [r1, z1] = line[i]; this.loft(circle(x, y, r0, sides), z0, circle(x, y, r1, sides), z1, tint, stuff) } }
  /** An upright column without its ends. */
  post(x: number, y: number, r0: number, r1: number, z0: number, z1: number, tint: string, sides = 8, stuff: Stuff = 'stone') { this.solid.drum(this.at(x, y), r0, r1, this.low + z0, this.low + z1, sides, colour(tint), stuff, false) }
  bar(a: P3, b: P3, r: number, tint: string, stuff: Stuff = 'paint') { this.solid.bar(this.p(a), this.p(b), r, colour(tint), stuff) }
  /** An upright flat shape of some thickness, for gables, arches and fins. `side`: 'y' and it faces along y, given as [x, z] and standing from y = `from` to `to`; 'x' the other way. */
  plate(side: 'x' | 'y', shape: Vec[], from: number, to: number, tint: string, stuff: Stuff = 'stone', holes: Vec[][] = []) {
    const put = ([h, z]: Vec, d: number): P3 => (side === 'y' ? [h, d, z] : [d, h, z]), v = (r: Vec[]) => r.map((p) => new THREE.Vector2(p[0], p[1])), face = area(shape) > 0 ? shape : shape.slice().reverse(), gaps = holes.map((h) => (area(h) > 0 ? h.slice().reverse() : h)), all = [...face, ...gaps.flat()], lo = Math.min(from, to), hi = Math.max(from, to), flip = side === 'x'
    for (const t of THREE.ShapeUtils.triangulateShape(v(face), gaps.map(v))) { let [a, b, c] = t.map((i) => all[i]); if (area([a, b, c]) < 0) [b, c] = [c, b]; for (const [d, front] of [[lo, !flip], [hi, flip]] as const) { const q = (front ? [a, b, c] : [a, c, b]).map((p) => put(p, d)); this.quad(q[0], q[1], q[2], q[2], tint, stuff) } }
    for (const r of [face, ...gaps]) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if (flip) this.quad(put(a, hi), put(a, lo), put(b, lo), put(b, hi), tint, stuff); else this.quad(put(a, lo), put(a, hi), put(b, hi), put(b, lo), tint, stuff) })
  }
  /** A roof with a ridge along x. `hip`: how far its ends slope in. */
  ridge(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tint: string, stuff: Stuff = 'shingles', hip = 0) {
    const m = (y0 + y1) / 2, a: P3 = [x0 + hip, m, z1], b: P3 = [x1 - hip, m, z1]
    this.quad([x0, y0, z0], [x1, y0, z0], b, a, tint, stuff); this.quad([x1, y1, z0], [x0, y1, z0], a, b, tint, stuff); this.quad([x1, y0, z0], [x1, y1, z0], b, b, tint, stuff); this.quad([x0, y1, z0], [x0, y0, z0], a, a, tint, stuff)
  }
  meshes(): THREE.Mesh[] {
    paints ??= { walls: wallMaterial(), solid: solidMaterial() }
    return ([[this.walls, paints.walls], [this.mirrors, this.mirrors.count ? mirror() : paints.walls], [this.solid, paints.solid]] as const).filter(([m]) => m.count).map(([m, material]) => { const mesh = new THREE.Mesh(m.geometry(), material); mesh.name = this.name; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; if (m === this.mirrors) early(mesh); return mesh })
  }
}
/** Drawn once wherever the camera looks, so that a material few sights have is made ready while the city loads and not in the middle of a ride. */
const early = (mesh: THREE.Mesh) => { mesh.frustumCulled = false; mesh.onAfterRender = (_r, _s, camera) => { if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) { mesh.frustumCulled = true; mesh.onAfterRender = () => {} } } }
let paints: { walls: THREE.Material; solid: THREE.Material } | null = null
/** How far along its own plane the middle of a face's edge is from the middle of the model, metres. */
const along = (a: P3, b: P3, c: P3, d: P3) => { const [e, f] = same(a, b) ? [d, c] : [a, b], x = f[0] - e[0], y = f[1] - e[1]; return ((e[0] + f[0]) * x + (e[1] + f[1]) * y) / 2 / (Math.hypot(x, y) || 1) }
const same = (a: P3, b: P3) => a[0] === b[0] && a[1] === b[1]
export const rect = (x0: number, x1: number, y0: number, y1: number): Vec[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
export const square = (half: number, x = 0, y = 0) => rect(x - half, x + half, y - half, y + half)
export const circle = (x: number, y: number, r: number, n: number): Vec[] => Array.from({ length: n }, (_, i): Vec => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r])
/** An outline drawn out by so many metres at every edge. */
export const grown = (ring: Vec[], by: number): Vec[] => ring.map((p, i) => {
  const n = ring.length, a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], one = (q: Vec, r: Vec): Vec => { const L = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [(r[1] - q[1]) / L, -(r[0] - q[0]) / L] }, u = one(a, p), v = one(p, b), k = by / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1])
  return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k]
})
export const scaled = (ring: Vec[], k: number): Vec[] => ring.map(([x, y]) => [x * k, y * k])
/** Half a circle on top of two posts, as [across, up], for openings and gables. */
export const arch = (x: number, z: number, w: number, h: number, n = 12): Vec[] => [[x - w / 2, z], [x + w / 2, z], ...Array.from({ length: n + 1 }, (_, i): Vec => [x + (Math.cos((i / n) * Math.PI) * w) / 2, z + h - w / 2 + (Math.sin((i / n) * Math.PI) * w) / 2])]
