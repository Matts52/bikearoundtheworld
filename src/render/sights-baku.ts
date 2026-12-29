// Sights of Baku with a shape of their own, besides the Flame Towers (flames.ts) and the Maiden Tower (monuments.ts). Where they stand and their outlines are the map's (streets.landmarks).
// HEIGHTS: no survey of roofs exists for Baku. The map counts storeys for all but the Puppet Theatre, and the pack takes 3.3 m for each; for the Crescent Hotel it has metres; where that misses what the photos show, a model says so. The shapes above are judged by eye.
// The shapes are our own simplified models, made after looking at photos on Wikimedia Commons on 2026-12-28 and 29; their dates stand over each. No photo is stored, copied or traced. INVENTED in all: the size and number of windows, columns, spikes and trims.
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import type { City } from '../world/city.ts'
import { footPlan } from '../world/crescent-foot.ts'
import { outline } from '../world/fronts.ts'
import type { Landmark } from '../world/pack.ts'
import { arch, circle, fronted, grown, type Model, type P3, rect, type Skin, square } from './model.ts'
import { columns, sheet } from './sights-new-york.ts'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const LIME = '#c9b48f', PALE = '#d8c7a4', GOLD = '#c79a3c'
/** Little pointed stones along the edge of a roof. */
function spikes(m: Model, ring: Vec[], z: number, step: number, tall: number, tint: string, r = 0.28, keep: (a: Vec, b: Vec) => boolean = () => true) {
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], L = dist(a, b), n = keep(a, b) ? Math.round(L / step) : 0; for (let k = 0; k < n; k++) { const x = lerp(a[0], b[0], (k + 0.5) / n), y = lerp(a[1], b[1], (k + 0.5) / n); m.loft(circle(x, y, r * 1.3, 3), z, circle(x, y, 0.02, 3), z + tall, tint) } })
}
/** A pointed arch, as [across, up]. */
const pointed = (x: number, z: number, w: number, h: number): Vec[] => { const e = h - w * 0.8; return [[x - w / 2, z], [x + w / 2, z], [x + w / 2, z + e], [x + w * 0.42, z + e + w * 0.36], [x + w * 0.24, z + e + w * 0.62], [x, z + h], [x - w * 0.24, z + e + w * 0.62], [x - w * 0.42, z + e + w * 0.36], [x - w / 2, z + e]] }

/** A palace of honey-coloured stone round a court that opens to the sea, a tower on each corner, arches over arches in all of them, and a fringe of spikes. Photos of 1971-10-10, 2008-03-01, 2024-03-13 and 2026-07-03.
 * The map's ten storeys put its roof at 33 m. The towers, some ten metres higher, are judged from them. */
export function governmentHouse(l: Landmark, city: City): Model {
  const { m } = fronted(l, city, -66), R = m.roof, B = 9, A = 18, T = R + 9.5, skin: Skin = { tint: LIME, trim: PALE, pitch: 3.3, tall: 3.55, win: [1.35, 2.1, 0.8], frame: 2 }
  m.round(m.ring, -1, B, { ...skin, tint: '#bba582', pitch: 5, tall: 5, win: [1.3, 1.7, 2] }); m.band(m.ring, B - 0.6, B, 0.6, PALE); m.round(m.ring, B, A, { ...skin, pitch: 4.2, tall: A - B, win: [2.9, 7.2, 0.5], rise: 1, round: 'arch', panes: 'steel' }); m.band(m.ring, A - 0.6, A, 0.45, PALE)
  m.round(m.ring, A, R - 2.2, skin); m.block(m.ring, R - 2.2, R, { ...skin, pitch: 4.6, tall: 2.2, win: [0.9, 0.9, 0.6], rise: 1 }, '#a3947a'); m.band(m.ring, R - 0.5, R + 0.3, 0.7, PALE); spikes(m, grown(m.ring, 0.3), R + 0.3, 4.8, 2.2, PALE, 0.34, (a, b) => dist(a, b) > 10)
  columns(m, m.ring, B, A - 0.6, 4.2, 0.5, 0.42, PALE, (a, b) => dist(a, b) > 25, 4)
  // Three tiers of arches with columns before them: open loggias in the photos, dark glass here.
  for (const x of [-41.9, 41.9]) for (const y of [-23.8, 24.4]) {
    const box = (h: number) => rect(x - h, x + h, y - h + 0.6, y + h - 0.6), t = box(10.7), z2 = A + 11, tier = (z0: number, z1: number) => { m.round(t, z0, z1, { ...skin, pitch: 21.4 / 3, tall: z1 - z0, win: [4.3, z1 - z0 - 2.4, 0.9], rise: 1, round: 'arch', panes: 'steel' }); if (z0 > B) columns(m, t, z0, z1 - 0.8, 21.4 / 4, 0.45, 0.45, PALE, (a, b) => Math.abs(a[0] + b[0]) > 90 || Math.abs(a[1] + b[1]) > 55, 4); m.band(t, z1 - 0.8, z1, 0.95, PALE) }
    m.round(t, -1, B, { ...skin, tint: '#bba582', pitch: 5, tall: 5, win: [1.3, 1.7, 2] }); m.band(t, B - 0.7, B, 0.7, PALE); tier(B, A); tier(A, z2); tier(z2, T - 3); m.round(t, T - 3, T, { ...skin, pitch: 3.6, tall: 3, win: [1.1, 1.3, 0.8] }); m.band(t, T - 0.7, T, 0.9, PALE); m.flat(t, T - 0.2, '#a3947a'); spikes(m, t, T, 5, 2, PALE, 0.32)
    for (const [a, b] of box(10)) { m.turned(a, b, [[1.05, T], [0.9, T + 3], [0.05, T + 7]], PALE, 'stone', 4) }
  }
  return m
}
/** A rolled-up carpet of patterned metal on a foot of dark glass: thick at the eastern end, where the roll is cut open behind glass, and thinner to the west. Photos of 2014-08-26, 2015-06-07, 2019-08-24, 2020-01-21 and 2024-02-10.
 * The map's four storeys, 13.2 m, fit the middle of the roll; its thick end, at 19 m, and its thin one, at 12 m, are judged from them. */
