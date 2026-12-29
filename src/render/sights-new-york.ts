// Sights of New York with a shape of their own. Where they stand, their outlines and the heights of their roofs are the city's (streets.landmarks); five stand beyond the riding area and are seen from it.
// The shapes are our own simplified models, made after looking at photos on Wikimedia Commons (Washington Square Arch, City Hall 2016, the Statue of Liberty, the Empire State Building and the Savings Bank) and, for the rest, from what is generally known of them. No photo is stored or copied.
// INVENTED: sizes of windows and trims, and at which heights the towers step back, by eye. Spires are no roofs and not on record: their tips are published figures, 541 m for One World Trade Center, 443 m for the Empire State Building, 319 m for the Chrysler Building and 93 m for the torch of the Statue of Liberty.
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { ARCH, archOf } from '../world/bridge-arch.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { arch, boxOf, circle, curve, fronted, grown, Model, type P3, quarter, rect, scaled, type Skin, square } from './model.ts'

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

// ---------- FRQ-61: Civic Center, the Lower East Side and both banks. Each was modelled by eye from photos on Wikimedia Commons, looked at on 2026-12-28; their dates stand over each. INVENTED in all of them: the size and number of windows, columns and trims, and every height that is not said to come from a record.
type Ring = Vec[]
/** Columns before those walls of an outline that are asked for. */
export function columns(m: Model, ring: Ring, z0: number, z1: number, step: number, out: number, r: number, tint: string, keep: (a: Vec, b: Vec) => boolean, sides = 6) {
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], L = dist(a, b); if (L < step || !keep(a, b)) return; const n = Math.round(L / step), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (let k = 0; k < n; k++) { const s = ((k + 0.5) * L) / n; m.post(a[0] + u[0] * s + u[1] * out, a[1] + u[1] * s - u[0] * out, r, r * 0.86, z0, z1, tint, sides) } })
}
/** A flat shape on a front that looks along -y, given as [x, z]. */
export const sheet = (m: Model, y: number, shape: Vec[], tint: string, stuff: 'metal' | 'stone' | 'paint' | 'lamp' = 'metal') => { for (let i = 1; i < shape.length - 1; i++) { const [a, b, c] = [shape[0], shape[i], shape[i + 1]].map(([x, z]): P3 => [x, y, z]); m.quad(a, b, c, c, tint, stuff) } }

/** Pale granite on a U-shaped plan that opens to the west, columns round its foot, and a tower of round temples with Civic Fame in gold on top. Photos of 2007-05-09, 2017-08-21, 2019-08-23 and 2023-10-05.
 * The city's one height, 168 m, is somewhere on the tower. The tip of the statue is a published figure, 580 feet; the main roof, at 104 m, is judged from the photo of 2023. */
export function municipal(l: Landmark, city: City): Model {
  const { m } = fronted(l, city, 145), stone = '#c9c2b2', pale = '#d6d0c1', R = 104, F = 17, skin: Skin = { tint: stone, trim: pale, pitch: 2.75, tall: 3.95, win: [1.3, 2.3, 0.9], frame: 2 }, front = (a: Vec, b: Vec) => a[1] + b[1] < -14 || Math.abs(a[0] + b[0]) > 110
  m.round(m.ring, -1, F - 2.4, { ...skin, tint: '#b5ad9c', pitch: 5.5, tall: F - 1.4, win: [3, 9.5, 2], rise: 1.5, panes: 'steel' }); m.band(m.ring, F - 2.4, F, 1.5, pale); columns(m, m.ring, 0, F - 2.4, 5.5, 1, 0.85, pale, front)
  m.block(m.ring, F, R - 11, skin, '#97907f'); m.band(m.ring, R - 11.8, R - 11, 0.5, pale); m.round(m.ring, R - 11, R - 1.8, { ...skin, pitch: 4.1, tall: 9.2, win: [2.3, 6.8, 1], panes: 'steel' }); m.band(m.ring, R - 1.8, R, 1.5, pale)
  // The arch in the middle of the court, wide enough for a street that once ran through.
  const y = -10.7; m.plate('y', [[-9, -1], [9, -1], [9, 18.5], [-9, 18.5]], y - 2.4, y, pale, 'stone', [arch(0, 0, 7, 13)]); sheet(m, y - 1.95, arch(0, 0, 7.4, 13.2), '#50504c', 'stone'); m.box(-9.6, 9.6, y - 3, y, 18.5, 19.6, pale)
  // The tower.
  const Y = 3, at = (h: number) => square(h, 0, Y); m.block(at(13), R, R + 15, { ...skin, tall: 3.75 }, '#97907f'); m.band(at(13), R + 14, R + 15.4, 0.9, pale); const S = R + 15.4
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * 10.3, v = Y + b * 10.3; m.turned(x, v, [[2.5, S], [2.5, S + 2], [2, S + 2], [2, S + 9], [2.6, S + 9], [2.6, S + 10], [1.7, S + 11.5], [0.2, S + 16]], pale, 'stone', 8) }
  const temple = (r: number, z0: number, z1: number, n: number, thick: number) => { m.round(circle(0, Y, r, 12), z0, z1, { ...skin, pitch: 2.6, tall: z1 - z0, win: [1.2, (z1 - z0) * 0.55, 1.6], rise: 0.6 }); for (let i = 0; i < n; i++) { const t = (i / n) * 2 * Math.PI; m.post(Math.cos(t) * (r + 1.3), Y + Math.sin(t) * (r + 1.3), thick, thick * 0.86, z0, z1, pale, 6) } m.turned(0, Y, [[r + 2, z1], [r + 2, z1 + 1.3], [r * 0.7, z1 + 1.6]], pale, 'stone', 16) }
  temple(7.2, S, S + 15, 16, 0.55); m.turned(0, Y, [[6.4, S + 16], [6.4, S + 19.5], [4.6, S + 19.6]], pale, 'stone', 16); temple(3.5, S + 19.5, S + 30.5, 10, 0.4); m.turned(0, Y, [[3.6, S + 31.5], [3.4, S + 34], [2.6, S + 38], [1.6, S + 41.5], [1.2, S + 43], [1.6, S + 43.2], [1.5, S + 45]], pale, 'stone', 12)
  // Civic Fame: a robe, a head, and the crown she holds up in her left hand.
  const K = S + 45, gold = '#d1a545'; m.turned(0, Y, [[0.9, K], [1.15, K + 1.2], [0.85, K + 4], [1, K + 5.4], [0.35, K + 6], [0.5, K + 6.5], [0.45, K + 7.2], [0.05, K + 7.5]], gold, 'metal', 8); m.bar([0.7, Y, K + 5.3], [1.7, Y, K + 8.2], 0.24, gold, 'metal'); m.turned(1.75, Y, [[0.25, K + 8.1], [0.75, K + 9.6]], gold, 'metal', 6); m.bar([-0.8, Y, K + 5.2], [-1.4, Y, K + 3.4], 0.24, gold, 'metal')
  return m
}
/** A triumphal arch of pale granite with a curved arm of columns on either side. Photos of 2011-04-27, 2011-12-28 and 2017-03-13.
 * The city's one height, 21.6 m, is the arch's. The arms, 14 m, are judged from them and agree with the height on OpenStreetMap. */
