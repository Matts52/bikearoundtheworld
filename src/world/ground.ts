import type { Vec } from '../geo/coords.ts'
import type { PackInfo } from './pack.ts'

/** Ground lower than this, metres, is the sea. In San Francisco's pack only the ocean is that low; no source here draws the shore. */
export const SEA = 0.7
/** Ground height from a regular grid, smooth enough to ride on. */
export class Ground {
  private z: Int16Array
  private g: PackInfo['ground']
  constructor(z: Int16Array, g: PackInfo['ground']) { this.z = z; this.g = g }
  height(x: number, y: number): number {
    const { nx, ny, step } = this.g
    const u = Math.min(nx - 1.001, Math.max(0, (x - this.g.x) / step)), v = Math.min(ny - 1.001, Math.max(0, (y - this.g.y) / step))
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * nx + i, z = this.z
    return ((z[k] * (1 - fu) + z[k + 1] * fu) * (1 - fv) + (z[k + nx] * (1 - fu) + z[k + nx + 1] * fu) * fv) / 100
  }
  /** Rise over run along a heading, measured over a wheelbase-and-a-bit so single grid cells are not felt as bumps. */
  grade(x: number, y: number, heading: number, span = 6): number {
    const dx = Math.cos(heading) * span / 2, dy = Math.sin(heading) * span / 2
    return (this.height(x + dx, y + dy) - this.height(x - dx, y - dy)) / span
  }
  normal(x: number, y: number): [number, number, number] {
    const d = 2, gx = (this.height(x + d, y) - this.height(x - d, y)) / (2 * d), gy = (this.height(x, y + d) - this.height(x, y - d)) / (2 * d)
    const n = Math.hypot(gx, gy, 1)
    return [-gx / n, -gy / n, 1 / n]
  }
  /** Total climb, steepest climb and descent held over 25 m, where they are, and heights along a path. */
  /** Heights along a line. `decks` are stretches on bridges, by metres along it: the survey saw the ground below, so they run straight from end to end. */
  profile(pts: Vec[], step = 5, decks: [number, number][] = []) {
    const z: number[] = [], at: number[] = []
    let s = 0
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), n = Math.max(1, Math.ceil(L / step))
        for (let k = 1; k <= n; k++) { const t = k / n; z.push(this.height(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t)); at.push(s + L * t) }
        s += L
      } else { z.push(this.height(pts[0][0], pts[0][1])); at.push(0) }
    }
    for (const [from, to] of decks) {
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