export function carpetMuseum(l: Landmark, city: City): Model {
  // Looks at the sea, so east is at the least x.
  const { m, x0, x1, y1 } = fronted(l, city, 80), dark = '#4a4c4d', silver = ['#c2c1bc', '#b2b1ab'], stripe = '#a98a3e', bronze = '#6d5a30', glass: Skin = { tint: dark, stuff: 'metal', trim: '#6b6f70', pitch: 2.3, tall: 3.6, win: [2.15, 3.2, 0.2], fill: 'curtain', panes: 'single', frame: 4 }
  const Y = y1 - 10.6, at = (x: number, a: number, more = 0): P3 => { const t = (x - x0) / (x1 - x0), rz = lerp(7.4, 4.4, t) + more, ry = lerp(10.4, 7.2, t) + more; return [x, Y + Math.cos(a) * ry, lerp(11.6, 7.6, t) + Math.sin(a) * rz] }
  m.block(m.ring, -1, 3.6, { ...glass, tint: '#66686a', stuff: 'concrete', pitch: 6, win: [3.8, 2.6, 1.1] }, '#7d7c77'); m.block(rect(x0 + 8, x1 - 9, Y - 6.6, Y + 6.6), 3.6, 7.6, { ...glass, tall: 4 }, dark)
  // The roll: panels one after the other, each with a gold star of eight points.
  const N = 26, K = 24, a0 = x0 + 5, step = (x1 - a0) / N, way = (k: number) => (k / K) * 2 * Math.PI
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) {
    const x = a0 + i * step, a = way(k), b = way(k + 1); if (i % 2 === 0) m.quad(at(x + 2 * step, a), at(x, a), at(x, b), at(x + 2 * step, b), silver[(i / 2 + (k >> 1)) % 2], 'metal')
    if (k % 2 || (k > 13 && k < 23)) continue
    // A star keeps its size where the roll is thinner, up to the edge of its panel.
    const r = Math.min(1.15, lerp(1.25, 0.85, i / N)), p = (u: number, v: number, out: number) => at(x + step / 2 + u * r, b + (v * r) / lerp(9, 5.9, i / N), out)
    m.quad(p(1, -1, 0.05), p(-1, -1, 0.05), p(-1, 1, 0.05), p(1, 1, 0.05), '#a5843c', 'metal'); m.quad(p(1.41, 0, 0.08), p(0, -1.41, 0.08), p(-1.41, 0, 0.08), p(0, 1.41, 0.08), GOLD, 'metal')
  }
  const cap = (x: number, less: number, out: 1 | -1, tint: string, stuff: 'metal' | 'lamp' = 'metal') => { for (let k = 1; k < K - 1; k++) { const [a, b, c] = [at(x, 0, less), at(x, way(k), less), at(x, way(k + 1), less)]; if (out > 0) m.quad(a, b, c, c, tint, stuff); else m.quad(a, c, b, b, tint, stuff) } }
  cap(x1, 0, 1, bronze)
  // The thick end: a collar of gold ribs that stands out from the roll, its inside, and the glass set back in it.
  for (let r = 0; r < 4; r++) for (let k = 0; k < K; k++) { const a = way(k), b = way(k + 1), x = x0 - 0.6 + r * 1.5, o = 0.45 + (r % 2 ? 0 : 0.22); m.quad(at(x + 1.5, a, o), at(x, a, o), at(x, b, o), at(x + 1.5, b, o), r % 2 ? bronze : stripe, 'metal') }
  for (let k = 0; k < K; k++) { const a = way(k), b = way(k + 1), x = x0 - 0.6; m.quad(at(x, a, -0.9), at(x, b, -0.9), at(x, b, 0.67), at(x, a, 0.67), stripe, 'metal'); m.quad(at(x, a, -0.9), at(x + 2.6, a, -0.9), at(x + 2.6, b, -0.9), at(x, b, -0.9), bronze, 'metal') }
  cap(x0 + 2, -0.9, -1, '#2f4a50'); for (const [a, b] of [[2.3, 0.7], [1.9, 1.25], [2.75, 0.2], [3.3, 5.9], [2, 5], [1.2, 4.4], [0.9, 5.6], [2.7, 3.9]]) m.bar([x0 + 1.85, ...at(x0 + 1.85, a, -1).slice(1)] as P3, [x0 + 1.85, ...at(x0 + 1.85, b, -1).slice(1)] as P3, 0.09, '#c9cdcb', 'metal')
  // The loose edge of the carpet: a ribbed shelf that leaves the roll under its thick end and runs west over the door, and the terrace on the side of the sea.
  const shelf = (path: [number, number][], y: number, back: number, ribs: number) => path.forEach(([x, z], i) => { const n = path[i + 1]; if (!n) return; const [u, w] = n, s = Math.sign(y - back), put = (a: P3, b: P3, c: P3, d: P3, tint: string) => (s > 0 ? m.quad(b, a, d, c, tint, 'metal') : m.quad(a, b, c, d, tint, 'metal')); put([x, y, z + ribs * 0.36], [u, y, w + ribs * 0.36], [u, back, w + ribs * 0.36], [x, back, z + ribs * 0.36], '#8f8a7c'); put([x, back, z], [u, back, w], [u, y, w], [x, y, z], dark); for (let r = 0; r < ribs; r++) put([x, y + s * (r % 2) * 0.12, z + r * 0.36], [u, y + s * (r % 2) * 0.12, w + r * 0.36], [u, y + s * (r % 2) * 0.12, w + r * 0.36 + 0.36], [x, y + s * (r % 2) * 0.12, z + r * 0.36 + 0.36], r % 2 ? stripe : bronze) })
  shelf([[x0, 3.6], [x0 + 12, 3.2], [x0 + 24, 3.9], [x0 + 36, 5.6], [x0 + 44, 6.6], [x0 + 54, 5]], y1 + 1.4, Y, 6); const north = Math.min(...m.ring.map((p) => p[1])); shelf([[x0, 2.4], [x0 + 20, 2], [x0 + 46, 2.6]], north - 0.5, Y - 4, 5)
  m.block(rect(x0 + 20, x0 + 52, Y - 14, Y - 6), 4, 7.8, { ...glass, tall: 3.8 }, '#8b8e8e'); m.band(rect(x0 + 20, x0 + 52, Y - 14, Y - 6), 7.5, 8, 0.8, '#9b9d9b', 'metal')
  return m
}
/** The heart of the Old City: a palace of yellow stone round an eight-sided hall, and beside it a mosque with a minaret, the family's tomb, the Divankhana in its court, and the pointed tomb of a scholar. Photos of 2012-07, 2017-05-06 and 2019-04-15.
 * Its parts are six buildings on a slope, each set on its own lowest ground. The palace's height is its four storeys; those of the rest are judged from the photos, as is the minaret's. */
