// People on bikes: a jointed body on a bicycle with its real parts, drawn as instances. The rider and everyone else share it.
// x forward, y up, z to the right, metres. Bones keep their length: feet are held to the pedals and hands to the grips, and knees and elbows go where they must.
import * as THREE from 'three/webgpu'
import { clamp } from '../geo/polyline.ts'
import { type Crew, Crowd, openCrew, TURNS } from './crew.ts'
import { nearArm, sit, type Touch } from './seat.ts'
import { AXIS, CRANK, CYCLE, DARK, FRONT, GRIP, HEAD, HUB, PEDAL, REAR, WHEEL } from './cycle.ts'
import { bar, blob, finish, join, type P3, sheet, tube, turned } from './finish.ts'
import { arrived } from './stock.ts'

export const BONES = { thigh: 0.44, shin: 0.44, arm: 0.29, forearm: 0.265, crank: CRANK, wheel: WHEEL }
const HIP = 0.085, SHOULDER = 0.18
/** What one person wears and rides. */
export interface Outfit { frame: string; shirt: string; shorts: string; legs: string; skin: string; helmet: string; hair: string; pack: string | null; motor: boolean }
/** How they are sitting right now. Angles in radians; `down` is 1 with a foot on the ground. */
export interface Posture { crank: number; roll: number; steer: number; down: number; look: number; /** 1 is on foot to the left of the bike, pushing it. */ beside?: number; /** How far through two steps, 0 to 1, and 1 while walking or 0 while standing. */ step?: number; go?: number }
/** Metres that two steps cover, how far left of the bike its owner walks, and the share of the time a foot is on the ground. */
export const STRIDE = 1.24, ASIDE = 0.42
const STANCE = 0.6

// ---------- The parts, each made once. The bicycle is in cycle.ts. The bodies here are plain ones, for until the people have arrived (crew.ts).
/** Side-on S of the back: [along the spine, half depth, half width, forward]. */
const SPINE: [number, number, number, number][] = [[-0.075, 0.136, 0.184, 0.004], [0.0, 0.128, 0.174, -0.002], [0.06, 0.112, 0.155, -0.01], [0.12, 0.1, 0.142, -0.022], [0.22, 0.102, 0.146, -0.036], [0.32, 0.112, 0.166, -0.04], [0.4, 0.108, 0.182, -0.032], [0.455, 0.09, 0.182, -0.018], [0.49, 0.07, 0.14, -0.006], [0.515, 0.055, 0.085, 0.006], [0.53, 0.05, 0.06, 0.012]]
const torso = () => tube(SPINE, '#fff', 'cloth', 28, 2.3)
/** A point on the shirt, `off` metres out: height along the spine, and the angle from the chest (0) round to the back (pi). */
const onShirt = (y: number, a: number, w: number, off: number): P3 => { const i = clamp(SPINE.findIndex((r) => r[0] >= y), 1, SPINE.length - 1), p = SPINE[i - 1], q = SPINE[i], t = (y - p[0]) / (q[0] - p[0]), [, d, h, x] = p.map((v, k) => v + (q[k] - v) * t), bend = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / 2.3); return [x + bend(Math.cos(a)) * (d + off), y, w * bend(Math.sin(a)) * (h + off)] }
const pelvis = () => join([tube([[-0.1, 0.075, 0.1, 0.02], [-0.06, 0.112, 0.15, 0.004], [0, 0.108, 0.15, -0.008], [0.05, 0.085, 0.125, -0.006], [0.07, 0.07, 0.11, -0.004]], '#fff', 'cloth', 18, 2.3)])
const bag = () => join([...[blob([0.085, 0.215, 0.145], [-0.196, 0.26, 0], '#fff', 'cloth', 4.5, 18), blob([0.035, 0.1, 0.115], [-0.273, 0.17, 0], '#fff', 'cloth', 4.5, 14)].map(leaned)])
/** The bag leans with the upper back. */
const leaned = (g: THREE.BufferGeometry) => g.translate(0.196, -0.26, 0).rotateZ(-0.13).translate(-0.196, 0.26, 0)
const straps = () => {
  const path: [number, number][] = [[0.38, 2.55], [0.45, 2.3], [0.49, 1.75], [0.485, 1.2], [0.44, 0.85], [0.37, 0.72], [0.29, 0.75], [0.22, 0.95], [0.17, 1.35], [0.14, 1.85], [0.13, 2.4]], n = 30
  const on = (i: number) => { const f = (clamp(i, 0, n) / n) * (path.length - 1), k = Math.min(path.length - 2, Math.floor(f)); return [0, 1].map((j) => path[k][j] + (path[k + 1][j] - path[k][j]) * (f - k)) }
  const ribbon = (w: number) => sheet([-0.019, 0, 0.019].map((side) => Array.from({ length: n + 1 }, (_, i) => { const [y, a] = on(i), [y0, a0] = on(i - 1), [y1, a1] = on(i + 1), dy = y1 - y0, da = (a1 - a0) * 0.13, l = Math.hypot(dy, da); return onShirt(y - (da / l) * side, a + ((dy / l) * side) / 0.13, w, 0.007) })), '#23272b', 'cloth')
  const patch = leaned(sheet([[-0.31, 0.2, -0.1], [-0.31, 0.2, 0.1]].map(([x, y, z]) => [[x, y, z], [x, y + 0.022, z]] as P3[]), '#e6e9ea', 'lens'))
  return join([ribbon(1), ribbon(-1), patch])
}
/** Head, neck and face; the origin is the base of the neck. */
const head = () => join([tube([[-0.03, 0.044, 0.05, -0.008], [0.03, 0.05, 0.052, 0.002], [0.09, 0.05, 0.05, 0.012]], '#fff', 'skin', 14),
  tube([[0.05, 0.03, 0.028, 0.085], [0.062, 0.055, 0.044, 0.062], [0.095, 0.082, 0.06, 0.04], [0.14, 0.092, 0.069, 0.03], [0.185, 0.097, 0.074, 0.024], [0.23, 0.094, 0.072, 0.018], [0.265, 0.07, 0.054, 0.014], [0.28, 0.03, 0.025, 0.012]], '#fff', 'skin', 18, 2.2),
  blob([0.017, 0.025, 0.012], [0.119, 0.138, 0], '#fff', 'skin', 2.2, 8), ...[1, -1].map((w) => blob([0.018, 0.03, 0.009], [0.012, 0.155, w * 0.076], '#fff', 'skin', 2.3, 8))])
