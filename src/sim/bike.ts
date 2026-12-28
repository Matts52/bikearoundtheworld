// The player's bike: power in, speed out, with hills, and the tricks. No rigid bodies: every trick balances itself.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp } from '../geo/polyline.ts'
import { drag, hillPush, MOTOR, motorPower, RIDER } from '../world/effort.ts'
import type { Ground } from '../world/ground.ts'

/** steer: 1 is full left, -1 full right. The rest is what is held down: standing on the pedals, hopping, the front wheel up (with the brake the back one), the back wheel locked, no hands. */
export interface Input { pedal: number; brake: number; steer: number; stand?: boolean; hop?: boolean; wheelie?: boolean; skid?: boolean; hands?: boolean }
export const REST: Input = { pedal: 0, brake: 0, steer: 0 }
/** What the body and the bike are doing, all 0 when riding along. `hop`: metres off the ground. `wheelie`: radians the front wheel is up, below 0 for the back one. `skid`: radians the bike lies across its way. `stand` and `hands`: 0 to 1. `steer`: radians the bars are turned. */
export interface Tricks { hop: number; wheelie: number; skid: number; stand: number; hands: number; steer: number }
export interface Bike {
  p: Vec; heading: number; v: number; yaw: number; lean: number; watts: number; crank: number; grade: number; odometer: number; climb: number
  /** Height of the wheels; on a bridge that is not the ground. NaN before the first step. */ z: number
  pose: Tricks
  /** Metres a second upwards while in the air, whether the hop is still held from the last one, and seconds the brake has been held at a stop. */
  rise: number; hopped: boolean; stopped: number
  /** Nobody gets off any more. Only until src/render/rider.ts stops asking. */ walking?: false
}

/** Watts of a steady rider, and how much more when standing on the pedals. */
export const WATTS = 175, STANDING = 2.1
/** The tightest bend at full steer. Slow, the bars set it: `radius` in metres, a sharp U-turn on a city bike. Faster, grip and nerve do: `grip` in m/s² sideways, a lean of 27 degrees, firm on dry road. Assumed values. */
export const TURN = { radius: 1.2, grip: 5 }
/** The fastest turn at speed v, radians a second. */
export const turnRate = (v: number, t = TURN) => Math.min(Math.max(v, 0.5) / t.radius, t.grip / Math.max(v, 1.2))
/** Between the wheels, and as far as the bars turn. */
const BASE = 1.05, BARS = 0.72
/** Metres a second: up at the start of a hop, which clears a high kerb, and backwards with the feet. */
const HOP = 3, BACK = 1.3
const G = 9.81

export const newBike = (p: Vec, heading: number, z = NaN): Bike => ({ p: [p[0], p[1]], heading, v: 0, yaw: 0, lean: 0, watts: 0, crank: 0, grade: 0, odometer: 0, climb: 0, z, pose: { hop: 0, wheelie: 0, skid: 0, stand: 0, hands: 0, steer: 0 }, rise: 0, hopped: false, stopped: 0 })

/** One step. `along`: the way of the street, to settle to when nobody steers, or null. */
export function stepBike(b: Bike, input: Input, dt: number, ground: Ground, along: number | null = null, motor = true) {
  if (Number.isNaN(b.z)) b.z = ground.height(b.p[0], b.p[1])
  b.grade = ground.grade(b.p[0], b.p[1], b.heading, 6, b.z)
  const air = b.pose.hop > 0 || b.rise > 0
  speed(b, input, dt, motor, air)
  tricks(b, input, dt, air)
  turn(b, input, dt, along, air)
  move(b, dt, ground)
  if (input.pedal > 0.05 && b.v > 0) b.crank += dt * clamp(b.v * 1.5, 2.5, 8.5)
}

function speed(b: Bike, input: Input, dt: number, motor: boolean, air: boolean) {
  const wanted = input.pedal * WATTS * (motor ? 1 : hillPush(b.grade)) * (input.stand ? STANDING : 1)
  b.watts += (wanted - b.watts) * Math.min(1, dt * 5)
  if (air) return
  // At walking pace the force from the pedals is limited by the rider's weight and gears, not by power.
  const drive = Math.min((b.watts * (1 - RIDER.loss) + (motor ? input.pedal * motorPower(b.v, input.stand ? MOTOR.push : MOTOR.cruise) : 0)) / Math.max(b.v, 0.6), 260)
  const mass = RIDER.mass + 2 /* wheels turning */, was = b.v, held = input.brake > 0.2
  // A locked back wheel stops a bike more slowly than both brakes.
  const slow = Math.max(input.brake * 5, input.skid && b.v > 0.5 ? 2.6 : 0)
  b.v += ((drive - drag(b.v, b.grade)) / mass - (b.v > 0 ? slow : 0)) * dt
  if (held && was >= 0 && b.v < 0) b.v = 0
  if (!held && input.pedal < 0.05 && was < 0.6 && b.v < 0.35) b.v = Math.max(0, was - dt * 1.5) // a foot goes down: the bike does not roll away
  if (input.pedal > 0.05 && was >= 0 && b.v < 0.8 && drive < drag(0.8, b.grade)) b.v = 0.8 // no hill is too steep to get up
  // Held on after stopping, the brake becomes a slow push backwards. A track stand stays where it is.
  b.stopped = input.brake > 0.5 && was <= 0.02 ? b.stopped + dt : 0
  if (b.stopped > 0.35 && !input.wheelie) b.v = Math.max(-BACK, Math.min(0, was) - dt * 2.5)
  else if (b.v < 0) b.v = Math.min(0, was + dt * 4)
}

