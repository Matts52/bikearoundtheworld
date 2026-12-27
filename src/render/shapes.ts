// Small hand-made models, each merged into one coloured mesh. x forward, y up, z to the right.
import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const paint = (g: THREE.BufferGeometry, colour: string) => {
  const flat = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colour), n = flat.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3)); flat.deleteAttribute('uv')
  return flat
}
export const box = (l: number, h: number, w: number, x: number, y: number, z: number, colour: string) => paint(new THREE.BoxGeometry(l, h, w).translate(x, y, z), colour)
export const rod = (a: [number, number, number], b: [number, number, number], r: number, colour: string, sides = 6) => {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), sides)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)
  return paint(g, colour)
}
export const ball = (r: number, x: number, y: number, z: number, colour: string, sx = 1, sy = 1, sz = 1, detail = 1) => paint(new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z), colour)
/** A side view, pulled out to a width and pinched at the top. */
const hull = (side: [number, number][], width: number, colour: string, pinch = 0) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(side.map(([x, y]) => new THREE.Vector2(x, y))), { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2)
  if (pinch) { const p = g.attributes.position, ys = side.map((s) => s[1]), lo = Math.min(...ys), hi = Math.max(...ys); for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - (pinch * (p.getY(i) - lo)) / (hi - lo))); g.computeVertexNormals() }
  return paint(g, colour)
}
export const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); g.computeBoundingSphere(); return g }
const wheel = (r: number, w: number, x: number, z: number) => paint(new THREE.CylinderGeometry(r, r, w, 14).rotateX(Math.PI / 2).translate(x, r, z), '#26272a')
const hub = (r: number, w: number, x: number, z: number) => paint(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10).rotateX(Math.PI / 2).translate(x, r, z), '#a9adb1')
const wheels = (r: number, x0: number, x1: number, half: number) => [x0, x1].flatMap((x) => [-half, half].flatMap((z) => [wheel(r, 0.22, x, z), hub(r, 0.22, x, z)]))
const lamps = (x: number, y: number, z: number) => [-z, z].flatMap((s) => [box(0.05, 0.13, 0.34, x, y, s, '#fff6dd'), box(0.05, 0.12, 0.3, -x, y + 0.05, s, '#7a1f1c')])

const GLASS = '#3a4753', BODY = '#ffffff'
/** Cars come in two parts: the body, which takes the paint colour, and the rest, which does not. */
export const carShapes = (): { body: THREE.BufferGeometry; rest: THREE.BufferGeometry }[] => [
  { // saloon
    body: merge([hull([[-2.25, 0.3], [2.25, 0.3], [2.25, 0.68], [1.95, 0.82], [0.95, 0.93], [-1.75, 0.95], [-2.25, 0.85]], 1.78, BODY), hull([[0.2, 1.37], [0.12, 1.43], [-0.9, 1.44], [-1.0, 1.38]], 1.36, BODY)]),
    rest: merge([hull([[1.0, 0.92], [0.25, 1.38], [-0.95, 1.4], [-1.72, 0.94]], 1.6, GLASS, 0.16), ...wheels(0.32, -1.4, 1.42, 0.8), ...lamps(2.25, 0.62, 0.62), box(0.06, 0.12, 0.5, -2.26, 0.5, 0, '#e8e6de')]) },
  { // tall estate
    body: merge([hull([[-2.3, 0.36], [2.3, 0.36], [2.3, 0.85], [2.0, 1.0], [1.05, 1.08], [-2.28, 1.12], [-2.35, 0.8]], 1.86, BODY), hull([[0.42, 1.6], [0.34, 1.69], [-1.8, 1.71], [-1.92, 1.62]], 1.48, BODY)]),
    rest: merge([hull([[1.1, 1.07], [0.45, 1.62], [-1.85, 1.64], [-2.25, 1.1]], 1.7, GLASS, 0.13), ...wheels(0.37, -1.42, 1.48, 0.83), ...lamps(2.31, 0.78, 0.66), box(0.06, 0.12, 0.5, -2.36, 0.62, 0, '#e8e6de')]) },
  { // van
    body: hull([[-2.7, 0.4], [2.7, 0.4], [2.7, 1.0], [2.2, 1.2], [1.6, 2.1], [-2.7, 2.25]], 1.96, BODY),
    rest: merge([hull([[2.18, 1.24], [1.64, 2.02], [0.7, 2.02], [0.7, 1.24]], 2.0, GLASS), ...wheels(0.38, -1.7, 1.75, 0.86), ...lamps(2.71, 0.82, 0.7), box(0.05, 0.5, 1.5, -2.71, 1.7, 0, GLASS)]) },
]
export const busShape = () => merge([
  hull([[-6, 0.4], [6, 0.4], [6, 2.9], [5.8, 3.1], [-6, 3.1]], 2.5, '#e9e7e2'), box(11.4, 0.95, 2.54, -0.1, 1.95, 0, GLASS), box(12.02, 0.34, 2.53, 0, 0.75, 0, '#b0372f'), box(12.02, 0.1, 2.53, 0, 1.1, 0, '#d9a03a'),
  box(0.06, 1.25, 2.2, 6, 1.95, 0, GLASS), box(0.08, 0.3, 1.6, 6.01, 2.85, 0, '#23262a'), ...wheels(0.48, -3.2, 3.9, 1.1), ...lamps(6.01, 0.8, 0.95), box(0.05, 0.7, 1.7, -6.01, 2.0, 0, GLASS)])