const hair = () => tube([[0.085, 0.045, 0.052, -0.026], [0.12, 0.066, 0.068, -0.026], [0.18, 0.082, 0.0785, -0.012], [0.225, 0.088, 0.08, 0.0]], '#fff', 'cloth', 16, 2.2)
/** Helmet straps, glasses. */
const face = () => join([bar([0.114, 0.103, -0.02], [0.114, 0.103, 0.02], 0.0055, '#7d4038', 'skin', 6), sheet([0.164, 0.177, 0.19].map((y) => Array.from({ length: 13 }, (_, i): P3 => { const a = ((i / 12) * 2 - 1) * 1.15; return [0.026 + Math.cos(a) * 0.1, y, Math.sin(a) * 0.081] })), '#22282d', 'glass'), ...[1, -1].flatMap((w) => [bar([0.03, 0.2, w * 0.081], [0.06, 0.07, w * 0.05], 0.0045, DARK, 'cloth', 4), bar([-0.045, 0.19, w * 0.077], [0.045, 0.1, w * 0.066], 0.0045, DARK, 'cloth', 4)]), bar([0.06, 0.07, -0.05], [0.06, 0.07, 0.05], 0.0045, DARK, 'cloth', 4)])
/** A point on the helmet: along from brow (0) to nape (1), across from -1 to 1. */
const shell = (t: number, u: number, off = 0): P3 => { const a = -0.02 + t * (Math.PI + 0.3), b = u * 1.5, r = 1 + off, tall = 0.112 * (1 - 0.1 * Math.cos(a)); return [0.006 - 0.012 + Math.cos(a) * 0.146 * r * Math.cos(b * 0.35), 0.198 + Math.max(-0.028, Math.sin(a) * tall * Math.cos(b * 0.92)) * r, Math.sin(b) * 0.104 * r * (0.42 + 0.58 * Math.sqrt(Math.max(0, Math.sin(clamp(a, 0, Math.PI)))))] }
const helmet = () => sheet(Array.from({ length: 19 }, (_, i) => Array.from({ length: 15 }, (_, k) => shell(i / 18, k / 7 - 1))), '#fff', 'paint')
const vents = () => join([-0.62, -0.31, 0, 0.31, 0.62].flatMap((u) => ([[0.13, 0.33], [0.4, 0.58], [0.65, 0.8]] as const).map(([a, b]) => sheet(Array.from({ length: 6 }, (_, i) => [-1, 0, 1].map((k) => shell(a + ((b - a) * i) / 5, u * (1 - 0.15 * Math.abs(i - 2.5) / 2.5) + k * 0.055 * Math.sin(((i + 0.6) / 6.2) * Math.PI), 0.018))), '#17191b', 'plastic'))))
// Limbs hang down from their joint.
const thigh = () => tube([[0.03, 0.05, 0.05], [0, 0.078, 0.074], [-0.1, 0.082, 0.075, 0.006], [-0.24, 0.069, 0.063, 0.008], [-0.36, 0.055, 0.053, 0.004], [-0.44, 0.053, 0.05, 0.004], [-0.475, 0.035, 0.035, 0.002]], '#fff', 'skin', 14)
const shorts = () => tube([[0.03, 0.05, 0.05], [0.0, 0.084, 0.078], [-0.1, 0.095, 0.087, 0.006], [-0.22, 0.086, 0.079, 0.008], [-0.3, 0.08, 0.075, 0.007]], '#fff', 'cloth', 16)
const shin = () => tube([[0.02, 0.035, 0.035], [0, 0.05, 0.047, 0.003], [-0.07, 0.05, 0.046, -0.004], [-0.15, 0.056, 0.051, -0.016], [-0.24, 0.047, 0.043, -0.012], [-0.34, 0.034, 0.031, -0.002], [-0.42, 0.031, 0.028], [-0.45, 0.02, 0.02]], '#fff', 'skin', 14)
/** Sock and shoe; the origin is the ankle, and the ball of the foot is over the pedal. */
const shoe = () => { const sole: P3 = [0.052, -0.076, 0]; return join([tube([[0.085, 0.045, 0.042], [0.06, 0.044, 0.041], [0, 0.042, 0.038], [-0.03, 0.045, 0.036, 0.005]], '#e9e7e0', 'cloth', 12), blob([0.135, 0.032, 0.043], [0.052, -0.05, 0], '#30353b', 'cloth', 3.2, 14), blob([0.075, 0.042, 0.037], [0.0, -0.028, 0], '#30353b', 'cloth', 2.6, 12), blob([0.14, 0.013, 0.046], sole, '#eceae4', 'rubber', 4.5, 14)]) }
const sleeve = () => tube([[0.055, 0.03, 0.03], [0.035, 0.058, 0.055], [0, 0.064, 0.06], [-0.07, 0.056, 0.052], [-0.15, 0.052, 0.049], [-0.215, 0.053, 0.05]], '#fff', 'cloth', 14)
const arm = () => tube([[0, 0.045, 0.042], [-0.12, 0.042, 0.04], [-0.24, 0.036, 0.035], [-0.29, 0.036, 0.034], [-0.315, 0.022, 0.022]], '#fff', 'skin', 12)
const forearm = () => tube([[0.015, 0.026, 0.026], [0, 0.036, 0.035], [-0.06, 0.04, 0.036], [-0.15, 0.032, 0.029], [-0.235, 0.024, 0.027], [-0.275, 0.022, 0.026]], '#fff', 'skin', 12)
/** A gloved fist round a grip, in the frame of the bars. */
const hand = () => { const parts = [blob([0.034, 0.02, 0.042], [-0.012, 0.022, 0], '#24272a', 'cloth', 3, 12)]; for (let k = 0; k < 4; k++) { const z = -0.031 + k * 0.021; parts.push(bar([0.012, 0.026, z], [0.034, 0.004, z], 0.0105, '#24272a', 'cloth', 7), bar([0.034, 0.004, z], [0.012, -0.02, z], 0.0095, '#24272a', 'cloth', 7)) } parts.push(blob([0.03, 0.026, 0.028], [-0.036, 0.01, 0], '#24272a', 'cloth', 2.6, 10)); return join(parts) }

