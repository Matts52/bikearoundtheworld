// The way up over the city and down again. A place in the air is a point on the ground, how far off the eye is, and which way it looks.
// Knows nothing of the page or of three: the view is told where the eye is, and the map asks here where a name belongs on the screen.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp } from '../geo/polyline.ts'

export type P3 = [x: number, y: number, z: number]
export interface Above { eye: P3; at: P3; fov: number; /** Only the city from above is to be drawn. */ whole?: boolean }
/** `turn`: the way the eye looks, radians, 0 east. `tilt`: how far it looks down. `far`: metres from the eye to `at`. */
export interface Pose { at: P3; far: number; turn: number; tilt: number; fov: number }

const RISE = 3.4, DROP = 3.8
/** A descent goes no further than this share of the way until the streets below are there. */
const HOLD = 0.74
const NEAREST = 170, FURTHEST = 6500, FLAT = 0.3, STEEP = 1.5
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function poseOf({ eye, at, fov }: Above): Pose {
  const d = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]], far = Math.hypot(d[0], d[1], d[2]) || 1
  return { at: [...at], far, turn: Math.atan2(d[1], d[0]), tilt: Math.asin(clamp(-d[2] / far, -1, 1)), fov }
}
export function aboveOf({ at, far, turn, tilt, fov }: Pose): Above {
  const c = Math.cos(tilt)
  return { eye: [at[0] - Math.cos(turn) * c * far, at[1] - Math.sin(turn) * c * far, at[2] + Math.sin(tilt) * far], at: [...at], fov }
}
/** Between a place at the street, `s` 0, and one in the air, `s` 1. Distance grows by equal shares and the ground slides by as fast as it shrinks, so the way feels even from the kerb to the clouds. */
export function between(low: Pose, high: Pose, s: number): Pose {
  const far = Math.exp(lerp(Math.log(low.far), Math.log(high.far), s)), share = high.far > low.far * 1.01 ? (far - low.far) / (high.far - low.far) : s, w = lerp(share, 1, smooth(0.3, 1, s))
  // The ground point comes to the middle of the screen before the houses do, and the eye drops to the street last of all.
  const go = s >= 1 ? 1 : w * smooth(0.16, 1, s) ** 0.6
  return { at: [lerp(low.at[0], high.at[0], go), lerp(low.at[1], high.at[1], go), lerp(low.at[2], high.at[2], go)], far, turn: low.turn + angleDiff(high.turn, low.turn) * smooth(0.12, 0.95, s), tilt: lerp(low.tilt, high.tilt, smooth(0.04, 0.5, s)), fov: lerp(low.fov, high.fov, smooth(0, 0.6, s)) }
}

