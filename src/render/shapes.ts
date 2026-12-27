// Small hand-made models of things that stand still, each merged into one coloured mesh. x forward, y up, z to the right. All of them are our own work.
import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rng } from '../geo/random.ts'
import { PART } from './air.ts'

type P3 = [number, number, number]
export const paint = (g: THREE.BufferGeometry, colour: string, part: number = PART.matt) => {
  const flat = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colour), n = flat.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3)); flat.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); flat.deleteAttribute('uv')
  return flat
}
export const box = (l: number, h: number, w: number, x: number, y: number, z: number, colour: string, part?: number) => paint(new THREE.BoxGeometry(l, h, w).translate(x, y, z), colour, part)
/** A round bar from a to b; it may narrow towards b. */
export const rod = (a: P3, b: P3, r: number, colour: string, sides = 6, end = r, part?: number) => {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(end, r, d.length(), sides)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)
  return paint(g, colour, part)
}
export const ball = (r: number, x: number, y: number, z: number, colour: string, sx = 1, sy = 1, sz = 1, detail = 2, part?: number) => paint(new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z), colour, part)
export const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); g.computeBoundingSphere(); return g }

/** White, so that each instance can bring its own colour. */
const BODY = '#ffffff'
/** Someone on foot, 1.75 m tall, in parts that take their own colours. Legs and arms hang from their joint, to swing. */
export const HIP = 0.88, SHOULDER = 1.42
export const walker = () => ({
  top: merge([rod([0, 0.86, 0], [0.01, 1.4, 0], 0.15, BODY, 8), ball(0.17, 0, 1.4, 0, BODY, 0.85, 0.6, 1.25, 1), ball(0.155, 0, 0.9, 0, BODY, 0.95, 0.8, 1.1, 1)]),
  head: merge([rod([0, 1.44, 0], [0.01, 1.56, 0], 0.05, BODY), ball(0.105, 0.02, 1.64, 0, BODY, 1, 1.18, 0.9, 1)]),
  hair: ball(0.112, -0.015, 1.68, 0, BODY, 1.02, 0.98, 0.98, 1),
  leg: merge([rod([0, 0, 0], [0, -0.82, 0], 0.07, BODY, 7), box(0.25, 0.08, 0.1, 0.05, -0.84, 0, '#3a3a3c')]),
  arm: rod([0, 0, 0], [0.03, -0.56, 0], 0.045, BODY),
})