type Tint = keyof Omit<Outfit, 'motor'> | null
const PARTS: Record<string, { make: () => THREE.BufferGeometry; tint: Tint; each?: number; body?: boolean }> = {
  frame: { make: CYCLE.frame, tint: 'frame' }, kit: { make: CYCLE.kit, tint: null }, battery: { make: CYCLE.battery, tint: null }, steering: { make: CYCLE.steering, tint: null }, wheel: { make: CYCLE.wheel, tint: null, each: 2 }, cranks: { make: CYCLE.cranks, tint: null }, pedal: { make: CYCLE.pedal, tint: null, each: 2 },
  pelvis: { make: pelvis, tint: 'shorts', body: true }, torso: { make: torso, tint: 'shirt', body: true }, bag: { make: bag, tint: 'pack', body: true }, straps: { make: straps, tint: null, body: true }, head: { make: head, tint: 'skin', body: true }, hair: { make: hair, tint: 'hair', body: true }, face: { make: face, tint: null, body: true }, helmet: { make: helmet, tint: 'helmet', body: true }, vents: { make: vents, tint: null, body: true },
  shorts: { make: shorts, tint: 'shorts', each: 2, body: true }, thigh: { make: thigh, tint: 'legs', each: 2, body: true }, shin: { make: shin, tint: 'legs', each: 2, body: true }, shoe: { make: shoe, tint: null, each: 2, body: true },
  sleeve: { make: sleeve, tint: 'shirt', each: 2, body: true }, arm: { make: arm, tint: 'skin', each: 2, body: true }, forearm: { make: forearm, tint: 'skin', each: 2 }, hand: { make: hand, tint: null, each: 2 },
}
export const PART_COUNTS = Object.fromEntries(Object.entries(PARTS).map(([name, p]) => [name, p.each ?? 1]))