const tyre = (x: number) => paint(new THREE.TorusGeometry(0.32, 0.022, 6, 22).translate(x, 0.34, 0), '#232426')
const spokes = (x: number) => [0, 1, 2, 3].map((k) => { const a = (k * Math.PI) / 4, c = Math.cos(a) * 0.31, s = Math.sin(a) * 0.31; return rod([x - c, 0.34 - s, 0], [x + c, 0.34 + s, 0], 0.004, '#b8bcc0', 3) })
export const bikeWheel = () => merge([tyre(0).translate(0, -0.34, 0), ...spokes(0).map((g) => g.translate(0, -0.34, 0)), rod([0, 0, -0.05], [0, 0, 0.05], 0.03, '#8b8f94')])
export const bikeFrame = (colour: string) => merge([
  rod([-0.5, 0.34, 0], [-0.08, 0.3, 0], 0.014, colour), rod([-0.5, 0.34, 0], [-0.2, 0.82, 0], 0.013, colour), rod([-0.08, 0.3, 0], [-0.24, 0.95, 0], 0.02, colour), rod([-0.2, 0.8, 0], [0.38, 0.86, 0], 0.02, colour), rod([-0.08, 0.3, 0], [0.4, 0.78, 0], 0.024, colour),
  rod([0.35, 0.98, 0], [0.55, 0.34, 0], 0.018, '#2c2d30'), box(0.26, 0.05, 0.14, -0.26, 0.98, 0, '#33302e'), rod([0.33, 1.02, -0.3], [0.33, 1.02, 0.3], 0.014, '#2c2d30'), rod([0.33, 1.02, -0.3], [0.2, 1.03, -0.31], 0.016, '#2c2d30'), rod([0.33, 1.02, 0.3], [0.2, 1.03, 0.31], 0.016, '#2c2d30'),
  box(0.05, 0.06, 0.05, -0.33, 0.86, 0, '#d8322a')])
export const torso = (shirt: string, pack: string | null) => merge([
  rod([-0.22, 1.08, 0], [0.06, 1.5, 0], 0.15, shirt, 8), ball(0.17, -0.22, 1.06, 0, '#3b4250', 1, 0.9, 1.05), ball(0.16, 0.05, 1.49, 0, shirt, 1, 0.9, 1.25),
  rod([0.06, 1.5, -0.18], [0.24, 1.25, -0.27], 0.045, shirt), rod([0.24, 1.25, -0.27], [0.27, 1.06, -0.3], 0.036, '#c99a78'), rod([0.06, 1.5, 0.18], [0.24, 1.25, 0.27], 0.045, shirt), rod([0.24, 1.25, 0.27], [0.27, 1.06, 0.3], 0.036, '#c99a78'),
  rod([0.07, 1.56, 0], [0.12, 1.68, 0], 0.055, '#c99a78'), ball(0.105, 0.14, 1.75, 0, '#c99a78', 1, 1.15, 0.9), ball(0.135, 0.12, 1.81, 0, '#f1efe9', 1.25, 0.8, 0.95), ...(pack ? [box(0.17, 0.4, 0.3, -0.2, 1.37, 0, pack).rotateZ(0)] : [])])