// ---------- Trees
type Blob = [number, number, number, number, number?]
/** Leaves: round clumps with rough edges, dark underneath and light on top, lit as one crown and not as separate balls. */
function crown(blobs: Blob[], dark: string, light: string, seed: number, detail: number, middle: P3) {
  const chance = rng(seed), lo = Math.min(...blobs.map((b) => b[1] - b[3])), hi = Math.max(...blobs.map((b) => b[1] + b[3])), d = new THREE.Color(dark), l = new THREE.Color(light), c = new THREE.Color(), v = new THREE.Vector3(), m = new THREE.Vector3(...middle), own = new THREE.Vector3()
  return blobs.map(([x, y, z, r, flat = 0.85]) => {
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), tint = 0.9 + chance() * 0.2, a = chance() * 9
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); own.copy(v).normalize()
      const bump = 1 + 0.13 * Math.sin(own.x * 5 + a) * Math.sin(own.y * 6 + a * 2) + 0.09 * Math.sin(own.z * 9 + a) * Math.cos(own.x * 8 - a)
      v.multiplyScalar(bump); v.y *= flat; p.setXYZ(i, v.x + x, v.y + y, v.z + z)
      const t = Math.min(1, Math.max(0, (v.y + y - lo) / (hi - lo))), under = 0.72 + 0.28 * Math.min(1, Math.max(0, own.y + 0.9))
      c.copy(d).lerp(l, t * t * 0.55 + t * 0.45).multiplyScalar(tint * under); col.set([c.r, c.g, c.b], i * 3)
      v.set(v.x + x - m.x, v.y + y - m.y, v.z + z - m.z).normalize().multiplyScalar(0.6).add(own).normalize(); n.setXYZ(i, v.x, v.y, v.z)
    }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(p.count).fill(PART.leaf), 1))
    return g
  })
}
/** A trunk that bends a little and splits into boughs. */
const trunk = (h: number, r: number, colour: string, boughs: [number, number, number][]) => [rod([0, -0.2, 0], [0.05, h * 0.55, 0.03], r * 1.15, colour, 7, r * 0.85), rod([0.05, h * 0.55, 0.03], [0, h, 0], r * 0.85, colour, 7, r * 0.7), ...boughs.map((b) => rod([0, h - 0.15, 0], b, r * 0.6, colour, 5, r * 0.25))]
interface Species { fine: THREE.BufferGeometry; far: THREE.BufferGeometry }
/** Clumps set round a crown by a seed, so every kind has its own outline. */
function species(o: { h: number; r: number; bark: string; dark: string; light: string; wide: number; tall: number; clumps: number; size: number; seed: number }): Species {
  const chance = rng(o.seed), y0 = o.h + o.tall * 0.42, blobs: Blob[] = [[0, y0, 0, Math.min(o.wide, o.tall) * 0.62]]
  for (let i = 0; i < o.clumps; i++) { const a = i * 2.4 + chance() * 0.7, up = (i / Math.max(1, o.clumps - 1)) * 1.5 - 0.55, out = Math.cos(up * 0.95) * o.wide * 0.62; blobs.push([Math.cos(a) * out, y0 + up * o.tall * 0.42, Math.sin(a) * out, o.size * (0.8 + chance() * 0.4)]) }
  const middle: P3 = [0, y0, 0], boughs = blobs.slice(1, 5).map((b): P3 => [b[0] * 0.75, b[1], b[2] * 0.75]), few: Blob[] = [[0, y0 - o.tall * 0.12, 0, o.wide * 0.92, (o.tall / o.wide) * 0.5], [o.wide * 0.22, y0 + o.tall * 0.24, o.wide * 0.1, o.wide * 0.66, (o.tall / o.wide) * 0.55]]
  return { fine: merge([...trunk(o.h, o.r, o.bark, boughs), ...crown(blobs, o.dark, o.light, o.seed, 2, middle)]), far: merge([rod([0, -0.2, 0], [0, o.h + 0.3, 0], o.r, o.bark, 5), ...crown(few, o.dark, o.light, o.seed, 1, middle)]) }
}
function palm(seed: number, h: number, r: number, fronds: number, droop: number): Species {
  const chance = rng(seed), leaf = (steps: number) => (_: unknown, i: number) => {
    const a = (i / fronds) * Math.PI * 2 + chance() * 0.3, long = 2.1 + chance() * 0.5, rise = 0.75 - (i % 3) * 0.5, pos: number[] = [], at = (t: number): P3 => [t * long, rise * t * 1.6 - droop * t * t, 0], half = (t: number) => 0.05 + 0.3 * Math.sin(Math.min(1, t * 1.05 + 0.08) * Math.PI) ** 0.7
    for (let k = 0; k < steps; k++) { const t0 = k / steps, t1 = (k + 1) / steps, p = at(t0), q = at(t1); for (const s of [-1, 1]) { const w0 = half(t0) * s, w1 = k === steps - 1 ? 0 : half(t1) * s; pos.push(p[0], p[1], 0, q[0], q[1], 0, q[0] - 0.1, q[1] - Math.abs(w1) * 0.6, w1, p[0], p[1], 0, q[0] - 0.1, q[1] - Math.abs(w1) * 0.6, w1, p[0] - 0.1, p[1] - Math.abs(w0) * 0.6, w0) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3))
    return paint(g.rotateY(a).translate(0.1, h, 0), ['#56733a', '#6b8745', '#7d9650'][i % 3])
  }
  const make = (steps: number, sides: number) => merge([rod([0, -0.2, 0], [0.12, h * 0.5, 0], r * 1.15, '#8a7660', sides, r * 0.9), rod([0.12, h * 0.5, 0], [0.1, h, 0], r * 0.9, '#94806a', sides, r * 0.8), ball(r * 1.6, 0.1, h - 0.15, 0, '#7b6547', 1, 1.5, 1, 1), ...Array.from({ length: fronds }, leaf(steps))])
  return { fine: make(5, 9), far: make(2, 5) }
}
/** Kinds of tree by the four shapes the city pack tells apart: round, tall, palm, blossom. Which kind of its shape a tree gets is INVENTED. */
export const treeShapes = (): Species[][] => [
  [species({ h: 2.5, r: 0.13, bark: '#6b5846', dark: '#3f5a2c', light: '#86a653', wide: 2, tall: 3.2, clumps: 8, size: 0.85, seed: 11 }), species({ h: 2.2, r: 0.15, bark: '#8b8272', dark: '#2f4a2b', light: '#5f8443', wide: 1.8, tall: 2.6, clumps: 7, size: 0.85, seed: 23 }), species({ h: 2.7, r: 0.12, bark: '#7a6d5c', dark: '#5a6d33', light: '#a5b45c', wide: 2.2, tall: 2.9, clumps: 9, size: 0.72, seed: 37 })],
  [species({ h: 2.3, r: 0.13, bark: '#6b5846', dark: '#375030', light: '#70914f', wide: 1.35, tall: 4.6, clumps: 8, size: 0.75, seed: 41 }), species({ h: 2.6, r: 0.12, bark: '#7d6a58', dark: '#4a6138', light: '#8ba75d', wide: 1.55, tall: 4, clumps: 9, size: 0.66, seed: 53 })],
  [palm(61, 6.6, 0.17, 15, 1.6), palm(67, 7.8, 0.14, 13, 1.9)],
  [species({ h: 2, r: 0.1, bark: '#5f4d42', dark: '#9c6b78', light: '#efc6cd', wide: 1.7, tall: 2.3, clumps: 8, size: 0.7, seed: 71 }), species({ h: 2.1, r: 0.1, bark: '#5f4d42', dark: '#54692f', light: '#c96a55', wide: 1.7, tall: 2.4, clumps: 8, size: 0.72, seed: 83 })],
]

