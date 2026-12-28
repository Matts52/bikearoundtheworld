// The player's bike and body: turns what the bike is doing into a posture.
import * as THREE from 'three/webgpu'
import { angleDiff, clamp } from '../geo/polyline.ts'
import type { Bike } from '../sim/bike.ts'
import { BONES, Cyclists, type Outfit, STRIDE } from './cyclists.ts'

const YOU: Outfit = { frame: '#1f7a78', shirt: '#e8a33d', shorts: '#39414f', legs: '#c08e6b', skin: '#c08e6b', helmet: '#f1efe9', hair: '#3a2a20', pack: '#2f5d73', motor: true }
/** Between the wheels, metres: how sharply the bars must turn for a bend. */
export const BASE = 1.05
/** As far as the bars turn, radians: enough for the tightest bend the bike can ride. */
export const BARS = 0.72
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1)
export class Rider {
  private one = new Cyclists(1)
  readonly group = this.one.group
  private down = 1
  private steer = 0
  private roll = 0
  private ridden = 0
  private off = 0
  private go = 0
  private walked = 0
  /** 0 on the bike, 1 on foot beside it, and in between for a moment. */
  get beside() { return this.off * this.off * (3 - 2 * this.off) }
  update(b: Bike, z: number, dt: number, calm: boolean, firstPerson: boolean, motor: boolean) {
    const ease = (k: number) => 1 - Math.exp(-dt * k), still = Math.abs(b.v) < 0.25 ? 1 : 0
    this.down += clamp(still - this.down, -dt * 3.5, dt * 3.5)
    // Off the bike and back on it takes 0.4 s, or no time with motion turned down. The steps follow the ground covered, so feet do not slide.
    const foot = b.walking ? 1 : 0; this.off = calm ? foot : clamp(this.off + (foot ? dt : -dt) / 0.4, 0, 1)
    this.go += clamp((Math.abs(b.v) > 0.05 ? 1 : 0) - this.go, -dt * 4, dt * 4); this.walked = (this.walked + Math.sign(b.v) * Math.max(0, b.odometer - this.ridden) + STRIDE) % STRIDE
    this.steer += (clamp(Math.atan((BASE * b.yaw) / Math.max(0.5, Math.abs(b.v))), -BARS, BARS) - this.steer) * ease(12)
    // Wheels turn by the distance covered, so they stand still when the game does.
    this.roll = angleDiff(this.roll + (Math.sign(b.v) * Math.max(0, b.odometer - this.ridden)) / BONES.wheel, 0); this.ridden = b.odometer
    // At a stop the bike tips towards the foot that is down.
    const lean = -b.lean * (calm ? 0.4 : 1) * (1 - this.beside) + 0.07 * this.down * (1 - this.beside)
    M.compose(P.set(b.p[0], z, -b.p[1]), Q.setFromEuler(E.set(lean, b.heading, Math.atan(b.grade), 'YZX')), ONE)
    this.one.begin()
    this.one.add(M, { crank: b.crank, roll: this.roll, steer: this.steer, down: this.down, look: clamp(this.steer * 1.4 + b.yaw * 0.25, -0.6, 0.6), beside: this.beside, step: this.walked / STRIDE, go: this.go }, { ...YOU, motor }, firstPerson)
    this.one.end()
  }
}