// ---------- The pose
const V = (p: P3) => new THREE.Vector3(...p), Y = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), SIDEWAYS = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1)
const at = (m: THREE.Matrix4, p: THREE.Vector3, turn: THREE.Quaternion) => m.compose(p, turn, ONE)
/** Lays a limb from a towards b with its front facing `ahead`. */
function lay(m: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, ahead: THREE.Vector3) {
  Y.subVectors(a, b).normalize(); Z.crossVectors(ahead, Y).normalize(); X.crossVectors(Y, Z)
  return m.makeBasis(X, Y, Z).setPosition(a)
}
/** The middle joint of two bones between a and b, bent towards `out`. Pulls b in if it is out of reach. */
export function joint(a: THREE.Vector3, b: THREE.Vector3, la: number, lb: number, out: THREE.Vector3): THREE.Vector3 {
  const d = new THREE.Vector3().subVectors(b, a), far = clamp(d.length(), Math.abs(la - lb) + 0.001, la + lb - 0.001); d.normalize(); b.copy(a).addScaledVector(d, far)
  const k = (la * la - lb * lb + far * far) / (2 * far), up = out.clone().addScaledVector(d, -out.dot(d)).normalize()
  return a.clone().addScaledVector(d, k).addScaledVector(up, Math.sqrt(Math.max(0, la * la - k * k)))
}
export interface Skeleton { hips: THREE.Vector3[]; knees: THREE.Vector3[]; ankles: THREE.Vector3[]; pedals: THREE.Vector3[]; shoulders: THREE.Vector3[]; elbows: THREE.Vector3[]; wrists: THREE.Vector3[]; grips: THREE.Vector3[] }
const FOOT = V([-0.115, 0.098, 0]) // from the pedal back and up to the ankle
/** A foot of someone who walks: its ankle, and how far the toe points down. While it is on the ground it goes back as fast as the bike goes on. */
function footfall(step: number, go: number, w: number): { ankle: THREE.Vector3; toe: number } {
  const t = (((step + (w === 1 ? 0 : 0.5)) % 1) + 1) % 1, far = (STANCE * STRIDE) / 2, on = t / STANCE, air = (t - STANCE) / (1 - STANCE), swing = air * air * (3 - 2 * air), lift = t < STANCE ? 0 : Math.sin(air * Math.PI) * 0.06
  const toe = go * (t < STANCE ? (on > 0.65 ? ((on - 0.65) / 0.35) ** 2 * 0.62 : on < 0.16 ? -(1 - on / 0.16) * 0.26 : 0) : 0.62 - 0.88 * swing), c = Math.cos(toe), s = Math.sin(toe)
  // The lowest of heel and ball touches the ground, so nothing sinks in. A foot that rolls off stays where its ball is.
  const x = go * (t < STANCE ? far - 2 * far * on : -far + 2 * far * swing) + (toe > 0 ? 0.115 * (1 - c) + 0.098 * s : 0), low = Math.min(-0.115 * s - 0.098 * c, 0.075 * s - 0.089 * c)
  return { ankle: new THREE.Vector3(x + (1 - go) * w * 0.05, 0.007 - low + lift * go, 0), toe }
}
/** Where every part goes, relative to the bike. Pure: the same posture always gives the same body. */
export function pose(p: Posture, put: (part: string, m: THREE.Matrix4) => void = () => {}): Skeleton {
  const M = new THREE.Matrix4(), bones: Skeleton = { hips: [], knees: [], ankles: [], pedals: [], shoulders: [], elbows: [], wrists: [], grips: [] }, low = p.down * p.down * (3 - 2 * p.down)
  // The bike. Steering turns about the tilted axis of the head tube.
  const turn = new THREE.Quaternion().setFromAxisAngle(AXIS, p.steer), pivot = V(HEAD), steered = (q: P3) => V(q).sub(pivot).applyQuaternion(turn).add(pivot), spin = (a: number) => new THREE.Quaternion().setFromAxisAngle(SIDEWAYS, a)
  M.identity(); put('frame', M); put('kit', M); put('battery', M)
  put('steering', at(M, pivot.clone().sub(pivot.clone().applyQuaternion(turn)), turn))
  put('wheel', at(M, V(REAR), spin(-p.roll))); put('wheel', at(M, steered(FRONT), turn.clone().multiply(spin(-p.roll))))
  put('cranks', at(M, V(HUB), spin(-p.crank)))
  // Hips rock a little with the legs; at a stop they slide off the saddle and over the frame.
  const rock = Math.sin(p.crank) * 0.03 * (1 - low), hip = new THREE.Vector3(-0.285 + 0.255 * low, 1.05 - 0.09 * low, 0.03 * low), tilt0 = 0.42 - 0.2 * low
  // On foot: beside the bike, nearly upright, turned a little towards it. The way there goes up and over.
  const off = p.beside ?? 0, over = Math.sin(off * Math.PI), go = p.go ?? 0, tilt = tilt0 + (0.16 - tilt0) * off, facing = -0.2 * off
  if (off) hip.lerp(new THREE.Vector3(0.03, 0.955 - 0.03 * go * Math.cos((p.step ?? 0) * Math.PI * 4), -ASIDE), off).add(new THREE.Vector3(-0.08 * over, 0.1 * over, 0))
  const hipTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rock * (1 - off), facing * 0.5, -tilt * 0.6, 'YXZ'))
  put('pelvis', at(M, hip, hipTurn))
  const back = new THREE.Quaternion().setFromEuler(new THREE.Euler(-rock * 0.8 * (1 - off), p.steer * 0.25 * (1 - off) + facing, -tilt, 'YXZ')), torsoAt = hip.clone().add(V([0.0, 0.03, 0])), onBack = (q: P3) => V(q).applyQuaternion(back).add(torsoAt)
  at(M, torsoAt, back); put('torso', M); put('bag', M); put('straps', M)
  const gaze = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.look, -0.06, 'YXZ'))
  at(M, onBack([0.012, 0.515, 0]), gaze); for (const part of ['head', 'hair', 'face', 'helmet', 'vents']) put(part, M)
  for (const w of [1, -1]) {
    // Legs. The toe points down a little as the pedal comes round behind.
    const a = -p.crank + (w * Math.PI) / 2, pedal = V([HUB[0] + Math.cos(a) * BONES.crank, HUB[1] + Math.sin(a) * BONES.crank, w * PEDAL]), standing = w === 1 ? low : 0
    put('pedal', M.makeTranslation(pedal)); bones.pedals.push(pedal)
    const ankle = -0.16 - 0.14 * Math.cos(a - 2.6), foot = spin(ankle * (1 - standing)), sole = pedal.clone().add(V([0, 0.011, 0])).add(FOOT.clone().applyQuaternion(foot)), ground = new THREE.Vector3(0.03, 0.105, 0.27)
    sole.lerp(ground, standing); sole.y += Math.sin(standing * Math.PI) * 0.05
    if (off) {
      const f = footfall(p.step ?? 0, go, w); f.ankle.x += 0.02; f.ankle.z = -ASIDE + w * 0.09; sole.lerp(f.ankle, off); foot.slerp(spin(-f.toe), off)
      // The right leg goes round behind the saddle, not through the frame.
      if (w === 1) sole.add(new THREE.Vector3(-0.5 * over, 0.62 * over, 0))
    }
    const top = V([0, -0.035, w * HIP]).applyQuaternion(hipTurn).add(hip), ahead = new THREE.Vector3(1, 0.25, w * (0.06 + 0.12 * standing) * (1 - off)), knee = joint(top, sole, BONES.thigh, BONES.shin, ahead)
    bones.hips.push(top); bones.knees.push(knee); bones.ankles.push(sole)
    lay(M, top, knee, ahead); put('shorts', M); put('thigh', M); put('shin', lay(M, knee, sole, ahead)); put('shoe', at(M, sole, foot))
    // Arms, from the shoulders to wherever the grips have turned.
    const shoulder = onBack([-0.012, 0.425, w * SHOULDER]), grip = steered(w === 1 && off ? [GRIP[0] + 0.045 * off, GRIP[1] - 0.012 * off, GRIP[2] - 0.215 * off] : [GRIP[0], GRIP[1], w * GRIP[2]]), wrist = grip.clone().add(V([-0.062, 0.026, -w * 0.004]).applyQuaternion(turn))
    const elbow = joint(shoulder, wrist, BONES.arm, BONES.forearm, new THREE.Vector3(-0.25, -0.75, w * 0.75)), front = new THREE.Vector3(1, 0.6, 0)
    bones.shoulders.push(shoulder); bones.elbows.push(elbow); bones.wrists.push(wrist); bones.grips.push(grip)
    lay(M, shoulder, elbow, front); put('sleeve', M); put('arm', M); put('forearm', lay(M, elbow, wrist, front)); put('hand', at(M, grip, turn))
  }
  return bones
}