export class Flight {
  /** 'down': the ride has the camera. 'over': the player moves it. */
  way: 'down' | 'rising' | 'over' | 'landing' = 'down'
  /** Where the streets below are ready to be ridden: a landing waits for it. */
  ready = true
  pose: Pose = { at: [0, 0, 0], far: 3000, turn: Math.PI / 2, tilt: 0.7, fov: 45 }
  private want: Pose = { ...this.pose }
  private from: Pose = this.pose
  private t = 0
  private skip = 0
  private takes = DROP
  private calm = false
  /** The ground in the player's hand and where on the screen the hand is. `off`: a hand above the far ground holds the ground below it. */
  private grip: { on: P3; x: number; y: number; off: number } | null = null
  /** How fast the ground goes by, metres a second, east and north: it runs on for a moment when let go. */
  private pace: [number, number] = [0, 0]
  private swinging = false
  private size: [number, number] = [1, 1]
  private height: (x: number, y: number) => number
  private bounds: [number, number, number, number]
  private waiting: (() => void)[] = []
  constructor(height: (x: number, y: number) => number, bounds: [number, number, number, number]) { this.height = height; this.bounds = bounds }
  get up() { return this.way !== 'down' }
  resize(w: number, h: number) { this.size = [w, h] }
  /** A good place to look over the city from, with a point of it in the middle. */
  over(p: Vec, turn: number, far = this.usual): Pose { return { at: [p[0], p[1], this.height(p[0], p[1])], far, turn, tilt: 0.68, fov: 42 } }
  private get usual() { const [w, s, e, n] = this.bounds; return clamp(Math.min(e - w, n - s) * 0.75, 1600, 3600) }
  /** Goes up from where the rider's camera is. */
  rise(home: Above, calm = false) { this.still(); this.calm = calm; this.from = poseOf(home); this.want = this.over([this.from.at[0], this.from.at[1]], this.from.turn); this.t = 0; this.way = 'rising' }
  /** Starts in the air, for the arrival in a city. */
  start(p: Vec, turn: number, calm = false, far = this.usual) { this.still(); this.calm = calm; this.pose = this.over(p, turn, far); this.want = { ...this.pose }; this.way = 'over' }
  /** Goes down to the rider's camera, wherever that is now. */
  land(calm = false, takes = DROP) { if (this.way === 'down' || this.way === 'landing') return; this.still(); this.takes = takes; this.calm = calm; this.from = this.pose; this.t = 0; this.skip = 3; this.way = 'landing' }
  /** The rest of a landing in a moment, for who will not wait. */
  hurry() { if (this.way === 'landing') this.takes = 0.3 }
  /** Resolves when the eye is at the rider's again. */
  landed(): Promise<void> { return this.way === 'down' ? Promise.resolve() : new Promise((ok) => this.waiting.push(ok)) }
  /** One frame. `home` is where the rider's own camera stands. Null when the ride has the camera. */
  step(dt: number, home: Above): Above | null {
    if (this.way === 'down') return null
    if (this.way === 'over') {
      const share = (rate: number) => (this.calm ? 1 : 1 - Math.exp(-dt * rate)), k = share(9), hand = share(this.swinging ? 28 : 9)
      if (!this.grip) this.glide(dt)
      const w = this.want, p = this.pose
      // The eye goes over hills more gently than the ground does, or the whole city would bob under the hand.
      this.pose = { at: [lerp(p.at[0], w.at[0], k), lerp(p.at[1], w.at[1], k), lerp(p.at[2], w.at[2], share(3))], far: Math.exp(lerp(Math.log(p.far), Math.log(w.far), k)), turn: p.turn + (w.turn - p.turn) * hand, tilt: lerp(p.tilt, w.tilt, hand), fov: w.fov }
      if (this.grip) this.hold(p, dt)
      return { ...aboveOf(this.pose), whole: true }
    }
    if (this.way === 'rising') {
      this.t = Math.min(1, this.t + dt / (this.calm ? 0.02 : RISE)); this.pose = between(this.from, this.want, ease(this.t))
      if (this.t >= 1) { this.pose = { ...this.want }; this.way = 'over' }
      return aboveOf(this.pose)
    }
    // The rider was put somewhere else a moment ago: the view needs a frame or two to say where its camera is now.
    if (this.skip > 0) { this.skip--; return aboveOf(this.pose) }
    const slow = this.ready ? 1 : clamp((HOLD - this.t) / 0.2, 0, 1)
    this.t = Math.min(1, this.t + (Math.min(dt, 0.05) * slow) / (this.calm ? 0.02 : this.takes))
    if (this.t >= 1 && this.ready) { this.way = 'down'; for (const ok of this.waiting.splice(0)) ok(); return null }
    this.pose = between(poseOf(home), this.from, 1 - ease(this.t))
    return aboveOf(this.pose)
  }

  // ---------- The screen
  private axes() { const { turn, tilt, fov } = this.pose, c = Math.cos(tilt), s = Math.sin(tilt), tall = Math.tan((fov * Math.PI) / 360); return { eye: aboveOf(this.pose).eye, ahead: [Math.cos(turn) * c, Math.sin(turn) * c, -s] as P3, right: [Math.sin(turn), -Math.cos(turn), 0] as P3, top: [Math.cos(turn) * s, Math.sin(turn) * s, c] as P3, tall, wide: (tall * this.size[0]) / this.size[1] } }
  /** Projects many places at once: gives back a function from a place to where it is on the screen, or null behind the eye. */
  projector(): (p: P3) => { x: number; y: number; far: number } | null {
    const { eye, ahead, right, top, tall, wide } = this.axes(), [w, h] = this.size
    return (p) => { const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = d[0] * ahead[0] + d[1] * ahead[1] + d[2] * ahead[2]; if (z < 1) return null; const x = (d[0] * right[0] + d[1] * right[1]) / z / wide, y = (d[0] * top[0] + d[1] * top[1] + d[2] * top[2]) / z / tall; return { x: ((x + 1) / 2) * w, y: ((1 - y) / 2) * h, far: z } }
  }
  /** From the eye through a place on the screen. */
  private ray(x: number, y: number) { const { eye, ahead, right, top, tall, wide } = this.axes(), a = ((x / this.size[0]) * 2 - 1) * wide, b = (1 - (y / this.size[1]) * 2) * tall; return { eye, d: [0, 1, 2].map((i) => ahead[i] + right[i] * a + top[i] * b) as P3 } }
  /** The ground under a place on the screen, or null over the horizon. */
  pick(x: number, y: number): P3 | null {
    const { eye, d } = this.ray(x, y)
    if (d[2] > -0.02) return null
    // Hills: from the plane of the middle of the screen, a few steps to the real ground.
    let z = this.pose.at[2], q: P3 = [0, 0, 0]
    for (let i = 0; i < 6; i++) { const t = (z - eye[2]) / d[2]; q = [eye[0] + d[0] * t, eye[1] + d[1] * t, z]; z = lerp(z, this.height(q[0], q[1]), 0.8) }
    return q
  }

