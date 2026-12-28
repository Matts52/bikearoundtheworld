// The bicycle: a city bike with a low step, a chain guard, mudguards and a basket, or the same with a motor. No maker's bike and no maker's mark.
// x forward, y up, z to the right, metres. Every part is made once and drawn as instances.
import * as THREE from 'three/webgpu'
import { bar, blob, coat, join, type P3, sheet, type Stuff, tube, turned } from './finish.ts'

export const WHEEL = 0.34, CRANK = 0.17, PEDAL = 0.125
export const REAR: P3 = [-0.52, WHEEL, 0], FRONT: P3 = [0.56, WHEEL, 0], /** Where the cranks turn. */ HUB: P3 = [-0.07, 0.29, 0], HEAD: P3 = [0.352, 0.885, 0]
/** The steering axis: 69 degrees, as on a city bike. */
export const AXIS = new THREE.Vector3(-0.05, 0.13, 0).normalize()
/** The middle of the right grip. The bars sweep back a little. */
export const GRIP: P3 = [0.222, 1.085, 0.295]
export const DARK = '#141517', STEEL = '#c3c7cb', BLACK = '#0c0d0e'

/** A bent tube through points. */
const pipe = (pts: P3[], r: number, colour: string, stuff: Stuff, sides = 10, steps = pts.length * 5) => coat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), steps, r, sides), colour, stuff)
/** A box with soft edges. */
const slab = (half: P3, at: P3, colour: string, stuff: Stuff, lean = 0) => { const g = blob(half, [0, 0, 0], colour, stuff, 9, 20); if (lean) g.rotateZ(lean); return g.translate(...at) }
const hoop = (r: number, thick: number, colour: string, stuff: Stuff, sides: number, round: number) => turned(Array.from({ length: round + 1 }, (_, i) => { const a = (i / round) * Math.PI * 2; return [r + Math.cos(a) * thick, Math.sin(a) * thick] as [number, number] }), colour, stuff, sides)
/** A mudguard round part of a wheel, from one angle to another. */
const guard = ([x, y]: P3, from: number, to: number, half: number, colour: string, stuff: Stuff) => sheet([-1, -0.86, -0.5, 0, 0.5, 0.86, 1].map((k) => Array.from({ length: 27 }, (_, i): P3 => { const a = from + (i / 26) * (to - from), r = WHEEL + 0.032 - (Math.abs(k) > 0.9 ? 0.02 : k * k * 0.012); return [x + Math.cos(a) * r, y + Math.sin(a) * r, k * half] })), colour, stuff)

const wheel = () => {
  const parts = [hoop(WHEEL - 0.0225, 0.0225, '#17181a', 'rubber', 48, 9), turned([[0.299, -0.014], [0.284, -0.013], [0.276, 0], [0.284, 0.013], [0.299, 0.014]], STEEL, 'metal', 48), bar([0, 0, -0.05], [0, 0, 0.05], 0.02, STEEL, 'metal', 12), turned([[0.03, -0.034], [0.075, -0.034], [0.08, -0.032], [0.08, -0.03], [0.03, -0.03]], '#8d9196', 'metal', 24)]
  // Pale lines on both sides of the tyre throw light back at night.
  for (const s of [1, -1]) parts.push(turned([[WHEEL - 0.033, s * 0.0205], [WHEEL - 0.027, s * 0.0226]], '#b9bcbc', 'lens', 48))
  for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, b = a + (k % 4 < 2 ? 0.55 : -0.55), z = k % 2 ? 0.026 : -0.026; parts.push(bar([Math.cos(b) * 0.022, Math.sin(b) * 0.022, z], [Math.cos(a) * 0.284, Math.sin(a) * 0.284, 0], 0.0013, '#d5d8da', 'metal', 4)) }
  return join(parts)
}
const SEAT: P3 = [-0.235, 0.8, 0]
/** Painted: the low main tube, the seat tube, the stays and the back mudguard. */
const frame = () => join([
  pipe([[0.378, 0.79, 0], [0.31, 0.69, 0], [0.17, 0.5, 0], [0.04, 0.365, 0], [HUB[0] - 0.02, HUB[1] + 0.03, 0]], 0.036, '#fff', 'paint', 16, 28),
  bar([HUB[0], HUB[1], 0], SEAT, 0.021, '#fff', 'paint', 14), pipe([[0.355, 0.84, 0], [0.24, 0.7, 0], [0.08, 0.565, 0], [-0.155, 0.555, 0]], 0.019, '#fff', 'paint', 12, 24),
  bar([0.341, 0.915, 0], [0.396, 0.765, 0], 0.027, '#fff', 'paint', 16), bar([HUB[0], HUB[1], -0.04], [HUB[0], HUB[1], 0.04], 0.032, '#fff', 'paint', 16),
  ...[1, -1].flatMap((w) => [pipe([[HUB[0] - 0.03, HUB[1] + 0.005, w * 0.03], [-0.25, 0.31, w * 0.052], [REAR[0], REAR[1], w * 0.066]], 0.0115, '#fff', 'paint', 8), pipe([[-0.2, 0.7, w * 0.018], [-0.3, 0.6, w * 0.045], [REAR[0], REAR[1], w * 0.066]], 0.009, '#fff', 'paint', 8), blob([0.024, 0.026, 0.006], [REAR[0], REAR[1], w * 0.066], '#fff', 'paint', 3, 10)]),
  guard(REAR, 0.18, 2.75, 0.04, '#fff', 'paint')])
