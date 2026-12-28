// Sights of New York with a shape of their own. Where they stand, their outlines and the heights of their roofs are the city's (streets.landmarks); five stand beyond the riding area and are seen from it.
// The shapes are our own simplified models, made after looking at photos on Wikimedia Commons (Washington Square Arch, City Hall 2016, the Statue of Liberty, the Empire State Building and the Savings Bank) and, for the rest, from what is generally known of them. No photo is stored or copied.
// INVENTED: sizes of windows and trims, and at which heights the towers step back, by eye. Spires are no roofs and not on record: their tips are published figures, 541 m for One World Trade Center, 443 m for the Empire State Building, 319 m for the Chrysler Building and 93 m for the torch of the Statue of Liberty.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { arch, boxOf, circle, curve, Model, type P3, quarter, rect, scaled, type Skin, square } from './model.ts'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Piers that run up a wall past all its floors, over a box's four sides. */
function piers(m: Model, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, step: number, wide: number, out: number, tint: string) {
  for (const [a, b, along] of [[x0, x1, true], [y0, y1, false]] as const) { const n = Math.round((b - a) / step); for (let i = 0; i <= n; i++) { const c = lerp(a, b, i / n); for (const s of [0, 1]) { const w = along ? (s ? y1 : y0) : s ? x1 : x0, o = s ? out : -out, lo = Math.min(w, w + o), hi = Math.max(w, w + o); const r = along ? rect(c - wide / 2, c + wide / 2, lo, hi) : rect(lo, hi, c - wide / 2, c + wide / 2); m.loft(r, z0, r, z1, tint); m.flat(r, z1, tint, 'stone') } } }
}
/** Cream terracotta with piers that run up without a break, a tower over Broadway, and roofs of green copper. */
export function woolworth(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -31)), cream = '#d8cdb3', green = '#6f9e8b', T = m.top
  // Its long side runs back from Broadway, which lies at +x.
  const front = Math.max(...m.ring.map((p) => p[0])), w = 13.2, x1 = front + 0.6, x0 = x1 - 2 * w, ys = m.ring.map((p) => p[1]), y = (Math.min(...ys) + Math.max(...ys)) / 2, X = (x0 + x1) / 2
  const skin: Skin = { tint: cream, trim: cream, pitch: 1.95, tall: 3.75, win: [1.15, 2.05, 0.95], frame: 6 }, side = (h: number) => square(h, X, y)
  m.round(m.ring, -1, 17, { ...skin, pitch: 3.9, tall: 8.5, win: [2.6, 6.2, 1.2], rise: 0.8 }); m.block(m.ring, 17, 112, skin, '#8d8779'); m.band(m.ring, 110.6, 112.4, 0.9, cream)
  m.block(side(w), 17, 164, skin, '#8d8779'); piers(m, x0, x1, y - w, y + w, 14, 166, 5.28, 0.8, 0.55, '#e3dac3'); m.band(side(w), 162.8, 164.6, 1, cream)
  const S = 11.2; m.block(side(S), 164, 192, skin, '#8d8779'); piers(m, X - S, X + S, y - S, y + S, 164, 194, 4.48, 0.7, 0.5, '#e3dac3'); m.band(side(S), 191, 192.6, 0.9, cream)
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const px = X + a * (w - 2), py = y + b * (w - 2); m.turned(px, py, [[2, 164], [2, 184], [2.4, 184], [2.4, 185], [0.1, 197]], cream, 'stone', 8) }
  m.round(circle(X, y, 10.4, 8), 192, 205, { ...skin, tall: 4.3 }); const roof: [number, number][] = [[10.9, 205], [8.4, 214], [5.6, 223], [3.4, 229]]; m.turned(X, y, roof, green, 'metal', 8)
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; for (let k = 1; k < roof.length; k++) m.bar([X + Math.cos(a) * roof[k - 1][0], y + Math.sin(a) * roof[k - 1][0], roof[k - 1][1]], [X + Math.cos(a) * roof[k][0], y + Math.sin(a) * roof[k][0], roof[k][1]], 0.4, '#c9b06a', 'metal') }
  m.turned(X, y, [[2.6, 229], [2.6, 233.5], [3, 233.5], [0.2, Math.max(241, T)]], green, 'metal', 8)
  return m
}
/** A foot of brick, and over it steel that hangs in folds like cloth, each floor a little different from the one below. */
export function spruce(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, turn), T = m.top, plan: { p: Vec; o: Vec; s: number }[] = []; let run = 0
  m.block(m.ring, -1, 24, { tint: '#a8674a', stuff: 'brickTan', pitch: 3.4, tall: 4.6, win: [1.8, 2.4, 1] })
  m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.6)), o: Vec = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; for (let k = 0; k < n; k++) plan.push({ p: [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], o, s: run + (L * k) / n }); run += L })
  const fold = (z: number, inset: number): Vec[] => plan.map(({ p, o, s }) => { const w = Math.sin(s * 0.36 + Math.sin(z * 0.021 + s * 0.05) * 2.1) * 0.8 + Math.sin(s * 0.17 - z * 0.016) * 0.7; return [p[0] * inset + o[0] * (w - 0.9), p[1] * inset + o[1] * (w - 0.9)] })
  const steps = [[24, 100, 0.985], [100, 190, 0.94], [190, T, 0.87]] as const
  for (const [z0, z1, k] of steps) { const n = Math.round((z1 - z0) / 9.6); for (let i = 0; i < n; i++) { const a = lerp(z0, z1, i / n), b = lerp(z0, z1, (i + 1) / n); m.round(fold(a, k), a, b, { tint: '#c3c8ca', stuff: 'metal', trim: '#c3c8ca', pitch: 2.6, tall: 3.2, win: [1.5, 1.75, 0.8], panes: 'single', frame: 4 }, fold(b, k)) } m.flat(fold(z1, k), z1, '#8f9294') }
  return m
}
/** White marble: two piers, one round opening, a carved band and a plain attic. */
export function washingtonArch(l: Landmark, city: City): Model {
  const { mid, turn, long, wide } = boxOf(l.pts), m = new Model(l, city, mid, turn), white = '#b3ad9f', pale = '#bfbaac', T = m.top, x = long / 2 - 0.5, y = wide / 2 - 0.4, W = 9.1, H = 14.3
  m.plate('y', [[-x, -1], ...arch(0, -1, W, H + 1, 20).slice(2).reverse().flatMap((p, i, all): Vec[] => (i === 0 ? [[-W / 2, -1], p] : i === all.length - 1 ? [p, [W / 2, -1]] : [p])), [x, -1], [x, T - 4.6], [-x, T - 4.6]], -y, y, white, 'marble')
  const both = (f: (s: number) => void) => { f(-1); f(1) }, slab = (x0: number, x1: number, o: number, z0: number, z1: number, tint = pale) => both((s) => m.box(x0, x1, Math.min(s * y, s * (y + o)), Math.max(s * y, s * (y + o)), z0, z1, tint, 'marble', true))
  both((s) => { m.box(s < 0 ? -x - 0.35 : W / 2 + 0.2, s < 0 ? -W / 2 - 0.2 : x + 0.35, -y - 0.35, y + 0.35, -1, 2.6, white, 'marble'); m.box(s < 0 ? -x - 0.25 : W / 2 - 0.25, s < 0 ? -W / 2 + 0.25 : x + 0.25, -y - 0.25, y + 0.25, 8.9, 9.8, pale, 'marble', true) })
  // The ring of the arch, its keystone with the eagle, the round fields over the piers.
  for (const s of [-1, 1]) for (let i = 0; i < 20; i++) { const at = (k: number, r: number): P3 => [Math.cos((k / 20) * Math.PI) * r, s * (y + 0.18), H - W / 2 + Math.sin((k / 20) * Math.PI) * r], q = [at(i, W / 2), at(i, W / 2 + 0.95), at(i + 1, W / 2 + 0.95), at(i + 1, W / 2)]; if (s > 0) q.reverse(); m.quad(q[0], q[1], q[2], q[3], pale, 'marble') }
  slab(-0.75, 0.75, 0.7, H - 0.4, H + 1.9); for (const s of [-1, 1]) slab(s * 7 - 1.1, s * 7 + 1.1, 0.14, 10.8, 14, '#a59f91')
  const B = T - 4.6; m.box(-x - 0.3, x + 0.3, -y - 0.3, y + 0.3, B - 1.9, B - 0.5, pale, 'marble', true); m.box(-x - 0.9, x + 0.9, -y - 0.9, y + 0.9, B - 0.5, B + 0.4, pale, 'marble', true); m.box(-x, x, -y, y, B + 0.4, T - 0.8, white, 'marble'); slab(-x + 1.2, x - 1.2, 0.1, B + 1.3, T - 1.6, pale); m.box(-x - 0.45, x + 0.45, -y - 0.45, y + 0.45, T - 0.8, T, pale, 'marble', true)
  return m
}
/** A small palace of pale stone with two wings, a porch between them and a cupola with a clock. The record gives one height, that of the figure on top. */
export function cityHall(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -33)), stone = '#b5ae9e', pale = '#c4beb0', T = m.top, R = 14.6
  m.round(m.ring, -1, 7.4, { tint: stone, pitch: 3.3, tall: 8.4, win: [1.5, 3.8, 2.6], rise: 0.7, round: 'stone', trim: pale, frame: 0 }); m.round(m.ring, 7.4, R, { tint: stone, pitch: 3.3, tall: 7.2, win: [1.4, 3.5, 1.5], round: 'stone', trim: pale, frame: 0 })
  m.band(m.ring, 7, 7.6, 0.35, pale); m.band(m.ring, R - 1, R - 0.2, 0.6, pale); m.flat(m.ring, R - 0.3, '#9b978c'); m.round(m.ring, R - 0.2, R + 0.9, { tint: pale })
  const xs = m.ring.map((p) => p[0]), ys = m.ring.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = lerp(y0, y1, 0.55)
  m.box(-9, 9, y0 + 3, y0 + 9, -1, 1.2, pale); m.box(-8.5, 8.5, y0 + 5, y0 + 9, 7, 7.8, pale, 'stone', true); for (let i = 0; i < 8; i++) m.post(lerp(-8, 8, i / 7), y0 + 5.5, 0.36, 0.32, 1.2, 7, pale)
  m.block(rect(x - 10, x + 10, y - 7, y + 7), R - 1, R + 4.6, { tint: stone, pitch: 3.3, tall: 5.6, win: [1.3, 2.4, 1.6], frame: 0 }, '#9b978c'); m.band(rect(x - 10, x + 10, y - 7, y + 7), R + 4, R + 4.6, 0.4, pale)
  const Z = R + 4.6; m.box(x - 3.2, x + 3.2, y - 3.2, y + 3.2, Z, Z + 3.4, pale); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const p = (k: number): P3 => [x + Math.cos((k / 8) * Math.PI) * 1.15, y + s * 3.26, Z + 1.8 + Math.sin((k / 8) * Math.PI) * 1.15], c: P3 = [x, y + s * 3.26, Z + 1.8]; if (s < 0) m.quad(c, p(i), p(i + 1), p(i + 1), '#efe9d8', 'lamp'); else m.quad(c, p(i + 1), p(i), p(i), '#efe9d8', 'lamp') }
  m.turned(x, y, [[1.7, Z + 3.4], [1.7, Z + 7.6]], '#4b4a45', 'plaster', 8); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 2 * Math.PI; m.post(x + Math.cos(a) * 2.35, y + Math.sin(a) * 2.35, 0.28, 0.26, Z + 3.4, Z + 7.6, pale) }
  m.turned(x, y, [[2.9, Z + 7.6], [2.9, Z + 8.2], [2.5, Z + 8.2], [2.2, Z + 9.7], [1.3, Z + 11], [0.7, Z + 11.4], [0.7, Z + 12.4], [0.45, Z + 12.4], [0.5, Z + 14.4], [0.15, T]], pale, 'stone', 16)
  return m
}
/** Eight tall triangles of glass between a square and the same square turned by half a corner, and a mast. */
export function oneWtc(l: Landmark, city: City): Model {
  const { mid, turn, long, wide } = boxOf(l.pts), m = new Model(l, city, mid, turn), h = (long + wide) / 4, T = m.top - 10, B = 57, low = square(h), high: Vec[] = [[0, -h], [h, 0], [0, h], [-h, 0]], glass: Skin = { tint: '#8fa9b8', stuff: 'metal', trim: '#8fa9b8', pitch: 1.6, tall: 4.1, win: [1.56, 3.85, 0.1], fill: 'curtain', panes: 'single', frame: 4 }
  m.round(low, -1, B, { ...glass, tint: '#b4c2c8', pitch: 1.3, tall: 6, win: [0.9, 5.7, 0.1] })
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a: P3 = [...low[i], B], b: P3 = [...low[j], B], up: P3 = [...high[i], T], next: P3 = [...high[j], T]; m.face(a, b, up, up, glass); m.face(b, b, next, up, glass) }
  m.flat(high, T, '#7b868c'); m.loft(scaled(high, 0.985), T, scaled(high, 0.985), T + 10, '#a9b7be', 'metal')
  m.turned(0, 0, [[14, T + 6], [14, T + 8.5], [12.5, T + 8.5]], '#c9ced0', 'metal', 24); m.turned(0, 0, [[2.6, T], [2.2, T + 30], [1.5, T + 70], [0.8, 520], [0.25, 541]], '#d5d9da', 'metal', 8); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI; m.bar([Math.cos(a) * 13, Math.sin(a) * 13, T + 8], [0, 0, T + 48], 0.22, '#c9ced0', 'metal') }
  m.turned(0, 0, [[1.1, 536], [1.1, 541]], '#f2f4ff', 'lamp', 6)
  return m
}
/** Limestone in strips between dark windows, stepping back to a shaft, with a mooring mast for airships on top. */
export function empireState(l: Landmark, city: City): Model {
  const { mid, turn, long, wide } = boxOf(l.pts), m = new Model(l, city, mid, turn), stone = '#c3b9a7', a = long / 2, b = wide / 2, metal = '#b9bdbe', skin: Skin = { tint: stone, trim: '#5a5c5c', pitch: 2.45, tall: 3.72, win: [1.35, 3.1, 0.35], panes: 'one', frame: 4 }
  m.block(rect(-a, a, -b, b), -1, 24, { ...skin, pitch: 5, tall: 6, win: [3, 4.4, 0.8] })
  const step = (x: number, y: number, z0: number, z1: number) => m.block(rect(-x, x, -y, y), z0, z1, skin, '#8b857a')
  step(a * 0.72, b * 0.92, 24, 78); step(a * 0.62, b * 0.86, 78, 100); step(a * 0.55, b * 0.8, 100, 116)
  // The shaft has a shallow bay in each long side, so it is drawn as a wide core with two shoulders.
  step(28.5, 17.5, 116, 292); step(20, 20.5, 116, 306); step(24, 16.5, 292, 306); step(17.5, 16, 306, 320); m.block(rect(-13, 13, -12, 12), 320, 331, { ...skin, trim: metal })
  for (const y of [-20.9, 20.9]) for (const x of [-20, -7, 7, 20]) m.box(x - 0.9, x + 0.9, Math.min(y, y * 0.98), Math.max(y, y * 0.98), 116, 308, '#d0c7b6')
  m.turned(0, 0, [[6.2, 331], [5.6, 366]], '#8f989c', 'metal', 16); for (let i = 0; i < 4; i++) { const t = (i / 4) * 2 * Math.PI + Math.PI / 4, c = Math.cos(t), s = Math.sin(t); m.bar([c * 7.2, s * 7.2, 331], [c * 5.6, s * 5.6, 364], 1.1, metal, 'metal') }
  m.turned(0, 0, [[6.4, 366], [6.4, 370], [5.4, 370], [5.2, 374], [3.4, 378], [2, 381]], metal, 'metal', 16); m.turned(0, 0, [[5.8, 362], [5.8, 365.5]], '#f0ead8', 'lamp', 16); m.turned(0, 0, [[1.5, 381], [1.3, 405], [0.7, 406], [0.5, 430], [0.12, 443]], '#9da2a3', 'metal', 8)
  return m
}
/** White brick with dark strips of windows, and a crown of steel arches one over the other, each with a row of three-cornered windows. */
export function chrysler(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, turn), brick = '#cbc8bf', steel = '#c4cacc', skin: Skin = { tint: brick, stuff: 'brickPainted', trim: '#55585a', pitch: 2.35, tall: 3.65, win: [1.25, 2.6, 0.6], frame: 4 }, W = 16.4
  const xs = m.ring.map((p) => p[0]), ys = m.ring.map((p) => p[1]), a = Math.max(...xs.map(Math.abs)), b = Math.max(...ys.map(Math.abs)), step = (x: number, y: number, z0: number, z1: number) => m.block(rect(-x, x, -y, y), z0, z1, skin, '#8b867c')
  m.block(m.ring, -1, 58, skin, '#8b867c'); step(a * 0.8, b * 0.86, 58, 74); step(a * 0.64, b * 0.8, 74, 96); step(W + 3, W + 1.5, 96, 112); step(W, W, 112, 232); m.band(square(W), 219, 222, 0.5, '#8d9092', 'metal')
  for (const x of [-W, W]) for (const y of [-W, W]) m.box(x - 1.6, x + 1.6, y - 1.6, y + 1.6, 218, 224, steel, 'metal', true)
  // Seven crossed vaults, each narrower and set higher than the last.
  const V = 7, at = (k: number) => ({ w: [15.6, 13.6, 11.5, 9.4, 7.3, 5.3, 3.5][k], z: [232, 240.5, 248.4, 255.6, 262, 267.6, 272.4][k], h: [17, 16.4, 15.4, 14.2, 12.8, 11.4, 10.2][k] })
  for (let k = 0; k < V; k++) {
    const { w, z, h } = at(k), hood: Vec[] = [[-w, z], [w, z], ...Array.from({ length: 13 }, (_, i): Vec => { const t = (i / 12) * Math.PI; return [Math.cos(t) * w, z + Math.sin(t) ** 0.85 * h] })]; for (const d of ['x', 'y'] as const) m.plate(d, hood, -w - 0.25, w + 0.25, k % 2 ? '#b8bfc2' : steel, 'metal')
    // The windows, lit after dark.
    for (let i = 1, n = k < 5 ? 8 : 5; i < n; i++) { const t = (i / n) * Math.PI, c = Math.cos(t), s = Math.sin(t) ** 0.85, p = (r: number, e: number): Vec => [c * w * r - s * e, z + s * h * r + c * e]; for (const d of ['x', 'y'] as const) for (const f of [-1, 1]) { const o = f * (w + 0.32), q = [p(0.8, 0.85), p(0.8, -0.85), p(0.96, 0)].map(([u, v]): P3 => (d === 'y' ? [u, o, v] : [o, u, v])); if ((d === 'y') === (f > 0)) q.reverse(); m.quad(q[0], q[1], q[2], q[2], '#d9c9a0', 'lamp') } }
  }
  m.turned(0, 0, [[3, 279], [2, 286], [1.1, 296], [0.5, 308], [0.08, 319]], steel, 'metal', 8)
  return m
}
/** The star of the old fort, the pedestal, and Liberty in green copper with her torch, crown and tablet. */
export function liberty(l: Landmark, city: City): Model {
  const mid = boxOf(l.pts).mid, m = new Model(l, city, mid, Math.PI / 6), stone = '#b9ab92', pale = '#c9bda5', green = '#76ab95', dark = '#5f937f', K = 47
  // She looks towards -y, which is south-east. The record's one height is somewhere on the pedestal.
  m.block(m.ring, -1, 9, { tint: '#9f9581', pitch: 6, tall: 10, win: [1, 1.6, 4] }, '#8f9a78'); m.block(square(16), 8, 19, { tint: stone, pitch: 5, tall: 11, win: [1.6, 3, 4] }, '#a89d88'); m.loft(square(10.6), 19, square(9.6), 25, stone); m.flat(square(9.9), 25, pale, 'stone')
  m.round(square(9.4), 25, 41, { tint: stone, pitch: 6, tall: 16, win: [3.2, 8.5, 4], frame: 1 }, square(7.8)); m.band(square(8), 40, 42.5, 1.1, pale); m.loft(square(7.2), 42.5, square(6.6), K, pale); m.flat(square(6.6), K, pale, 'stone')
  // The robe: rings that are wider than deep, with folds that run down.
  const wide = curve([[0, 5.6], [0.12, 5.1], [0.35, 4.6], [0.55, 4.5], [0.72, 4.6], [0.84, 4.1], [0.93, 2.2], [1, 1.15]]), deep = curve([[0, 5.2], [0.12, 4.6], [0.35, 3.9], [0.55, 3.6], [0.72, 3.3], [0.84, 2.7], [0.93, 1.8], [1, 1.15]]), S = 28.5, ring = (t: number): Vec[] => Array.from({ length: 28 }, (_, i): Vec => { const a = (i / 28) * 2 * Math.PI, f = 1 + (i % 2 ? 0.055 : -0.055) * Math.min(1, (1 - t) * 4); return [Math.cos(a) * wide(t) * f + Math.sin(t * 3) * 0.25, Math.sin(a) * deep(t) * f] })
  for (let i = 0; i < 18; i++) m.loft(ring(i / 18), K + (S * i) / 18, ring((i + 1) / 18), K + (S * (i + 1)) / 18, green, 'paint')
  // Folds of the cloak that fall across from the left shoulder.
  for (let i = 0; i < 5; i++) m.bar([4.2 - i * 0.2, -1.6, K + 23 - i * 2], [-4.3, -2.9 - i * 0.12, K + 14 - i * 2.4], 0.4, dark)
  // Head, face, hair and crown.
  const N = K + S; m.turned(0, 0, [[1.1, N - 0.4], [1.25, N + 0.6], [1.95, N + 1.7], [2.1, N + 3], [1.9, N + 4.4], [1.1, N + 5.5], [0.1, N + 5.9]], green, 'paint', 14); m.box(-0.35, 0.35, -2.4, -1.8, N + 2.4, N + 3.4, green, 'paint'); m.turned(0, 0.1, [[2.25, N + 3.9], [2.5, N + 4.1], [2.4, N + 4.9], [1.9, N + 4.9]], dark, 'paint', 14)
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.06 + (i / 6) * 0.88), c = Math.cos(a), s = Math.sin(a); m.bar([c * 2.2, -0.5, N + 4 + s * 1.2], [c * 5, -0.9, N + 4.2 + s * 4.6], 0.17, green) }
  // Her right arm holds the torch up; the left holds the tablet.
  const arm: P3[] = [[-3.4, 0, K + 23.5], [-4.6, -0.2, K + 28.5], [-5, -0.4, K + 34], [-5.1, -0.5, K + 38.4]]; arm.slice(1).forEach((q, i) => m.bar(arm[i], q, 1.45 - i * 0.32, green))
  m.turned(-5.1, -0.5, [[0.5, K + 38], [0.7, K + 40.4], [1.9, K + 41.4], [1.9, K + 42.3], [0.8, K + 42.3]], dark, 'paint', 10); m.turned(-5.1, -0.5, [[0.8, K + 42.3], [1.25, K + 43.4], [0.7, K + 45], [0.05, 93]], '#e0b04a', 'lamp', 8)
  m.bar([3.6, -0.6, K + 23], [5.1, -1.6, K + 18.5], 1.2, green); m.bar([5.1, -1.6, K + 18.5], [3.8, -4, K + 18.8], 0.9, green); m.plate('x', [[-5, K + 16.6], [-1.6, K + 16.6], [-1.2, K + 23.2], [-4.6, K + 23.2]], 4.3, 5, dark, 'paint')
  return m
}
/** Brooklyn's old giant: a base with tall arches, a slab that steps back twice, clocks on four sides and a gilded dome. */
export function savingsBank(l: Landmark, city: City): Model {
  const { mid, turn, long, wide } = boxOf(l.pts), m = new Model(l, city, mid, turn), stone = '#c8b795', pale = '#d8caad', T = m.top, a = long / 2, b = wide / 2, skin: Skin = { tint: stone, trim: pale, pitch: 2.7, tall: 3.55, win: [1.25, 1.95, 0.85], frame: 1 }
  m.round(m.ring, -1, 20, { ...skin, pitch: 8.5, tall: 21, win: [4.8, 15, 3], rise: 2.4, panes: 'steel', round: 'stone' }); m.block(m.ring, 20, 84, skin, '#9a8f7a'); m.band(m.ring, 19.4, 20.4, 0.5, pale); m.band(m.ring, 82.8, 84.4, 0.6, pale)
  const s = Math.min(a, b) * 0.8, box = (h: number) => square(h); m.block(box(s), 84, 112, skin, '#9a8f7a'); m.band(box(s), 111, 112.4, 0.5, pale); m.block(box(s * 0.82), 112, 128, skin, '#9a8f7a'); m.band(box(s * 0.82), 127, 128.4, 0.5, pale)
  const c = s * 0.62; m.round(box(c), 128, 143, { tint: pale }); m.band(box(c), 142, 143.4, 0.6, stone); m.flat(box(c), 143, '#9a8f7a')
  for (let q = 0; q < 4; q++) for (let i = 0; i < 24; i++) { const p = (k: number, r: number): P3 => { const u = Math.cos((k / 12) * Math.PI) * r, z = 135.4 + Math.sin((k / 12) * Math.PI) * r, o = c + 0.12; return [[u, -o, z], [o, u, z], [-u, o, z], [-o, -u, z]][q] as P3 }; m.quad(p(0, 0), p(i, 4), p(i + 1, 4), p(i + 1, 4), '#e9d9b8', 'lamp') }
  for (const x of [-1, 1]) for (const y of [-1, 1]) m.turned(x * s * 0.7, y * s * 0.7, [[1.6, 128], [1.6, 132], [0.1, 136]], pale, 'stone', 8)
  m.round(circle(0, 0, c * 0.86, 12), 143, 148.5, { tint: pale, pitch: 3, tall: 5.5, win: [1.3, 3.6, 0.9], rise: 0.6, frame: 1 }); m.turned(0, 0, [[c * 0.93, 148.5], [c * 0.88, 150.5], [c * 0.7, 153.2], [c * 0.4, 155.2], [1, 156], [1, T], [0.15, T + 3]], '#b58f45', 'metal', 24)
  return m
}
