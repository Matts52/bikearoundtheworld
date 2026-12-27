// The power a rider needs, and the speed a power gives. One formula for the ride and for route times, so they agree.
export interface Rider { mass: number; cda: number; crr: number; loss: number }
/** 75 kg rider, 13 kg city bike, sitting fairly upright. Assumed typical values. */
export const RIDER: Rider = { mass: 88, cda: 0.5, crr: 0.007, loss: 0.04 }
export const G = 9.81
const AIR = 1.2

/** Force against the rider, newtons, at speed v (m/s) on a grade (rise over run). */
export function drag(v: number, grade: number, r = RIDER): number {
  const slope = Math.atan(grade)
  return 0.5 * AIR * r.cda * v * Math.abs(v) + r.mass * G * (r.crr * Math.cos(slope) + Math.sin(slope))
}
/** Uphill people push harder without being asked; it is part of why hills tire. Times the power they hold on the flat. */
export const hillPush = (grade: number) => 1 + Math.min(0.55, Math.max(0, (grade - 0.02) * 6))
/** An electric bike's motor: 500 W, helping up to 20 mph, or 25 mph while the rider pushes. Assumed values for a city e-bike; US law allows up to 750 W, and 28 mph for the fastest class. Its extra weight is left out. */
export const MOTOR = { watts: 500, cruise: 9.2, push: 11.4 }
export const motorPower = (v: number, until: number) => MOTOR.watts * Math.min(1, Math.max(0, (until - v) / 0.8))
/** Steady speed for a power at the pedals. Capped at what a careful rider holds downhill in a city. */
export function steadySpeed(watts: number, grade: number, cap = 11, r = RIDER, motor = false): number {
  const power = (v: number) => watts * (1 - r.loss) + (motor ? motorPower(v, MOTOR.cruise) : 0)
  let lo = 0.3, hi = cap
  if (drag(hi, grade, r) * hi <= power(hi)) return cap
  for (let i = 0; i < 40; i++) { const v = (lo + hi) / 2; if (drag(v, grade, r) * v > power(v)) hi = v; else lo = v }
  return lo
}