export const limb = (r: number, colour: string) => paint(new THREE.CylinderGeometry(r, r * 0.85, 1, 7).translate(0, -0.5, 0), colour)
export const shoe = () => box(0.24, 0.07, 0.09, 0.05, 0, 0, '#ecebe6')
/** A whole cyclist in one mesh, for other riders. */
export const cyclist = (shirt: string, frame: string) => merge([tyre(-0.5), tyre(0.55), bikeFrame(frame), torso(shirt, null),
  rod([-0.2, 1.05, -0.09], [0.12, 0.72, -0.1], 0.06, '#3b4250'), rod([0.12, 0.72, -0.1], [-0.06, 0.18, -0.1], 0.045, '#3b4250'), rod([-0.2, 1.05, 0.09], [0.14, 0.85, 0.1], 0.06, '#3b4250'), rod([0.14, 0.85, 0.1], [-0.08, 0.45, 0.1], 0.045, '#3b4250')])

/** Someone on foot, 1.75 m tall, in parts that take their own colours. Legs and arms hang from their joint, to swing. */
export const HIP = 0.88, SHOULDER = 1.42
export const walker = () => ({
  top: merge([rod([0, 0.86, 0], [0.01, 1.4, 0], 0.15, BODY, 8), ball(0.17, 0, 1.4, 0, BODY, 0.85, 0.6, 1.25), ball(0.155, 0, 0.9, 0, BODY, 0.95, 0.8, 1.1)]),
  head: merge([rod([0, 1.44, 0], [0.01, 1.56, 0], 0.05, BODY), ball(0.105, 0.02, 1.64, 0, BODY, 1, 1.18, 0.9)]),
  hair: ball(0.112, -0.015, 1.68, 0, BODY, 1.02, 0.98, 0.98),
  leg: merge([rod([0, 0, 0], [0, -0.82, 0], 0.07, BODY, 7), box(0.25, 0.08, 0.1, 0.05, -0.84, 0, '#3a3a3c')]),
  arm: rod([0, 0, 0], [0.03, -0.56, 0], 0.045, BODY),
})

export const treeShapes = (): THREE.BufferGeometry[] => [
  merge([rod([0, 0, 0], [0, 2.6, 0], 0.13, '#6b5846'), ball(1.75, 0, 4, 0, '#6d8f4b', 1.1, 0.95, 1.1), ball(1.2, 0.9, 3.5, 0.5, '#5f8042'), ball(1.15, -0.8, 4.5, -0.6, '#7b9c56')]),
  merge([rod([0, 0, 0], [0, 2.4, 0], 0.13, '#6b5846'), ball(1.3, 0, 3.7, 0, '#5a7a45', 1, 1.25, 1), ball(1.05, 0.1, 5.2, 0.1, '#668850', 1, 1.3, 1)]),
  merge([rod([0, 0, 0], [0.1, 6.6, 0], 0.17, '#8a7660'), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return paint(new THREE.ConeGeometry(0.28, 2.3, 4).scale(1, 1, 0.35).rotateZ(-Math.PI / 2 - 0.45).translate(1.05, 6.4, 0).rotateY(a).translate(0.1, 0, 0), i % 2 ? '#6f8a4a' : '#5d7a3f') })]),
  merge([rod([0, 0, 0], [0, 2.2, 0], 0.1, '#5f4d42'), ball(1.4, 0, 3.3, 0, '#8a9a5e', 1.1, 0.9, 1.1), ball(0.9, 0.7, 2.9, 0.4, '#b98f94'), ball(0.85, -0.6, 3.6, -0.5, '#c4a0a0')]),
]