// ---------- Street furniture
export const lampPost = () => merge([rod([0, 0, 0], [0, 0.7, 0], 0.13, '#5f666a', 8, 0.1), rod([0, 0.7, 0], [0, 7.6, 0], 0.075, '#6f777b', 8, 0.05), rod([0, 7.5, 0], [1.7, 7.95, 0], 0.04, '#6f777b', 6), box(0.62, 0.1, 0.24, 1.9, 7.95, 0, '#5f666a'), box(0.5, 0.03, 0.18, 1.92, 7.89, 0, '#ffe2ae', PART.lamp)])
export const utilityPole = () => merge([rod([0, 0, 0], [0, 9.4, 0], 0.15, '#6d5844', 8, 0.11), box(0.11, 0.12, 2.1, 0, 8.7, 0, '#6d5844'), ...[-0.95, 0, 0.95].map((z) => rod([0, 8.76, z], [0, 8.94, z], 0.04, '#b9b2a2', 6))])
export const bin = () => merge([rod([0, 0, 0], [0, 0.95, 0], 0.29, '#3f5a4a', 12, 0.31), rod([0, 0.95, 0], [0, 1.08, 0], 0.32, '#2e4237', 12, 0.2)])
export const bench = () => merge([...[-0.17, 0, 0.17].map((z) => box(1.7, 0.045, 0.13, 0, 0.45, z, '#96683f')), ...[0.62, 0.8].map((y) => box(1.7, 0.12, 0.04, 0, y, 0.27, '#96683f')), ...[-0.7, 0.7].flatMap((x) => [box(0.06, 0.45, 0.4, x, 0.22, 0, '#34393c'), rod([x, 0.42, 0.24], [x, 0.9, 0.3], 0.025, '#34393c')])])
export const hydrant = () => merge([rod([0, 0, 0], [0, 0.58, 0], 0.11, '#e9e6dc', 10, 0.1), ball(0.115, 0, 0.6, 0, '#e9e6dc', 1, 0.75, 1), rod([0, 0.42, -0.19], [0, 0.42, 0.19], 0.055, '#d8d4c8', 8), rod([0, 0.4, 0], [0.18, 0.4, 0], 0.065, '#d8d4c8', 8)])
