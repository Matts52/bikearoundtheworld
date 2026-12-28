import type { Vec } from './coords.ts'

/** Not `Math.hypot`: that is several times slower and makes garbage, and it is asked thousands of times a frame. */
export const dist = (a: Vec, b: Vec) => { const x = a[0] - b[0], y = a[1] - b[1]; return Math.sqrt(x * x + y * y) }
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Smallest signed difference a-b between two angles, in -π..π. */
export const angleDiff = (a: number, b: number) => {
  let d = (a - b) % (2 * Math.PI)
  if (d > Math.PI) d -= 2 * Math.PI
  if (d < -Math.PI) d += 2 * Math.PI
  return d
}

export interface Place { p: Vec; heading: number }
export interface Hit { s: number; side: number; d: number; heading: number; p: Vec }

/** A line with its running length. `side` is metres left of the line in its own direction. */
export class Line {
  readonly pts: Vec[]
  readonly at: number[]
  readonly length: number
  constructor(pts: Vec[]) {
    this.pts = pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 1e-6)
    if (this.pts.length === 1) this.pts.push([this.pts[0][0] + 0.01, this.pts[0][1]])
    this.at = [0]
    for (let i = 1; i < this.pts.length; i++) this.at.push(this.at[i - 1] + dist(this.pts[i], this.pts[i - 1]))
    this.length = this.at[this.at.length - 1]
  }
  private seg(s: number): number {
    let lo = 0, hi = this.pts.length - 2
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.at[m] <= s) lo = m; else hi = m - 1 }
    return lo
  }
  /** `into`: write the answer there instead of making a new one, for whoever asks many times a step. Give an object of your own. */
  place(s: number, side = 0, into?: Place): Place {
    const i = this.seg(clamp(s, 0, this.length))
    const a = this.pts[i], b = this.pts[i + 1]
    const L = this.at[i + 1] - this.at[i], t = (s - this.at[i]) / L
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, x = a[0] + (b[0] - a[0]) * t - uy * side, y = a[1] + (b[1] - a[1]) * t + ux * side
    if (!into) return { p: [x, y], heading: Math.atan2(uy, ux) }
    into.p[0] = x; into.p[1] = y; into.heading = Math.atan2(uy, ux)
    return into
  }
  /** The nearest point, or with s0 and s1 the nearest between them. */
  nearest(p: Vec, s0 = 0, s1 = Infinity): Hit {
    let at = 0, side = 0, d = Infinity, heading = 0, x = this.pts[0][0], y = this.pts[0][1]
    for (let i = 0; i < this.pts.length - 1; i++) {
      if (this.at[i + 1] < s0 || this.at[i] > s1) continue
      const a = this.pts[i], b = this.pts[i + 1], L = this.at[i + 1] - this.at[i]
      const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L
      const t = clamp((p[0] - a[0]) * ux + (p[1] - a[1]) * uy, Math.max(0, s0 - this.at[i]), Math.min(L, s1 - this.at[i]))
      const qx = a[0] + ux * t, qy = a[1] + uy * t, dx = p[0] - qx, dy = p[1] - qy, off = Math.sqrt(dx * dx + dy * dy)
      if (off < d) { at = this.at[i] + t; side = ux * (p[1] - qy) - uy * (p[0] - qx); d = off; heading = Math.atan2(uy, ux); x = qx; y = qy }
    }
    return { s: at, side, d, heading, p: [x, y] }
  }
  /** Points along the line from s0 to s1 at most `step` apart, moved `side` metres left, with mitred corners. */
  offset(side: number, s0 = 0, s1 = this.length, step = Infinity): Vec[] {
    const stops = [s0]
    for (let i = 1; i < this.pts.length - 1; i++) if (this.at[i] > s0 + 0.05 && this.at[i] < s1 - 0.05) stops.push(this.at[i])
    stops.push(s1)
    const out: Vec[] = []
    for (let i = 0; i < stops.length; i++) {
      if (i > 0 && step < Infinity) {
        const n = Math.ceil((stops[i] - stops[i - 1]) / step)
        for (let k = 1; k < n; k++) out.push(this.place(stops[i - 1] + ((stops[i] - stops[i - 1]) * k) / n, side).p)
      }
      const s = stops[i]
      if (i === 0 || i === stops.length - 1) { out.push(this.place(i === 0 ? s : Math.max(s - 1e-6, 0), side).p); continue }
      const h0 = this.place(s - 1e-3).heading, h1 = this.place(s + 1e-3).heading
      const half = angleDiff(h1, h0) / 2, mid = h0 + half, r = side / Math.max(0.5, Math.cos(half))
      const c = this.place(s).p
      out.push([c[0] - Math.sin(mid) * r, c[1] + Math.cos(mid) * r])
    }
    return out
  }
}

