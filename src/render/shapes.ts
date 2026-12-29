// Small hand-made models of things that stand still, each merged into one coloured mesh. x forward, y up, z to the right. All of them are our own work.
import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PART } from './air.ts'
import { stuff } from './props.ts'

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

// ---------- Street furniture
const STEEL = stuff('metal'), WOOD = stuff('wood'), CEMENT = stuff('concrete')
/** A round bar along a smooth line through points. */
export const bent = (pts: P3[], r: number, colour: string, sides = 6, steps = pts.length * 3, part?: number, closed = false) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.4), steps, r, sides, closed), colour, part)
/** A plain lamp post, until the good one can be drawn; and a street lamp as most cities have: a tapering steel post, a rising arm and a flat head. The arm points along x, over the street. */
export const lampPost = (steel = '#a9adac', high = 8.6) => merge([
  rod([0, 0, 0], [0, 0.06, 0], 0.22, steel, 8, 0.22, CEMENT), rod([0, 0.05, 0], [0, 0.75, 0], 0.15, steel, 8, 0.125, STEEL), rod([0, 0.75, 0], [0, high, 0], 0.105, steel, 8, 0.055, STEEL), ball(0.06, 0, high, 0, steel, 1, 0.7, 1, 1, STEEL),
  bent([[0, high - 0.55, 0], [0.5, high - 0.12, 0], [1.2, high + 0.18, 0], [1.95, high + 0.26, 0]], 0.035, steel, 6, 9, STEEL), rod([0, high - 0.1, 0], [0.75, high + 0.02, 0], 0.014, steel, 4, 0.014, STEEL), box(0.1, 0.24, 0.16, 0.04, high - 0.55, 0, steel, STEEL),
  ball(0.2, 2.28, high + 0.25, 0, '#8d9190', 1.75, 0.42, 0.85, 1, STEEL), ball(0.14, 2.38, high + 0.2, 0, '#ffe0a6', 1.5, 0.52, 0.95, 1, PART.lamp), rod([2.06, high + 0.3, 0], [2.06, high + 0.4, 0], 0.045, '#4a4d50', 6, 0.04)])
export const utilityPole = () => merge([
  rod([0, 0, 0], [0, 9.6, 0], 0.16, '#7a6552', 9, 0.11, WOOD), box(0.1, 0.12, 2.2, 0.06, 8.7, 0, '#77634f', WOOD), box(0.1, 0.12, 1.5, 0.06, 7.7, 0, '#77634f', WOOD), ...[-1, 1].map((z) => rod([0.05, 8.2, 0], [0.05, 8.65, z * 0.7], 0.018, '#6d7072', 4, 0.018, STEEL)),
  ...[-0.95, 0, 0.95].flatMap((z) => [rod([0.06, 8.76, z], [0.06, 8.86, z], 0.028, '#4b3a30', 6), ball(0.05, 0.06, 8.9, z, '#6b3b2a', 1, 0.9, 1, 1)]),
  rod([0.32, 6.6, 0], [0.32, 7.45, 0], 0.2, '#9a9f9f', 10, 0.2, STEEL), rod([0.32, 7.45, 0], [0.32, 7.55, 0], 0.2, '#9a9f9f', 10, 0.08, STEEL), box(0.2, 0.06, 0.1, 0.12, 7.2, 0, '#6d7072', STEEL), box(0.2, 0.06, 0.1, 0.12, 6.85, 0, '#6d7072', STEEL), bent([[0.32, 7.55, 0.05], [0.25, 8.2, 0.3], [0.08, 8.85, 0.5]], 0.012, '#2a2b2c', 4, 6)])
