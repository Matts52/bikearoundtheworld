// The player's bike: power in, speed out, with hills. No rigid bodies.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp } from '../geo/polyline.ts'
import { drag, hillPush, MOTOR, motorPower, RIDER } from '../world/effort.ts'
import type { Ground } from '../world/ground.ts'

/** steer: 1 is full left, -1 full right. */
export interface Input { pedal: number; brake: number; steer: number; push: boolean; /** From the pilot: here it wants to be off the bike. */ walk?: boolean }
export const REST: Input = { pedal: 0, brake: 0, steer: 0, push: false }
export interface Bike { p: Vec; heading: number; v: number; yaw: number; lean: number; legs: number; watts: number; crank: number; grade: number; odometer: number; climb: number; /** Height of the wheels; on a bridge that is not the ground. NaN before the first step. */ z: number; /** On foot, pushing the bike. Missing means riding. */ walking?: boolean }
export type Surface = 'road' | 'off'

/** Power levels in watts, from relaxed to fit. `push` multiplies them while the legs last. */
export const EFFORT = { easy: 110, steady: 175, strong: 230 }
/** The tightest bend at full steer. Slow, the bars set it: `radius` in metres, a sharp U-turn on a city bike. Faster, grip and nerve do: `grip` in m/s² sideways, a lean of 27 degrees, firm on dry road. Assumed values. */
export const TURN = { radius: 1.2, grip: 5 }
/** The fastest turn at speed v, radians a second. */
export const turnRate = (v: number, t = TURN) => Math.min(Math.max(v, 0.5) / t.radius, t.grip / Math.max(v, 1.2))
/** As fast as someone pushes a bike, m/s: about 5 km/h on the flat. How much a hill slows it is assumed. */
export const ON_FOOT = 1.4
const PUSH = 2.1, LEGS = 14000 // joules above the steady level before the legs are empty

export const newBike = (p: Vec, heading: number, z = NaN): Bike => ({ p: [p[0], p[1]], heading, v: 0, yaw: 0, lean: 0, legs: 1, watts: 0, crank: 0, grade: 0, odometer: 0, climb: 0, z })

export function stepBike(b: Bike, input: Input, dt: number, ground: Ground, surface: Surface, base: number, along: number | null, motor = false) {
  if (b.walking) { onFoot(b, input, dt, ground); move(b, input, dt, ground, along); return }
  const wanted = input.pedal * base * (motor ? 1 : hillPush(b.grade)) * (input.push && b.legs > 0.02 ? PUSH : 1)
  b.watts += (wanted - b.watts) * Math.min(1, dt * 5)
  const extra = b.watts - base
  b.legs = clamp(b.legs - (extra > 0 ? extra / LEGS : (extra / LEGS) * 0.45) * dt, 0, 1)
  if (b.legs < 0.02) b.watts = Math.min(b.watts, base)

  if (Number.isNaN(b.z)) b.z = ground.height(b.p[0], b.p[1])
  b.grade = ground.grade(b.p[0], b.p[1], b.heading, 6, b.z)
  const max = surface === 'off' ? 1.8 : 30
  // At walking pace the force from the pedals is limited by the rider's weight and gears, not by power.
  const drive = Math.min((b.watts * (1 - RIDER.loss) + (motor ? input.pedal * motorPower(b.v, input.push && b.legs > 0.02 ? MOTOR.push : MOTOR.cruise) : 0)) / Math.max(b.v, 0.6), 260)
  let force = drive - drag(b.v, b.grade)
  const mass = RIDER.mass + 2 // wheels turning
  if (b.v > max) force -= mass * 4
  force -= input.brake * mass * 4.2 * (b.v > 0.05 ? 1 : 0)
  const before = b.v
  b.v += (force / mass) * dt
  if (input.brake > 0.2 && before >= 0 && b.v < 0) b.v = 0
  if (input.pedal < 0.05 && input.brake < 0.2 && before < 0.6 && b.v < 0.35) b.v = Math.max(0, before - dt * 1.5) // a foot goes down; the bike does not roll back
  if (input.pedal > 0.05 && b.v < 0.8 && drive < drag(0.8, b.grade)) b.v = 0.8 // too steep to ride: walk it
  if (input.brake > 0.5 && before <= 0.02) b.v = -0.7 // walk it backwards
  if (input.brake < 0.2 && b.v < 0) b.v = 0
  move(b, input, dt, ground, along)
  if (input.pedal > 0.05 && b.v > 0) b.crank += dt * clamp(b.v * 1.5, 2.5, 8.5)
}
/** Beside the bike: the pedals ask for a step, not for power, and the legs get their rest. */
function onFoot(b: Bike, input: Input, dt: number, ground: Ground) {
  b.watts = 0; b.legs = clamp(b.legs + (0.45 * EFFORT.steady * dt) / LEGS, 0, 1)
  if (Number.isNaN(b.z)) b.z = ground.height(b.p[0], b.p[1])
  b.grade = ground.grade(b.p[0], b.p[1], b.heading, 6, b.z)
  const want = input.brake > 0.2 ? (input.brake > 0.5 && b.v <= 0.02 ? -0.7 : 0) : (ON_FOOT * clamp(input.pedal, 0, 1)) / (1 + 3 * Math.max(0, b.grade))
  b.v += clamp(want - b.v, -4 * dt, 2.5 * dt)
}
/** Turns and moves it at its speed, the same on foot. */
function move(b: Bike, input: Input, dt: number, ground: Ground, along: number | null) {
  const v = Math.max(0, b.v), tightest = turnRate(v)
  let yaw = clamp(input.steer, -1, 1) * tightest * (b.v === 0 ? 0 : 1)
  if (Math.abs(input.steer) < 0.05 && along !== null && v > 0.5) { // steering help: settle parallel to the street
    const off = angleDiff(along, b.heading)
    if (Math.abs(off) < 0.6) yaw = clamp(off * 1.6, -tightest, tightest)
  }
  b.yaw += (yaw - b.yaw) * Math.min(1, dt * 7)
  b.heading = angleDiff(b.heading + b.yaw * dt * (b.v < 0 ? -1 : 1), 0)
  const d = b.v * dt, z = ground.height(b.p[0], b.p[1], b.z)
  b.p[0] += Math.cos(b.heading) * d; b.p[1] += Math.sin(b.heading) * d
  b.odometer += Math.abs(d)
  b.z = ground.height(b.p[0], b.p[1], z)
  b.climb += Math.max(0, b.z - z)
  b.lean += (Math.atan((v * b.yaw) / 9.81) - b.lean) * Math.min(1, dt * 8)
}