function tricks(b: Bike, input: Input, dt: number, air: boolean) {
  const { pose } = b, ease = (now: number, to: number, rate: number) => { const next = now + (to - now) * (1 - Math.exp(-dt * rate)); return Math.abs(to) < 1e-9 && Math.abs(next) < 1e-4 ? 0 : next }
  if (input.hop && !b.hopped && !air) b.rise = HOP
  b.hopped = !!input.hop
  if (pose.hop > 0 || b.rise > 0) { pose.hop += b.rise * dt; b.rise -= G * dt; if (pose.hop <= 0) { pose.hop = 0; b.rise = 0 } }
  const still = Math.abs(b.v) < 0.6, back = !!input.wheelie && input.brake > 0.2
  // The front comes up quickly and is held by itself; how high goes by speed, so it never tips over. Standing still the same key balances.
  pose.wheelie = ease(pose.wheelie, input.wheelie && !still ? (back ? -0.42 * clamp(b.v / 4, 0, 1) : 0.62 * clamp(b.v / 3, 0.4, 1)) : 0, 6)
  pose.stand = ease(pose.stand, (input.stand && input.pedal > 0.05) || input.wheelie || air ? 1 : 0, 7)
  pose.hands = ease(pose.hands, input.hands && !input.wheelie && input.brake < 0.2 ? 1 : 0, 6)
  // The back wheel swings out against the turn, and what is left of the swing becomes the new way when it grips again.
  const slides = !!input.skid && b.v > 1.2 && !air, side = Math.abs(input.steer) > 0.1 ? Math.sign(input.steer) : Math.sign(pose.skid) || 1
  if (slides) pose.skid = ease(pose.skid, side * clamp(b.v / 5, 0.3, 1) * (0.25 + 0.55 * Math.abs(input.steer)), 5)
  else if (pose.skid) { const was = pose.skid; pose.skid = ease(was, 0, 7); if (!air) b.heading += (was - pose.skid) * 0.5 }
}

function turn(b: Bike, input: Input, dt: number, along: number | null, air: boolean) {
  const v = Math.abs(b.v), tightest = turnRate(v)
  let yaw = v < 0.02 ? 0 : clamp(input.steer, -1, 1) * tightest * (1 - 0.45 * b.pose.hands) * (input.skid ? 1.35 : 1)
  if (Math.abs(input.steer) < 0.05 && along !== null && b.v > 0.5 && !b.pose.skid) { // steering help: settle parallel to the street
    const off = angleDiff(along, b.heading)
    if (Math.abs(off) < 0.6) yaw = clamp(off * 1.6, -tightest, tightest)
  }
  // Quick at walking pace, calmer at speed. In the air there is nothing to steer against.
  b.yaw += (yaw - b.yaw) * Math.min(1, dt * (air ? 1 : clamp(11 - v * 0.45, 6, 11)))
  b.heading = angleDiff(b.heading + b.yaw * dt * (b.v < 0 ? -1 : 1), 0)
  const bars = v < 0.02 ? input.steer * 0.5 : clamp(Math.atan((BASE * b.yaw) / Math.max(0.5, v)), -BARS, BARS)
  b.pose.steer += (bars - b.pose.skid * 0.6 - b.pose.steer) * Math.min(1, dt * 12)
  b.lean += (Math.atan((Math.max(0, b.v) * b.yaw) / G) - b.lean) * Math.min(1, dt * 8)
}

function move(b: Bike, dt: number, ground: Ground) {
  const d = b.v * dt, z = ground.height(b.p[0], b.p[1], b.z)
  b.p[0] += Math.cos(b.heading) * d; b.p[1] += Math.sin(b.heading) * d
  b.odometer += Math.abs(d)
  b.z = ground.height(b.p[0], b.p[1], z)
  b.climb += Math.max(0, b.z - z)
}
/** Meets something solid whose face looks along n: slides along it, however hard it was met, and turns that way, so the bike never sticks. Without `turns` it only loses speed. Returns how fast it went in, m/s. */
export function glance(b: Bike, nx: number, ny: number, turns = true): number {
  const way = b.v < 0 ? b.heading + Math.PI : b.heading, into = -(Math.cos(way) * nx + Math.sin(way) * ny)
  if (into <= 0) return 0
  const fast = into * Math.abs(b.v), left = -ny * Math.cos(way) + nx * Math.sin(way), side = Math.abs(left) > 0.02 ? Math.sign(left) : 1, off = angleDiff(Math.atan2(nx * side, -ny * side), way)
  // Only what goes into it is lost. Head on, some of the way is kept, or there would be nothing to turn with.
  b.v = Math.sign(b.v) * Math.abs(b.v) * Math.max(0.25, 1 - into * into * 0.75)
  if (b.v >= 0 && turns) { b.heading = angleDiff(b.heading + clamp(off, -0.3, 0.3) * (0.15 + 0.5 * (1 - into)), 0); b.yaw *= 0.5 }
  return fast
}