export function shirvanshahs(l: Landmark, city: City): Model {
  const { m, x0 } = fronted(l, city, -90), stone = '#c4aa7c', pale = '#d0b98e', dark = '#8f7950', skin: Skin = { tint: stone, trim: pale, pitch: 5.6, tall: 5.4, win: [0.8, 1.3, 3], fill: 'shutter', frame: 3, share: 0.7 }
  const dome = (x: number, y: number, r: number, z: number, tall: number, n = 12) => m.turned(x, y, [[r, z - 0.3], [r * 0.95, z + tall * 0.34], [r * 0.76, z + tall * 0.66], [r * 0.42, z + tall * 0.9], [0.05, z + tall]], stone, 'stone', n)
  /** A tall gate: a slab with a deep pointed niche towards one side. */
  const gate = (x: number, y: number, side: 0 | 1 | 3, w: number, deep: number, z0: number, z1: number) => {
    const niche = pointed(0, z0 + 0.1, w * 0.52, (z1 - z0) * 0.78), s = side === 3 ? -1 : 1, across = side === 0 ? x : y, face = side === 0 ? y : x
    const shape: Vec[] = [[across - w / 2, z0 - 1], [across + w / 2, z0 - 1], [across + w / 2, z1], [across - w / 2, z1]], hole = niche.map(([a, b]): Vec => [across + a, b]), out = side === 0 ? -1 : s
    m.plate(side === 0 ? 'y' : 'x', shape, Math.min(face, face + out * deep), Math.max(face, face + out * deep), pale, 'stone', [hole])
    const q = (r: Vec[], d: number, tint: string) => { for (let i = 1; i < r.length - 1; i++) { const p = [r[0], r[i], r[i + 1]].map(([h, z]): P3 => (side === 0 ? [h, face + out * d, z] : [face + out * d, h, z])); if (side === 1) m.quad(p[0], p[1], p[2], p[2], tint); else if (side === 0) m.quad(p[0], p[1], p[2], p[2], tint); else m.quad(p[0], p[2], p[1], p[1], tint) } }
    q(hole, 0.06, dark); q(pointed(across, z0 + 0.1, w * 0.2, (z1 - z0) * 0.36), 0.1, '#4a3524')
  }
  const R = m.roof - 2.6, low = city.ground; m.block(m.ring, -1.5, R, skin, '#ab9873'); m.band(m.ring, R - 0.35, R + 0.1, 0.18, pale); m.round(circle(0.5, 0, 6.6, 8), R - 0.2, R + 1.8, { tint: stone }); dome(0.5, 0, 6.2, R + 1.8, 3.9, 16)
  // Its gate is on the west, where the ground is lowest.
  gate(x0 + 0.05, -7.2, 3, 7.6, 1.6, 0, m.roof + 0.6)
  for (const part of l.also ?? []) {
    const ring = outline(part.pts).map((p) => m.mine(p)), foot = Math.min(...part.pts.map((p) => low.height(...p))) - m.low, xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), x = (a + b) / 2, y = (c + d) / 2, wide = b - a, plain: Skin = { ...skin, tall: 6, share: 0.5 }
    // What stands on the slope is lifted until its uphill side shows as well.
    const up = Math.max(...part.pts.map((p) => low.height(...p))) - m.low - foot, lift = wide > 20 ? Math.max(0, up - 2.6) : wide > 11 && Math.abs(wide - (d - c)) < 1.2 ? Math.max(0, up - 0.4) : 0, z = (h: number) => foot + (h > 0 ? h + lift : h)
    if (wide > 20) { // The court of the Divankhana: walls of open arches on three sides.
      m.round(ring, z(-1), z(5.6), { ...skin, pitch: 3.1, tall: 6.6, win: [2.1, 4.3, 1.3], rise: 1.1, share: 1, panes: 'single' }); m.flat(ring, z(5.6), '#ab9873'); m.band(ring, z(5.2), z(5.8), 0.2, pale)
    } else if (wide > 11 && Math.abs(wide - (d - c)) < 1.2) { // The Divankhana itself.
      const e = circle(x, y, 5.6, 8), top = z(6.8); m.round(ring, z(-1), z(1), { tint: pale }); m.flat(ring, z(1), '#b8a47d'); m.round(circle(x, y, 3.8, 8), z(1), z(8), { tint: stone }); for (const [u, v] of e) m.post(u, v, 0.34, 0.3, z(1), z(4.6), pale, 6); m.round(e, z(4.6), top, { tint: pale }); m.band(e, top - 0.4, top, 0.25, pale); m.flat(e, z(4.6), dark, 'stone', -1); m.round(circle(x, y, 3.9, 8), top, top + 1.4, { tint: stone }); dome(x, y, 3.7, top + 1.4, 3); gate(x - 3.8, y, 3, 3.4, 1, z(1), top + 1.2)
    } else if (wide < 7) { // Seyid Yahya Bakuvi: eight sides under a tall stone tent.
      const e = grown(ring, -0.1); m.round(ring, z(-1), z(5), { ...skin, pitch: 9, tall: 6, win: [0.6, 1, 3.4], share: 0.4 }); m.band(ring, z(4.6), z(5), 0.2, pale); m.loft(e, z(5), e.map((): Vec => [x, y]), z(10.6), '#b59c72'); m.turned(x, y, [[0.18, z(10.3)], [0.3, z(10.8)], [0.02, z(11.3)]], pale, 'stone', 6)
    } else if (x < -45) { // The tomb of the family: a gate and a pointed dome over a plain block.
      m.block(ring, z(-1), z(6.4), plain, '#ab9873'); m.band(ring, z(6.1), z(6.5), 0.15, pale); m.round(circle(x, y, 4, 12), z(6.3), z(7.2), { tint: stone }); dome(x, y, 3.8, z(7.2), 4.4, 14); gate(x + 0.8, c + 0.05, 0, 5.2, 1, z(0), z(9))
    } else { // The mosque: a large dome, a small one, and the minaret.
      m.block(ring, z(-1), z(7), plain, '#ab9873'); m.band(ring, z(6.7), z(7.1), 0.15, pale); dome(x - 0.6, y - 0.5, 4.1, z(7), 3.8, 14); dome(x + 2.4, y + 4.6, 1.6, z(7), 1.6); minaret(m, a + 1.6, d - 1.6, 1.65, z(-0.5), z(17), stone, pale)
    }
  }
  return m
}
/** A round tower of stone, a balcony on brackets, a narrower drum and a ribbed cap. */
function minaret(m: Model, x: number, y: number, r: number, z0: number, z1: number, stone: string, pale: string, taper = 0.86, cap = stone, stuff: 'stone' | 'metal' = 'stone') {
  const q = r * taper, n = 10; m.turned(x, y, [[r, z0], [q, z1 - 1.6]], stone, 'stone', n); m.turned(x, y, [[q + 0.05, z1 - 1.8], [q * 1.2, z1 - 1], [q * 1.5, z1 - 0.2], [q * 1.5, z1 + 1], [q * 1.4, z1 + 1], [q * 1.4, z1 + 0.1], [q * 0.8, z1 + 0.1]], pale, 'stone', n)
  m.turned(x, y, [[q * 0.86, z1], [q * 0.84, z1 + 3], [q * 0.92, z1 + 3.2]], stone, 'stone', n); m.turned(x, y, [[q * 0.92, z1 + 3.2], [q * 0.96, z1 + 3.7], [q * 0.76, z1 + 4.5], [q * 0.34, z1 + 5], [0.03, z1 + 5.3]], cap, stuff, n)
}
/** The Friday mosque of the Old City and its minaret of the 15th century, thick at the foot, with stone honeycomb under its balcony. Photos of 2010, 2015-09-21, 2024-02-04 and 2024-05-04. INVENTED: on which corner the minaret stands, which the map does not say; its height, 24 m, by eye. */
export function juma(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, -104), stone = '#c4aa7c', pale = '#d2bc92', R = m.roof + 1.4, x = (x0 + x1) / 2, y = (y0 + y1) / 2
  m.block(m.ring, -1, R, { tint: stone, trim: pale, pitch: 5.4, tall: R + 1, win: [1.5, 4, 3], rise: 1.1, panes: 'steel', frame: 3 }, '#a8946e'); m.band(m.ring, R - 0.9, R - 0.5, 0.35, pale); m.band(m.ring, R - 0.4, R + 0.1, 0.5, pale); m.round(circle(x, y, 5.2, 12), R - 0.1, R + 1.6, { tint: stone, pitch: 2.7, tall: 1.7, win: [0.8, 1.1, 0.3], rise: 0.8 }); m.turned(x, y, [[5.3, R + 1.6], [4.9, R + 3.2], [3.7, R + 4.8], [1.9, R + 5.8], [0.05, R + 6.2]], '#a99470', 'stone', 16)
  // Its door: a carved frame round a deep pointed niche.
  m.plate('y', [[x - 3.2, -1], [x + 3.2, -1], [x + 3.2, R + 1.4], [x - 3.2, R + 1.4]], y0 - 0.7, y0 + 0.3, pale, 'stone', [pointed(x, 0, 3.4, R - 1.4)]); sheet(m, y0 - 0.06, pointed(x, 0, 3.4, R - 1.4), '#8f7950', 'stone'); sheet(m, y0 - 0.12, pointed(x, 0, 1.7, 3), '#4a3222', 'paint')
  minaret(m, x1 - 1.2, y0 + 1.2, 2.6, -1, 18.6, stone, pale, 0.74); return m
}
/** Venetian Gothic for a merchant's lost son: two storeys of great windows, round openings over a row of pointed ones, stepped gables at the ends, and spires and crenels along the roof. Photos of 2013-09-09, 2015-09-17, 2016-03-25, 2017-10-30 and 2020-09-27. */
export function ismailiyya(l: Landmark, city: City): Model {
  const { m, x0, x1, y0 } = fronted(l, city, 115), stone = '#cbb68e', pale = '#d9c8a5', blue = '#7f93a3', R = m.roof + 1.2, G = 6.6, w = 9.2, F = y0 - 0.5
  m.round(m.ring, -1, G, { tint: stone, trim: pale, pitch: 5.4, tall: G + 1, win: [2.7, 4.6, 1.2], rise: 1, round: 'arch', panes: 'steel', frame: 6 }); m.band(m.ring, G - 0.2, G + 0.4, 0.35, pale); m.round(m.ring, G, R, { tint: stone, trim: pale, pitch: 4.4, tall: (R - G) / 2, win: [1.4, 2.6, 0.8], panes: 'six', frame: 6 }); m.flat(m.ring, R + 0.05, '#9c8c6c'); m.band(m.ring, R - 0.6, R, 0.4, pale); spikes(m, m.ring, R, 2.4, 1.2, pale, 0.42, (a, b) => a[1] < 0 || b[1] < 0)
  // The front: a wall before the plain one, the same at both ends, with the row of windows between them.
  m.box(x0, x1, F, y0 + 0.1, G + 0.4, R, stone); m.box(x0 - 0.2, x1 + 0.2, F - 0.5, F + 0.3, R - 0.7, R, pale, 'stone', true); m.box(x0 - 0.2, x1 + 0.2, F - 0.35, F, G - 0.1, G + 0.5, pale, 'stone', true); sheet(m, F - 0.04, [[x0 + w, R - 1.6], [x1 - w, R - 1.6], [x1 - w, R - 0.9], [x0 + w, R - 0.9]], '#9d5a4c', 'stone')
  const window = (c: number, z: number, wide: number, tall: number) => { sheet(m, F - 0.06, pointed(c, z - 0.2, wide + 0.7, tall + 0.6), pale, 'stone'); sheet(m, F - 0.09, pointed(c, z, wide, tall), '#46525a'); sheet(m, F - 0.12, [[c - 0.09, z], [c + 0.09, z], [c + 0.09, z + tall * 0.8], [c - 0.09, z + tall * 0.8]], pale, 'stone'); m.box(c - wide / 2, c + wide / 2, F - 0.5, F - 0.05, z - 0.3, z + 0.7, pale) }
  const n = 7, bay = (x1 - x0 - 2 * w) / n; for (let i = 0; i < n; i++) { const c = x0 + w + (i + 0.5) * bay; window(c, G + 1, bay * 0.52, 4.3); m.post(c - bay / 2, F - 0.12, 0.2, 0.18, G + 0.5, G + 4.8, pale, 6); if (i < n - 1) { const e = c + bay / 2; sheet(m, F - 0.06, circle(e, G + 6.6, 1.05, 10), pale, 'stone'); sheet(m, F - 0.08, circle(e, G + 6.6, 0.78, 10), '#46525a'); m.bar([e, F - 0.12, G + 5.8], [e, F - 0.12, G + 7.4], 0.08, pale, 'stone'); m.bar([e - 0.78, F - 0.12, G + 6.6], [e + 0.78, F - 0.12, G + 6.6], 0.08, pale, 'stone') } }
  for (const s of [-1, 1]) {
    const c = s < 0 ? x0 + w / 2 : x1 - w / 2; window(c, G + 1.2, 3.1, 5.6); sheet(m, F - 0.05, [[c - 2.6, R - 3], [c + 2.6, R - 3], [c + 2.6, R - 1.1], [c - 2.6, R - 1.1]], '#a9947a', 'stone')
    // The stepped gable and its little spires.
    m.plate('y', [[c - 3.4, R], [c + 3.4, R], [c + 3.2, R + 1.3], [c + 2.3, R + 1.5], [c + 2, R + 2.9], [c + 1.2, R + 3.1], [c + 0.8, R + 4.5], [c, R + 5.6], [c - 0.8, R + 4.5], [c - 1.2, R + 3.1], [c - 2, R + 2.9], [c - 2.3, R + 1.5], [c - 3.2, R + 1.3]], F, F + 0.7, pale)
    for (const e of [c - w / 2 + 0.5, c + w / 2 - 0.5]) { m.box(e - 0.5, e + 0.5, F - 0.45, F + 0.55, G + 0.5, R + 0.6, stone); m.turned(e, F + 0.05, [[0.6, R + 0.6], [0.6, R + 2], [0.7, R + 2.4]], pale, 'stone', 6); m.turned(e, F + 0.05, [[0.6, R + 2.4], [0.03, R + 5.2]], blue, 'metal', 6) }
    // Medallions between the arches of the ground floor.
    for (const e of [c - w / 2 + 0.6, c + w / 2 - 0.6]) { sheet(m, y0 - 0.06, circle(e, G - 1.6, 0.6, 8), '#8f4c46', 'stone'); sheet(m, y0 - 0.08, circle(e, G - 1.6, 0.4, 8), pale, 'stone') }
  }
  return m
}
/** A summer casino of 1912, yellow and white: a round hall under a low dome between two slender belvederes, an eight-sided door on the corner, and a long wing down the hill with a glazed timber gallery. Photos of 2008-03-04, 2013-06-26 and 2016-09-05. */
export function philharmonic(l: Landmark, city: City): Model {
  const { m, x1, y0 } = fronted(l, city, -118), yellow = '#cfae66', white = '#e3ddcd', R = m.roof, skin: Skin = { tint: yellow, stuff: 'plaster', trim: white, pitch: 3.7, tall: 5.2, win: [1.3, 2.9, 1.2], frame: 2 }
  m.block(m.ring, -1, R, skin, '#c9c1ae'); m.band(m.ring, R - 0.7, R - 0.1, 0.6, white, 'plaster')
  // The hall: columns round its foot, arched windows over them, and a dome of small scales.
  const X = -16, Y = -4, r = 11.4, hall = circle(X, Y, r, 20); m.round(hall, R - 1, R + 3.6, { ...skin, pitch: 3.6, tall: 4.6, win: [1.9, 3, 1.1], rise: 1 }); m.band(hall, R + 3.1, R + 3.7, 0.6, white, 'plaster'); m.turned(X, Y, [[r - 0.4, R + 3.7], [r * 0.9, R + 5.2], [r * 0.66, R + 6.9], [r * 0.34, R + 7.9], [1.6, R + 8.2]], '#a98f45', 'metal', 20); m.turned(X, Y, [[1.8, R + 8], [1.8, R + 9.2], [2.2, R + 9.2], [1.2, R + 10], [0.05, R + 10.6]], '#b8973f', 'metal', 10)
  for (let i = 0; i < 12; i++) { const t = Math.PI * 0.55 + (i / 11) * Math.PI * 1.15; m.post(X + Math.cos(t) * (r + 1.2), Y + Math.sin(t) * (r + 1.2), 0.32, 0.28, 1, R - 0.7, white, 5, 'plaster') }
  for (const [x, y] of [[-7.5, 12], [-7.5, y0 + 13]]) {
    const at = (h: number) => square(h, x, y), S = R + 9; m.round(at(2.3), R - 1, S, { ...skin, pitch: 4.6, tall: 5, win: [0.8, 1.8, 1.6] }); m.band(at(2.3), S - 0.4, S, 0.6, white, 'plaster'); m.round(at(1.9), S, S + 4.4, { tint: white, stuff: 'plaster', trim: yellow, pitch: 3.8, tall: 4.4, win: [1.9, 3.2, 0.5], rise: 1, frame: 1 }); m.band(at(1.9), S + 4.1, S + 4.6, 0.5, white, 'plaster'); for (const [a, b] of circle(x, y, 1.2, 5)) m.post(a, b, 0.2, 0.18, S + 4.6, S + 7, white, 4, 'plaster'); m.turned(x, y, [[1.6, S + 7], [1.6, S + 7.4], [1, S + 8], [0.5, S + 8.4]], white, 'plaster', 10); m.turned(x, y, [[0.4, S + 8.4], [0.62, S + 9], [0.2, S + 9.8], [0.32, S + 10.4], [0.03, S + 11]], GOLD, 'metal', 6)
  }
  // The door on the corner and the end of the wing with its gallery.
  const dx = -37.7, dy = 22.3; m.turned(dx, dy, [[6.4, R - 0.7], [6.4, R], [5.4, R + 0.1]], white, 'plaster', 8); m.turned(dx, dy, [[5.4, R], [4.4, R + 1.4], [2.4, R + 2.3], [1.2, R + 2.4], [1.2, R + 3.2], [0.1, R + 3.6]], '#b8973f', 'metal', 16)
  m.box(x1 - 29, x1 - 11, y0 - 1, y0 + 4, R - 5.4, R - 1.4, '#5a3524', 'wood', true); m.face([x1 - 29, y0 - 1.03, R - 5], [x1 - 11, y0 - 1.03, R - 5], [x1 - 11, y0 - 1.03, R - 1.7], [x1 - 29, y0 - 1.03, R - 1.7], { tint: '#5a3524', stuff: 'wood', trim: '#5a3524', pitch: 1.5, tall: 3.3, win: [1.2, 2.6, 0.4], rise: 0.4 })
  for (const x of [x1 - 5, x1 - 35]) { const p = square(4.4, x, y0 + 4); m.block(p, R - 7, R + 3.4, { ...skin, pitch: 8.8, tall: 5, win: [2.2, 3.4, 0.9], rise: 1 }, '#c9c1ae'); m.band(p, R + 2.9, R + 3.5, 0.5, white, 'plaster'); for (const [a, b] of square(3.9, x, y0 + 4)) m.box(a - 0.45, a + 0.45, b - 0.45, b + 0.45, R + 3.5, R + 4.6, white, 'plaster') }
  return m
}
/** A mosque of 1914 on the hill: a broad stone dome with gilt ribs over a square hall, a porch of three arches, and two minarets with golden caps. Photos of 2008-03-04, 2013-07-01, 2019-05-28, 2026-07-20 and 2026-09-11.
 * WORKED OUT: the porch is on the north, away from Mecca. The minarets, 31 m, and the dome, 23 m, are judged against the three storeys the map counts. */