export const bin = () => merge([rod([0, 0, 0], [0, 0.95, 0], 0.29, '#3f5a4a', 12, 0.31), rod([0, 0.95, 0], [0, 1.08, 0], 0.32, '#2e4237', 12, 0.2)])
export const hydrant = (colour = '#e9e6dc') => merge([rod([0, 0, 0], [0, 0.58, 0], 0.11, colour, 10, 0.1), ball(0.115, 0, 0.6, 0, colour, 1, 0.75, 1), rod([0, 0.42, -0.19], [0, 0.42, 0.19], 0.055, colour, 8), rod([0, 0.4, 0], [0.18, 0.4, 0], 0.065, colour, 8)])
/** A post of a road sign: a galvanised tube. */
export const signPost = (high = 2.95) => merge([rod([0, 0, 0], [0, high, 0], 0.03, '#a8acad', 7, 0.03, STEEL), ball(0.032, 0, high, 0, '#a8acad', 1, 0.5, 1, 1, STEEL), rod([0, 0, 0], [0, 0.03, 0], 0.07, '#8f9294', 7, 0.05, CEMENT)])
/** New York's round bike rack, and the plain hoop of other cities. */
export const roundRack = () => { const k = '#7e8386', ring: P3[] = Array.from({ length: 12 }, (_, i) => [0.4 * Math.cos((i * Math.PI) / 6), 0.55 + 0.4 * Math.sin((i * Math.PI) / 6), 0]); return merge([bent(ring, 0.03, k, 7, 28, STEEL, true), rod([-0.4, 0.55, 0], [0.4, 0.55, 0], 0.028, k, 6, 0.028, STEEL), rod([0, 0, 0], [0, 0.18, 0], 0.04, k, 7, 0.036, STEEL), rod([0, 0, 0], [0, 0.02, 0], 0.1, k, 8, 0.1, STEEL)]) }
export const hoopRack = () => merge([bent([[-0.38, 0, 0], [-0.38, 0.45, 0], [-0.34, 0.76, 0], [-0.18, 0.86, 0], [0.18, 0.86, 0], [0.34, 0.76, 0], [0.38, 0.45, 0], [0.38, 0, 0]], 0.028, '#8c9193', 7, 24, STEEL), ...[-0.38, 0.38].map((x) => rod([x, 0, 0], [x, 0.015, 0], 0.075, '#8c9193', 8, 0.075, STEEL))])
/** A box for free newspapers, white where each copy brings its colour. Its front looks along x. */
export const newsBox = () => merge([box(0.4, 0.72, 0.46, 0, 0.72, 0, BODY, STEEL), box(0.34, 0.07, 0.44, 0.02, 1.1, 0, BODY, STEEL), box(0.02, 0.4, 0.36, 0.2, 0.83, 0, '#1d2225'), box(0.03, 0.02, 0.3, 0.21, 0.56, 0, '#c9cccd', STEEL), ...[-1, 1].map((z) => box(0.34, 0.36, 0.04, 0, 0.18, z * 0.18, '#3a3d40', STEEL)), box(0.38, 0.03, 0.44, 0, 0.03, 0, '#3a3d40', STEEL)])
export const bollard = () => merge([rod([0, 0, 0], [0, 0.88, 0], 0.075, '#2b2d2f', 10, 0.07, STEEL), ball(0.078, 0, 0.9, 0, '#2b2d2f', 1, 0.7, 1, 1, STEEL), rod([0, 0.7, 0], [0, 0.76, 0], 0.084, '#2b2d2f', 10, 0.084, STEEL)])
/** A bench of wooden slats on iron feet; it is sat on looking along x. */
export const slatBench = () => merge([...[0, 1, 2, 3].map((i) => box(0.1, 0.035, 1.7, 0.2 - i * 0.125, 0.45, 0, '#8a5d3c', WOOD)), ...[0, 1, 2].map((i) => box(0.03, 0.1, 1.7, -0.27 - i * 0.03, 0.6 + i * 0.13, 0, '#8a5d3c', WOOD)), ...[-0.68, 0.68].flatMap((z) => [box(0.05, 0.42, 0.05, 0.2, 0.21, z, '#232527', STEEL), box(0.05, 0.42, 0.05, -0.2, 0.21, z, '#232527', STEEL), box(0.5, 0.04, 0.05, 0, 0.42, z, '#232527', STEEL), rod([-0.24, 0.42, z], [-0.35, 0.95, z], 0.022, '#232527', 5, 0.022, STEEL), rod([-0.26, 0.64, z], [0.22, 0.64, z], 0.018, '#232527', 5, 0.018, STEEL), rod([0.22, 0.42, z], [0.22, 0.64, z], 0.018, '#232527', 5, 0.018, STEEL)])])
/** A low iron rail round the foot of a street tree, open towards the houses (z less than 0). */
export const treeGuard = () => {
  const k = '#202224', out: THREE.BufferGeometry[] = [], X = 0.75, Z = 0.5
  for (const [a, b] of [[[-X, Z], [X, Z]], [[-X, -Z], [-X, Z]], [[X, -Z], [X, Z]]] as const) {
    for (const y of [0.12, 0.42]) out.push(rod([a[0], y, a[1]], [b[0], y, b[1]], 0.011, k, 4, 0.011, STEEL))
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.16); for (let i = 0; i <= n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; out.push(rod([x, 0, z], [x, i % n ? 0.42 : 0.5, z], i % n ? 0.007 : 0.014, k, 4, undefined, STEEL)) }
  }
  return merge(out)
}
/** One bay of a sidewalk shed, 2.4 m along x: steel posts, beams, a deck of planks and a green board above. The street is at z = 0, the wall towards z less than 0. */
export const shedBay = (deep = 2.6) => {
  const steel = '#7c8486', green = '#1f4a38', L = 2.4, H = 2.75, out: THREE.BufferGeometry[] = []
  for (const z of [0, -deep]) { out.push(rod([-L / 2, 0, z], [-L / 2, H, z], 0.045, steel, 7, 0.045, STEEL), box(0.2, 0.02, 0.2, -L / 2, 0.01, z, '#8a6b48', WOOD), box(L, 0.16, 0.08, 0, H, z, steel, STEEL)); out.push(rod([-L / 2, H - 0.75, z], [-L / 2 + 0.7, H - 0.06, z], 0.022, steel, 5, 0.022, STEEL)) }
  out.push(rod([-L / 2, 2.15, 0], [L / 2, 2.15, 0], 0.022, steel, 5, 0.022, STEEL), rod([-L / 2, H - 0.12, 0], [L / 2, 2.15, -0.02], 0.016, steel, 5, 0.016, STEEL))
  for (const x of [-0.8, 0, 0.8]) out.push(box(0.07, 0.16, deep + 0.5, x, H + 0.14, -deep / 2, steel, STEEL))
  out.push(box(L, 0.05, deep + 0.6, 0, H + 0.24, -deep / 2, '#9a7a52', WOOD), box(L, 1.1, 0.03, 0, H + 0.82, 0.28, green, WOOD), box(L, 0.05, 0.06, 0, H + 1.38, 0.28, green, WOOD), box(0.05, 1.1, 0.05, -L / 2, H + 0.8, 0.24, '#9a7a52', WOOD), box(0.62, 0.05, 0.1, 0, H + 0.03, -deep / 2, '#fff1cf', PART.lamp))
  return merge(out)
}
/** A heap of round fruit, white where each copy brings its colour, to lie in a crate. */
export const fruit = () => { const out: THREE.BufferGeometry[] = [box(0.44, 0.02, 0.34, 0, 0.17, 0, '#5d4a33')]; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) out.push(ball(0.052, -0.18 + i * 0.09 + (j % 2) * 0.02, 0.2 + 0.035 * Math.sin(i * 2.1 + j * 1.3) + (i > 0 && i < 4 && j > 0 && j < 3 ? 0.04 : 0), -0.13 + j * 0.088, BODY, 1, 0.92, 1, 1)); return merge(out) }

