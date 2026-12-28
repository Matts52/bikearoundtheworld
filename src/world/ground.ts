import type { Vec } from '../geo/coords.ts'
import { clamp, Grid, type Line } from '../geo/polyline.ts'
import type { GroundGrid, PackInfo } from './pack.ts'

/** Ground lower than this, metres, is the sea. In San Francisco's pack only the ocean and the bay are that low; no source here draws the shore. */
export const SEA = 0.7
/** A bridge: the line of its street, how far it reaches to each side of that line, and its height along it. */
export interface Deck { edge: number; line: Line; left: number; right: number; z: number[]; /** Nobody in the game goes there: a freeway. */ closed: boolean }
/** How far above your wheels a surface can be and still be the one you are on, metres. More, and someone passing beside the low end of a bridge hops onto it. */
const STEP = 0.4
/** A bridge holds you this far past its edge, metres: railings are straight pieces, and at a bend they stand a little outside it. */
export const RIM = 0.35
/** Further apart than this in height, two things are on different levels, metres. */
export const LEVEL = 2.5
/** Are they on different levels? Unknown heights never are. */
export const apart = (a?: number, b?: number) => a !== undefined && b !== undefined && Math.abs(a - b) > LEVEL

type Grids = { z: Int16Array; g: GroundGrid }[]
/** The coarse heights around the map, for what lies beyond the fine ones. */
type Far = { z: Int16Array; g: PackInfo['far'] }

/** Ground height from regular grids, smooth enough to ride on, with bridges above it. */
export class Ground {
  private grids: Grids
  private far: Far | undefined
  private base: number
  /** Low ground is the sea here. */
  private shore: boolean
  /** Bridges by the number of their street. */
  readonly decks = new Map<number, Deck>()
  private over = new Grid<Deck>(40)
  constructor(grids: Grids, base = 0, decks: Deck[] = [], far?: Far, shore = false) {
    this.grids = grids; this.base = base; this.shore = shore; this.far = far
    for (const d of decks) { const xs = d.line.pts.map((p) => p[0]), ys = d.line.pts.map((p) => p[1]), r = Math.max(d.left, d.right) + 1; this.decks.set(d.edge, d); this.over.add(d, Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r) }
  }
  /** Height of the ground, or, for someone at height `from`, of the bridge they are on. Someone below a bridge stays below it. */
  height(x: number, y: number, from?: number): number {
    const land = this.land(x, y)
    if (from === undefined || !this.decks.size || Number.isNaN(from)) return land
    let best = land, near = Infinity
    for (const d of this.over.near(x, y, x, y)) {
      if (d.closed && from !== Infinity) continue
      const h = d.line.nearest([x, y])
      if (h.side > d.left + RIM || h.side < -d.right - RIM || h.d > Math.max(d.left, d.right) + RIM) continue
      const z = deckAt(d, h.s)
      if (z > from + STEP || z <= land) continue
      // Two levels of one bridge can start side by side and cross in height: stay on the one whose middle is closer, not on the higher.
      const off = from === Infinity ? -z : Math.abs(z - from) + h.d * 0.1
      if (off < near) { near = off; best = z }
    }
    return best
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
  /** Where someone at height `z` would stand in the sea: the nearest dry place within a few metres, or null when there is none so near. False on dry land. A city says itself whether its low ground is the sea. */
  sea(x: number, y: number, z?: number): Vec | null | false {
    if (!this.shore || this.height(x, y, z) >= SEA) return false
    let p: Vec = [x, y]
    for (let i = 0; i < 12; i++) {
      const gx = this.land(p[0] + 1, p[1]) - this.land(p[0] - 1, p[1]), gy = this.land(p[0], p[1] + 1) - this.land(p[0], p[1] - 1), n = Math.hypot(gx, gy)
      if (n < 1e-6) return null
      p = [p[0] + (gx / n) * 0.3, p[1] + (gy / n) * 0.3]
      if (this.land(...p) >= SEA) return p
    }
    return null
  }
  private land(x: number, y: number): number {
    for (const { z, g } of this.grids) {
      const u = (x - g.x) / g.step, v = (y - g.y) / g.step
      if (u >= 0 && v >= 0 && u < g.nx - 1 && v < g.ny - 1) return bilinear(z, g.nx, u, v) + this.base
    }
    if (this.far) { const { z, g } = this.far; return bilinear(z, g.nx, clamp((x - g.x) / g.stepX, 0, g.nx - 1.001), clamp((y - g.y) / g.stepY, 0, g.ny - 1.001)) + this.base }
    const { z, g } = this.grids[0]
    return bilinear(z, g.nx, clamp((x - g.x) / g.step, 0, g.nx - 1.001), clamp((y - g.y) / g.step, 0, g.ny - 1.001)) + this.base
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
const bilinear = (z: Int16Array, nx: number, u: number, v: number) => { const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * nx + i; return ((z[k] * (1 - fu) + z[k + 1] * fu) * (1 - fv) + (z[k + nx] * (1 - fu) + z[k + nx + 1] * fu) * fv) / 100 }
const deckAt = (d: Deck, s: number) => { const u = (clamp(s / d.line.length, 0, 1) || 0) * (d.z.length - 1), i = Math.min(d.z.length - 2, Math.floor(u)); return d.z[i] + (d.z[i + 1] - d.z[i]) * (u - i) }
