// How a figure sits on a bike: hands round the grips, feet on the pedals, and everything between bent as far as it must be.
// Same frame as the bike: x forward, y up, z to the right, metres. Each bone is given as how far it has turned from where it rests.
import * as THREE from 'three/webgpu'
import { clamp } from '../geo/polyline.ts'
import type { Body, Crew, Figure } from './crew.ts'

/** Where the bike has what a rider touches. `steered` turns a point with the bars. */
export interface Touch { hub: THREE.Vector3; crank: number; pedal: number; hip: THREE.Vector3; grip: THREE.Vector3; steered: (p: THREE.Vector3) => THREE.Vector3; bars: THREE.Quaternion }
export interface Sitting { crank: number; /** 1 with a foot on the ground. */ down: number; /** Radians the head is turned, left more than 0. */ look: number; steer: number; /** 1 standing on the pedals. */ stand: number; /** 1 hands off the bars. */ hands: number; /** 1 on foot, to the left of the bike; `steps` is then a row of a walk. */ beside: number; aside: number; /** Seen from the rider's own eyes: the body keeps low and back, so that the arms come up from below the picture. */ eyes?: boolean }

const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), D = V(), E1 = V(), F = V(), G = V(), H = V(), I = V(), J = V(), AHEAD = new THREE.Vector3(1, 0, 0), SIDE = new THREE.Vector3(0, 0, 1)
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E = new THREE.Euler()
/** The turn that takes one pair of directions to another: the first exactly, the second as nearly as can be. */
function between(out: THREE.Quaternion, a: THREE.Vector3, a2: THREE.Vector3, b: THREE.Vector3, b2: THREE.Vector3) {
  const basis = (m: THREE.Matrix4, u: THREE.Vector3, v: THREE.Vector3) => { I.copy(u).normalize(); J.crossVectors(I, v).normalize(); H.crossVectors(J, I); return m.makeBasis(I, H, J) }
  basis(M1, a, a2); basis(M2, b, b2); return out.setFromRotationMatrix(M2.multiply(M1.transpose()))
}
/** The middle joint of two bones from a towards b, bent to `out`. Pulls b in if it is out of reach. */
function middle(to: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, la: number, lb: number, out: THREE.Vector3) {
  F.subVectors(b, a); const far = clamp(F.length(), Math.abs(la - lb) + 0.01, (la + lb) * 0.998); F.normalize(); b.copy(a).addScaledVector(F, far)
  const k = (la * la - lb * lb + far * far) / (2 * far); G.copy(out).addScaledVector(F, -out.dot(F)).normalize()
  return to.copy(a).addScaledVector(F, k).addScaledVector(G, Math.sqrt(Math.max(0, la * la - k * k)))
}

/** Bone numbers, looked up once for each crew. */
interface Names { pelvis: number; spine: number[]; neck: number; head: number; sides: { thigh: number; calf: number; foot: number; toe: number; clavicle: number; upper: number; fore: number; hand: number; fingers: number[][] }[]; phone: number }
const known = new WeakMap<Crew, Names>()
const namesOf = (crew: Crew) => { let n = known.get(crew); if (!n) { const i = (k: string) => crew.index.get(k)!; known.set(crew, (n = { pelvis: i('Pelvis'), spine: ['Spine', 'Spine1', 'Spine2'].map(i), neck: i('Neck'), head: i('Head'), phone: i('Phone'), sides: ['R', 'L'].map((s) => ({ thigh: i(`${s}_Thigh`), calf: i(`${s}_Calf`), foot: i(`${s}_Foot`), toe: i(`${s}_Toe0`), clavicle: i(`${s}_Clavicle`), upper: i(`${s}_UpperArm`), fore: i(`${s}_Forearm`), hand: i(`${s}_Hand`), fingers: [0, 1, 2, 3, 4].map((f) => [i(`${s}_Finger${f}`), i(`${s}_Finger${f}1`), i(`${s}_Finger${f}2`)]) })) })) } return n }