export function bridgeArch(l: Landmark, city: City): Model {
  const plan = archOf(l.pts), m = new Model(l, city, plan.origin, plan.turn), stone = '#b9b2a1', pale = '#c6bfae', dark = '#9a9385', { half, deep, open, crown, arm, end, thick } = ARCH, H = 14, T = m.roof, B = -1.5
  const hole = Array.from({ length: 17 }, (_, i): Vec => { const t = Math.PI - (i / 16) * Math.PI; return [Math.cos(t) * open, crown - open + Math.sin(t) * open] })
  m.plate('y', [[-half, B], [-open, B], ...hole, [open, B], [half, B], [half, T - 3.4], [-half, T - 3.4]], 0, deep, stone)
  m.box(-half - 1.1, half + 1.1, -1.1, deep + 1.1, T - 3.4, T - 2.4, pale, 'stone', true); m.box(-half - 0.5, half + 0.5, -0.5, deep + 0.5, T - 4.2, T - 3.4, dark, 'stone', true); m.box(-half + 0.5, half - 0.5, 0.5, deep - 0.5, T - 2.4, T, pale)
  for (const s of [-1, 1]) {
    const o = s < 0 ? 0 : deep, face = (x0: number, x1: number, out: number, z0: number, z1: number, tint: string) => m.box(x0, x1, Math.min(o, o + s * out), Math.max(o, o + s * out), z0, z1, tint, 'stone', true)
    // The ring of long stones, the frieze over it, and on each pier an obelisk in relief with a group of figures at its foot.
    for (let i = 0; i < 16; i++) { const at = (k: number, r: number): P3 => [Math.cos((k / 16) * Math.PI) * r, o + s * 0.16, crown - open + Math.sin((k / 16) * Math.PI) * r], q = [at(i, open), at(i, open + (i % 2 ? 1.5 : 1.75)), at(i + 1, open + (i % 2 ? 1.5 : 1.75)), at(i + 1, open)]; if (s > 0) q.reverse(); m.quad(q[0], q[1], q[2], q[3], i % 2 ? pale : stone) }
    face(-0.7, 0.7, 0.7, crown - 0.3, crown + 1.9, pale); face(-6, 6, 0.22, T - 7.6, T - 4.9, dark)
    for (const x of [-8.8, 8.8]) { face(x - 2.1, x + 2.1, 0.5, B, 4.4, dark); face(x - 0.8, x + 0.8, 0.56, 0, 2.6, '#3f4a56'); m.loft(rect(x - 1.5, x + 1.5, Math.min(o, o + s * 0.4), Math.max(o, o + s * 0.4)), 4.4, rect(x - 0.7, x + 0.7, Math.min(o, o + s * 0.2), Math.max(o, o + s * 0.2)), 15, pale); m.turned(x, o + s * 0.6, [[1.7, 4.4], [1.5, 5.8], [0.9, 6.6], [0.7, 7.8], [0.1, 8.6]], dark, 'stone', 8) }
  }
  for (const { side, line, at } of plan.arms) {
    const across = (s: number, out: number): Vec => line.place(s, out).p, n = 10, strip = (o0: number, o1: number, z0: number, z1: number, tint: string) => {
      for (let i = 0; i < n; i++) { const a = (line.length * i) / n, b = (line.length * (i + 1)) / n, [p, q, r, t] = [across(a, o0), across(b, o0), across(b, o1), across(a, o1)]; m.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], tint); m.quad([...r, z0], [...t, z0], [...t, z1], [...r, z1], tint); m.quad([...p, z1], [...q, z1], [...r, z1], [...t, z1], tint); m.quad([...t, z0], [...r, z0], [...q, z0], [...p, z0], tint) }
    }
    strip(-thick / 2, thick / 2, H - 3.6, H - 1.9, stone); strip(-thick / 2 - 0.7, thick / 2 + 0.7, H - 1.9, H - 1.2, pale); strip(-thick / 2 + 0.2, thick / 2 - 0.2, H - 1.2, H, stone)
    // Round columns towards the square, square piers behind them.
    const inner = side > 0 ? 1 : -1; for (const { p, u } of at) { const w: Vec = [-u[1] * inner, u[0] * inner], put = (d: number): Vec => [p[0] + w[0] * d, p[1] + w[1] * d], [x, y] = put(0.8), q = put(-0.95), c: Ring = [[-0.6, -0.45], [0.6, -0.45], [0.6, 0.45], [-0.6, 0.45]].map(([a, b]): Vec => [q[0] + u[0] * a - u[1] * b, q[1] + u[1] * a + u[0] * b]); m.post(x, y, 0.82, 0.82, B, 0.9, stone, 8); m.post(x, y, 0.62, 0.52, 0.9, H - 4.2, pale, 10); m.post(x, y, 0.56, 0.85, H - 4.2, H - 3.6, pale, 8); m.loft(c, B, c, H - 3.6, stone) }
    const [a, b, c, d] = end, e = side > 0 ? rect(a, b, c, d) : rect(-b, -a, c, d), join = side > 0 ? rect(half, arm + 0.4, 4, deep) : rect(-arm - 0.4, -half, 4, deep)
    for (const r of [e, join]) { m.loft(r, B, r, H - 3.6, stone); m.band(grown(r, 0), H - 3.6, H - 1.9, 0.15, stone); m.band(r, H - 1.9, H - 1.2, 0.8, pale); m.block(r, H - 1.2, H + (r === e ? 1 : 0.3), { tint: stone }, pale) }
  }
  return m
}
/** Dumbo's tallest old factory, of pale concrete, with a square tower, a clock on each side of it and a dark roof like a cut pyramid. Photos of 2015-04-01, 2017-09-29 and 2025-06-18. The city's height is that of the tower; the main roof, at 58 m, is judged from them. */
export function clocktower(l: Landmark, city: City): Model {
  const { m, y0 } = fronted(l, city, 180), stone = '#c5bda9', pale = '#d2cbb8', R = 58, T = m.roof, skin: Skin = { tint: stone, stuff: 'concrete', trim: pale, pitch: 5, tall: 4.05, win: [3.7, 2.7, 0.75], panes: 'three', frame: 2 }
  m.round(m.ring, -1, 8.6, { ...skin, tall: 9.6, win: [3.7, 5.2, 2.6], rise: 0.9 }); m.band(m.ring, 8.4, 9.2, 0.4, pale, 'concrete'); m.round(m.ring, 9.2, R - 5.4, skin); m.band(m.ring, R - 5.8, R - 5.2, 0.35, pale, 'concrete'); m.round(m.ring, R - 5.2, R - 1.2, { ...skin, tall: 4, win: [3.7, 2.8, 0.5], rise: 0.8 }); m.band(m.ring, R - 1.2, R, 1.3, pale, 'concrete'); m.flat(m.ring, R - 0.1, '#8d877b')
  // It stands over the wall that looks at the water and the bridges.
  const h = 8.2, y = y0 + h - 0.3, x = 2, side = square(h, x, y), W = T - 9.6; m.round(side, R - 1.5, W, { ...skin, pitch: 5.4, tall: (W - R + 1.5) / 3, win: [2.6, 2.6, 0.9] }); m.band(side, W - 0.6, W, 0.6, pale, 'concrete')
  for (let q = 0; q < 4; q++) { const wall = h + 0.1, put = (r: number, tint: string, out: number, stuff: 'lamp' | 'metal') => { const n = 16, at = (k: number): P3 => { const u = Math.cos((k / n) * 2 * Math.PI) * r, z = W - 3.4 + Math.sin((k / n) * 2 * Math.PI) * r, w = wall + out; return ([[x + u, y - w, z], [x + w, y + u, z], [x - u, y + w, z], [x - w, y - u, z]] as P3[])[q] }; for (let i = 1; i < n - 1; i++) m.quad(at(0), at(i), at(i + 1), at(i + 1), tint, stuff) }; put(2.6, '#5b8a7c', 0, 'metal'); put(2.1, '#e9e4d2', 0.05, 'lamp') }
  m.loft(square(h + 0.5, x, y), W, square(3.4, x, y), T - 3.2, '#5a4238', 'shingles'); m.flat(square(3.4, x, y), T - 3.2, '#4b4a48'); for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([x + a * 2.9, y + b * 2.9, T - 3.3], [x + a * 2.9, y + b * 2.9, T - 0.7], 0.2, '#3a3a3a', 'iron'); m.box(x - 3.3, x + 3.3, y - 3.3, y + 3.3, T - 0.7, T, '#3a3a3a', 'iron', true)
  return m
}
/** Warehouses of dark brick along the water with rows of arched openings and iron shutters, and a glass storey set back on the roof. Photos of 2017-09-29, 2018-10-13 and 2023-03-07. */
export function empireStores(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, 87), brick = '#735548', iron = '#33383d', R = m.roof, fl = R / 4.4, skin: Skin = { tint: brick, stuff: 'brickOld', trim: '#5e382d', pitch: 4.1, tall: fl, win: [1.5, 2.6, 0.7], rise: 0.72, round: 'arch', panes: 'single', frame: 7 }
  m.round(m.ring, -1, fl, { ...skin, tall: fl + 1, win: [2, 3.2, 1] }); m.round(m.ring, fl, R, { ...skin, tall: (R - fl) / 4 }); m.band(m.ring, R - 0.5, R, 0.25, '#4c423c', 'metal'); m.flat(m.ring, R - 0.4, '#6d6a64')
  // Shutters folded back beside the openings of the two long walls.
  m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length], L = dist(a, b); if (L < 60) return; const n = Math.round(L / 4.1), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], step = (R - fl) / 4; for (let k = 0; k < n; k += 2) for (let f = 0; f < 4; f++) for (const s of [-1.3, 1.3]) { const at = (d: number, z: number): P3 => { const c = ((k + 0.5) * L) / n + s + d; return [a[0] + u[0] * c + u[1] * 0.12, a[1] + u[1] * c - u[0] * 0.12, z] }, z = fl + f * step + 0.7; m.quad(at(-0.38, z), at(0.38, z), at(0.38, z + 2.2), at(-0.38, z + 2.2), iron, 'iron') } })
  const g = rect(x0 + 16, x1 - 34, y0 + 14, y1 - 16); m.block(g, R - 0.4, R + 4.2, { tint: '#4b5257', stuff: 'metal', pitch: 2.4, tall: 4.6, win: [2.25, 4, 0.2], panes: 'single', frame: 7, fill: 'curtain' }, '#4a4d4e'); m.band(g, R + 3.9, R + 4.3, 0.7, '#3b3f41', 'metal')
  return m
}
/** The strokes of the capitals the old sign needs, each from one corner to another of a box one wide and one high. */
const STROKES: Record<string, [number, number, number, number][]> = {
  D: [[0, 0, 0, 1], [0, 1, 0.6, 1], [0.6, 1, 1, 0.7], [1, 0.7, 1, 0.3], [1, 0.3, 0.6, 0], [0.6, 0, 0, 0]], O: [[0, 0.2, 0, 0.8], [0, 0.8, 0.3, 1], [0.3, 1, 0.7, 1], [0.7, 1, 1, 0.8], [1, 0.8, 1, 0.2], [1, 0.2, 0.7, 0], [0.7, 0, 0.3, 0], [0.3, 0, 0, 0.2]], M: [[0, 0, 0, 1], [0, 1, 0.5, 0.4], [0.5, 0.4, 1, 1], [1, 1, 1, 0]], I: [[0.5, 0, 0.5, 1]], N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]],
  S: [[1, 0.85, 0.7, 1], [0.7, 1, 0.2, 1], [0.2, 1, 0, 0.75], [0, 0.75, 1, 0.3], [1, 0.3, 0.8, 0], [0.8, 0, 0.3, 0], [0.3, 0, 0, 0.15]], U: [[0, 1, 0, 0.2], [0, 0.2, 0.3, 0], [0.3, 0, 0.7, 0], [0.7, 0, 1, 0.2], [1, 0.2, 1, 1]], G: [[1, 0.85, 0.7, 1], [0.7, 1, 0.3, 1], [0.3, 1, 0, 0.7], [0, 0.7, 0, 0.3], [0, 0.3, 0.3, 0], [0.3, 0, 1, 0.1], [1, 0.1, 1, 0.45], [1, 0.45, 0.6, 0.45]], A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.2, 0.35, 0.8, 0.35]], R: [[0, 0, 0, 1], [0, 1, 0.8, 1], [0.8, 1, 1, 0.75], [1, 0.75, 0.8, 0.5], [0.8, 0.5, 0, 0.5], [0.5, 0.5, 1, 0]],
}
/** The refinery of 1884 as it stands since its rebuilding: a shell of brick with empty arched windows, a new house of glass inside it that rises to a round roof, the old chimney and the yellow sign. Photos of 2023-10-01, 2023-11-18 and 2026-06-17; none from before the rebuilding was used.
 * The city's 45.8 m fits the top of the brick. The vault, the lower south-east corner and the chimney are judged from the photo of 2023-10-01. */
