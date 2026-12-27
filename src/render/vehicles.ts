// Cars, a van and a bus, made from a few numbers each. No real make, badge or livery is copied.
// x forward, y up, z to the right. The body is a skin over cross-sections; lamps, glass and trim are laid on that skin, so they follow its curves.
import * as THREE from 'three/webgpu'
import { clamp } from '../geo/polyline.ts'
import { bar, blob, coat, join, type P3, sheet, type Stuff, turned } from './finish.ts'

type BufferGeometry = THREE.BufferGeometry
interface Spec {
  /** Half length and half width, metres: never more than the box the simulation uses. */
  L: number; W: number; sill: number
  /** Height of bonnet, waist and boot along the car, front last. */
  top: [number, number][]
  /** How much the corners are rounded off, seen from above. */
  corner: number
  axles: [number, number]; r: number; arch: number
  /** Glasshouse: foot and head of the windscreen, head and foot of the rear window; roof height; how far the sides lean in. */
  cabin: { a0: number; a1: number; b1: number; b0: number; roof: number; lean: number; drop: number }
  /** Side windows along the glasshouse, 0 at the windscreen and 1 at the back; and their height within it. */
  panes: [number, number][]; sash: [number, number]; rear: [number, number, number]
  doors: number[]; head: Box; tail: Box; signal: Box; rearSignal: Box; mirror: number; kind: 'car' | 'tall' | 'van' | 'bus'
}
/** Across from the middle, and up: from, to, from, to. */
type Box = [number, number, number, number]