/** What is bolted to the frame and has a colour of its own. */
const kit = () => join([
  bar(SEAT, [-0.262, 0.885, 0], 0.0145, STEEL, 'metal', 14), turned([[0.02, -0.014], [0.026, -0.012], [0.026, 0.012], [0.02, 0.014]], BLACK, 'metal', 14).rotateX(Math.PI / 2).rotateZ(0.32).translate(-0.235, 0.795, 0), bar([-0.24, 0.795, 0.02], [-0.21, 0.79, 0.055], 0.004, STEEL, 'metal', 6),
  // Saddle: broad behind, a nose in front, and springs.
  tube([[-0.415, 0.012, 0.05, -0.935], [-0.405, 0.03, 0.088, -0.932], [-0.35, 0.036, 0.1, -0.928], [-0.29, 0.032, 0.082, -0.924], [-0.225, 0.026, 0.04, -0.921], [-0.16, 0.022, 0.026, -0.919], [-0.13, 0.012, 0.016, -0.915]], '#17130f', 'plastic', 20, 2.5).rotateZ(-Math.PI / 2),
  ...[1, -1].flatMap((w) => [bar([-0.35, 0.895, w * 0.03], [-0.17, 0.898, w * 0.02], 0.0035, STEEL, 'metal', 6), bar([-0.37, 0.885, w * 0.055], [-0.37, 0.925, w * 0.055], 0.012, BLACK, 'metal', 10)]),
  // The chain runs in a closed case.
  slab([0.245, 0.052, 0.012], [(HUB[0] + REAR[0]) / 2, 0.317, 0.062], '#1b1d1f', 'plastic', -0.11), turned([[0.03, 0.06], [0.086, 0.062], [0.09, 0.058], [0.09, 0.048]], '#1b1d1f', 'plastic', 28).translate(HUB[0], HUB[1], 0),
  turned([[0.012, -0.06], [0.062, -0.052], [0.072, -0.04], [0.072, 0.034], [0.05, 0.05]], '#3a3d41', 'metal', 28).translate(REAR[0], REAR[1], 0),
  ...[1, -1].map((w) => bar([REAR[0], REAR[1], w * 0.066], [REAR[0] - 0.335, REAR[1] + 0.13, w * 0.036], 0.003, STEEL, 'metal', 6)),
  // Back lamp and reflector on the mudguard, stand by the left foot.
  slab([0.017, 0.036, 0.03], [REAR[0] - 0.352, REAR[1] + 0.19, 0], '#191a1c', 'plastic', 0.5), slab([0.009, 0.029, 0.024], [REAR[0] - 0.366, REAR[1] + 0.196, 0], '#ff2a1c', 'lamp', 0.5),
  pipe([[HUB[0] - 0.08, 0.27, -0.03], [HUB[0] - 0.18, 0.262, -0.07], [HUB[0] - 0.31, 0.26, -0.085]], 0.009, DARK, 'metal', 8),
  // A lock of cable round the seat tube.
  bar([-0.33, 0.56, 0], [-0.38, 0.6, 0], 0.006, DARK, 'plastic', 6)])
/** An electric bike has its battery in a slim case on the main tube. */
const battery = () => join([slab([0.17, 0.04, 0.036], [0, 0, 0], '#202225', 'plastic').rotateZ(0.8).translate(0.16, 0.585, 0), blob([0.007, 0.007, 0.002], [0.2, 0.62, 0.037], '#59d07c', 'lens', 2, 8)])