const lengthOf = (f: Figure, a: number, b: number) => f.rest[a].distanceTo(f.rest[b]), HOLD = [0.72, 1.25, 0.85], THUMB = [0.25, 0.3, 0.45]
/** From the rider's own eyes: the elbow for a wrist, low and close to the body, and a shoulder well behind the eye, so that no end of an arm is ever in the picture, however wide it is. */
export function nearArm(wrist: THREE.Vector3, w: number, fore: number, elbow: THREE.Vector3, shoulder: THREE.Vector3) {
  elbow.set(-0.78, -0.6, w * 0.06).normalize().multiplyScalar(fore).add(wrist); shoulder.set(-0.85, 1.02, w * 0.25)
}
const wrist = [V(), V()], handTurn = [new THREE.Quaternion(), new THREE.Quaternion()]
/** Where a wrist must be, and how the hand is turned, to hold a grip. */
function hold(f: Figure, n: Names['sides'][number], w: number, t: Touch, out: THREE.Vector3, turn: THREE.Quaternion, down: number) {
  A.copy(f.rest[n.fingers[2][0]]).sub(f.rest[n.hand]); B.copy(f.rest[n.fingers[1][0]]).sub(f.rest[n.fingers[4][0]]); const far = A.length()
  C.set(Math.cos(down), -Math.sin(down), 0).applyQuaternion(t.bars); D.set(0.3, 0.03, -w).normalize().applyQuaternion(t.bars) // along the grip, thumb to the middle
  between(turn, A, B, C, D)
  const up = E1.set(Math.sin(down), Math.cos(down), 0).applyQuaternion(t.bars)
  out.copy(t.steered(A.set(t.grip.x, t.grip.y, w * t.grip.z))).addScaledVector(C, -far * 0.86).addScaledVector(up, 0.026)
}
/** Turns the bones of one arm so that the hand is at `to`. */
function arm(crew: Crew, f: Figure, b: Body, n: Names['sides'][number], w: number, to: THREE.Vector3, turn: THREE.Quaternion, curl: number, out: THREE.Vector3, eyes: boolean) {
  crew.hang(f, b, n.clavicle); crew.hang(f, b, n.upper)
  const la = lengthOf(f, n.upper, n.fore), lb = lengthOf(f, n.fore, n.hand), elbow = eyes ? D : middle(D, b.at[n.upper], to, la, lb, out)
  if (eyes) { // the upper arm is drawn out to reach behind the eye
    nearArm(to, w, lb, elbow, b.at[n.upper]); b.at[n.clavicle].copy(b.at[n.upper]).add(A.copy(f.rest[n.clavicle]).sub(f.rest[n.upper])); F.subVectors(to, b.at[n.upper]).normalize(); G.subVectors(elbow, b.at[n.upper]); G.addScaledVector(F, -G.dot(F)).normalize()
    b.pull.push({ bone: n.upper, along: V().subVectors(f.rest[n.fore], f.rest[n.upper]).normalize(), by: b.at[n.upper].distanceTo(elbow) / la })
  }
  const pole = E1.copy(G) // the way the elbow points
  A.subVectors(f.rest[n.fore], f.rest[n.upper]); B.set(-1, -0.15, 0); C.subVectors(elbow, b.at[n.upper]); between(b.turn[n.upper], A, B, C, pole); b.at[n.fore].copy(elbow)
  A.subVectors(f.rest[n.hand], f.rest[n.fore]); C.subVectors(to, elbow); between(Q1, A, B, C, pole)
  // The forearm turns half of the way with the hand, as real ones do.
  Q2.copy(turn); F.copy(A).applyQuaternion(Q2).normalize(); G.copy(C).normalize(); Q3.setFromUnitVectors(F, G); Q2.premultiply(Q3); b.turn[n.fore].slerpQuaternions(Q1, Q2, 0.55); crew.hang(f, b, n.hand); b.turn[n.hand].copy(turn)
  // Fingers close towards the palm, about the line of the knuckles.
  A.copy(f.rest[n.fingers[2][0]]).sub(f.rest[n.hand]).normalize(); B.copy(f.rest[n.fingers[1][0]]).sub(f.rest[n.fingers[4][0]]).normalize(); const across = C.copy(B).addScaledVector(A, -B.dot(A)).normalize(), axis = across.multiplyScalar(w)
  for (let k = 1; k < 5; k++) { let sum = 0; for (let j = 0; j < 3; j++) { sum += HOLD[j] * curl; const x = n.fingers[k][j]; crew.hang(f, b, x); b.turn[x].copy(turn).multiply(Q1.setFromAxisAngle(axis, sum)) } }
  let sum = 0; for (let j = 0; j < 3; j++) { sum += THUMB[j] * curl; const x = n.fingers[0][j]; crew.hang(f, b, x); b.turn[x].copy(turn).multiply(Q1.setFromAxisAngle(axis, sum * 0.4)) }
}
function leg(crew: Crew, f: Figure, b: Body, n: Names['sides'][number], ankle: THREE.Vector3, toe: number, ahead: THREE.Vector3) {
  crew.hang(f, b, n.thigh)
  const la = lengthOf(f, n.thigh, n.calf), lb = lengthOf(f, n.calf, n.foot), knee = middle(D, b.at[n.thigh], ankle, la, lb, ahead), pole = E1.copy(G)
  A.subVectors(f.rest[n.calf], f.rest[n.thigh]); C.subVectors(knee, b.at[n.thigh]); between(b.turn[n.thigh], A, AHEAD, C, pole); crew.hang(f, b, n.calf)
  A.subVectors(f.rest[n.foot], f.rest[n.calf]); C.subVectors(ankle, knee); between(b.turn[n.calf], A, AHEAD, C, pole); crew.hang(f, b, n.foot)
  b.turn[n.foot].setFromAxisAngle(SIDE, toe); crew.hang(f, b, n.toe); b.turn[n.toe].setFromAxisAngle(SIDE, toe)
}
const ankles = [V(), V()], hip = V(), out = V(), ahead = V()