  // ---------- What the player does up there
  private keep(p: Pose) { const [w, s, e, n] = this.bounds, m = 900, x = clamp(p.at[0], w - m, e + m), y = clamp(p.at[1], s - m, n + m); this.want = { ...p, at: [x, y, this.height(x, y)], far: clamp(p.far, NEAREST, FURTHEST), tilt: clamp(p.tilt, FLAT, STEEP) } }
  /** The highest place on the screen where ground can be held. Nearer to the horizon a pixel is a kilometre. */
  private get brim() { const { tilt, fov } = this.pose; return (this.size[1] / 2) * (1 - Math.tan(tilt - Math.max(0.12, tilt * 0.45)) / Math.tan((fov * Math.PI) / 360)) }
  /** Takes hold of the ground at a place on the screen. It stays under the hand until `letGo`. */
  grab(x: number, y: number) { if (this.way !== 'over') return; const off = Math.max(0, this.brim - y), on = this.pick(x, y + off); this.still(); if (on) this.grip = { on, x, y, off } }
  /** The hand is here now. It takes hold first if it could not before, as on the way up. */
  pull(x: number, y: number) { if (!this.grip) this.grab(x, y); else { this.grip.x = x; this.grip.y = y } }
  /** The ground runs on for a moment, unless the hand rested first (`rested`) or the player wants calm. */
  letGo(rested = false) { this.grip = null; if (rested || this.calm) this.pace = [0, 0] }
  private still() { this.grip = null; this.pace = [0, 0]; this.swinging = false }
  /** Moves the eye so that the held ground is under the hand, whatever else moved it this frame. */
  private hold(was: Pose, dt: number) {
    const { on, x, y, off } = this.grip!, { eye, d } = this.ray(x, Math.max(y + off, this.brim))
    if (d[2] > -0.02 || eye[2] <= on[2]) return
    const t = (on[2] - eye[2]) / d[2], { at } = this.pose
    this.keep({ ...this.want, at: [at[0] + on[0] - eye[0] - d[0] * t, at[1] + on[1] - eye[1] - d[1] * t, at[2]] })
    const [e, n] = this.want.at, k = 1 - Math.exp(-dt * 20); this.pose.at = [e, n, at[2]]
    if (dt > 0) this.pace = [lerp(this.pace[0], (e - was.at[0]) / dt, k), lerp(this.pace[1], (n - was.at[1]) / dt, k)]
  }
  private glide(dt: number) {
    const [e, n] = this.pace; if (!e && !n) return
    if (Math.hypot(e, n) < this.pose.far * 0.01) { this.pace = [0, 0]; return }
    // The picture and where it is going move together, so nothing is left to catch up with.
    const { want: w, pose: p } = this, x = w.at[0], y = w.at[1], k = Math.exp(-dt / 0.22); this.keep({ ...w, at: [x + e * dt, y + n * dt, w.at[2]] })
    this.pose = { ...p, at: [p.at[0] + this.want.at[0] - x, p.at[1] + this.want.at[1] - y, p.at[2]] }; this.pace = [e * k, n * k]
  }
  /** Along the screen, in shares of the distance: for keys and sticks. */
  slide(right: number, ahead: number) { if (this.way !== 'over') return; const w = this.want, d = w.far, c = Math.cos(w.turn), s = Math.sin(w.turn); this.keep({ ...w, at: [w.at[0] + (c * ahead + s * right) * d, w.at[1] + (s * ahead - c * right) * d, w.at[2]] }) }
  /** `byHand`: the view keeps up with a drag; keys ease it. */
  swing(turn: number, tilt: number, byHand = false) { this.swinging = byHand; if (this.way === 'over') this.keep({ ...this.want, turn: this.want.turn + turn, tilt: this.want.tilt + tilt }) }
  /** Turns the shortest way round to look that way, radians, 0 east. */
  face(turn: number) { this.swing(angleDiff(turn, this.want.turn), 0) }
  /** Nearer (less than 1) or further, towards a place on the screen. */
  zoom(times: number, x = this.size[0] / 2, y = this.size[1] / 2) {
    if (this.way !== 'over') return
    const w = this.want, far = clamp(w.far * times, NEAREST, FURTHEST), k = far / w.far, q = this.pick(x, y)
    this.keep({ ...w, far, at: q ? [q[0] + (w.at[0] - q[0]) * k, q[1] + (w.at[1] - q[1]) * k, w.at[2]] : w.at })
  }
}