// ---------- The people who are drawn on it, when they have arrived
/** Where the hips of someone in the saddle are. */
export const SADDLE = new THREE.Vector3(-0.285, 1.022, 0)
/** What the bike offers to hands and feet, with the bars turned so far. */
export function touch(steer: number, seat: Touch = { hub: V(HUB), crank: CRANK, pedal: PEDAL, hip: SADDLE, grip: V(GRIP), steered: (p) => p, bars: new THREE.Quaternion() }): Touch {
  const pivot = V(HEAD); seat.bars.setFromAxisAngle(AXIS, steer); seat.steered = (p) => p.sub(pivot).applyQuaternion(seat.bars).add(pivot); return seat
}
const STRAIGHT = touch(0), LAST = { crank: 0, down: 0, look: 0, steer: 0, stand: 0, hands: 0, beside: 0, aside: ASIDE }
let crew: Crew | null = null, asked = false
/** The people, or null until they are here with their clothes on; with `bare`, as soon as they can move. The first to ask sends for them; without a page there are none. */
export function people(bare = false): Crew | null {
  if (!asked) { asked = true; if (typeof document !== 'undefined') openCrew((c, f, turn, out) => sit(c, f, { ...LAST, crank: ((turn % TURNS) / TURNS) * Math.PI * 2, down: turn === TURNS ? 1 : 0 }, STRAIGHT, out), arrived).then((c) => { crew = c; arrived() }, (e) => console.warn('No people', e)) }
  return bare || crew?.dressed ? crew : null
}
/** Which of them someone is: made up from the looks, and always the same for the same looks. */
const faces = new WeakMap<Outfit, [figure: number, shade: number, helmet: boolean]>()
function faceOf(o: Outfit, n: number) { let f = faces.get(o); if (!f) { let h = 7; for (const c of JSON.stringify(o)) h = (h * 31 + c.charCodeAt(0)) >>> 0; faces.set(o, (f = [h % n, ((h >>> 8) % 97) / 97, (h >>> 16) % 10 < 5])) } return f }