/** Sits a figure on the bike, or stands it beside, and leaves the pose in `b`. With `beside` the body must hold a step of a walk already. */
export function sit(crew: Crew, f: Figure, s: Sitting, t: Touch, b: Body) {
  b.pull.length = 0
  const n = namesOf(crew), low = s.eyes ? 0 : s.down * s.down * (3 - 2 * s.down), off = s.beside, seated = 1 - Math.max(s.stand, off)
  for (const [i, w] of [[0, 1], [1, -1]] as const) hold(f, n.sides[i], w, t, wrist[i], handTurn[i], 0.42)
  if (off < 0.5) {
    const rock = s.eyes ? 0 : Math.sin(s.crank) * 0.035 * (1 - low)
    hip.copy(t.hip); hip.x += 0.2 * low + 0.2 * s.stand; hip.y += -0.09 * low + 0.09 * s.stand + Math.abs(Math.sin(s.crank)) * 0.02 * s.stand; hip.z += 0.03 * low + Math.sin(s.crank) * 0.03 * s.stand
    if (s.eyes) { hip.x = t.hip.x - 0.12; hip.y = t.hip.y - 0.25 + 0.05 * s.stand; hip.z = 0 }
    // Lean just as far as the arms ask for. With the hands off, sit up.
    const bend = (lean: number) => {
      E.set(rock, 0, -lean * 0.45, 'YXZ'); b.turn[n.pelvis].setFromEuler(E); b.at[n.pelvis].copy(hip)
      ;[0.72, 0.95, 1.12].forEach((k, i) => { E.set(-rock * (0.3 + i * 0.4), s.steer * 0.12 * i, -lean * k, 'YXZ'); b.turn[n.spine[i]].setFromEuler(E); crew.hang(f, b, n.spine[i]) })
      for (const side of n.sides) { b.turn[side.clavicle].copy(b.turn[n.spine[2]]); crew.hang(f, b, side.clavicle); crew.hang(f, b, side.upper) }
    }
    const reach = (lengthOf(f, n.sides[0].upper, n.sides[0].fore) + lengthOf(f, n.sides[0].fore, n.sides[0].hand)) * 0.93, need = () => Math.max(...n.sides.map((x, i) => b.at[x.upper].distanceTo(wrist[i])))
    let from = 0.05, to = 0.95; for (let i = 0; i < 9; i++) { const mid = (from + to) / 2; bend(mid); if (need() > reach) from = mid; else to = mid }
    bend(to * (1 - s.hands) + 0.02 * s.hands + 0.08 * s.stand)
  } else { b.at[n.pelvis].x += 0.03; b.at[n.pelvis].z -= s.aside; crew.link(f, b) }
  // The head stays level and looks where the bike will go.
  E.set(0, s.look * 0.45, -0.1, 'YXZ'); b.turn[n.neck].setFromEuler(E).slerp(b.turn[n.spine[2]], 0.45); crew.hang(f, b, n.neck); E.set(0, s.look, 0.02, 'YXZ'); b.turn[n.head].setFromEuler(E); crew.hang(f, b, n.head)
  for (const [i, w] of [[0, 1], [1, -1]] as const) {
    const side = n.sides[i]
    if (off < 0.5) {
      const a = -s.crank + (w * Math.PI) / 2, high = f.rest[side.foot].y, ball = f.rest[side.toe].x - f.rest[side.foot].x, on = w === 1 ? low : 0, toe = (-0.2 - 0.16 * Math.cos(a - 2.6) - 0.1 * s.stand) * (1 - on)
      const p = ankles[i].set(t.hub.x + Math.cos(a) * t.crank, t.hub.y + Math.sin(a) * t.crank + 0.014, w * t.pedal); A.set(-ball, high, 0).applyAxisAngle(SIDE, toe); p.add(A)
      p.lerp(B.set(0.02, high + 0.005, 0.27), on); p.y += Math.sin(on * Math.PI) * 0.05
      leg(crew, f, b, side, p, toe, ahead.set(1, 0.2, w * (0.05 + 0.15 * on)))
    }
    if (s.hands > 0.001 && off < 0.5) { // hands lie on the thighs
      A.copy(b.at[side.thigh]).lerp(b.at[side.calf], 0.62); A.y += 0.1; A.z += w * 0.02; wrist[i].lerp(A, s.hands)
      A.copy(f.rest[side.fingers[2][0]]).sub(f.rest[side.hand]); B.copy(f.rest[side.fingers[1][0]]).sub(f.rest[side.fingers[4][0]]); between(Q1, A, B, C.set(0.85, -0.5, -w * 0.25), D.set(-0.1, 0.1, -w)); handTurn[i].slerp(Q1, s.hands)
    }
    if (off >= 0.5 && i === 0) { // one hand by the saddle side of the bars, the other on its grip
      A.set(t.grip.x + 0.05, t.grip.y - 0.01, 0.05); B.copy(t.steered(A)).sub(t.steered(C.set(t.grip.x, t.grip.y, t.grip.z))); wrist[i].add(B)
    }
    arm(crew, f, b, side, w, wrist[i], handTurn[i], 1 - 0.75 * s.hands, s.eyes ? out.set(-0.5, -1, w * 0.3) : out.set(-0.35, -0.8, w * (0.6 * seated + 0.75 * (1 - seated))), s.eyes === true)
  }
  crew.hang(f, b, n.phone); b.turn[n.phone].copy(b.turn[n.sides[0].hand])
}