const SPECS: Spec[] = [
  { // saloon
    L: 2.22, W: 0.88, sill: 0.24, corner: 0.27, axles: [-1.36, 1.38], r: 0.325, arch: 0.385, kind: 'car',
    top: [[-2.22, 0.86], [-2.12, 0.97], [-1.75, 0.99], [-0.8, 0.95], [0.85, 0.92], [1.15, 0.89], [1.75, 0.78], [2.1, 0.68], [2.22, 0.6]],
    cabin: { a0: 1.02, a1: 0.22, b1: -1.02, b0: -1.78, roof: 1.44, lean: 0.7, drop: 0.05 }, panes: [[0.07, 0.45], [0.49, 0.86]], sash: [0.1, 0.88], rear: [0.82, 0.1, 0.9],
    doors: [0.72, -0.28, -1.12], head: [0.46, 0.82, 0.56, 0.68], tail: [0.4, 0.83, 0.68, 0.82], signal: [0.6, 0.84, 0.48, 0.55], rearSignal: [0.56, 0.83, 0.58, 0.67], mirror: 0.66,
  },
  { // hatchback
    L: 2.12, W: 0.87, sill: 0.25, corner: 0.27, axles: [-1.32, 1.32], r: 0.32, arch: 0.38, kind: 'car',
    top: [[-2.12, 0.9], [-2.04, 0.98], [-1.5, 0.99], [0.95, 0.95], [1.25, 0.92], [1.7, 0.82], [2.0, 0.71], [2.12, 0.62]],
    cabin: { a0: 1.14, a1: 0.34, b1: -1.55, b0: -1.98, roof: 1.5, lean: 0.72, drop: 0.08 }, panes: [[0.06, 0.38], [0.42, 0.72], [0.76, 0.88]], sash: [0.1, 0.88], rear: [0.82, 0.14, 0.86],
    doors: [0.78, -0.22, -1.0], head: [0.46, 0.82, 0.58, 0.71], tail: [0.55, 0.83, 0.72, 0.9], signal: [0.6, 0.84, 0.49, 0.565], rearSignal: [0.58, 0.83, 0.61, 0.705], mirror: 0.76,
  },
  { // tall estate
    L: 2.28, W: 0.89, sill: 0.33, corner: 0.22, axles: [-1.4, 1.42], r: 0.37, arch: 0.445, kind: 'tall',
    top: [[-2.28, 0.98], [-2.21, 1.07], [-1.6, 1.08], [0.95, 1.05], [1.3, 1.03], [1.9, 0.95], [2.17, 0.87], [2.28, 0.78]],
    cabin: { a0: 1.18, a1: 0.46, b1: -1.88, b0: -2.16, roof: 1.69, lean: 0.76, drop: 0.05 }, panes: [[0.06, 0.34], [0.38, 0.65], [0.7, 0.9]], sash: [0.1, 0.87], rear: [0.84, 0.16, 0.86],
    doors: [0.8, -0.24, -1.1], head: [0.48, 0.84, 0.72, 0.84], tail: [0.58, 0.85, 0.82, 1.02], signal: [0.62, 0.85, 0.62, 0.7], rearSignal: [0.6, 0.85, 0.7, 0.805], mirror: 0.78,
  },
  { // van
    L: 2.66, W: 0.965, sill: 0.36, corner: 0.17, axles: [-1.65, 1.72], r: 0.36, arch: 0.44, kind: 'van',
    top: [[-2.66, 1.2], [1.6, 1.2], [1.95, 1.17], [2.35, 1.07], [2.55, 0.96], [2.66, 0.84]],
    cabin: { a0: 2.02, a1: 1.28, b1: -2.58, b0: -2.63, roof: 2.22, lean: 0.88, drop: 0.02 }, panes: [[0.045, 0.24]], sash: [0.06, 0.62], rear: [0.8, 0.2, 0.68],
    doors: [1.35, 0.5, -0.9], head: [0.52, 0.9, 0.76, 0.93], tail: [0.76, 0.93, 0.8, 1.12], signal: [0.64, 0.92, 0.64, 0.74], rearSignal: [0.74, 0.93, 0.66, 0.785], mirror: 1.35,
  },
  { // bus
    L: 5.94, W: 1.25, sill: 0.34, corner: 0.09, axles: [-3.1, 3.55], r: 0.48, arch: 0.58, kind: 'bus',
    top: [[-5.94, 1.22], [5.94, 1.22]],
    cabin: { a0: 5.87, a1: 5.76, b1: -5.84, b0: -5.89, roof: 3.05, lean: 0.965, drop: 0 }, panes: [[0.019, 0.112], [0.122, 0.232], [0.242, 0.349], [0.359, 0.452], [0.462, 0.57], [0.58, 0.69], [0.7, 0.82], [0.83, 0.955]], sash: [0.05, 0.74], rear: [0.8, 0.2, 0.7],
    doors: [], head: [0.72, 1.12, 0.66, 0.84], tail: [0.86, 1.17, 0.92, 1.14], signal: [0.86, 1.17, 0.5, 0.62], rearSignal: [0.86, 1.17, 0.74, 0.9], mirror: 5.7,
  },
]
export const VEHICLE_KINDS = SPECS.length
/** Which model stands for a shape (0 car, 1 tall car, 2 van): the shade picks between saloon and hatchback. */
export const modelFor = (shape: 0 | 1 | 2 | 'bus', tint: number) => (shape === 'bus' ? 4 : shape === 0 ? ((tint * 100) % 1 < 0.6 ? 0 : 1) : shape + 1)

export interface Model {
  /** `body` takes the paint colour; `rest` does not and has no wheels; `whole` is `rest` with wheels that stand still. */
  body: BufferGeometry; rest: BufferGeometry; whole: BufferGeometry; wheel: BufferGeometry
  /** The same car with far fewer triangles, for a distance. */
  farBody: BufferGeometry; farRest: BufferGeometry
  /** Lit lamps, laid over the unlit ones. */
  brake: BufferGeometry; left: BufferGeometry; right: BufferGeometry
  axles: [number, number]; track: number; r: number
}

const PAINT = '#ffffff', GLASS = '#33424d', TRIM = '#17191b', LENS = '#e8edf0', RED = '#8e1712'
/** Half cross-section, sill to middle: how far out (of the half width) at what part of the height. */
const SIDE: [number, number][] = [[0.9, 0], [0.955, 0.07], [0.985, 0.25], [1, 0.48], [0.995, 0.64], [0.972, 0.74], [0.955, 0.86], [0.92, 0.95], [0.84, 0.99], [0.45, 1.015], [0, 1.02]]
const between = (list: [number, number][], x: number) => {
  if (x <= list[0][0]) return list[0][1]
  for (let i = 1; i < list.length; i++) if (x <= list[i][0]) { const [a, p] = list[i - 1], [b, q] = list[i]; return p + ((q - p) * (x - a)) / (b - a || 1) }
  return list[list.length - 1][1]
}
const spread = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

