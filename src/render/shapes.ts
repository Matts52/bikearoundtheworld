// Small hand-made models, each merged into one coloured mesh. x forward, y up, z to the right. All of them are our own work.
import * as THREE from 'three/webgpu'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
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

// ---------- Cars
const BODY = '#ffffff', GLASS = '#26313b', DARK = '#1d1f22', TRIM = '#34373b'
type Side = [number, number][]
/** A side view with wheel arches, pulled out to a width with rounded edges. It narrows towards both ends, as cars do. */
function shell(side: Side, width: number, colour: string, arches: { x: number; r: number }[], floor: number, round = 0.07) {
  const s = new THREE.Shape(), long = Math.max(...side.map((p) => Math.abs(p[0])))
  s.moveTo(side[0][0], side[0][1])
  for (const a of arches) { const w = Math.sqrt(Math.max(0.01, a.r * a.r - (floor - a.r + 0.04) ** 2)); s.lineTo(a.x - w, floor); for (let i = 1; i < 9; i++) { const t = Math.PI - (Math.PI * i) / 9; s.lineTo(a.x + Math.cos(t) * a.r, Math.max(floor, a.r - 0.04 + Math.sin(t) * a.r)) } s.lineTo(a.x + w, floor) }
  for (const p of side.slice(1)) s.lineTo(p[0], p[1])
  const g = new THREE.ExtrudeGeometry(s, { depth: width - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round * 0.6, bevelOffset: -round * 0.6, bevelSegments: 2 }).translate(0, 0, round - width / 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - 0.13 * Math.abs(p.getX(i) / long) ** 4))
  return paint(toCreasedNormals(g, 0.6), colour, PART.gloss)
}
/** The glasshouse: glass all round, leaning in, under a painted roof and between painted pillars. `posts` are where the side pillars stand. */
function cabin(side: Side, width: number, pinch: number, posts: number[], roof = 0.07) {
  const ys = side.map((s) => s[1]), lo = Math.min(...ys), hi = Math.max(...ys), lean = (y: number) => 1 - (pinch * (y - lo)) / (hi - lo)
  const extrude = (pts: Side, w: number, colour: string, part: number) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * lean(p.getY(i))); return paint(toCreasedNormals(g, 0.5), colour, part) }
  const [front, frontTop, rearTop, rear] = side, bars: THREE.BufferGeometry[] = [], at = (x: number, y: number, s: number): P3 => [x, y, s * (width / 2 + 0.005) * lean(y)]
  for (const s of [-1, 1]) {
    bars.push(rod(at(front[0], front[1], s), at(frontTop[0], frontTop[1], s), 0.045, BODY, 4, 0.045, PART.gloss), rod(at(rear[0], rear[1], s), at(rearTop[0], rearTop[1], s), 0.075, BODY, 4, 0.07, PART.gloss))
    for (const x of posts) bars.push(rod(at(x, lo, s), at(x - 0.05, hi, s), 0.035, DARK, 4))
  }
  const lid: Side = [[frontTop[0] + 0.06, frontTop[1] - 0.02], [frontTop[0] - 0.1, hi + roof], [rearTop[0] + 0.12, hi + roof - 0.01], [rearTop[0] - 0.06, rearTop[1] - 0.02]]
  return { glass: extrude(side, width, GLASS, PART.glass), frame: [extrude(lid, width + 0.03, BODY, PART.gloss), ...bars] }
}
const wheelParts = (r: number, w: number, x: number, z: number) => {
  const out = Math.sign(z) || 1, face = z + out * (w / 2 + 0.004), turn = (g: THREE.BufferGeometry, at: number) => g.rotateX(Math.PI / 2).translate(x, r, at)
  return [paint(turn(new THREE.CylinderGeometry(r, r, w, 18), z), '#202123'), paint(turn(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.02, 14), face), '#8d9297', PART.gloss),
    ...[0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * Math.PI * 2; return paint(new THREE.BoxGeometry(r * 0.34, r * 0.16, 0.012).translate(r * 0.36, 0, 0).rotateZ(a).translate(x, r, face + out * 0.012), '#3b3e42') })]
}
/** One wheel at the middle of its axle, for vehicles that move. */
export const wheelShape = (r: number, w = 0.21) => merge([...wheelParts(r, w, 0, 0.001), ...wheelParts(r, w, 0, -0.001)].map((g) => g.translate(0, -r, 0)))
/** Head and tail lamps. Tail lamps stay dull even at night, so that braking is plain to see. */
const face = (x: number, y: number, half: number, wide: number, tail: number, tailUp: number) => [-1, 1].flatMap((s) => [box(0.06, 0.14, wide, x - 0.05, y, s * (half - wide / 2), '#fff3d4', PART.lamp), box(0.06, 0.17, wide * 0.85, tail + 0.03, tailUp, s * (half - wide * 0.43), '#7a1816', PART.lamp)])
export interface CarShape { body: THREE.BufferGeometry; /** What does not take the paint colour, without wheels. */ rest: THREE.BufferGeometry; wheels: THREE.BufferGeometry; far: { body: THREE.BufferGeometry; rest: THREE.BufferGeometry }; axles: [number, number]; track: number; r: number }
interface Plan { side: Side; floor: number; width: number; r: number; axles: [number, number]; glass: Side; cabinWidth: number; pinch: number; posts: number[]; lampUp: number; tailUp: number; doors: number[]; belt: number; mirror: number }
const PLANS: Plan[] = [
  { // saloon
    side: [[-2.2, 0.28], [2.12, 0.28], [2.25, 0.36], [2.27, 0.56], [2.14, 0.7], [1.7, 0.83], [0.98, 0.93], [-1.55, 0.97], [-2.08, 0.95], [-2.25, 0.82], [-2.27, 0.45]], floor: 0.28, width: 1.8, r: 0.32, axles: [-1.38, 1.4],
    glass: [[1.02, 0.9], [0.3, 1.37], [-0.92, 1.38], [-1.68, 0.94]], cabinWidth: 1.6, pinch: 0.17, posts: [-0.28], lampUp: 0.63, tailUp: 0.78, doors: [0.72, -0.28, -1.12], belt: 0.86, mirror: 0.72 },
  { // tall estate
    side: [[-2.28, 0.34], [2.18, 0.34], [2.32, 0.44], [2.34, 0.76], [2.2, 0.93], [1.75, 1.03], [1.08, 1.1], [-2.18, 1.14], [-2.34, 1.04], [-2.36, 0.5]], floor: 0.34, width: 1.88, r: 0.37, axles: [-1.4, 1.46],
    glass: [[1.12, 1.07], [0.5, 1.61], [-1.82, 1.62], [-2.24, 1.11]], cabinWidth: 1.7, pinch: 0.14, posts: [-0.22, -1.28], lampUp: 0.82, tailUp: 1.0, doors: [0.78, -0.22, -1.2], belt: 1.02, mirror: 0.8 },
  { // van
    side: [[-2.66, 0.38], [2.58, 0.38], [2.7, 0.48], [2.72, 0.94], [2.56, 1.12], [2.16, 1.24], [1.62, 1.98], [1.42, 2.12], [-2.5, 2.24], [-2.7, 2.1], [-2.7, 0.5]], floor: 0.38, width: 1.98, r: 0.38, axles: [-1.68, 1.72],
    glass: [], cabinWidth: 0, pinch: 0, posts: [], lampUp: 0.86, tailUp: 1.05, doors: [1.3, 0.42], belt: 1.16, mirror: 1.62 },
]
/** Cars come in parts: the body, which takes the paint colour, the rest, which does not, and wheels, which turn. */
export const carShapes = (): CarShape[] => PLANS.map((p) => {
  const arches = p.axles.map((x) => ({ x, r: p.r + 0.07 })), half = p.width / 2, nose = Math.max(...p.side.map((s) => s[0])), tail = Math.min(...p.side.map((s) => s[0])), van = !p.glass.length, c = van ? null : cabin(p.glass, p.cabinWidth, p.pinch, p.posts)
  const seams = [-1, 1].flatMap((s) => [...p.doors.map((x) => box(0.014, p.belt - p.floor - 0.12, 0.012, x, (p.belt + p.floor) / 2 + 0.03, s * (half + 0.001), '#26282b')), ...p.doors.slice(0, -1).map((x) => box(0.15, 0.028, 0.03, x - 0.78, p.belt - 0.1, s * (half + 0.008), TRIM)), box(0.1, 0.11, 0.17, p.mirror, p.belt + 0.1, s * (half + 0.08), DARK)])
  const rest = [...(c ? [c.glass] : [
    paint(toCreasedNormals(new THREE.ExtrudeGeometry(new THREE.Shape([[2.2, 1.26], [1.66, 1.99], [1.6, 1.96], [2.12, 1.24]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 1.66, bevelEnabled: false }).translate(0, 0, -0.83), 0.4), GLASS, PART.glass),
    ...[-1, 1].map((s) => paint(new THREE.ExtrudeGeometry(new THREE.Shape([[1.96, 1.3], [1.52, 1.9], [0.6, 1.92], [0.6, 1.3]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.015, bevelEnabled: false }).translate(0, 0, s * 0.992 - 0.0075), GLASS, PART.glass)), ...[-0.46, 0.46].map((z) => box(0.02, 0.52, 0.76, -2.71, 1.72, z, GLASS, PART.glass))]),
    ...face(nose, p.lampUp, half * 0.9, 0.4, tail, p.tailUp), box(0.05, 0.16, half * 0.95, nose - 0.02, p.lampUp - 0.05, 0, DARK), box(0.1, 0.15, half * 1.72, nose - 0.05, p.floor + 0.12, 0, TRIM), box(0.1, 0.17, half * 1.72, tail + 0.05, p.floor + 0.13, 0, TRIM),
    box(0.02, 0.13, 0.42, tail - 0.012, van ? 0.78 : p.tailUp - 0.13, 0, '#f0eee6'), box(p.axles[1] - p.axles[0] + 1.1, 0.34, p.width - 0.5, 0, p.floor + 0.14, 0, '#17181a'), ...seams]
  const farGlass = c ? [c.glass.clone()] : [box(1.2, 0.6, 1.99, 1.25, 1.6, 0, GLASS, PART.glass)], wheels = merge(p.axles.flatMap((x) => [-1, 1].flatMap((s) => wheelParts(p.r, 0.21, x, s * (half - 0.11)))))
  const slab = (s: Side, w: number) => paint(new THREE.ExtrudeGeometry(new THREE.Shape(s.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), BODY, PART.gloss)
  const farWheels = p.axles.flatMap((x) => [-1, 1].map((s) => paint(new THREE.CylinderGeometry(p.r, p.r, 0.24, 8).rotateX(Math.PI / 2).translate(x, p.r, s * (half - 0.1)), '#26272a')))
  return {
    body: merge([shell(p.side, p.width, BODY, arches, p.floor), ...(c?.frame ?? [])]), rest: merge(rest), wheels, axles: p.axles, track: half - 0.11, r: p.r,
    far: { body: merge([slab(p.side, p.width), ...(c ? [c.frame[0].clone()] : [])]), rest: merge([...farGlass, ...farWheels, ...face(nose + 0.02, p.lampUp, half * 0.9, 0.4, tail - 0.02, p.tailUp)]) },
  }
})
export const BUS = { axles: [-3.2, 3.9] as [number, number], track: 1.08, r: 0.48 }
export const busShape = () => {
  const panes = [-1, 1].flatMap((s) => Array.from({ length: 8 }, (_, i) => box(1.22, 0.98, 0.03, -5.1 + i * 1.38, 2.06, s * 1.262, GLASS, PART.glass)))
  const doors = [4.95, -0.6].flatMap((x) => [box(1.15, 2.2, 0.03, x, 1.55, 1.268, DARK), box(0.48, 1.9, 0.03, x - 0.28, 1.6, 1.28, GLASS, PART.glass), box(0.48, 1.9, 0.03, x + 0.28, 1.6, 1.28, GLASS, PART.glass)])
  return merge([shell([[-5.95, 0.36], [5.9, 0.36], [6, 0.5], [6.02, 1.35], [5.9, 2.95], [5.7, 3.1], [-5.8, 3.1], [-6, 2.95], [-6, 0.5]], 2.52, '#ecebe6', BUS.axles.map((x) => ({ x, r: 0.56 })), 0.36, 0.1),
    ...panes, ...doors, box(11.6, 0.2, 2.545, 0, 1.36, 0, '#a83a32', PART.gloss), box(11.6, 0.06, 2.55, 0, 1.2, 0, '#d9a03a', PART.gloss), box(0.05, 1.35, 2.16, 5.98, 2.0, 0, GLASS, PART.glass), box(0.06, 0.3, 1.7, 5.93, 2.86, 0, '#15171a'), box(0.03, 0.14, 1.2, 5.97, 2.86, 0, '#f0a83a', PART.lamp),
    box(0.05, 0.75, 1.8, -6.01, 2.2, 0, GLASS, PART.glass), box(2.6, 0.24, 1.7, -3.4, 3.2, 0, '#d9d8d2'), box(1.8, 0.2, 1.5, 1.8, 3.18, 0, '#d9d8d2'), ...face(6.04, 0.82, 1.12, 0.34, -6.04, 1.0), box(0.1, 0.2, 2.3, 5.98, 0.5, 0, TRIM), box(0.1, 0.2, 2.3, -5.98, 0.5, 0, TRIM), box(8.5, 0.4, 1.9, 0, 0.5, 0, '#17181a'),
    ...[-1, 1].flatMap((s) => [rod([5.9, 2.7, s * 1.15], [6.2, 2.35, s * 1.42], 0.025, DARK), box(0.1, 0.4, 0.2, 6.2, 2.15, s * 1.42, DARK)])])
}

// ---------- Bikes and riders
const SKIN = '#c08e6c', LEGS = '#343b49', THIGH = 0.45, SHIN = 0.47
export const CRANK = 0.17, AXLE: [number, number] = [-0.08, 0.3], HIP: [number, number] = [-0.21, 1.03]
/** Where a foot turns to at a crank angle, and the knee between it and the hip. */
export const footAt = (crank: number, phase: number): [number, number] => { const a = -crank + Math.PI / 2 + phase; return [AXLE[0] + Math.cos(a) * CRANK, AXLE[1] + Math.sin(a) * CRANK + 0.05] }
export function kneeFor(fx: number, fy: number): [number, number] {
  const dx = fx - HIP[0], dy = fy - HIP[1], d = Math.min(THIGH + SHIN - 0.005, Math.hypot(dx, dy)), bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d)), base = Math.atan2(dy, dx)
  return [HIP[0] + Math.cos(base + bend) * THIGH, HIP[1] + Math.sin(base + bend) * THIGH]
}
const tyre = (x: number) => paint(new THREE.TorusGeometry(0.32, 0.022, 8, 28).translate(x, 0.34, 0), '#232426')
const ring = (x: number) => paint(new THREE.TorusGeometry(0.294, 0.011, 5, 24).translate(x, 0.34, 0), '#a9aeb3', PART.gloss)
const spokes = (x: number) => [0, 1, 2, 3, 4, 5].map((k) => { const a = (k * Math.PI) / 6, c = Math.cos(a) * 0.3, s = Math.sin(a) * 0.3; return rod([x - c, 0.34 - s, 0.012], [x + c, 0.34 + s, -0.012], 0.0035, '#b8bcc0', 3) })
export const bikeWheel = () => merge([tyre(0), ring(0), ...spokes(0), rod([0, 0.34, -0.05], [0, 0.34, 0.05], 0.03, '#8b8f94', 8)].map((g) => g.translate(0, -0.34, 0)))
export const bikeFrame = (colour: string) => {
  const tube = (a: P3, b: P3, r: number) => rod(a, b, r, colour, 8, r, PART.gloss), arc = (x: number, from: number, to: number) => Array.from({ length: 6 }, (_, i) => { const a = from + ((to - from) * i) / 6, b = from + ((to - from) * (i + 1)) / 6; return rod([x + Math.cos(a) * 0.365, 0.34 + Math.sin(a) * 0.365, 0], [x + Math.cos(b) * 0.365, 0.34 + Math.sin(b) * 0.365, 0], 0.017, '#2c2d30', 5) })
  return merge([
    ...[-0.055, 0.055].flatMap((z) => [tube([-0.5, 0.34, z], [-0.08, 0.3, z * 0.7], 0.012), tube([-0.5, 0.34, z], [-0.2, 0.82, z * 0.5], 0.011), rod([0.44, 0.7, z * 0.8], [0.55, 0.34, z], 0.013, '#2c2d30')]),
    tube([-0.08, 0.3, 0], [-0.22, 0.88, 0], 0.02), rod([-0.22, 0.88, 0], [-0.245, 0.96, 0], 0.014, '#9a9ea3'), tube([-0.2, 0.8, 0], [0.38, 0.86, 0], 0.02), tube([-0.08, 0.3, 0], [0.4, 0.76, 0], 0.03), tube([0.36, 0.95, 0], [0.45, 0.68, 0], 0.024),
    ball(0.13, -0.27, 0.985, 0, '#2b2928', 1.15, 0.24, 0.62), rod([0.35, 0.98, 0], [0.33, 1.02, 0], 0.018, '#2c2d30'), rod([0.33, 1.02, -0.3], [0.33, 1.02, 0.3], 0.014, '#2c2d30', 8), ...[-1, 1].flatMap((s) => [rod([0.33, 1.02, s * 0.3], [0.2, 1.03, s * 0.31], 0.019, '#17181a', 8), rod([0.35, 1.01, s * 0.24], [0.33, 0.98, s * 0.33], 0.007, '#8b8f94', 4)]),
    rod([-0.08, 0.3, 0.05], [-0.08, 0.3, 0.056], 0.1, '#85898e', 16), rod([-0.08, 0.4, 0.053], [-0.5, 0.375, 0.053], 0.005, '#55585c', 4), rod([-0.08, 0.2, 0.053], [-0.5, 0.305, 0.053], 0.005, '#55585c', 4), ...arc(-0.5, 0.35, 2.7), ...arc(0.55, 0.75, 2.6),
    box(0.04, 0.05, 0.05, -0.315, 0.87, 0, '#e0342a', PART.lamp), box(0.05, 0.05, 0.06, 0.42, 0.97, 0, '#fff3d4', PART.lamp)])
}
export const torso = (shirt: string, pack: string | null, helmet = '#f1efe9') => merge([
  rod([-0.21, 1.1, 0], [0.05, 1.47, 0], 0.142, shirt, 12, 0.165), ball(0.165, -0.21, 1.07, 0, LEGS, 1.05, 0.9, 1.08), ball(0.165, 0.045, 1.475, 0, shirt, 0.95, 0.85, 1.22),
  ...[-1, 1].flatMap((s) => [ball(0.068, 0.05, 1.48, s * 0.175, shirt), rod([0.05, 1.48, s * 0.18], [0.2, 1.265, s * 0.265], 0.058, shirt, 8, 0.046), rod([0.2, 1.265, s * 0.265], [0.27, 1.07, s * 0.3], 0.038, SKIN, 8, 0.03), ball(0.043, 0.275, 1.045, s * 0.302, '#26282c', 1.25, 0.8, 0.9)]),
  rod([0.06, 1.54, 0], [0.12, 1.67, 0], 0.055, SKIN, 8), ball(0.102, 0.14, 1.735, 0, SKIN, 1, 1.18, 0.88), ball(0.1, 0.105, 1.73, 0, '#3a2a20', 0.95, 1.02, 0.95), ball(0.137, 0.12, 1.8, 0, helmet, 1.24, 0.76, 0.95, 3, PART.gloss),
  ...[-0.06, 0, 0.06].map((z) => box(0.22, 0.03, 0.022, 0.1, 1.892 - Math.abs(z) * 0.25, z, '#34373b')), box(0.05, 0.028, 0.2, 0.285, 1.785, 0, '#34373b'),
  ...(pack ? [ball(0.2, -0.155, 1.36, 0, pack, 0.58, 1.12, 0.84, 3), ball(0.13, -0.235, 1.28, 0, pack, 0.5, 0.85, 1), box(0.012, 0.03, 0.2, -0.272, 1.45, 0, '#e8e6de'), ...[-1, 1].map((s) => rod([-0.03, 1.6, s * 0.11], [0.13, 1.36, s * 0.13], 0.017, '#22343f', 5))] : [])])
/** A leg part of length 1, hanging down, to be stretched between joints. */
export const limb = (r: number, end: number, colour: string) => paint(new THREE.CylinderGeometry(r, end, 1, 10).translate(0, -0.5, 0), colour)
export const shoe = () => merge([ball(0.09, 0.05, 0.005, 0, '#ecebe6', 1.45, 0.45, 0.55), box(0.25, 0.022, 0.092, 0.05, -0.03, 0, '#3b3e42')])
export const cranks = () => merge([-1, 1].flatMap((s) => [rod([0, 0, s * 0.07], [0, s * CRANK, s * 0.07], 0.012, '#7d8186'), box(0.09, 0.02, 0.08, 0, s * CRANK, s * 0.12, '#2a2b2d')]).concat(rod([0, 0, -0.08], [0, 0, 0.08], 0.04, '#55585c', 10)))
export const POSES = 10
/** A whole cyclist in one mesh, for other riders, at one point in the turn of the pedals. */
export const cyclist = (shirt: string, frame: string, helmet: string, pose: number) => {
  const turn = (pose / POSES) * Math.PI * 2, crank = cranks().rotateZ(-turn).translate(AXLE[0], AXLE[1], 0)
  return merge([tyre(-0.5), tyre(0.55), ring(-0.5), ring(0.55), bikeFrame(frame), torso(shirt, null, helmet), crank, ...[1, -1].flatMap((s) => {
    const f = footAt(turn, s === 1 ? 0 : Math.PI), k = kneeFor(...f), z = s * 0.115
    return [rod([HIP[0], HIP[1], z * 0.8], [k[0], k[1], z], 0.078, LEGS, 8, 0.055), rod([k[0], k[1], z], [f[0], f[1], z], 0.052, LEGS, 8, 0.035), box(0.24, 0.07, 0.09, f[0] + 0.05, f[1] - 0.03, z, '#ecebe6')]
  })])
}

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