export function domino(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, 161), brick = '#936a58', dark = '#75503f', R = m.roof, V = R + 21, low = R - 10, skin: Skin = { tint: brick, stuff: 'brickRed', trim: dark, pitch: 3.5, tall: R / 11, win: [1.35, 2.4, 0.9], rise: 0.6, round: 'arch', panes: 'single', frame: 7 }
  // The front looks at the river, so the south end is at the greater x. There the brick is lower on the side of the street.
  const cx = x1 - 17, cy = 1.5, high = m.ring.flatMap((p): Vec[] => (p[0] > cx && p[1] > cy ? [[x1 - 0.1, cy], [cx, cy], [cx, y1]] : [p])).filter((p, i, a) => i === 0 || dist(p, a[i - 1]) > 0.05)
  m.block(high, -1, R, skin, '#6f6a63'); m.block(rect(cx, x1, cy, y1), -1, low, skin, '#6f6a63'); m.band(high, R - 0.8, R + 0.1, 0.45, dark, 'brickRed'); m.band(rect(cx, x1, cy, y1), low - 0.8, low + 0.1, 0.45, dark, 'brickRed')
  for (let x = x0 + 0.6; x < x1 - 1; x += 10.6) m.box(x - 0.5, x + 0.5, y0 - 0.45, y0 + 0.4, -1, R - 0.8, brick, 'brickRed')
  // The house of glass: it stands a little inside the brick, over which its vault begins.
  const a0 = x0 + 3.4, a1 = x1 - 3.4, b0 = y0 + 4, b1 = y1 - 3.4, mid = (b0 + b1) / 2, half = (b1 - b0) / 2, S = V - 15, glass: Skin = { tint: '#8fb3b8', stuff: 'metal', trim: '#6c7f83', pitch: 2.9, tall: 3.6, mirror: true }, n = 14
  m.round(rect(a0, a1, b0, b1), low - 1, S, glass)
  const rib = (k: number): Vec => { const t = (k / n) * Math.PI; return [mid - Math.cos(t) * half, S + Math.sin(t) * (V - S)] }
  for (let k = 0; k < n; k++) { const [p, z] = rib(k), [q, w] = rib(k + 1); if (k < n / 2) m.face([a0, p, z], [a1, p, z], [a1, q, w], [a0, q, w], glass, S, undefined); else m.face([a1, q, w], [a0, q, w], [a0, p, z], [a1, p, z], glass, S); for (const [x, turned] of [[a0, true], [a1, false]] as const) { const c: P3 = [x, mid, S], u: P3 = [x, p, z], v: P3 = [x, q, w]; if (turned) m.quad(c, u, v, v, '#7fa3ab', 'metal'); else m.quad(c, v, u, u, '#7fa3ab', 'metal') } }
  for (let i = 0; i <= 8; i++) { const x = lerp(a0, a1, i / 8); for (let k = 0; k < n; k += 2) { const [p, z] = rib(k), [q, w] = rib(k + 2); m.bar([x, p, z], [x, q, w], 0.16, '#5d6d72', 'metal') } }
  // The chimney on its square foot of brick, against the river front.
  const px = lerp(x0, x1, 0.42), py = y0 + 1.4; m.box(px - 3.6, px + 3.6, py - 3.4, py + 3.6, -1, R + 5, brick, 'brickRed'); m.box(px - 3.9, px + 3.9, py - 3.7, py + 3.9, R + 5, R + 5.8, dark, 'brickRed', true); m.box(px - 2, px + 2, py - 3.5, py - 3.4, R - 1.5, R + 1.5, dark, 'brickRed'); m.turned(px, py, [[3, R + 5.8], [2.5, R + 31], [2.75, R + 31], [2.75, R + 32.6], [2.1, R + 32.6]], '#a0644a', 'brickRed', 14)
  // The sign. The words are on it in every photo; the letters are our own plain ones.
  const yellow = '#f0b52c', sy = y0 + 0.4, word = (text: string, x: number, z: number, w: number, h: number) => [...text].forEach((ch, i) => { for (const [a, b, c, d] of STROKES[ch]) m.bar([x + (i + a * 0.72) * w, sy, z + b * h], [x + (i + c * 0.72) * w, sy, z + d * h], 0.34, yellow, 'lamp') })
  word('DOMINO', px + 7.4, R + 6.8, 3.3, 5.2); word('SUGAR', px + 9, R + 1.6, 3.4, 3.8); for (let i = 0; i < 6; i++) m.bar([px + 8 + i * 3.6, sy + 0.5, R - 0.5], [px + 8 + i * 3.6, sy + 0.5, R + 6.8], 0.12, '#5b5148', 'iron')
  return m
}
/** A bank like a Roman temple with a great arched window in each front and a ribbed dome with a lantern, dark red since its cleaning. Photos of 2009, 2014-09-06 and 2026-08-12. The city's height is taken for the top of the lantern. */
export function savingsBankDome(l: Landmark, city: City): Model {
  const { m, x0, x1, y0 } = fronted(l, city, 64), stone = '#cbbfa8', pale = '#d8cdb8', red = '#7d4b41', T = m.roof, C = T - 18.4, A = C + 3.6
  m.round(m.ring, -1, C, { tint: stone, trim: pale, pitch: 6.4, tall: C + 1, win: [1.6, 4.2, 8.6], panes: 'one', frame: 3 }); m.band(m.ring, C - 2.4, C - 1.8, 0.35, pale); m.band(m.ring, C - 0.9, C, 1.1, pale); m.band(m.ring, 3.2, 3.8, 0.3, pale); m.block(grown(m.ring, -1.4), C, A, { tint: stone }, '#a49a87'); m.band(grown(m.ring, -1.4), A - 0.4, A + 0.1, 0.35, pale)
  // The older half, to the west, carries the dome. An arched window under columns in the middle of its front and of its side.
  const west = x0 + (x1 - x0) * 0.26, porch = (x: number, y: number, gable: boolean) => {
    m.plate('y', [[x - 6, -1], [x + 6, -1], [x + 6, C - 1], [x - 6, C - 1]], y - 0.9, y, pale, 'stone', [arch(x, 3, 6.6, C - 6.4)]); sheet(m, y - 0.25, arch(x, 3, 6.6, C - 6.4), '#46565c'); for (const s of [-5.2, -4, 4, 5.2]) m.post(x + s, y - 1.3, 0.48, 0.42, 3.8, C - 2.4, pale, 8); for (const s of [-4.6, 4.6]) m.box(x + s - 1.4, x + s + 1.4, y - 2, y - 0.8, -1, 3.8, stone); m.box(x - 6.3, x + 6.3, y - 2, y, C - 2.4, C, pale, 'stone', true)
    if (gable) m.plate('y', [[x - 6.6, C], [x + 6.6, C], [x, C + 3.4]], y - 2.1, y + 1, pale)
    for (const s of [-1.9, 0, 1.9]) m.box(x + s - 0.12, x + s + 0.12, y - 0.35, y - 0.25, 3, C - 5, '#6b4a35', 'wood'); m.box(x - 3.3, x + 3.3, y - 0.5, y - 0.25, 8.2, 9, pale)
  }
  const front = (x: number) => Math.min(...m.ring.map((p, i) => { const q = m.ring[(i + 1) % m.ring.length]; return Math.abs(p[1] - q[1]) < 0.6 && Math.min(p[0], q[0]) <= x && Math.max(p[0], q[0]) >= x ? Math.min(p[1], q[1]) : Infinity }), 1e9)
  porch(west, front(west), true); const east = x1 - (x1 - x0) * 0.26; porch(east, front(east), false)
  const X = west, Y = y0 + 14.4, r = 8.4
  m.turned(X, Y, [[r + 1.2, A - 0.2], [r + 1.2, A + 1]], stone, 'stone', 24); m.round(circle(X, Y, r + 0.3, 24), A + 1, A + 4.6, { tint: pale, pitch: 2.27, tall: 3.6, win: [1.3, 1.9, 0.9], rise: 0.9, panes: 'single', frame: 0 }); m.turned(X, Y, [[r + 0.9, A + 4.6], [r + 0.9, A + 5.2], [r, A + 5.2]], pale, 'stone', 24)
  const D = A + 5.2, dome: [number, number][] = [[r, D], [r * 0.95, D + 1.7], [r * 0.8, D + 3.4], [r * 0.56, D + 4.8], [1.7, D + 5.7]]; m.turned(X, Y, dome, red, 'metal', 24)
  for (let i = 0; i < 12; i++) { const t = (i / 12) * 2 * Math.PI; for (let k = 1; k < dome.length; k++) m.bar([X + Math.cos(t) * dome[k - 1][0], Y + Math.sin(t) * dome[k - 1][0], dome[k - 1][1]], [X + Math.cos(t) * dome[k][0], Y + Math.sin(t) * dome[k][0], dome[k][1]], 0.16, pale) }
  m.turned(X, Y, [[1.9, D + 5.6], [1.9, D + 6.3], [1.45, D + 6.3], [1.45, D + 8.4], [1.8, D + 8.4], [1.4, D + 9.2], [0.3, D + 9.8], [0.6, D + 10.2], [0.1, T + 1.6]], pale, 'stone', 10); return m
}
/** The front of 1887: a rose window under a gable, horseshoe arches over every door and window, and little towers like minarets. Photos of 2012-08-16, 2024-04-28 and 2025-10-16. The city's height, 21.3 m, fits its gable. */
export function eldridge(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, 158), tan = '#b99f7c', trim = '#a27f5e', pale = '#cdb796', glass = '#34465c', R = m.roof, E = R - 4, x = (x0 + x1) / 2, w = x1 - x0, G = 4.3
  m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length]; m.face([...a, -1], [...b, -1], [...b, E], [...a, E], a[1] + b[1] < 2 * y0 + 3 ? { tint: tan, stuff: 'brickTan' } : { tint: tan, stuff: 'brickTan', pitch: 5, tall: 6, win: [1.2, 3.6, 1.4], rise: 0.6 }) }); m.flat(m.ring, E, '#7b766c'); { const [f, b, t] = [y0 + 0.5, y1 - 0.3, R - 0.6], up: P3 = [x, f, t], far: P3 = [x, b, t]; m.quad([x - G, b, E], [x - G, f, E], up, far, '#6b665e', 'shingles'); m.quad([x + G, f, E], [x + G, b, E], far, up, '#6b665e', 'shingles'); m.quad([x + G, b, E], [x - G, b, E], far, far, tan, 'brickTan') }
  const F = y0 - 0.55; m.plate('y', [[x - G - 0.7, -1], [x + G + 0.7, -1], [x + G + 0.7, E + 0.4], [x, R + 0.4], [x - G - 0.7, E + 0.4]], F, y0 + 0.4, tan, 'brickTan')
  const horseshoe = (cx: number, z: number, r: number, h: number, y: number, tint = glass): void => { const n = 14, ring = Array.from({ length: n + 1 }, (_, i): Vec => { const t = -0.55 + (i / n) * (Math.PI + 1.1); return [cx + Math.cos(t) * r, z + h + Math.sin(t) * r] }); sheet(m, y - 0.06, [[cx, z + h], ...ring.map(([a, b]): Vec => [cx + (a - cx) * 1.32, z + h + (b - z - h) * 1.32])], pale, 'stone'); sheet(m, y - 0.1, [[cx - r * 0.78, z], [cx + r * 0.78, z], [cx + r * 0.78, z + h], [cx - r * 0.78, z + h]], tint); sheet(m, y - 0.12, [[cx, z + h], ...ring], tint) }
  // The rose: a stone ring, dark glass, twelve spokes and a wheel of small circles.
  const Z = 13.4, face = (r: number, y: number, tint: string, stuff: 'stone' | 'metal') => sheet(m, y, circle(x, Z, r, 24), tint, stuff); face(3.9, F - 0.08, pale, 'stone'); face(3.35, F - 0.11, trim, 'stone'); face(2.95, F - 0.14, glass, 'metal'); for (let i = 0; i < 12; i++) { const t = (i / 12) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); m.bar([x + c * 0.4, F - 0.18, Z + s * 0.4], [x + c * 1.9, F - 0.18, Z + s * 1.9], 0.06, pale, 'stone'); const u = Math.cos(t + 0.26) * 2.35, v = Math.sin(t + 0.26) * 2.35; sheet(m, F - 0.16, circle(x + u, Z + v, 0.56, 6), pale, 'stone'); sheet(m, F - 0.18, circle(x + u, Z + v, 0.42, 6), glass) }
  for (let i = -2; i <= 2; i++) horseshoe(x + i * 1.45, 7.2, 0.46, 1.5, F); for (const s of [-1.35, 1.35]) horseshoe(x + s, 0.6, 1, 2.8, F, '#4a2622')
  for (const s of [-1, 1]) { const c = x + s * (w / 2 - 1.75); horseshoe(c, 0.6, 1, 2.8, y0, '#4a2622'); for (const d of [-0.62, 0.62]) horseshoe(c + d, 7.2, 0.42, 1.5, y0); horseshoe(c, 11.8, 0.95, 2, y0) }
  for (const z of [5.9, 10.8]) { m.box(x0, x1, y0 - 0.25, y0, z, z + 0.35, trim, 'stone', true); m.box(x - G - 0.9, x + G + 0.9, F - 0.25, F, z, z + 0.35, trim, 'stone', true) } m.box(x0 - 0.1, x1 + 0.1, y0 - 0.5, y0 + 0.4, E - 0.7, E + 0.3, trim, 'stone', true)
  const finial = (a: number, y: number, z: number) => m.turned(a, y, [[0.5, z], [0.5, z + 0.7], [0.32, z + 0.7], [0.32, z + 1.8], [0.5, z + 1.8], [0.46, z + 2.3], [0.1, z + 2.9], [0.05, z + 3.4]], pale, 'stone', 8)
  for (const s of [-1, 1]) { finial(x + s * (w / 2 - 0.5), y0 + 0.3, E + 0.3); finial(x + s * (G + 0.6), F + 0.5, E + 0.4); m.bar([x + s * (G + 0.9), F - 0.1, E + 0.4], [x, F - 0.1, R + 0.5], 0.28, trim, 'stone') } finial(x, F + 0.5, R + 0.3)
  return m
}
/** Twelve storeys with a round corner towards the crossing, a clock over its door, and since 2020 the round temple on top again. Photos of 2012-08-16 (without the temple), 2024-08-16 and 2025-06-18. The city's 47.2 m is the roof. */
export function jarmulowsky(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, 68), stone = '#c3b49b', pale = '#d0c3ac', T = m.roof, r = 3.6, c: Vec = [x0 + r, y0 + r], plan: Ring = [...Array.from({ length: 9 }, (_, i): Vec => { const t = Math.PI + ((i / 8) * Math.PI) / 2; return [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r] }), [x1, y0], [x1, y1], [x0, y1]], skin: Skin = { tint: stone, stuff: 'brickPainted', trim: pale, pitch: 2.65, tall: 3.65, win: [1.35, 2.2, 0.75], frame: 7 }
  m.round(plan, -1, 7, { ...skin, stuff: 'stone', pitch: 5.4, tall: 8, win: [3, 4.6, 1.8], rise: 1.5, panes: 'steel' }); m.round(plan, 7, 12, { ...skin, stuff: 'stone', tall: 5, win: [1.35, 3.2, 1] }); m.band(plan, 11.8, 12.8, 0.8, pale); m.round(plan, 12.8, T - 9, skin); m.band(plan, T - 9.4, T - 8.6, 0.5, pale); m.round(plan, T - 8.6, T - 1.4, { ...skin, stuff: 'stone', win: [1.3, 2.4, 0.6] }); m.band(plan, T - 1.4, T, 1.5, pale); m.flat(plan, T - 0.1, '#8f897c')
  // The door: columns, a bowed cornice and the clock.
  const d: Vec = [-Math.SQRT1_2, -Math.SQRT1_2], u: Vec = [-d[1], d[0]], at = (a: number, o: number): Vec => [c[0] + d[0] * (r + o) + u[0] * a, c[1] + d[1] * (r + o) + u[1] * a]; for (const a of [-2.3, -1.7, 1.7, 2.3]) { const p = at(a, 0.15); m.post(p[0], p[1], 0.26, 0.24, 0, 5.6, pale, 8) }
  m.turned(c[0], c[1], [[r + 0.2, 5.6], [r + 0.2, 6.6], [r + 0.9, 6.6], [r + 0.9, 7.1], [r, 7.1]], pale, 'stone', 24); const N = 14, dialAt = (k: number, R: number): P3 => { const q = at(Math.cos((k / N) * 2 * Math.PI) * R, 0.35); return [q[0], q[1], 4.9 + Math.sin((k / N) * 2 * Math.PI) * R] }; for (let i = 1; i < N - 1; i++) m.quad(dialAt(0, 0.75), dialAt(i, 0.75), dialAt(i + 1, 0.75), dialAt(i + 1, 0.75), '#dfe6e2', 'lamp')
  // The temple.
  const e: Vec = [c[0] + 0.4, c[1] + 0.4]; m.turned(e[0], e[1], [[3.4, T], [3.4, T + 1.3], [2.9, T + 1.3]], stone, 'stone', 16); m.turned(e[0], e[1], [[1.7, T + 1.3], [1.7, T + 5.6]], '#8f8674', 'stone', 12); for (let i = 0; i < 10; i++) { const t = (i / 10) * 2 * Math.PI; m.post(e[0] + Math.cos(t) * 2.55, e[1] + Math.sin(t) * 2.55, 0.3, 0.26, T + 1.3, T + 5.6, pale, 6) }
  m.turned(e[0], e[1], [[3.2, T + 5.6], [3.2, T + 6.5], [2.7, T + 6.5], [2.4, T + 7.8], [1.4, T + 8.9], [0.4, T + 9.3], [0.1, T + 10.8]], pale, 'stone', 16); return m
}
/** White marble gone grey: a tower with tall paired windows on Broadway, a spire of open stone, a battlemented nave behind. Photos of 2014-01-23 and 2020-06-12. The record holds the church and its houses as one outline with one height, 32.6 m, which fits the top of the tower under the spire; the spire's tip, at 57 m, and the height of nave and houses are judged from them. */
export function graceChurch(l: Landmark, city: City): Model {
  const { m, y0 } = fronted(l, city, 168), stone = '#b7b0a1', pale = '#c7c1b3', T = m.roof, N = 17.5, gothic: Skin = { tint: stone, trim: pale, pitch: 5.4, tall: 10, win: [2.3, 6.4, 1.8], rise: 0.95, panes: 'steel', frame: 6 }
  // Its own axes: the front looks at Broadway, the nave runs away from it. The record's box puts the tower's middle here.
  const tip = m.ring.reduce((a, b) => (b[1] < a[1] - 0.05 ? b : a)), edge = m.ring.filter((p) => p[1] < y0 + 0.2), X = edge.length > 1 ? (Math.min(...edge.map((p) => p[0])) + Math.max(...edge.map((p) => p[0]))) / 2 : tip[0], h = 3.9, Y = y0 + h + 0.1
  m.block(m.ring, -1, 10.5, { ...gothic, tall: 11.5, win: [1.5, 5, 2.4] }, '#77756d'); m.band(m.ring, 9.9, 10.9, 0.25, pale)
  const nave = rect(X - 5.4, X + 5.4, Y, y0 + 49), cross = rect(X - 11, X + 11, y0 + 36, y0 + 45); for (const [r, along] of [[nave, false], [cross, true]] as const) { m.round(r, 10, N, { ...gothic, tall: 7.5, win: [2, 4.8, 1.4] }); m.band(r, N - 0.6, N, 0.3, pale); const [a, b] = [r[0], r[2]]; if (along) m.ridge(a[0], b[0], a[1], b[1], N, N + 4.4, '#5f6468', 'shingles'); else { const x = (a[0] + b[0]) / 2, z: P3 = [x, a[1], N + 5], w: P3 = [x, b[1], N + 5]; m.quad([a[0], b[1], N], [a[0], a[1], N], z, w, '#5f6468', 'shingles'); m.quad([b[0], a[1], N], [b[0], b[1], N], w, z, '#5f6468', 'shingles'); m.quad([a[0], a[1], N], [b[0], a[1], N], z, z, stone); m.quad([b[0], b[1], N], [a[0], b[1], N], w, w, stone) } }
  const spike = (x: number, y: number, z: number, r: number, t: number) => { m.box(x - r, x + r, y - r, y + r, z - 1.5, z + t * 0.35, pale); m.loft(square(r * 1.25, x, y), z + t * 0.35, square(0.03, x, y), z + t, pale) }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) spike(X + s * 5.5, y0 + 10 + i * 5.4, N, 0.32, 3.4)
  // The tower: a deep door, a rose, and two tall windows on every side under the parapet.
  const side = square(h, X, Y), half = T * 0.52; m.round(side, -1, half, { tint: stone }); m.round(side, half, T - 2, { ...gothic, pitch: h, tall: T - 2 - half, win: [1.7, T - half - 5.6, 1.6], rise: 0.98 }); for (const z of [half * 0.62, half, T - 2]) m.band(side, z - 0.35, z + 0.25, 0.35, pale)
  m.round(side, T - 1.7, T, { tint: pale, pitch: 1.3, tall: 1.7, win: [0.5, 1.1, 0.3], fill: 'shutter' }); sheet(m, Y - h - 0.12, [[X - 1.7, -0.5], [X + 1.7, -0.5], [X + 1.7, 3.4], [X, 6.4], [X - 1.7, 3.4]], '#4b3a2e', 'paint'); m.plate('y', [[X - 2.7, -1], [X - 1.8, -1], [X - 1.8, 3.6], [X, 6.8], [X + 1.8, 3.6], [X + 1.8, -1], [X + 2.7, -1], [X + 2.7, 4.6], [X, 9.2], [X - 2.7, 4.6]], Y - h - 0.7, Y - h, pale); sheet(m, Y - h - 0.12, circle(X, 12.6, 1.6, 12), '#39434c')
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = X + a * h, y = Y + b * h; m.box(x - 0.75, x + 0.75, y - 0.75, y + 0.75, -1, T - 5, stone); spike(x, y, T - 3.5, 0.6, 8) }
  const S = 57, eight = (r: number) => circle(X, Y, r, 8); m.round(eight(3.1), T - 1, T + 4.5, { ...gothic, pitch: 2.4, tall: 5.5, win: [1, 3.6, 1] }); m.round(eight(3), T + 4.5, S - 2, { tint: pale, pitch: 1.2, tall: 1.5, win: [0.5, 0.8, 0.3], fill: 'shutter', share: 0.8 }, eight(0.22)); for (let i = 0; i < 8; i++) { const t = (i / 8) * 2 * Math.PI; m.bar([X + Math.cos(t) * 3, Y + Math.sin(t) * 3, T + 4.5], [X, Y, S - 2], 0.14, pale, 'stone') } m.turned(X, Y, [[0.2, S - 2], [0.55, S - 1.5], [0.05, S]], pale, 'stone', 6)
  return m
}
/** Brownstone with a porch of round arches to the south, rows of arches on the sides and a glazed attic. Photos of 2007-07, 2010-11-24, 2010-12-08 and 2013-04-29. */
export function cooper(l: Landmark, city: City): Model {
  const { m, y0, y1 } = fronted(l, city, 241), brown = '#8b7061', trim = '#9c8171', dark = '#6e574b', R = m.roof, E = R - 6.2, near = m.ring.filter((p) => p[1] < y0 + 3).map((p) => p[0]), x = (Math.min(...near) + Math.max(...near)) / 2, f = (E - 6.4) / 4, skin: Skin = { tint: brown, stuff: 'stone', trim, pitch: 3.5, tall: f, win: [1.7, f * 0.66, f * 0.18], frame: 2 }
  m.round(m.ring, -1, 6.4, { ...skin, pitch: 3.2, tall: 7.4, win: [2.2, 4.5, 1.6], rise: 1, panes: 'steel', frame: 2 }); m.band(m.ring, 6, 6.6, 0.4, trim); m.round(m.ring, 6.4, 6.4 + f, skin); m.round(m.ring, 6.4 + f, 6.4 + 3 * f, { ...skin, tall: 2 * f, win: [1.8, f * 1.6, f * 0.2], rise: 0.9, panes: 'tall' }); m.round(m.ring, 6.4 + 3 * f, E, { ...skin, rise: 0.5 }); m.band(m.ring, 6.4 + 3 * f - 0.3, 6.4 + 3 * f + 0.1, 0.35, trim); m.band(m.ring, E - 0.9, E, 0.9, trim)
  const inner = grown(m.ring, -1.6); m.flat(m.ring, E + 0.05, '#6d625b'); m.block(inner, E, R, { ...skin, tall: 3.1, win: [1.5, 1.7, 0.7] }, '#6d625b')
  // The porch: five arches on piers, and five more in the storeys over it.
  const w = 10.5, F = y0 - 0.5, bay = (w * 2) / 5, holes = (z: number, h: number) => Array.from({ length: 5 }, (_, i) => arch(x - w + (i + 0.5) * bay, z, bay - 1.1, h, 8)), front = Math.min(...m.ring.filter((p) => Math.abs(p[0] - x) < 16).map((p) => p[1])), back = Math.max(front, F + 1)
  m.plate('y', [[x - w - 0.8, 5.2], [x + w + 0.8, 5.2], [x + w + 0.8, E], [x - w - 0.8, E]], F - 1.6, F, brown, 'stone', [...holes(6, f * 1.55), ...holes(6.4 + 2 * f, f * 1.5)]); m.box(x - w - 0.8, x + w + 0.8, F - 1.6, back, -1, 5.2, dark); m.box(x - w - 0.8, x + w + 0.8, F, back, 5.2, E, dark); m.box(x - w - 1.2, x + w + 1.2, F - 2.2, F, 6.4 + 2 * f - 1, 6.4 + 2 * f - 0.3, trim, 'stone', true); m.box(x - w - 1.3, x + w + 1.3, F - 2.4, back, E - 0.6, E + 0.4, trim, 'stone', true)
  for (const h of [...holes(6.1, f * 1.5), ...holes(6.5 + 2 * f, f * 1.45)]) sheet(m, F - 0.05, h, '#3b3f42')
  m.turned(x + 8, lerp(y0, y1, 0.75), [[2, R - 0.1], [2, R + 3]], brown, 'stone', 12); return m
}
/** Sullivan's one building here: white terracotta in tall thin piers that end in arches under a great cornice. Photos of 1993-09 and 2023-06-01. The city's 49.1 m settles the height the request left open. */
export function condict(l: Landmark, city: City): Model {
  const { m, x0, x1, y0 } = fronted(l, city, 237), white = '#d3cab6', pale = '#ded6c4', T = m.roof, w = x1 - x0, bay = w / 5, F = 9.4, A = T - 6.6
  m.block(m.ring, -1, T - 0.6, { tint: '#8a5a48', stuff: 'brickOld', pitch: 6, tall: 3.9, win: [1.1, 1.9, 1], share: 0.5 }, '#7d786e'); const y = y0 - 0.06
  m.face([x0, y, -1], [x1, y, -1], [x1, y, 5.4], [x0, y, 5.4], { tint: white, trim: '#3a3733', pitch: bay, tall: 6.4, win: [bay - 0.9, 4.6, 1.2], panes: 'steel', fill: 'shop', frame: 1 }); m.face([x0, y, 5.4], [x1, y, 5.4], [x1, y, F], [x0, y, F], { tint: white, trim: pale, pitch: bay, tall: F - 5.4, win: [bay - 1.2, 2.5, 0.9], panes: 'three', frame: 1 })
  m.face([x0, y, F], [x1, y, F], [x1, y, A], [x0, y, A], { tint: white, trim: pale, pitch: bay / 2, tall: (A - F) / 9, win: [1.75, 2.35, 1.15], frame: 1 }); m.face([x0, y, A], [x1, y, A], [x1, y, T - 1], [x0, y, T - 1], { tint: white }); m.box(x0, x1, y - 0.35, y, 5.1, 5.6, pale, 'stone', true)
  for (let i = 0; i <= 10; i++) { const x = lerp(x0 + 0.45, x1 - 0.45, i / 10), main = i % 2 === 0; m.box(x - (main ? 0.42 : 0.16), x + (main ? 0.42 : 0.16), y - (main ? 0.4 : 0.26), y, F - 1, main ? A + 1.4 : A, pale) }
  for (let i = 0; i < 5; i++) { const x = x0 + (i + 0.5) * bay; sheet(m, y - 0.05, arch(x, A - 0.2, bay - 1.1, 3.6, 12), '#39424a'); for (const s of [-1, 1]) { sheet(m, y - 0.1, arch(x + s * (bay - 1.1) * 0.25, A - 0.2, 0.3, 2.2, 4), pale, 'stone') } m.box(x - 0.14, x + 0.14, y - 0.16, y, A - 0.2, A + 1.7, pale); for (let k = 0; k < 10; k++) { const p = (j: number, r: number): P3 => [x + Math.cos((j / 10) * Math.PI) * r, y - 0.2, A - 0.2 + 3.6 - (bay - 1.1) / 2 + Math.sin((j / 10) * Math.PI) * r], r = (bay - 1.1) / 2; m.quad(p(k + 1, r), p(k, r), p(k, r + 0.45), p(k + 1, r + 0.45), pale) } }
  m.box(x0 - 0.5, x1 + 0.5, y - 1.9, y + 1, T - 1.1, T, pale, 'stone', true); m.box(x0 - 0.2, x1 + 0.2, y - 0.9, y, T - 2, T - 1.1, white, 'stone', true); return m
}
/** A palace of pale limestone on a wedge of a block, with a porch of columns, corner pavilions, and a green dome on a ring of columns. Photos of 2010-06-01, 2022-05-29 and 2023-01-18. The city's one height, 54.9 m, is the lantern's; the roof, at 23 m, is judged from them. */
export function police(l: Landmark, city: City): Model {
  const { m, x0, x1 } = fronted(l, city, -31), stone = '#bdb4a2', pale = '#cbc3b2', green = '#6f9d8c', T = m.roof, R = 23, G = 7.2, skin: Skin = { tint: stone, trim: pale, pitch: 3.6, tall: 5.6, win: [1.5, 3.4, 1.2], frame: 7 }
  m.round(m.ring, -1, G, { ...skin, tall: G + 1, win: [1.9, 4.6, 1.9], rise: 0.95 }); m.band(m.ring, G - 0.5, G + 0.2, 0.4, pale); m.round(m.ring, G, R - 4, { ...skin, tall: (R - 4 - G) / 2 }); m.band(m.ring, R - 4.9, R - 4, 1.1, pale); const attic = grown(m.ring, -1); m.block(attic, R - 4, R, { ...skin, tall: 4, win: [1.3, 1.9, 1] }, '#8b867a'); m.band(attic, R - 0.5, R + 0.1, 0.4, pale)
  columns(m, m.ring, G, R - 4.9, 3.6, 0.15, 0.42, pale, (a, b) => dist(a, b) > 20, 6)
  // The middle of the front, on the line of the wall there.
  const wall = (x: number) => { let y = Infinity; m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length]; if (Math.min(a[0], b[0]) < x && Math.max(a[0], b[0]) > x) y = Math.min(y, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))) }); return y }, X = (x0 + x1) / 2, F = wall(X), deep = 2.6
  m.box(X - 9, X + 9, F - deep, F + 2, -1, G, stone); for (let i = 0; i < 6; i++) m.post(X - 7.8 + i * 3.12, F - deep + 0.9, 0.62, 0.54, G, R - 5.4, pale, 10); m.box(X - 9.3, X + 9.3, F - deep - 0.3, F + 2, R - 5.4, R - 4, pale, 'stone', true); m.plate('y', [[X - 9.6, R - 4], [X + 9.6, R - 4], [X, R + 0.4]], F - deep - 0.4, F + 2, pale); sheet(m, F - deep - 0.01, arch(X, 0, 2.6, 5), '#3b3632', 'paint')
  // Pavilions at the ends, each with a low green dome.
  for (const x of [x0 + 9, x1 - 9]) { const y = wall(x); m.box(x - 6.5, x + 6.5, y - 0.8, y + 9, -1, R - 4, stone); m.face([x - 6.5, y - 0.82, G], [x + 6.5, y - 0.82, G], [x + 6.5, y - 0.82, R - 5], [x - 6.5, y - 0.82, R - 5], { ...skin, tall: (R - 5 - G) / 2 }); for (const s of [-5.6, -2, 2, 5.6]) m.post(x + s, y - 1.2, 0.5, 0.44, G, R - 5, pale, 8); m.box(x - 7.2, x + 7.2, y - 2, y + 9, R - 5, R - 4, pale, 'stone', true); m.block(rect(x - 5.8, x + 5.8, y - 0.2, y + 8.4), R - 4, R + 1.6, { ...skin, tall: 5.6, win: [1.4, 2.6, 1.3], rise: 0.6 }, '#8b867a') }
  const Y = F + 9, D = T - 27.5; m.block(square(8.2, X, Y), R - 1, D, { ...skin, tall: 5 }, '#8b867a'); m.round(circle(X, Y, 5.4, 16), D, D + 10, { ...skin, pitch: 2.12, tall: 10, win: [1.1, 5, 2], rise: 0.6 }); for (let i = 0; i < 16; i++) { const t = ((i + 0.5) / 16) * 2 * Math.PI; m.post(X + Math.cos(t) * 6.6, Y + Math.sin(t) * 6.6, 0.42, 0.36, D, D + 10, pale, 6) }
  m.turned(X, Y, [[7.4, D + 10], [7.4, D + 11.4], [6.4, D + 11.4], [6.4, D + 13.4]], pale, 'stone', 24); for (let q = 0; q < 4; q++) { const t = (q / 4) * 2 * Math.PI + Math.PI / 4, c = Math.cos(t), s = Math.sin(t), p = (k: number, r: number): P3 => { const a = Math.cos((k / 12) * 2 * Math.PI) * r; return [X + c * 7 - s * a, Y + s * 7 + c * a, D + 13 + Math.sin((k / 12) * 2 * Math.PI) * r] }; m.bar([X + c * 5.4, Y + s * 5.4, D + 13], [X + c * 6.9, Y + s * 6.9, D + 13], 1.3, pale, 'stone'); for (let i = 1; i < 11; i++) m.quad(p(0, 1.1), p(i, 1.1), p(i + 1, 1.1), p(i + 1, 1.1), '#e9e4d2', 'lamp') }
  m.turned(X, Y, [[6.3, D + 13.4], [5.9, D + 16], [4.7, D + 18.4], [2.9, D + 20.2], [1.6, D + 20.8]], green, 'metal', 24); m.turned(X, Y, [[1.8, D + 20.8], [1.8, D + 21.4], [1.1, D + 21.4], [1.1, D + 24.4], [1.6, D + 24.4], [1.2, D + 25.2], [0.3, D + 26], [0.05, T + 1]], pale, 'stone', 10); return m
}
/** Glass and pale terracotta in four parts that lean in and end at different heights, and a mast. Photos of 2020-11-18, 2024-04-12, 2024-09-19 and 2025-01-17. The city's height, 427 m, is the published one of the tip; where the four parts end is judged from them, the highest at 397 m. */
export function vanderbilt(l: Landmark, city: City): Model {
  const { mid, turn, long, wide } = boxOf(l.pts), m = new Model(l, city, mid, turn), a = long / 2, b = wide / 2, T = Math.min(m.roof, 397), glass: Skin = { tint: '#a9bac0', stuff: 'metal', trim: '#c5c2b8', pitch: 1.6, tall: 4.6, win: [1.5, 3.3, 1.1], fill: 'curtain', panes: 'single', frame: 4 }
  m.block(m.ring, -1, 30, { ...glass, tall: 7.5, win: [1.5, 6.4, 0.6] }, '#7b868c')
  for (const [sx, sy, top, k] of [[-1, -1, T, 0.6], [1, -1, T - 32, 0.62], [1, 1, T - 58, 0.64], [-1, 1, T - 84, 0.66]] as const) { const at = (q: number): Ring => rect(Math.min(0, sx * a * q), Math.max(0, sx * a * q), Math.min(0, sy * b * q), Math.max(0, sy * b * q)); m.round(at(0.98), 30, top, glass, at(k)); m.flat(at(k), top, '#7b868c') }
  m.turned(-a * 0.2, -b * 0.2, [[1.6, T - 2], [1.2, T + 12], [0.15, 427]], '#cfd3d4', 'metal', 8); return m
}
/** The pencil: a square of white concrete with six great windows a side on every floor, open to the wind at five heights. Photos of 2018-01-18 and 2021-04-27. */
export function park432(l: Landmark, city: City): Model {
  const b = boxOf(l.pts), one = new Model(l, city, b.mid, b.turn), m = new Model(l, city, one.at(19.1, -16.3), b.turn), T = m.roof, H = 14.3, step = (T + 1) / 7, white = '#d9d8d2', skin: Skin = { tint: white, stuff: 'concrete', trim: white, pitch: (H * 2) / 6, tall: 4.72, win: [3.05, 3.05, 0.85], panes: 'single', frame: 4 }
  // The outline is that of the whole plot. The tower fills its one square corner; the shops round it are low, 20 m by eye.
  m.block(m.ring, -1, 20, { ...skin, pitch: 8, tall: 7, win: [6, 5, 1] }, '#a8a8a4')
  for (let i = 0; i < 7; i++) { const z0 = -1 + i * step, z1 = z0 + step - (i < 6 ? 9.4 : 0); m.round(square(H), z0, z1, skin); if (i < 6) m.round(square(H), z1, z0 + step, { ...skin, tint: '#8e9191', trim: '#8e9191', share: 0 }); if (i < 6) for (let q = 0; q < 4; q++) for (let k = 0; k <= 6; k++) { const u = lerp(-H + 0.5, H - 0.5, k / 6), [x, y] = ([[u, -H], [H, u], [u, H], [-H, u]] as Vec[])[q]; m.box(x - 0.55, x + 0.55, y - 0.55, y + 0.55, z1, z0 + step, white, 'concrete') } }
  m.flat(square(H), T, '#a8a8a4'); return m
}