function build(s: Spec, fine: boolean) {
  const { L, W, sill, cabin: c } = s, body: BufferGeometry[] = [], rest: BufferGeometry[] = [], n = (many: number, few: number) => (fine ? many : few)
  const top = (x: number) => [-0.09, -0.045, 0, 0.045, 0.09].reduce((t, d) => t + between(s.top, clamp(x + d, -L, L)), 0) / 5
  const plan = (x: number) => { const u = Math.abs(x) / L, e = clamp((u - (1 - 0.36 / L)) / (0.36 / L), 0, 1); return W * (1 - 0.03 * u * u - s.corner * e ** 2.3) }
  const out = (f: number) => { for (let i = 1; i < 9; i++) if (f <= SIDE[i][1]) return between([[SIDE[i - 1][1], SIDE[i - 1][0]], [SIDE[i][1], SIDE[i][0]]], f); return f > 1 ? 0 : 0.84 }
  /** How far the ends lean in at the top. Hardly at all where the glasshouse stands right above them. */
  const lip = (x: number) => (s.kind === 'bus' || (x < 0 && c.b0 < -L + 0.2) ? 0.03 : 0.14)
  /** Bumpers stand out furthest a third of the way up; above and below, the ends draw back. */
  const tuck = (x: number, f: number) => { const e = clamp((Math.abs(x) - L * 0.8) / (L * 0.2), 0, 1) ** 2; return x - Math.sign(x) * e * lip(x) * (f - 0.33) ** 2 / 0.45 }
  const height = (x: number, y: number) => (y - sill) / (top(x) - sill)
  const archTop = (x: number) => Math.max(sill, ...s.axles.map((a) => (Math.abs(x - a) < s.arch ? s.r + Math.sqrt(s.arch ** 2 - (x - a) ** 2) : 0)))
  /** A point on the side of the body, `off` metres proud of it. */
  const side = (x: number, y: number, way: number, off = 0): P3 => { const f = height(x, y); return [tuck(x, f), y, way * (plan(x) * out(f) + off)] }
  /** A point on the front (end 1) or back (end -1) of the body, at z and y. */
  const end = (e: number, z: number, y: number, off: number): P3 => {
    const within = (x: number) => y <= top(x) && plan(x) * out(height(x, y)) >= Math.abs(z)
    let a = L - 0.4, b = L
    if (!within(e * a)) z = Math.sign(z) * plan(a) * out(height(e * a, y)) // past the corner: stop there instead of running along the side
    else if (within(e * L)) a = L; else for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (within(e * m)) a = m; else b = m }
    return [tuck(e * a, height(e * a, y)) + e * off, y, z + Math.sign(z) * off * 0.6]
  }
  const patchSide = (x0: number, x1: number, y0: number, y1: number, way: number, off: number, colour: string, stuff: Stuff, cuts = 1) => sheet(spread(0, 1, n(8, 2)).map((t) => spread(x0, x1, cuts).map((x) => side(x, y0 + (y1 - y0) * t, way, off))), colour, stuff)
  const patchEnd = (e: number, z0: number, z1: number, y0: number, y1: number, off: number, colour: string, stuff: Stuff, cuts = n(12, 5)) => sheet(spread(y0, y1, n(6, 2)).map((y) => spread(0, 1, cuts).map((t) => end(e, z0 + (z1 - z0) * (Math.abs(z1) > W * 0.8 ? Math.sin((t * Math.PI) / 2) : t), y, off))), colour, stuff) // closer together towards the corner, where the skin turns away
  const pair = (e: number, [z0, z1, y0, y1]: Box, off: number, colour: string, stuff: Stuff) => [1, -1].map((w) => patchEnd(e, w * z0, w * z1, y0, y1, off, colour, stuff))

  // The skin. Stations crowd together at the ends and round the wheel arches, where the shape changes fastest.
  const xs = [...new Set([...spread(-L, -L + 0.36, n(7, 3)), ...spread(L - 0.36, L, n(7, 3)), ...spread(-L + 0.36, L - 0.36, n(18, 4)), ...s.axles.flatMap((a) => spread(0, Math.PI, n(14, 6)).map((t) => a + Math.cos(t) * s.arch * 0.9999))].map((x) => +x.toFixed(4)))].sort((a, b) => a - b)
  const half = fine ? SIDE : [SIDE[0], SIDE[3], SIDE[6], SIDE[8], SIDE[10]]
  const ring = (x: number): P3[] => { const low = archTop(x), t = top(x), one = half.map(([w, f]): P3 => { const y = sill + (t - sill) * f, up = Math.max(y, low), g = height(x, up); return [tuck(x, g), up, plan(x) * (up > y ? out(g) : w)] }); return [...one.map(([a, b, z]): P3 => [a, b, -z]), ...one.slice(0, -1).reverse()] }
  const rows = xs.map(ring)
  body.push(sheet(rows, PAINT, 'paint'))
  for (const row of [rows[0], rows[rows.length - 1]]) { const k = Math.floor(row.length / 2); body.push(sheet([row.slice(0, k + 1), row.slice(k).reverse()], PAINT, 'paint')) } // flat ends

  // The glasshouse: each side is ruled between the waist and the edge of the roof, so its pillars lean as they should.
  const foot = (t: number) => c.a0 + (c.b0 - c.a0) * t, rim = (t: number) => c.a1 + (c.b1 - c.a1) * t, wide = (x: number) => plan(x) * 0.925, roofAt = (t: number) => c.roof - c.drop * t ** 2 - 0.03 * (1 - t) ** 6, roofWide = (t: number) => plan(rim(t)) * c.lean
  const wall = (t: number, h: number, way: number, off: number): P3 => { const x0 = foot(t), w = wide(x0) + (roofWide(t) - wide(x0)) * h + 0.022 * Math.sin(Math.PI * h); return [x0 + (rim(t) - x0) * h, top(x0) - 0.012 + (roofAt(t) - top(x0) + 0.012) * h, way * (w + off)] }
  /** The windscreen (end 1) and rear window (end -1), bowed outwards. u runs across from -1 to 1. */
  const screen = (e: number, u: number, h: number, off: number): P3 => { const p = wall(e === 1 ? 0 : 1, h, 1, 0), bow = (1 - u * u) * (s.kind === 'bus' ? 0.045 : s.kind === 'van' && e === -1 ? 0.02 : 0.13 - 0.07 * h); return [p[0] + e * (bow + off), p[1] + (1 - u * u) * 0.035 * h + off * 0.5, p[2] * u] }
  const pane = (t0: number, t1: number, h0: number, h1: number, way: number, off: number, colour: string, stuff: Stuff) => sheet(spread(h0, h1, n(4, 1)).map((h) => spread(t0, t1, Math.ceil((t1 - t0) * n(24, 6))).map((t) => wall(t, h, way, off))), colour, stuff)
  const glaze = (e: number, u: number, h0: number, h1: number, off: number, colour: string, stuff: Stuff) => sheet(spread(h0, h1, n(4, 1)).map((h) => spread(-u, u, n(10, 4)).map((v) => screen(e, v, h, off))), colour, stuff)
  for (const w of [1, -1]) {
    body.push(sheet(spread(0, 1, n(5, 2)).map((h) => spread(0, 1, n(24, 6)).map((t) => wall(t, h, w, 0))), PAINT, 'paint'))
    const first = s.panes[0][0], last = s.panes[s.panes.length - 1][1]
    if (fine) rest.push(pane(first - 0.012, last + 0.012, s.sash[0] - 0.03, s.sash[1] + 0.03, w, 0.004, TRIM, 'plastic'))
    for (const [t0, t1] of s.panes) rest.push(pane(t0, t1, s.sash[0], s.sash[1], w, n(0.008, 0.02), GLASS, 'glass'))
  }
  for (const e of [1, -1]) body.push(sheet(spread(0, 1, n(5, 2)).map((h) => spread(-1, 1, n(10, 4)).map((u) => screen(e, u, h, 0))), PAINT, 'paint'))
  const wind = s.kind === 'bus' ? 0.7 : 0.93
  if (fine) rest.push(glaze(1, 0.95, 0.03, wind + 0.03, 0.005, TRIM, 'plastic'), glaze(-1, s.rear[0] + 0.04, s.rear[1] - 0.03, s.rear[2] + 0.03, 0.005, TRIM, 'plastic'))
  rest.push(glaze(1, 0.92, 0.06, wind, n(0.011, 0.02), GLASS, 'glass'), glaze(-1, s.rear[0], s.rear[1], s.rear[2], n(0.011, 0.02), GLASS, 'glass'))
  body.push(sheet(spread(0, 1, n(24, 6)).map((t) => spread(-1, 1, n(10, 4)).map((u): P3 => { const bow = (1 - u * u) * (s.kind === 'bus' ? 0.045 : 0.06); return [rim(t) + bow * (s.kind === 'van' ? 1 - 1.333 * t : 1 - 2 * t), roofAt(t) + (1 - u * u) * 0.035, u * roofWide(t)] })), PAINT, 'paint'))

  // Lamps, plates and grilles.
  rest.push(...pair(1, s.head, 0.008, fine ? '#262c31' : LENS, fine ? 'lens' : 'lamp'), ...pair(-1, s.tail, n(0.012, 0.02), RED, 'lamp'))
  const cars = s.kind !== 'bus', chin = sill + (s.kind === 'car' ? 0.03 : 0.05)
  rest.push(patchEnd(1, -W * 0.62, W * 0.62, chin, chin + (cars ? 0.13 : 0.1), 0.006, TRIM, 'plastic'), patchEnd(-1, -W * 0.62, W * 0.62, chin, chin + 0.13, 0.006, TRIM, 'plastic'))
  if (cars) rest.push(patchEnd(1, -s.head[0] * 0.92, s.head[0] * 0.92, s.head[2] - 0.05, s.head[3] - 0.035, 0.007, TRIM, 'plastic'))
  rest.push(patchEnd(-1, -0.155, 0.155, s.rearSignal[2] - 0.1, s.rearSignal[2] + 0.05, 0.02, '#e9e7df', 'plastic', 1))
  if (fine) {
    rest.push(patchEnd(1, -0.155, 0.155, chin + 0.09, chin + 0.24, 0.022, '#e9e7df', 'plastic', 1), ...pair(1, s.signal, 0.007, '#c9b9a0', 'lens'), ...pair(-1, s.rearSignal, 0.007, '#a5672f', 'lens'))
    const [z0, z1, y0, y1] = s.head, mid = (y0 + y1) / 2, unit = z0 + (z1 - z0) * 0.42 // a dark lens with one bright unit under a thin strip
    for (const w of [1, -1]) rest.push(patchEnd(1, w * (z0 + 0.015), w * (z1 - 0.02), y1 - 0.028, y1 - 0.012, 0.013, '#f4f7f8', 'lamp'), patchEnd(1, w * (unit - 0.04), w * (unit + 0.04), mid - 0.04, mid + 0.018, 0.013, '#c3ccd1', 'metal', 3))
    if (s.kind === 'van') rest.push(patchEnd(-1, -0.006, 0.006, sill + 0.17, 1.17, 0.006, TRIM, 'plastic', 1), sheet(spread(0, 0.95, 6).map((h) => [-0.007, 0.007].map((u) => screen(-1, u, h, 0.016))), TRIM, 'plastic')) // two doors at the back
    for (const w of [1, -1]) { rest.push(patchEnd(1, w * (z0 + 0.02), w * (z1 - 0.03), y0 + 0.02, y1 - 0.025, 0.011, '#3a4148', 'glass')); for (const k of [0.3, 0.64]) { const z = z0 + (z1 - z0) * k; rest.push(patchEnd(1, w * (z - 0.035), w * (z + 0.035), mid - 0.035, mid + 0.03, 0.015, '#ffffff', 'lamp', 2)) } }
    for (const w of [1, -1]) {
      for (const x of s.doors) rest.push(patchSide(x - 0.005, x + 0.005, Math.max(archTop(x), sill) + 0.07, top(x) - 0.03, w, 0.004, TRIM, 'plastic'))
      s.doors.slice(0, 2).forEach((x, i) => { const at = s.doors[i + 1] ?? x - 0.9, h = side(at + 0.17, top(at) - 0.15, w, 0.012); body.push(blob([0.085, 0.016, 0.016], h, PAINT, 'paint', 3, 8)) })
      const spans: [number, number][] = [[s.axles[0] + s.arch + 0.02, s.axles[1] - s.arch - 0.02]]
      for (const [a, b] of spans) rest.push(patchSide(a, b, sill, sill + (s.kind === 'tall' ? 0.13 : 0.07), w, 0.005, TRIM, 'plastic', 8))
      if (s.kind === 'tall') for (const a of s.axles) rest.push(sheet([0, 0.055].map((d) => spread(0.12, Math.PI - 0.12, 16).map((t) => side(a + Math.cos(t) * (s.arch + d), s.r + Math.sin(t) * (s.arch + d), w, 0.006))), TRIM, 'plastic'))
    }
  }
  if (s.kind === 'bus') {
    for (const w of [1, -1]) {
      for (const [a, b] of [[-L + 0.4, s.axles[0] - s.arch - 0.04], [s.axles[0] + s.arch + 0.04, s.axles[1] - s.arch - 0.04], [s.axles[1] + s.arch + 0.04, L - 0.4]]) rest.push(patchSide(a, b, 0.42, 1.0, w, n(0.005, 0.015), '#a8362e', 'paint', n(14, 6)))
      rest.push(patchSide(-L + 0.4, L - 0.4, 1.1, 1.16, w, n(0.005, 0.015), '#4a4f55', 'paint', n(24, 10)))
    }
    rest.push(glaze(1, 0.8, 0.79, 0.93, 0.02, '#14171a', 'glass')) // where the destination would be: left blank, as no route is on record
    for (const x of [4.55, 0.55]) { rest.push(patchSide(x, x + 1.1, 0.4, 1.17, 1, 0.022, GLASS, 'glass', 4), pane((c.a0 - x - 1.1) / (c.a0 - c.b0), (c.a0 - x) / (c.a0 - c.b0), 0, s.sash[0] + 0.02, 1, 0.024, GLASS, 'glass')); if (fine) rest.push(patchSide(x + 0.535, x + 0.565, 0.4, 1.2, 1, 0.026, TRIM, 'plastic')) } // doors on the kerb side
    body.push(blob([1.1, 0.13, 0.75], [-2.6, c.roof + 0.09, 0], '#d8d7d2', 'plastic', 5))
  }
  // Mirrors are the one thing that reaches past the box the simulation uses, by less than 5 cm: real ones reach further, but here a bike could ride through them.
  if (fine) for (const w of [1, -1]) {
    const y = top(s.mirror) + (s.kind === 'bus' ? 0.9 : s.kind === 'van' ? 0.2 : 0.085), z = w * (W + (s.kind === 'bus' ? -0.02 : -0.055)), big = s.kind === 'van' || s.kind === 'bus' ? 0.15 : 0.065
    body.push(blob([0.05, big, 0.085], [s.mirror, y, z], s.kind === 'bus' ? TRIM : PAINT, 'paint', 3, 10)); rest.push(blob([0.012, big * 0.8, 0.07], [s.mirror - 0.043, y, z], '#8fa3b0', 'metal', 5, 8), bar([s.mirror, y - 0.02, z - w * 0.16], [s.mirror, y - 0.02, z], 0.018, TRIM, 'plastic', 5))
  }
  // Underneath: dark, so daylight never shows through the arches.
  const under = new THREE.BoxGeometry(2 * L - 0.5, 0.3, 2 * (W - 0.3)).translate(0, sill + 0.17, 0); rest.push(coat(under, '#0c0d0e', 'rubber'))
  for (const a of s.axles) for (const w of [1, -1]) {
    const well = (z: number) => spread(-0.35, Math.PI + 0.35, n(14, 6)).map((t): P3 => [a + Math.cos(t) * s.arch, Math.max(sill, s.r + Math.sin(t) * s.arch), w * z])
    rest.push(sheet([well(W * 0.93), well(W - 0.29)], '#0c0d0e', 'rubber'), sheet([well(W - 0.29), well(W - 0.29).map(([, , z]): P3 => [a, s.r, z])], '#0c0d0e', 'rubber'))
  }
  const lit = (e: number, box: Box, w: number) => patchEnd(e, w * box[0], w * box[1], box[2], box[3], 0.024, '#ffffff', 'lamp')
  const high = s.kind === 'bus' ? [0.8, 0.86] : s.kind === 'van' ? [0.9, 0.95] : [0.91, 0.97]
  /** The glow of an indicator spreads past its lens, so it can be read from a distance: a hand's height and a foot across. */
  const glow = (e: number, [, z1, y0, y1]: Box, w: number) => { const mid = (y0 + y1) / 2, far = Math.min(z1, W * 0.9); return patchEnd(e, w * (far - 0.33), w * far, mid - 0.08, mid + 0.08, 0.03, '#ffffff', 'lamp') }
  const brake = [lit(-1, s.tail, 1), lit(-1, s.tail, -1), glaze(-1, s.kind === 'bus' ? 0.2 : 0.28, high[0], high[1], 0.03, '#ffffff', 'lamp')]
  const signal = (w: number) => [glow(1, s.signal, w), glow(-1, s.rearSignal, w), patchSide(s.axles[1] - s.arch - 0.22, s.axles[1] - s.arch - 0.08, top(0) * 0.78, top(0) * 0.78 + 0.05, w, 0.012, '#ffffff', 'lamp')]
  return { body: join(body), rest: join(rest), lamps: () => ({ brake: join(brake), left: join(signal(-1)), right: join(signal(1)) }) }
}