export function tazaPir(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, 95), stone = '#c9b38a', pale = '#d8c59d', R = m.roof, x = (x0 + x1) / 2, y = (y0 + y1) / 2 + 1.6, r = 11
  m.block(m.ring, -1, R, { tint: stone, trim: pale, pitch: 5.4, tall: R + 1, win: [1.8, 5.4, 3], rise: 1, panes: 'steel', frame: 3 }, '#ab9a77'); m.band(m.ring, R - 1.4, R - 0.7, 0.5, pale); spikes(m, m.ring, R, 3.3, 1.2, pale, 0.45)
  m.round(circle(x, y, r + 0.5, 16), R - 0.1, R + 3.2, { tint: stone, trim: GOLD, pitch: 4.5, tall: 3.3, win: [1.5, 2.2, 0.5], rise: 1, round: 'arch' }); for (let i = 0; i < 16; i++) { const t = ((i + 0.5) / 16) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), p = (u: number, z: number): P3 => [x + c * (r + 0.55) - s * u, y + s * (r + 0.55) + c * u, z]; m.quad(p(-1.8, R + 2.5), p(0, R + 3.9), p(0, R + 4.2), p(-1.9, R + 2.8), GOLD, 'metal'); m.quad(p(0, R + 3.9), p(1.8, R + 2.5), p(1.9, R + 2.8), p(0, R + 4.2), GOLD, 'metal') }
  const line: [number, number][] = [[r + 0.4, R + 3.2], [r * 0.97, R + 5], [r * 0.83, R + 7.9], [r * 0.6, R + 10.2], [r * 0.32, R + 11.6], [0.6, R + 12]]; m.turned(x, y, line, '#cfb892', 'stone', 18)
  for (let i = 0; i < 16; i++) { const t = (Math.floor(i / 2) / 8) * 2 * Math.PI + (i % 2 ? 0.13 : -0.13), c = Math.cos(t), s = Math.sin(t); for (let k = 2; k < 5; k++) { const p = (j: number, u: number): P3 => [x + c * (line[j][0] + 0.14) - s * u, y + s * (line[j][0] + 0.14) + c * u, line[j][1] + 0.08]; m.quad(p(k - 1, -0.16), p(k - 1, 0.16), p(k, 0.16), p(k, -0.16), GOLD, 'metal') } }
  m.turned(x, y, [[2.2, R + 11.9], [2, R + 12.3], [0.5, R + 12.5], [0.3, R + 13], [0.55, R + 13.5], [0.03, R + 14.6]], GOLD, 'metal', 12)
  for (const a of [x0 + 0.9, x1 - 0.9]) m.turned(a, y1 - 0.9, [[0.75, R - 1], [0.7, R + 2.4], [0.95, R + 2.6], [0.8, R + 3.4], [0.05, R + 4.4]], pale, 'stone', 8)
  // The porch and the minarets on its corners.
  const P = 3.4, H = R + 1.6, front = y0 - P; m.plate('y', [[x0 + 1.6, -1], [x1 - 1.6, -1], [x1 - 1.6, H - 2], [x + 4.4, H - 2], [x + 4.4, H + 2], [x - 4.4, H + 2], [x - 4.4, H - 2], [x0 + 1.6, H - 2]], front, front + 1, pale, 'stone', [pointed(x, 0.2, 4.6, H - 1.6), pointed(x - 7.6, 2, 2.7, 5.8), pointed(x + 7.6, 2, 2.7, 5.8)]); m.box(x0 + 1.6, x1 - 1.6, front + 0.9, y0 + 0.1, H - 2.6, H - 2, stone, 'stone', true); for (const a of [x0 + 1.6, x1 - 2.6]) m.box(a, a + 1, front + 0.9, y0, -1, H - 2.4, stone); m.box(x - 4.4, x + 4.4, front - 0.25, front, H + 1.4, H + 2, pale, 'stone', true); spikes(m, rect(x - 4.4, x + 4.4, front, front + 1), H + 2, 1.4, 1, pale)
  sheet(m, y0 - 0.12, pointed(x, 0, 2.6, 5), '#3f2d20', 'paint'); m.box(x - 5, x + 5, front - 2.4, front + 0.4, -1, 0.5, '#b5a27c'); for (const s of [-1, 1]) { const a = x + s * (x1 - x0 - 5) / 2, b = front + 2.2; m.box(a - 2.2, a + 2.2, b - 2.2, b + 2.2, -1, H - 1, stone); m.box(a - 2.4, a + 2.4, b - 2.4, b + 2.4, H - 1.6, H - 1, pale, 'stone', true); minaret(m, a, b, 1.65, H - 1, R + 13.6, stone, pale, 0.84, GOLD, 'metal') }
  return m
}
/** A cinema of 1908 on the boulevard, yellow with white pilasters, a balustrade, and two grey bell-shaped domes with spikes on the corners of its front. Photos of 2013-05-17, 2014-10-19 and 2026-07-20 (which looks like a scan of an older slide). The map holds no height or count of storeys; the pack's 13.2 m is the usual one of its street and does fit the photos. */
export function puppetTheatre(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, 126), yellow = '#d9b86e', white = '#e6e0d2', grey = '#6c747a', R = m.roof, E = R - 1.7, skin: Skin = { tint: yellow, stuff: 'plaster', trim: white, pitch: 4.75, tall: E - 2, win: [1.6, 5, 1], panes: 'six', frame: 3 }
  m.round(m.ring, -1, 2, { tint: '#b3a68e' }); m.band(m.ring, 1.8, 2.1, 0.15, white, 'plaster'); m.round(m.ring, 2, E, skin); m.flat(m.ring, E, '#8d877a'); m.band(m.ring, E - 2.6, E - 2.1, 0.2, white, 'plaster'); m.band(m.ring, E - 0.7, E - 0.06, 0.75, white, 'plaster')
  // Pilasters between the windows, and the balustrade with its posts.
  m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length], L = dist(a, b); if (L < 6) return; const n = Math.round(L / 4.75), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (s: number, out: number, z: number): P3 => [a[0] + u[0] * s + u[1] * out, a[1] + u[1] * s - u[0] * out, z]; for (let k = 0; k <= n; k++) { const s = Math.min(L - 0.5, Math.max(0.5, (k * L) / n)); if (k && u[1] > -0.9 && u[0] < 0.9 && k % 2) continue; m.quad(at(s - 0.5, 0.16, 2), at(s + 0.5, 0.16, 2), at(s + 0.5, 0.16, E - 2.6), at(s - 0.5, 0.16, E - 2.6), white, 'plaster'); const c = at(s, -0.3, 0); m.box(c[0] - 0.4, c[0] + 0.4, c[1] - 0.4, c[1] + 0.4, E, R + 0.25, white, 'plaster') } })
  m.round(grown(m.ring, -0.15), E, R, { tint: white, stuff: 'plaster', trim: white, pitch: 0.5, tall: 1.7, win: [0.26, 1, 0.3], fill: 'shutter' }); m.band(grown(m.ring, -0.4), R - 0.25, R, 0.35, white, 'plaster')
  for (const [x, k] of [[x0 + 4.4, 1], [x1 - 4.4, 1]]) { const y = y0 + 4.4; m.block(square(3.6, x, y), E, R + 1.2, { tint: white, stuff: 'plaster' }, white); m.turned(x, y, [[3.5, R + 1.1], [3.3, R + 2.4], [2.6, R + 4], [1.6, R + 5], [0.7, R + 5.6], [0.6, R + 6.4], [0.95, R + 6.6], [0.35, R + 7.4], [0.05, R + 7.6 + 3 * k]], grey, 'metal', 10) }
  m.ridge(-6, 6, y1 - 20, y1 - 8, E, R + 1.4, grey, 'metal', 4)
  // The door under a round arch in the middle, up a few steps.
  const x = (x0 + x1) / 2; m.box(x - 3, x + 3, y0 - 0.5, y0, 2, E - 2.6, white, 'plaster'); sheet(m, y0 - 0.55, arch(x, 1.6, 3.6, 6.4), yellow, 'stone'); m.box(x - 1.3, x + 1.3, y0 - 0.64, y0 - 0.5, 1.6, 5, '#4a3a2c', 'wood'); for (let i = 0; i < 4; i++) m.box(x - 4 - i * 0.3, x + 4 + i * 0.3, y0 - 1.6 - i * 0.4, y0, -1, 1.6 - i * 0.4, '#b8ad97'); return m
}
/** A new hotel in old clothes: pale stone over an arcade, a mansard of green copper, and round corners under domes with lanterns. Photos of 2016-09-10, 2017-09-13, 2019-04-28 and 2019-07-17. The map's nine storeys, 29.7 m, reach to its cornice in them, so the mansard and the domes stand higher. */
export function fourSeasons(l: Landmark, city: City): Model {
  const { m, x0, x1, y0, y1 } = fronted(l, city, -25), stone = '#cdbd9f', pale = '#dacdb2', green = '#6fae9c', C = m.roof - 2.6, M = m.roof + 1.4, skin: Skin = { tint: stone, trim: pale, pitch: 3.5, tall: 3.35, win: [1.3, 2.4, 0.4], frame: 3 }
  m.round(m.ring, -1, 7, { ...skin, pitch: 4.6, tall: 8, win: [3, 6, 1.1], rise: 1, round: 'arch', panes: 'steel' }); m.band(m.ring, 6.7, 7.4, 0.5, pale); m.round(m.ring, 7.4, C - 4.2, skin); m.band(m.ring, C - 4.5, C - 4, 0.6, pale); m.round(m.ring, C - 4, C, { ...skin, rise: 0.8 }); m.band(m.ring, C - 0.6, C, 1, pale)
  // The mansard, with a dormer over every other window.
  const inner = grown(m.ring, -2.6); m.loft(m.ring, C, inner, M, green, 'metal'); m.flat(inner, M, '#9d998d'); m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length], L = dist(a, b); if (L < 12) return; const n = Math.floor(L / 8.4), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], along = Math.abs(u[0]) > 0.7; for (let k = 0; k < n; k++) { const s = ((k + 0.5) * L) / n, x = a[0] + u[0] * s - u[1] * 1.3, y = a[1] + u[1] * s + u[0] * 1.3; if (along) m.box(x - 0.9, x + 0.9, y - 1, y + 1, C, C + 2.7, pale); else m.box(x - 1, x + 1, y - 0.9, y + 0.9, C, C + 2.7, pale); const p = (h: number, z: number): P3 => [x + u[0] * h + u[1] * 1.05, y + u[1] * h - u[0] * 1.05, z]; m.quad(p(-0.55, C + 0.5), p(0.55, C + 0.5), p(0.55, C + 2.2), p(-0.55, C + 2.2), '#46525a', 'metal') } })
  // The round corners.
  for (const [x, y, r] of [[x0 + 6.8, y0 + 6.4, 7], [x0 + 6.8 + 54.2, y0 + 6.4, 7], [x1 - 6.2, y0 + 6.2, 5.6], [x0 + 6.2, y1 - 6.2, 5.6]]) { m.round(circle(x, y, r, 10), C - 0.5, M + 0.6, { tint: pale, pitch: 3.1, tall: 4.6, win: [1.2, 2.4, 1], rise: 1 }); m.turned(x, y, [[r + 0.4, M + 0.5], [r * 0.92, M + 3], [r * 0.66, M + 5], [r * 0.3, M + 6], [1.3, M + 6.1]], green, 'metal', 10); m.turned(x, y, [[1.3, M + 6], [1.3, M + 8.4]], pale, 'stone', 6); m.turned(x, y, [[1.6, M + 8.4], [1.1, M + 9.6], [0.2, M + 10.6], [0.03, M + 13.6]], green, 'metal', 6) }
  for (const t of [0.24, 0.42, 0.6]) m.box(lerp(x0, x1, t) - 1.8, lerp(x0, x1, t) + 1.8, y0 + 3.4, y0 + 5, M - 1, M + 2, stone); return m
}
/** A slab of blue glass in a cream frame, and a round stair of glass through its middle that rises over the roof. Photos of 2012-05-21, 2017-09-13 and 2024-03-13. The map's 25 storeys fit them; how far the cylinder rises is judged by eye. */
export function hilton(l: Landmark, city: City): Model {
  const { m } = fronted(l, city, 14), cream = '#d0c6b0', R = m.roof, P = 11, glass: Skin = { tint: '#4f748a', stuff: 'metal', trim: '#a9b4b8', pitch: 1.7, tall: 3.3, win: [1.6, 2.5, 0.7], fill: 'curtain', panes: 'single', frame: 4 }
  m.round(m.ring, -1, P, { ...glass, tint: cream, stuff: 'stone', trim: cream, pitch: 5.6, tall: 6, win: [4, 4.4, 0.8] }); m.band(m.ring, P - 0.6, P, 0.9, cream); m.round(m.ring, P, R - 8, glass); m.round(m.ring, R - 8, R - 1, { ...glass, tint: cream, stuff: 'stone', trim: cream, pitch: 3.4, tall: 3.5, win: [2.3, 2, 0.8] }); m.block(m.ring, R - 1, R, { tint: cream }, '#8f8d86'); m.band(m.ring, R - 1, R - 0.4, 0.7, cream)
  // Frames of stone at the ends of its long walls.
  m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length], L = dist(a, b); if (L < 9) return; const u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (s: number, z: number): P3 => [a[0] + u[0] * s + u[1] * 0.15, a[1] + u[1] * s - u[0] * 0.15, z]; for (const s of [0, L - 1.6]) m.quad(at(s, P), at(s + 1.6, P), at(s + 1.6, R - 1), at(s, R - 1), cream, 'stone') })
  const X = 1, Y = 1.4, r = 11.6, tube = circle(X, Y, r, 20), T = R + 7; m.round(tube, -1, T, { ...glass, tint: '#5f8da8', pitch: 1.82, mirror: true }); m.band(tube, T - 0.6, T, 0.3, '#8fa9b5', 'metal'); m.flat(tube, T + 0.05, '#8f8d86'); m.block(rect(-30, -16, -3, 4), R, R + 3.6, { tint: cream }, '#8f8d86'); m.block(rect(17, 31, -3, 4), R, R + 3.6, { tint: cream }, '#8f8d86'); return m
}
/** A crescent of glass that stands on its two points: flat faces, one to the bay and one to the city, a broad curved back between them, and an arch one sees the sky through. In each leg a round tower of bluer glass fills the arch from the side; a foot of four storeys with white terraces lies under it all. Photos of 2024-03-13, 2024-10-29 and 2025-08-13, and the stamp of 2026.
 * Its height, 166 m, and its outline, 176 by 33 m, are the map's. JUDGED BY EYE from the photos: the curves, the arch's crown at two thirds of the height, how far the round towers stand out, and the foot, which the map does not have and which is wider than the outline. */