// ---------- Drawing
let shapes: Map<string, THREE.BufferGeometry> | null = null
const parts = () => (shapes ??= new Map(Object.entries(PARTS).map(([n, p]) => [n, p.make()])))
/** From the plain head, for which the helmet was made, to a real one. */
const FIT = new THREE.Matrix4().makeRotationZ(-0.16).scale(new THREE.Vector3(1.14, 1.12, 1.14)).setPosition(-0.012, -0.098, 0)
const X4 = new THREE.Matrix4(), AT = new THREE.Vector3(), TURN = new THREE.Quaternion(), SIZE = new THREE.Vector3()
/** Parts of the plain arms that are put elsewhere for the rider's own eyes. */
const NEAR = new Set(['forearm', 'sleeve', 'arm']), ELBOW = new THREE.Vector3(), BEHIND = new THREE.Vector3(), UPWARD = new THREE.Vector3(1, 0.6, 0)
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0), W = new THREE.Matrix4(), C = new THREE.Color()
const known = new Map<string, THREE.Color>(), colourOf = (c: string) => { let k = known.get(c); if (!k) known.set(c, (k = new THREE.Color(c))); return k }
export class Cyclists {
  readonly group = new THREE.Group()
  private meshes = new Map<string, { mesh: THREE.InstancedMesh; used: number }>()
  private max: number
  private crowd: Crowd | null = null
  private alone: boolean
  /** `alone`: only bikes, once the people are here, because whoever rides is drawn by someone else. */
  constructor(max: number, material: THREE.Material = finish(), alone = false) {
    this.max = max; this.alone = alone
    for (const [name, g] of parts()) {
      const mesh = new THREE.InstancedMesh(g, material, max * (PARTS[name].each ?? 1)); mesh.castShadow = true; mesh.frustumCulled = false; mesh.count = 0
      mesh.setColorAt(0, C.set('#fff')); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(mesh); this.meshes.set(name, { mesh, used: 0 })
    }
  }
  begin() { for (const m of this.meshes.values()) m.used = 0; const c = people(); if (c && !this.alone) { if (!this.crowd) { this.crowd = new Crowd(c, [8, 24, this.max]); this.group.add(this.crowd.group) } this.crowd.begin() } }
  /** Adds one person at `place`. With `eyes` only the bike, forearms and hands show, as seen from the saddle; `bare`: only the bike. */
  add(place: THREE.Matrix4, posture: Posture, outfit: Outfit, eyes = false, bare = false) {
    if (this.meshes.get('frame')!.used >= this.max) return
    const real = this.crowd !== null || bare
    if (this.crowd && crew) {
      const [figure, shade, helmet] = faceOf(outfit, crew.figures.length), f = crew.figures[figure], turn = ((((posture.crank / (Math.PI * 2)) % 1) + 1) % 1) * TURNS, i = Math.floor(turn), low = posture.down * posture.down * (3 - 2 * posture.down)
      place.decompose(AT, TURN, SIZE)
      if (low > 0.01) this.crowd.add(figure, AT.x, AT.y, AT.z, TURN, 1, f.ride + (Math.round(turn) % TURNS), f.ride + TURNS, low, 1, shade); else this.crowd.add(figure, AT.x, AT.y, AT.z, TURN, 1, f.ride + (i % TURNS), f.ride + ((i + 1) % TURNS), turn - i, 1, shade)
      if (helmet) this.wear(W.multiplyMatrices(place, crew.heads[figure][low > 0.5 ? TURNS : i % TURNS]), outfit)
    }
    const bones = pose(posture, (name, local) => {
      if (eyes && !real && NEAR.has(name)) return
      if (real && PARTS[name].body && (name === 'helmet' || name === 'vents')) return
      const { tint, body } = PARTS[name], slot = this.meshes.get(name)!, gone = (eyes && body) || (real && (body || name === 'forearm' || name === 'hand')) || (name === 'battery' && !outfit.motor) || ((name === 'bag' || name === 'straps') && !outfit.pack) || (name === 'shorts' && outfit.legs === outfit.shorts)
      slot.mesh.setMatrixAt(slot.used, gone ? HIDDEN : W.multiplyMatrices(place, local))
      slot.mesh.setColorAt(slot.used++, colourOf((tint && outfit[tint]) || '#fff'))
    })
    // From the saddle the plain arms have long sleeves that go on past the eye.
    if (eyes && !real) for (const [i, w] of [[0, 1], [1, -1]] as const) {
      const put = (name: string, colour: string) => { const slot = this.meshes.get(name)!; slot.mesh.setMatrixAt(slot.used, X4.multiplyMatrices(place, W)); slot.mesh.setColorAt(slot.used++, colourOf(colour)) }
      nearArm(bones.wrists[i], w, BONES.forearm, ELBOW, BEHIND)
      lay(W, ELBOW, bones.wrists[i], UPWARD); put('forearm', outfit.skin)
      lay(W, BEHIND, ELBOW, UPWARD).scale(SIZE.set(1, BEHIND.distanceTo(ELBOW) / 0.19, 1)); put('sleeve', outfit.shirt)
    }
  }
  /** Puts a helmet on a head. */
  wear(head: THREE.Matrix4, outfit: Outfit) {
    for (const name of ['helmet', 'vents']) { const slot = this.meshes.get(name)!; if (slot.used >= this.max) continue; slot.mesh.setMatrixAt(slot.used, X4.multiplyMatrices(head, FIT)); slot.mesh.setColorAt(slot.used++, colourOf(name === 'helmet' ? outfit.helmet : '#fff')) }
  }
  end() { this.crowd?.end(); for (const { mesh, used } of this.meshes.values()) { mesh.count = used; mesh.visible = used > 0; if (used) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true } } }
}