/** A wheel at the origin with its outer face towards +z. */
function wheelShape(r: number, fine: boolean, bus: boolean): BufferGeometry {
  const rim = r * (bus ? 0.6 : 0.68), half = bus ? 0.14 : 0.105, sides = fine ? 26 : 10
  if (!fine) return join([turned([[0, half], [rim, half], [r - 0.02, half], [r, half - 0.03], [r, -half]], '#1b1c1e', 'rubber', sides), turned([[0, half + 0.006], [rim * 0.92, half + 0.006]], '#8c9196', 'metal', sides)])
  const parts = [turned([[rim, -half], [r - 0.025, -half], [r - 0.004, -half + 0.022], [r, -0.03], [r, 0.03], [r - 0.004, half - 0.022], [r - 0.025, half], [rim, half - 0.008]], '#1b1c1e', 'rubber', sides), turned([[rim, half - 0.008], [rim - 0.018, half - 0.012], [rim - 0.03, 0.01]], '#aeb3b8', 'metal', sides), turned([[rim, 0.012], [0, 0.012]], '#1d1f21', 'metal', sides), turned([[0, half - 0.014], [0.03, half - 0.016], [0.06, half - 0.035], [0.06, 0.012]], '#9da2a7', 'metal', 12)]
  const spokes = bus ? 8 : 5
  for (let k = 0; k < spokes; k++) for (const d of bus ? [0] : [-0.16, 0.16]) { const a = (k / spokes) * Math.PI * 2; parts.push(bar([Math.cos(a) * 0.045, Math.sin(a) * 0.045, half - 0.035], [Math.cos(a + d) * (rim - 0.01), Math.sin(a + d) * (rim - 0.01), half - 0.028], bus ? 0.035 : 0.019, '#aeb3b8', 'metal', 5)) }
  return join(parts)
}

export const vehicleModels = (): Model[] => SPECS.map((s) => {
  const near = build(s, true), far = build(s, false), bus = s.kind === 'bus', track = s.W - (bus ? 0.17 : 0.125), wheel = wheelShape(s.r, true, bus), small = wheelShape(s.r, false, bus)
  const four = (g: BufferGeometry) => s.axles.flatMap((x) => [1, -1].map((w) => { const c = g.clone(); if (w < 0) c.rotateY(Math.PI); return c.translate(x, s.r, w * track) }))
  const whole = join([near.rest.clone(), ...four(wheel)]), farRest = join([far.rest, ...four(small)])
  small.dispose()
  return { body: near.body, rest: near.rest, whole, wheel, farBody: far.body, farRest, ...near.lamps(), axles: s.axles, track, r: s.r }
})
