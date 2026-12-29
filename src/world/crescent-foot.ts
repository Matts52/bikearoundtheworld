// The foot of the Crescent Hotel in Baku, as a ground plan: src/render draws its four storeys and src/world/masonry.ts stops the rider at them. It is wider than the hotel's outline on the map (way 901738189), which has no foot.
// WHERE it stands is the map's (streets.landmarks 'crescent'). JUDGED BY EYE from photos on Wikimedia Commons of 2024-03-13 and the stamp of 2026: that it reaches some 9 m past the outline, and is drawn in where the crescent's points come down before it.
import type { Vec } from '../geo/coords.ts'

const OUT = 9, /** Where the points come down, metres from the middle, and how wide the dent for them is. */ POINT = 63, DENT = 13, STEPS = 28
/** In the hotel's own axes, x along its long side. `half` and `deep`: half the sizes of the outline; `less`: metres that this storey stands back. Anticlockwise. */
export function footPlan(half: number, deep: number, less = 0): Vec[] {
  const X = half + OUT - less, side = Array.from({ length: STEPS + 1 }, (_, i): Vec => { const x = -X * Math.cos((i / STEPS) * Math.PI), near = Math.exp(-(((Math.abs(x) - POINT) / DENT) ** 2)); return [x, (deep + OUT - less - near * (OUT + 0.6 - less)) * Math.sqrt(1 - (Math.abs(x) / X) ** 7)] })
  return [...side.map(([x, y]): Vec => [x, -y]), ...side.slice(1, -1).reverse()]
}
/** Its widest storey, in the world: the outline is a plain box, and its longest side says how it lies. */
export function footOf(pts: Vec[]): Vec[] {
  let long = 0, c = 1, s = 0
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > long) { long = L; c = (b[0] - a[0]) / L; s = (b[1] - a[1]) / L } })
  const xs = pts.map((p) => p[0] * c + p[1] * s), ys = pts.map((p) => p[1] * c - p[0] * s), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), x = (x0 + x1) / 2, y = (y0 + y1) / 2
  return footPlan((x1 - x0) / 2, (y1 - y0) / 2).map(([a, b]): Vec => [(x + a) * c - (y + b) * s, (x + a) * s + (y + b) * c])
}