export function simplify(pts: Vec[], tol: number): Vec[] {
  if (pts.length < 3) return pts
  const keep = new Set([0, pts.length - 1]), stack: [number, number][] = [[0, pts.length - 1]]
  while (stack.length) {
    const [i, j] = stack.pop()!
    const a = pts[i], b = pts[j], L = dist(a, b)
    let far = -1, max = tol
    for (let k = i + 1; k < j; k++) {
      const d = L < 1e-9 ? dist(pts[k], a) : Math.abs((b[0] - a[0]) * (a[1] - pts[k][1]) - (a[0] - pts[k][0]) * (b[1] - a[1])) / L
      if (d > max) { max = d; far = k }
    }
    if (far > 0) { keep.add(far); stack.push([i, far], [far, j]) }
  }
  return pts.filter((_, i) => keep.has(i))
}
/** The box around some points: west, south, east, north. */
export const boxOf = (pts: Vec[]): [number, number, number, number] => { let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity; for (const [x, y] of pts) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y) } return [w, s, e, n] }
export function inside(p: Vec, ring: Vec[]): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j]
    if (ay > p[1] !== by > p[1] && p[0] < ((bx - ax) * (p[1] - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}
const BANDS = new WeakMap<Vec[], { y0: number; y1: number; tall: number; edges: [Vec, Vec][][] }>()
/** The same answer as `inside`, much sooner for many places and a ring of many corners, such as a river: only the sides at the height of the place are looked at. The ring must not change afterwards. */
export function within(p: Vec, ring: Vec[]): boolean {
  if (ring.length < 40) return inside(p, ring)
  let b = BANDS.get(ring)
  if (!b) {
    const ys = ring.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), n = ring.length >> 1, tall = (y1 - y0) / n || 1, edges: [Vec, Vec][][] = Array.from({ length: n + 1 }, () => [])
    ring.forEach((a, i) => { const c = ring[i ? i - 1 : ring.length - 1]; for (let k = Math.floor((Math.min(a[1], c[1]) - y0) / tall); k <= Math.floor((Math.max(a[1], c[1]) - y0) / tall); k++) edges[Math.min(n, k)].push([a, c]) })
    BANDS.set(ring, b = { y0, y1, tall, edges })
  }
  if (!(p[1] >= b.y0 && p[1] <= b.y1)) return false
  let hit = false
  for (const [[ax, ay], [bx, by]] of b.edges[Math.min(b.edges.length - 1, Math.floor((p[1] - b.y0) / b.tall))]) if (ay > p[1] !== by > p[1] && p[0] < ((bx - ax) * (p[1] - ay)) / (by - ay) + ax) hit = !hit
  return hit
}
/** Signed area: positive when counter-clockwise. */
export const area = (ring: Vec[]) => ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p[0] * q[1] - q[0] * p[1] }, 0) / 2

const NONE: readonly never[] = []
/** Finds things near a point without looking at all of them. */
export class Grid<T> {
  private cells = new Map<number, T[]>()
  private size: number
  constructor(size: number) { this.size = size }
  private key(i: number, j: number) { return (i + 5000) * 10007 + (j + 5000) }
  add(item: T, x0: number, y0: number, x1 = x0, y1 = y0) {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++)
      for (let j = Math.floor(y0 / this.size); j <= Math.floor(y1 / this.size); j++) {
        const k = this.key(i, j), cell = this.cells.get(k)
        if (cell) cell.push(item); else this.cells.set(k, [item])
      }
  }
  /** Takes a thing out again. Give the same box it was added with. */
  remove(item: T, x0: number, y0: number, x1 = x0, y1 = y0) {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++)
      for (let j = Math.floor(y0 / this.size); j <= Math.floor(y1 / this.size); j++) {
        const k = this.key(i, j), cell = this.cells.get(k), at = cell ? cell.indexOf(item) : -1
        if (at >= 0) { cell!.splice(at, 1); if (!cell!.length) this.cells.delete(k) }
      }
  }
  near(x0: number, y0: number, x1: number, y1: number): Set<T> {
    const out = new Set<T>()
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++)
      for (let j = Math.floor(y0 / this.size); j <= Math.floor(y1 / this.size); j++)
        for (const t of this.cells.get(this.key(i, j)) ?? []) out.add(t)
    return out
  }
  /** Everything whose box touches the square a point lies in, in the order it was added. The list itself, not a copy: read it only. */
  here(x: number, y: number): readonly T[] { return this.cells.get(this.key(Math.floor(x / this.size), Math.floor(y / this.size))) ?? NONE }
  around(p: Vec, r: number) { return this.near(p[0] - r, p[1] - r, p[0] + r, p[1] + r) }
}
