import type { Vec } from '../geo/coords.ts'
import { clamp, Grid, type Line } from '../geo/polyline.ts'
import type { PackInfo } from './pack.ts'

/** San Francisco's rule for the sea, metres: only the ocean is that low there, and no source draws its shore. Everyone else asks `isSea`. */
export const SEA = 0.7
/** Where the sea is: inside the rings of a mapped shore (a ring inside a ring is an island), or, where no source draws one, all ground lower than `below`, metres. */
export type Sea = { rings: Vec[][]; level?: number } | { below: number }
/** Height of the strips that a mapped shore is sorted into, metres, so that asking about a point looks at a few pieces of it. */
const STRIP = 50
/** Is a point inside the rings of a mapped shore? Rings inside a ring are islands. The one test of it, for the game and for the build. */
export function shoreOf(rings: Vec[][]): (x: number, y: number) => boolean {
  const strips = new Map<number, [Vec, Vec][]>()
  for (const ring of rings) ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    for (let k = Math.floor(Math.min(a[1], b[1]) / STRIP); k <= Math.floor(Math.max(a[1], b[1]) / STRIP); k++) { const l = strips.get(k); if (l) l.push([a, b]); else strips.set(k, [[a, b]]) }
  })
  return (x, y) => {
    let wet = false
    for (const [a, b] of strips.get(Math.floor(y / STRIP)) ?? []) if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) wet = !wet
    return wet
  }
}
/** A bridge: the line of its street, how far it reaches to each side of that line, and its height along it. */
export interface Deck { edge: number; line: Line; left: number; right: number; z: number[]; /** Nobody in the game goes there: a freeway. */ closed: boolean }
/** How far above your wheels a surface can be and still be the one you are on, metres. More, and someone passing beside the low end of a bridge hops onto it. */
const STEP = 0.4
/** Further apart than this in height, two things are on different levels, metres. */
export const LEVEL = 2.5
/** Are they on different levels? Unknown heights never are. */
export const apart = (a?: number, b?: number) => a !== undefined && b !== undefined && Math.abs(a - b) > LEVEL