// ---------- Traffic lights
/** A tube that shades a lens, seen from outside in one colour and from inside black. Looks along x less than 0. */
const visor = (y: number, colour: string) => [1, -1].map((face) => { const g = new THREE.CylinderGeometry(0.165, 0.165, 0.24, 14, 1, true, Math.PI * 1.72, Math.PI * 1.56).rotateZ(Math.PI / 2); if (face < 0) { const i = g.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a) } g.attributes.normal.array.forEach((v, k, l) => { l[k] = -v }) } return paint(g.translate(-0.24, y, 0), face > 0 ? colour : '#101112', face > 0 ? STEEL : undefined) })
/** Three lamps in a case, the middle one at the origin. The lamps themselves are drawn by lights.ts. */
export const signalHead = (colour: string) => merge([0.355, 0, -0.355].flatMap((y) => [box(0.24, 0.345, 0.36, 0, y, 0, colour, STEEL), box(0.02, 0.3, 0.31, -0.125, y, 0, '#141516'), ...visor(y, colour)]).concat([box(0.12, 0.1, 0.1, 0.02, 0.58, 0, colour, STEEL), box(0.12, 0.1, 0.1, 0.02, -0.58, 0, colour, STEEL)]))
/** The case of a light for people on foot, looking along x less than 0. */
export const walkHead = (colour: string) => merge([box(0.2, 0.44, 0.44, 0, 0, 0, colour, STEEL), box(0.12, 0.02, 0.44, -0.15, 0.22, 0, colour, STEEL), ...[-1, 1].map((z) => box(0.12, 0.34, 0.02, -0.15, 0.05, z * 0.21, colour, STEEL)), box(0.01, 0.36, 0.36, -0.102, 0, 0, '#0c0d0e'), box(0.1, 0.06, 0.06, 0.13, 0.1, 0, colour, STEEL)])
export const signalPost = (steel: string, high = 3.15) => merge([rod([0, 0, 0], [0, 0.32, 0], 0.17, steel, 8, 0.12, STEEL), rod([0, 0.3, 0], [0, high, 0], 0.057, steel, 9, 0.055, STEEL), ball(0.07, 0, high, 0, steel, 1, 0.6, 1, 1, STEEL), box(0.06, 0.16, 0.1, -0.06, 1.05, 0, '#d9b13a', STEEL)])
/** Height of the lamps that hang from an arm. */
export const HUNG = 5.35
/** A tall post with an arm along z less than 0, held by two stays, as over New York's streets. */
export const signalMast = (steel: string, arm: number) => merge([rod([0, 0, 0], [0, 0.95, 0], 0.2, steel, 8, 0.16, STEEL), rod([0, 0.95, 0], [0, 7.6, 0], 0.125, steel, 8, 0.075, STEEL), ball(0.085, 0, 7.6, 0, steel, 1, 0.8, 1, 1, STEEL), rod([0, 6.05, 0], [0, 6.35, -arm], 0.06, steel, 7, 0.035, STEEL), ...[0.6, 0.97].map((t) => rod([0, 7.45, 0], [0, 6.05 + 0.3 * t + 0.03, -arm * t], 0.009, '#5f6466', 4, 0.009, STEEL)), box(0.2, 0.3, 0.2, 0, 6.05, 0, steel, STEEL)])