export function crescent(l: Landmark, city: City): Model {
  const { m, x1, y1 } = fronted(l, city, -110), R = m.roof, D = y1, STOREY = 4.1, FOOT = 21.5, CROWN = R * 0.67
  const glass: Skin = { tint: '#8ea9b8', pitch: 1.5, tall: STOREY, mirror: true, grid: true }, blue: Skin = { ...glass, tint: '#5d8ba8', pitch: 1.6, grid: undefined }, steel = '#8d959a', soffit = '#2c3238', white = '#dcdad4'
  /** The two edges of a face, half the width at a height: an oval over its widest place, another under it. They meet in the crescent's points. */
  const oval = (a: number, mid: number, up: number, down: number) => ({ a, mid, up, down, half: (z: number) => a * Math.sqrt(Math.max(0, 1 - ((z - mid) / (z > mid ? up : down)) ** 2)) })
  const out = oval(x1, 55, R - 55, 73), gap = oval(70, 48, CROWN - 48, 97), TIP = 2
  /** Points along an edge from the crescent's point up to its top, as [half the width, height]. */
  const edge = (o: typeof out, n: number): Vec[] => { const from = -Math.asin((o.mid - TIP) / o.down); return Array.from({ length: n + 1 }, (_, i): Vec => { const t = lerp(from, Math.PI / 2, i / n), s = Math.sin(t); return [i === n ? 0 : o.a * Math.cos(t), o.mid + s * (s > 0 ? o.up : o.down)] }) }
  const outer = edge(out, 40), inner = edge(gap, 26)
  // The two faces, in strips between the heights where either edge has a point, so that both edges stay smooth.
  const heights = [...outer, ...inner].map((p) => p[1]).sort((a, b) => a - b).filter((z, i, all) => !i || z - all[i - 1] > 0.02)
  for (const side of [-1, 1]) {
    const strip = (a: number, b: number, c: number, d: number, z0: number, z1: number) => { const y = side * D, p: P3[] = side < 0 ? [[a, y, z0], [b, y, z0], [c, y, z1], [d, y, z1]] : [[b, y, z0], [a, y, z0], [d, y, z1], [c, y, z1]]; m.face(p[0], p[1], p[2], p[3], glass, 0, z1 / STOREY) }
    for (let i = 1; i < heights.length; i++) { const [z0, z1] = [heights[i - 1], heights[i]], [o0, o1, g0, g1] = [out.half(z0), out.half(z1), gap.half(z0), gap.half(z1)]; if (z0 >= CROWN - 0.03) strip(-o0, o0, o1, -o1, z0, z1); else { strip(-o0, Math.min(-g0, -0), Math.min(-g1, -0), -o1, z0, z1); strip(g0, o0, o1, g1, z0, z1) } }
  }
  for (const s of [-1, 1]) {
    /** A piece that runs from one face's side to the other's between two points of an edge. `away`: it looks away from the arch. */
    const across = ([a, z0]: Vec, [b, z1]: Vec, y0: number, y1: number, away: boolean): [P3, P3, P3, P3] => (s > 0) === away ? [[s * a, y0, z0], [s * a, y1, z0], [s * b, y1, z1], [s * b, y0, z1]] : [[s * a, y1, z0], [s * a, y0, z0], [s * b, y0, z1], [s * b, y1, z1]]
    // The back, in glass up to where it is nearly level, and the dark underside of the arch.
    outer.forEach((p, i) => { const q = outer[i + 1]; if (!q || q[1] < FOOT - 4) return; const f = across(p, q, -D, D, true), rise = q[1] - p[1]; if (rise < 1) m.quad(...f, steel, 'metal'); else { const under = Math.round(p[1] / rise); m.face(...f, { ...glass, pitch: 1.6, grid: undefined }, p[1] - under * rise, under + 1) } })
    inner.forEach((p, i) => { const q = inner[i + 1]; if (q) m.quad(...across(p, q, -D, D, false), soffit, 'metal') })
    // A rim of metal along both edges of both faces, a little proud of the glass.
    for (const [line, o, turn] of [[outer, out, 1], [inner, gap, -1]] as const) for (const side of [-1, 1]) {
      const off = ([x, z]: Vec, by: number): Vec => { const h = z > o.mid ? o.up : o.down, u = x / o.a ** 2, v = (z - o.mid) / h ** 2, L = Math.hypot(u, v); return [Math.max(0, x + (u / L) * by * turn), z + (v / L) * by * turn] }, face = side * (D + 0.3)
      line.forEach((p, i) => { const q = line[i + 1]; if (!q) return; const a = off(p, -0.9), b = off(p, 0.35), c = off(q, 0.35), d = off(q, -0.9), v = ([x, z]: Vec): P3 => [s * x, face, z]
        const f = [a, b, c, d].map(v) as [P3, P3, P3, P3]; if ((side < 0) === (s * turn > 0)) m.quad(...f, steel, 'metal'); else m.quad(f[1], f[0], f[3], f[2], steel, 'metal')
        m.quad(...across(b, c, Math.min(face, side * (D - 0.5)), Math.max(face, side * (D - 0.5)), turn > 0), steel, 'metal') })
    }
    // The round tower in the leg: upright glass that bulges into the arch and ends under its curve.
    const N = 14, hide = 69, reach = 45, deep = D - 0.7, plan = Array.from({ length: N + 1 }, (_, i): Vec => { const t = lerp(-Math.PI / 2, Math.PI / 2, i / N); return [s * (hide - (hide - reach) * Math.cos(t)), Math.sin(t) * deep] }), roof = ([x]: Vec) => gap.mid + gap.up * Math.sqrt(1 - Math.min(1, (x / gap.a) ** 2)) + 0.3
    plan.forEach((p, i) => { const q = plan[i + 1]; if (!q) return; const [a, b] = s > 0 ? [q, p] : [p, q]; m.face([...a, FOOT - 0.5], [...b, FOOT - 0.5], [...b, roof(b)], [...a, roof(a)], blue, 0, roof(b) / STOREY) })
  }
  // The foot: broad under the legs and in the middle, drawn in where the crescent's points come down before it.
  const foot = (less: number) => footPlan(x1, D, less)
  const LEVELS = [7.5, 12.2, 16.9, FOOT], wall: Skin = { tint: '#4c5d66', pitch: 2.4, tall: 4.2, mirror: true }, wood: Skin = { tint: '#4f352a', stuff: 'metal', trim: '#4f352a', pitch: 3.2, tall: 4.2, win: [2.5, 3.7, 0.15], fill: 'curtain', panes: 'single', frame: 4 }
  LEVELS.forEach((top, i) => { const ring = foot(i * 0.9 + 2.2), z0 = i ? LEVELS[i - 1] : -3; m.round(ring, z0, top - 0.9, i % 2 ? wall : wood); m.band(foot(i * 0.9), top - 1.1, top, 0, white, 'plaster') })
  // The hall in the middle, under a low curved roof.
  const hall = (r: number): Vec[] => Array.from({ length: 24 }, (_, i): Vec => { const t = (i / 24) * 2 * Math.PI; return [Math.cos(t) * 41 * r, Math.sin(t) * (D + 3) * r] })
  m.round(hall(0.94), FOOT, FOOT + 4, { ...wall, tall: 4 }); m.band(hall(1), FOOT + 3.6, FOOT + 4.4, 0, steel, 'metal'); m.loft(hall(1), FOOT + 4.4, hall(0.72), FOOT + 6, '#59636a', 'metal'); m.loft(hall(0.72), FOOT + 6, hall(0.36), FOOT + 7, '#59636a', 'metal'); m.flat(hall(0.36), FOOT + 7, '#59636a', 'metal')
  return m
}