/** Side to side along the bars: where the tube is `z` from the middle. */
const BENT: P3[] = [[0.284, 1.062, 0], [0.287, 1.064, 0.06], [0.284, 1.074, 0.115], [0.262, 1.083, 0.18], [0.24, 1.0855, 0.235], [GRIP[0], GRIP[1], GRIP[2]], [0.201, 1.0845, 0.365]]
const side = (w: number) => (p: P3): P3 => [p[0], p[1], p[2] * w]
/** Everything that turns with the bars, but the wheel. */
const steering = () => {
  const parts: THREE.BufferGeometry[] = [
    pipe([...BENT.slice(1).reverse().map(side(-1)), ...BENT], 0.0112, STEEL, 'metal', 14, 64),
    // Column, and the console that holds the display.
    bar([0.345, 0.9, 0], [0.29, 1.045, 0], 0.0195, DARK, 'metal', 16), bar([0.336, 0.918, 0], [0.33, 0.934, 0], 0.029, DARK, 'metal', 18),
    slab([0.036, 0.021, 0.04], [0.287, 1.062, 0], DARK, 'plastic', 0.15), slab([0.043, 0.0125, 0.062], CONSOLE, BLACK, 'plastic', TILT),
    // Fork, crown, front mudguard.
    bar([0.405, 0.74, 0], [0.413, 0.722, 0], 0.03, DARK, 'paint', 14), slab([0.022, 0.02, 0.066], [0.417, 0.72, 0], DARK, 'paint', -0.36),
    ...[1, -1].map((w) => pipe([[0.417, 0.715, w * 0.056], [0.47, 0.57, w * 0.06], [FRONT[0], FRONT[1], w * 0.06]], 0.0135, DARK, 'paint', 10, 12)),
    guard(FRONT, 0.55, 2.7, 0.036, DARK, 'plastic'),
    // Front lamp under the basket.
    bar([0.43, 0.8, 0], [0.6, 0.765, 0], 0.008, DARK, 'metal', 8), blob([0.034, 0.03, 0.036], [0.6, 0.745, 0], BLACK, 'plastic', 3, 14), blob([0.008, 0.024, 0.029], [0.629, 0.745, 0], '#fbf7e8', 'lamp', 2.5, 12),
    // A brass bell by the left hand.
    turned([[0.0005, 0.021], [0.012, 0.019], [0.02, 0.011], [0.0235, 0], [0.0215, -0.001]], '#c08a35', 'metal', 20).rotateX(-Math.PI / 2).translate(0.268, 1.104, -0.152), bar([0.268, 1.084, -0.152], [0.268, 1.106, -0.152], 0.006, DARK, 'metal', 8), bar([0.25, 1.101, -0.15], [0.236, 1.107, -0.163], 0.003, STEEL, 'metal', 6),
  ]
  for (const w of [1, -1]) {
    const m = side(w), along = (z: number): P3 => { const k = Math.max(1, BENT.findIndex((p) => p[2] >= z)), a = BENT[k - 1], b = BENT[k], t = (z - a[2]) / (b[2] - a[2]); return m([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z]) }
    parts.push(bar(along(0.225), along(0.36), 0.0168, '#121212', 'rubber', 16), ...[0.232, 0.352].map((z) => bar(along(z), along(z + 0.009), 0.0188, '#1d1e20', 'rubber', 16)))
    for (let k = 0; k < 9; k++) parts.push(bar(along(0.249 + k * 0.011), along(0.253 + k * 0.011), 0.0176, '#0e0e0e', 'rubber', 16)) // ribs
    // Clamps, one with a gear ring, one with a button, and the brake lever in front of the grip.
    parts.push(bar(along(0.186), along(0.206), 0.018, DARK, 'metal', 14), bar(along(0.21), along(0.222), 0.0195, w > 0 ? '#26282b' : DARK, 'plastic', 16), blob([0.013, 0.011, 0.012], m([0.268, 1.079, 0.197]), DARK, 'metal', 3, 10),
      pipe([m([0.272, 1.079, 0.198]), m([0.298, 1.076, 0.215]), m([0.292, 1.073, 0.27]), m([0.268, 1.069, 0.345])], 0.0052, '#2a2c2f', 'metal', 8, 16), blob([0.006, 0.006, 0.006], m([0.267, 1.069, 0.347]), '#2a2c2f', 'metal', 2, 8))
    // Cables leave the levers forward, bow, and go in at the head of the frame.
    parts.push(pipe([m([0.278, 1.079, 0.186]), m([0.345, 1.09, 0.14]), m([0.4, 1.07, 0.085]), m([0.408, 1.0, 0.045]), m([0.385, 0.9, 0.024]), m([0.392, 0.8, 0.02])], 0.0028, '#0d0d0e', 'plastic', 6, 26), pipe([m([0.262, 1.084, 0.216]), m([0.35, 1.108, 0.17]), m([0.42, 1.075, 0.07]), m([0.418, 0.99, 0.02]), m([0.384, 0.88, 0.022])], 0.0023, '#1b1b1d', 'plastic', 6, 26))
  }
  // The basket: a deep tray of black mesh with a rim, on two struts.
  const x0 = 0.42, x1 = 0.69, y0 = 0.835, y1 = 1.0, zw = 0.185, zn = 0.15
  const ring = (y: number, grow: number, r: number) => { const t = (y - y0) / (y1 - y0), z = zn + (zw - zn) * t + grow, a = x0 - 0.012 * t - grow, b = x1 + 0.03 * t + grow, c = 0.03, pts: P3[] = [[a + c, y, -z], [b - c, y, -z], [b, y, -z + c], [b, y, z - c], [b - c, y, z], [a + c, y, z], [a, y, z - c], [a, y, -z + c]]; return pts.map((p, i) => bar(p, pts[(i + 1) % 8], r, DARK, 'metal', 6)) }
  parts.push(...ring(y1, 0, 0.0055), ...ring(y0, 0, 0.004), ...ring(y0 + 0.055, 0, 0.002), ...ring(y0 + 0.11, 0, 0.002))
  for (let k = 0; k <= 16; k++) { const t = k / 16, z = t * 2 - 1; for (const [xa, xb] of [[x0, x0 - 0.012], [x1, x1 + 0.03]]) parts.push(bar([xa, y0, z * zn], [xb, y1, z * zw], 0.0014, DARK, 'metal', 4)); parts.push(bar([x0, y0, z * zn], [x1, y0, z * zn], 0.0014, DARK, 'metal', 4)) }
  for (let k = 1; k < 13; k++) { const t = k / 13, x = x0 + (x1 - x0) * t, top = x0 - 0.012 + (x1 - x0 + 0.042) * t; for (const w of [1, -1]) parts.push(bar([x, y0, w * zn], [top, y1, w * zw], 0.0014, DARK, 'metal', 4)); parts.push(bar([x, y0, -zn], [x, y0, zn], 0.0014, DARK, 'metal', 4)) }
  // A board in the bottom, so that the road does not flicker through it, and the struts to the wheel.
  parts.push(slab([0.125, 0.004, 0.14], [(x0 + x1) / 2, y0 + 0.004, 0], '#191a1b', 'plastic'), bar([0.4, 0.86, 0], [0.45, y0, 0], 0.012, DARK, 'metal', 8))
  for (const w of [1, -1]) parts.push(bar([0.62, y0, w * 0.1], [FRONT[0], FRONT[1], w * 0.068], 0.0045, DARK, 'metal', 6))
  return join(parts)
}
/** Middle of the display, and how far it leans back towards the eyes. */
export const CONSOLE: P3 = [0.268, 1.094, 0], TILT = 0.42
/** Half the size of its glass, metres. */
export const GLASS: [number, number] = [0.034, 0.052]
const cranks = () => { const parts = [bar([0, 0, -0.07], [0, 0, 0.075], 0.014, STEEL, 'metal', 12)]; for (const w of [1, -1]) parts.push(bar([0, 0, w * 0.074], [0, w * CRANK, w * 0.082], 0.0125, '#9a9ea3', 'metal', 10, 0.0095), bar([0, 0, w * 0.066], [0, 0, w * 0.083], 0.02, '#9a9ea3', 'metal', 14)); return join(parts) }
const pedal = () => join([slab([0.048, 0.011, 0.042], [0, 0, 0], BLACK, 'plastic'), ...[1, -1].map((w) => slab([0.003, 0.006, 0.026], [w * 0.048, 0, 0], '#e08a1c', 'lens'))])
export const CYCLE = { frame, kit, battery, steering, wheel, cranks, pedal }
