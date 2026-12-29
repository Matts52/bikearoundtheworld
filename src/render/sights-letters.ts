// Names on sights in plain strokes: words only, never a logo.
import type { Vec } from '../geo/coords.ts'
import type { Model, P3 } from './model.ts'

const round = (x: number, z: number, r: number, from: number, to: number, n = 7): Vec[] => Array.from({ length: n }, (_, i): Vec => { const a = (from + ((to - from) * i) / (n - 1)) * Math.PI; return [x + Math.cos(a) * r, z + Math.sin(a) * r] })
/** How wide each letter is, a unit high, and its strokes. */
const LETTERS: Record<string, [number, Vec[][]]> = {
  G: [0.98, [[...round(0.42, 0.5, 0.45, 0.22, 1.98, 11), [0.84, 0.48], [0.56, 0.48]]]], h: [0.62, [[[0.04, 0], [0.04, 1]], [[0.04, 0.42], ...round(0.27, 0.42, 0.22, 1, 0, 6), [0.49, 0]]]], i: [0.24, [[[0.05, 0], [0.05, 0.66]], [[0.05, 0.84], [0.05, 0.96]]]], r: [0.44, [[[0.04, 0], [0.04, 0.66]], [[0.04, 0.42], [0.14, 0.6], [0.34, 0.65]]]],
  a: [0.66, [[[0.5, 0.66], [0.5, 0]], round(0.27, 0.32, 0.25, 0, 2, 9)]], d: [0.68, [[[0.52, 1], [0.52, 0]], round(0.28, 0.32, 0.25, 0, 2, 9)]], e: [0.64, [[[0.04, 0.34], [0.52, 0.34], ...round(0.28, 0.34, 0.25, 0.1, 1.75, 8)]]], l: [0.24, [[[0.05, 0], [0.05, 1]]]],
  B: [0.72, [[[0.05, 0], [0.05, 1], [0.38, 1], [0.5, 0.88], [0.5, 0.64], [0.38, 0.53], [0.05, 0.53]], [[0.38, 0.53], [0.55, 0.42], [0.55, 0.12], [0.4, 0], [0.05, 0]]]], R: [0.72, [[[0.05, 0], [0.05, 1], [0.4, 1], [0.54, 0.88], [0.54, 0.6], [0.4, 0.48], [0.05, 0.48]], [[0.32, 0.48], [0.56, 0]]]], O: [0.86, [round(0.38, 0.5, 0.36, 0, 2, 11).map(([x, z]): Vec => [x, 0.5 + (z - 0.5) * 1.38])]],
  A: [0.8, [[[0.02, 0], [0.34, 1], [0.66, 0]], [[0.14, 0.34], [0.54, 0.34]]]], D: [0.78, [[[0.05, 0], [0.05, 1], [0.34, 1], [0.6, 0.78], [0.6, 0.22], [0.34, 0], [0.05, 0]]]], W: [1.02, [[[0, 1], [0.22, 0], [0.44, 0.8], [0.66, 0], [0.88, 1]]]], Y: [0.76, [[[0, 1], [0.32, 0.48], [0.64, 1]], [[0.32, 0.48], [0.32, 0]]]],
}
/** A name on a wall that looks along y, its middle at `x`, its foot at `z`, letters `size` high. `side`: 1 and it looks towards +y. `wide`: drawn out to so many metres. Lit after dark. `down`: one letter under the other. */
export function strokes(m: Model, text: string, x: number, y: number, z: number, size: number, side: 1 | -1, wide?: number, tint = '#ece4d0', down = false) {
  const long = [...text].reduce((t, c) => t + LETTERS[c][0], 0) - 0.16, gap = wide ? (wide / size - long) / (text.length - 1) : 0; let at = down ? 0 : -(long + gap * (text.length - 1)) / 2, foot = z
  for (const c of text) {
    const [w, lines] = LETTERS[c], from = down ? -(w - 0.16) / 2 : at, H = 0.068
    for (const line of lines) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = (q: Vec, along: number, o: number): P3 => [x - side * (from + q[0] + u[0] * along - u[1] * o) * size, y, foot + (q[1] + u[1] * along + u[0] * o) * size], e = H * 0.4
      m.quad(p(a, -e, -H), p(b, e, -H), p(b, e, H), p(a, -e, H), tint, 'lamp')
    }
    if (down) foot -= size * 1.18; else at += w + gap
  }
}