/** Someone on a bike far away, in two pieces: the shirt, which takes a colour, and the rest. A few hundred triangles, and it does not pedal. */
export function farCyclist(): { shirt: THREE.BufferGeometry; rest: THREE.BufferGeometry } {
  const b = pose({ crank: 0.6, roll: 0, steer: 0, down: 0, look: 0 }), p = (v: THREE.Vector3): P3 => [v.x, v.y, v.z], line = (x: THREE.Vector3, y: THREE.Vector3, r: number, colour: string) => bar(p(x), p(y), r, colour, 'cloth', 5)
  const rest = [REAR, FRONT].map((a) => turned(Array.from({ length: 4 }, (_, i): [number, number] => { const t = (i / 3) * Math.PI * 2; return [0.32 + Math.cos(t) * 0.024, Math.sin(t) * 0.024] }), '#1c1d1f', 'rubber', 14).translate(...a)), two = [0, 1]
  for (const [a, c] of [[HUB, [0.38, 0.8, 0]], [[-0.21, 0.83, 0], [0.36, 0.86, 0]], [HUB, [-0.25, 0.97, 0]], [HUB, REAR], [REAR, [-0.21, 0.82, 0]], [[0.3, 1.04, 0], FRONT], [[0.25, 1.08, -0.34], [0.25, 1.08, 0.34]]] as [P3, P3][]) rest.push(bar(a, c, 0.018, '#33373c', 'paint', 4))
  for (const k of two) rest.push(line(b.hips[k], b.knees[k], 0.072, '#39414f'), line(b.knees[k], b.ankles[k], 0.045, '#8f6a50'), line(b.elbows[k], b.wrists[k], 0.034, '#8f6a50'), line(b.wrists[k], b.grips[k], 0.03, '#24272a'), blob([0.13, 0.04, 0.045], [b.ankles[k].x + 0.05, b.ankles[k].y - 0.05, b.ankles[k].z], '#30353b', 'cloth', 3, 6))
  const neck: P3 = [0.03, 1.56, 0]
  rest.push(blob([0.085, 0.13, 0.07], [neck[0] + 0.03, neck[1] + 0.13, 0], '#a87d5e', 'skin', 2.2, 8), blob([0.145, 0.08, 0.1], [neck[0], neck[1] + 0.24, 0], '#e6e4dc', 'paint', 2.2, 8), blob([0.12, 0.09, 0.16], [-0.245, 1.07, 0], '#39414f', 'cloth', 2.4, 8), blob([0.012, 0.03, 0.02], [-0.262, 0.885, 0], '#ff3a2a', 'lamp', 3, 5))
  return { shirt: join([bar([-0.22, 1.08, 0], [0.0, 1.5, 0], 0.145, '#fff', 'cloth', 8), blob([0.12, 0.1, 0.2], [-0.01, 1.48, 0], '#fff', 'cloth', 2.4, 8), ...two.map((k) => line(b.shoulders[k], b.elbows[k], 0.052, '#fff'))]), rest: join(rest) }
}