/** Ground height from a regular grid, smooth enough to ride on, with bridges above it. */
export class Ground {
  private z: Int16Array
  private g: PackInfo['ground']
  private base: number
  /** Bridges by the number of their street. */
  readonly decks = new Map<number, Deck>()
  private over = new Grid<Deck>(40)
  /** Undefined in a city with no sea in sight. */
  readonly sea?: Sea
  private shore: (x: number, y: number) => boolean = () => false
  constructor(z: Int16Array, g: PackInfo['ground'], base = 0, decks: Deck[] = [], sea?: Sea) {
    this.z = z; this.g = g; this.base = base; this.sea = sea
    if (sea && 'rings' in sea) this.shore = shoreOf(sea.rings)
    for (const d of decks) { const xs = d.line.pts.map((p) => p[0]), ys = d.line.pts.map((p) => p[1]), r = Math.max(d.left, d.right) + 1; this.decks.set(d.edge, d); this.over.add(d, Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r) }
  }
  /** Height of the ground, or, for someone at height `from`, of the bridge they are on. Someone below a bridge stays below it. */
  height(x: number, y: number, from?: number): number {
    const land = this.land(x, y)
    if (from === undefined || !this.decks.size || Number.isNaN(from)) return land
    let best = land
    for (const d of this.over.near(x, y, x, y)) {
      if (d.closed && from !== Infinity) continue
      const h = d.line.nearest([x, y])
      if (h.side > d.left || h.side < -d.right || h.d > Math.max(d.left, d.right) + 0.3) continue
      const z = deckAt(d, h.s)
      if (z <= from + STEP && z > best) best = z
    }
    return best
  }
  /** Is this the sea? The one answer for the map, the ground and the far land. `z` is the height there, for land beyond the grid. */
  isSea(x: number, y: number, z = this.land(x, y)): boolean {
    if (!this.sea) return false
    return 'below' in this.sea ? z < this.sea.below : this.shore(x, y)
  }
  /** Height of a street or path at a place on it: its bridge, or the ground. */
  on(edge: number, p: Vec): number { const d = this.decks.get(edge); return d ? deckAt(d, d.line.nearest(p).s) : this.land(p[0], p[1]) }
  /** Is this street or path on the same level as someone at height z here? */
  level(edge: number, p: Vec, z: number) { return !this.decks.size || Number.isNaN(z) || !apart(this.on(edge, p), z) }
  /** Heights at each point of a line someone follows, starting at height `from`. */
  follow(pts: Vec[], from?: number): number[] {
    let z = from ?? this.land(...pts[0])
    return pts.map((p, i) => {
      const q = pts[Math.max(0, i - 1)], n = this.decks.size ? Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2)) : 1
      for (let k = 1; k <= n; k++) z = this.height(q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n, z)
      return z
    })
  }
  private land(x: number, y: number): number {
    const { nx, ny, step } = this.g
    const u = Math.min(nx - 1.001, Math.max(0, (x - this.g.x) / step)), v = Math.min(ny - 1.001, Math.max(0, (y - this.g.y) / step))
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * nx + i, z = this.z
    return ((z[k] * (1 - fu) + z[k + 1] * fu) * (1 - fv) + (z[k + nx] * (1 - fu) + z[k + nx + 1] * fu) * fv) / 100 + this.base
  }
  /** Rise over run along a heading, measured over a wheelbase-and-a-bit so single grid cells are not felt as bumps. */
  grade(x: number, y: number, heading: number, span = 6, from?: number): number {
    const dx = Math.cos(heading) * span / 2, dy = Math.sin(heading) * span / 2
    return (this.height(x + dx, y + dy, from) - this.height(x - dx, y - dy, from)) / span
  }
  normal(x: number, y: number): [number, number, number] {
    const d = 2, gx = (this.height(x + d, y) - this.height(x - d, y)) / (2 * d), gy = (this.height(x, y + d) - this.height(x, y - d)) / (2 * d)
    const n = Math.hypot(gx, gy, 1)
    return [-gx / n, -gy / n, 1 / n]
  }
  /** Total climb, steepest climb and descent held over 25 m, where they are, and heights along a path, starting at height `from`. `spans` are stretches on bridges the pack has no deck for, by metres along it: the survey saw the ground below, so they run straight from end to end. */
  profile(pts: Vec[], from?: number, step = 5, spans: [number, number][] = []) {
    const z: number[] = [], at: number[] = []
    let s = 0, now = from ?? this.land(...pts[0])
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), n = Math.max(1, Math.ceil(L / (this.decks.size ? Math.min(step, 2) : step)))
        for (let k = 1; k <= n; k++) { const t = k / n; z.push((now = this.height(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, now))); at.push(s + L * t) }
        s += L
      } else { z.push(now); at.push(0) }
    }
    for (const [from, to] of spans) {
      // The ground can fall away a little before the bridge begins, so start and end at the highest point near each end.
      const top = (lo: number, hi: number) => at.reduce((best, s, k) => (s >= lo && s <= hi && (best < 0 || z[k] > z[best]) ? k : best), -1), i = top(from - 25, from + 5), j = top(to - 5, to + 25)
      for (let k = i + 1; i >= 0 && k < j; k++) z[k] = z[i] + ((z[j] - z[i]) * (at[k] - at[i])) / (at[j] - at[i])
    }
    // Climb counts only rises of more than half a metre, so noise in the ground does not add up to a hill.
    let climb = 0, low = z[0], high = z[0], steepest = 0, steepestAt = 0, descent = 0, descentAt = 0
    for (let i = 0, j = 0; i < z.length; i++) {
      if (z[i] > high) high = z[i]
      if (z[i] < high - 0.5) { climb += Math.max(0, high - low); low = high = z[i] }
      if (z[i] < low) { low = z[i]; high = z[i] }
      while (at[i] - at[j] > 25) j++
      if (at[i] - at[j] > 15) { const g = (z[i] - z[j]) / (at[i] - at[j]); if (g > steepest) { steepest = g; steepestAt = at[j] } if (-g > descent) { descent = -g; descentAt = at[j] } }
    }
    return { climb: climb + Math.max(0, high - low), steepest, steepestAt, descent, descentAt, z, at, length: s }
  }
}
const deckAt = (d: Deck, s: number) => { const u = (clamp(s / d.line.length, 0, 1) || 0) * (d.z.length - 1), i = Math.min(d.z.length - 2, Math.floor(u)); return d.z[i] + (d.z[i + 1] - d.z[i]) * (u - i) }
