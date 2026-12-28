// Sights of San Francisco with a shape of their own. Where they stand, their outlines and the heights of their roofs are the pack's (streets.landmarks).
// The shapes are our own simplified models, made after looking at dated photos on Wikimedia Commons: Coit Tower 2022 and 2008, Salesforce Tower 2017, 2018 and 2023, the Ferry Building 2012, 2013, 2017 and 2020, and one each, undated here, of the others. No photo is stored or copied.
// INVENTED: sizes of windows, columns and trims, and every height the records do not give, read off photos by eye. From published figures, not from the pack: the 64 m of Coit Tower, whose open top the survey looks through, the 298 m of Sutro Tower, which is on the map, and the 17 m of the cathedral's cross: the survey's one point above it is higher still.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { boxOf, circle, curve, Model, type P3, quarter, rect, scaled, type Skin, square } from './model.ts'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, mix = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]

/** White quartz, a window band on every floor, two fins that stay upright where the faces lean away, and a spire of metal slats. */
export function transamerica(l: Landmark, city: City): Model {
  const { mid, turn, long } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 0)), T = m.top, B = 13.5, half = (z: number) => Math.max(0.25, (long / 2) * (1 - (z - m.roof) / (T - m.roof))), white = '#dcd8cd', wing = T * 0.445, spire = T * 0.775
  const skin: Skin = { tint: white, stuff: 'concrete', trim: white, pitch: 1.75, tall: 3.75, win: [1.3, 1.65, 1.05], panes: 'single', frame: 1 }
  // The foot: glass set back behind a row of leaning legs.
  m.round(square(half(B) - 5), -1, B, { tint: '#5c6468', stuff: 'metal', pitch: 2.6, tall: 6, win: [2.4, 5, 0.4], fill: 'curtain', frame: 1 }); m.flat(square(half(B)), B, '#a9a59b', 'concrete', -1)
  for (let q = 0; q < 4; q++) for (let i = 0, n = 10, w = half(B), f = half(0); i < n; i++) {
    const spin = (x: number, y: number, z: number): P3 => (q === 0 ? [x, -y, z] : q === 1 ? [y, x, z] : q === 2 ? [-x, y, z] : [-y, -x, z]), x0 = lerp(-w, w, i / n), x1 = lerp(-w, w, (i + 1) / n), foot = lerp(-f, f, (i + 0.5) / n)
    m.bar(spin(foot, f, -1), spin(x0 + 0.5, w - 0.5, B), 0.55, white, 'concrete'); m.bar(spin(foot, f, -1), spin(x1 - 0.5, w - 0.5, B), 0.55, white, 'concrete')
  }
  m.round(square(half(B)), B, spire, skin, square(half(spire)))
  for (const s of [-1, 1]) { const x = half(wing), top = spire + 5, w = 3.4, face = s > 0 ? rect(0, x, -w, w) : rect(-x, 0, -w, w); m.loft(face, wing - 1, face, top, white, 'concrete'); m.flat(face, top, white, 'concrete') }
  for (let z = spire; z < T - 0.6; z += 2.2) { const e = Math.min(T, z + 1.75), n = Math.min(T, z + 2.2); m.loft(square(half(z)), z, square(half(e)), e, '#c9ccca', 'metal'); m.loft(square(half(e) - 0.12), e, square(half(n) - 0.12), n, '#7d8384', 'metal') }
  m.turned(0, 0, [[0.9, T - 7], [0.7, T - 3], [0.1, T]], '#f4ead0', 'lamp', 8)
  return m
}
/** A fluted shaft of bare concrete, a little narrower at the top, with tall arches round the lookout and a ring of small ones over them. */
export function coit(l: Landmark, city: City): Model {
  const m = new Model(l, city, l.hub ?? boxOf(l.pts).mid, 0.25), pale = '#aaa28f', stuff = 'concrete', flute = (r: number): Vec[] => circle(0, 0, r, 48).map(([x, y], i) => { const k = i % 4 === 0 ? 0.965 : 1; return [x * k, y * k] }), H = 64, shaft = 46
  m.round(m.ring, -1, m.roof, { tint: pale, stuff, pitch: 4, tall: 4, win: [1.1, 2, 1], frame: 1 }); m.flat(m.ring, m.roof, '#b5aea0', stuff)
  m.box(-7.2, 7.2, -7.2, 7.2, 0, 11, pale, stuff); m.band(square(7.2), 10.2, 11, 0.3, '#b8b09d', stuff)
  m.loft(flute(5.9), 11, flute(5.45), shaft, pale, stuff)
  // Rings of piers, dark behind.
  const ring = (z0: number, z1: number, r: number, n: number, open: number, spring: number) => {
    m.turned(0, 0, [[r - 1.3, z0], [r - 1.3, z1]], '#37332d', stuff, 16)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, w = (2 * Math.PI) / n, at = (t: number, q: number): Vec => [Math.cos(a + t * w) * q, Math.sin(a + t * w) * q], e = open / 2
      for (const [t0, t1] of [[-0.5, -e], [e, 0.5]]) { const p = [at(t0, r), at(t1, r), at(t1, r - 1.1), at(t0, r - 1.1)]; m.loft(p, z0, p, z1, pale, stuff) }
      for (let k = 0; k < 6; k++) { const f = (j: number) => Math.cos((j / 6) * Math.PI) * -e, g = (j: number) => spring + Math.sin((j / 6) * Math.PI) * open * w * r * 0.5; m.quad([...at(f(k), r), g(k)], [...at(f(k + 1), r), g(k + 1)], [...at(f(k + 1), r), z1], [...at(f(k), r), z1], pale, stuff) }
    }
  }
  m.turned(0, 0, [[5.45, shaft], [5.7, shaft + 0.3], [5.7, shaft + 1]], pale, stuff, 32); ring(shaft + 1, 56.6, 5.6, 12, 0.6, 53.8); m.turned(0, 0, [[5.75, 56.6], [5.75, 57.4], [5.2, 57.4]], '#b8b09d', stuff, 32)
  ring(57.4, H - 1.2, 5.15, 12, 0.5, 60.4); m.turned(0, 0, [[5.3, H - 1.2], [5.3, H], [4.1, H], [4.1, H - 3]], pale, stuff, 32); m.flat(circle(0, 0, 4.1, 24), H - 2, '#8f897c', stuff)
  return m
}
/** Glass with white shades on every floor, square with round corners, that leans in ever faster to a crown of open metal. */
export function salesforce(l: Landmark, city: City): Model {
  const { mid, turn, long } = boxOf(l.pts), m = new Model(l, city, mid, turn), H = m.top + 3, half = long / 2, lean = curve([[0, 1], [0.35, 1], [0.55, 0.985], [0.7, 0.945], [0.8, 0.89], [0.88, 0.82], [0.95, 0.735], [1, 0.655]])
  // A square whose sides swell and whose corners are arcs.
  const plan: Vec[] = Array.from({ length: 40 }, (_, i) => { const a = ((i + 0.5) / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = (Math.abs(c) ** 4.2 + Math.abs(s) ** 4.2) ** (-1 / 4.2); return [c * r * half * 0.97, s * r * half * 0.97] }), at = (z: number) => scaled(plan, lean(z / H)), crown = H * 0.905
  m.round(plan, -1, 14, { tint: '#8d979c', stuff: 'metal', pitch: 2.4, tall: 14, win: [2.2, 12, 0.6], fill: 'curtain', frame: 4 })
  const rows = [14, 60, 105, 140, 170, 196, 218, 238, 256, 272, crown]
  for (let i = 1; i < rows.length; i++) m.round(at(rows[i - 1]), rows[i - 1], rows[i], { tint: '#dfe4e6', stuff: 'paint', trim: '#dfe4e6', pitch: 1.55, tall: 4.4, win: [1.48, 3.55, 0.62], fill: 'curtain', panes: 'single', frame: 4 }, at(rows[i]))
  m.flat(at(crown), crown, '#7d8488')
  for (let z = crown, n = 0; z < H - 1; z += 2.2, n++) { m.loft(at(z), z, at(z + 1.5), z + 1.5, '#aebbc2', 'metal'); m.loft(scaled(at(z + 1.5), 0.985), z + 1.5, scaled(at(z + 2.2), 0.985), z + 2.2, '#8fa3b4', 'lamp') }
  m.flat(at(H - 1), H - 2.5, '#5f676b')
  return m
}
/** Two storeys of arches along the water, 200 m of them, and the clock tower over the middle, by eye after the one in Seville. */
export function ferry(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, turn), stone = '#9fa093', pale = '#b9b6a7', R = m.roof, T = m.top, dark = '#3a4043'
  m.round(m.ring, -1, 9.2, { tint: stone, pitch: 5.6, tall: 10, win: [4, 7.6, 1.2], rise: 1.9, panes: 'steel', frame: 7, round: 'stone', trim: pale }); m.round(m.ring, 9.2, R, { tint: stone, pitch: 2.8, tall: R - 9.2, win: [1.3, 2.7, 1.6], rise: 0.4, panes: 'two', frame: 7, trim: pale })
  m.band(m.ring, 8.9, 9.5, 0.4, pale); m.flat(m.ring, R, '#8d8d86'); m.band(m.ring, R - 0.7, R, 0.6, pale)
  // The tower stands at the middle of the front towards the city, where the survey has it.
  const [x, y] = m.mine(l.hub ?? mid), side = (h: number) => square(h, x, y)
  const shaft: Skin = { tint: pale, pitch: 4, tall: 5.4, win: [0.7, 1.9, 1.6], frame: 1 }
  m.round(side(5.1), 0, 33, shaft); m.round(side(5.1), 33, 45.5, { tint: pale }); m.band(side(5.1), 32.4, 33, 0.25, stone); m.band(side(5.1), 45.5, 47, 0.8, pale)
  for (let q = 0; q < 4; q++) { // the four faces of the clock, 6.7 m across
    const spin = (u: number, o: number, z: number): P3 => { const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q]; return [x + u * c - o * s * -1, y + u * s - o * c, z] }, disc = (r: number, o: number, tint: string, stuff: 'lamp' | 'paint' | 'stone') => { for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI, b = ((i + 1) / 24) * 2 * Math.PI; m.quad(spin(0, o, 39.4), spin(Math.cos(a) * r, o, 39.4 + Math.sin(a) * r), spin(Math.cos(b) * r, o, 39.4 + Math.sin(b) * r), spin(Math.cos(b) * r, o, 39.4 + Math.sin(b) * r), tint, stuff) } }
    disc(3.75, 5.2, dark, 'paint'); disc(3.35, 5.28, '#ebe4cf', 'lamp'); for (let h = 0; h < 12; h++) { const a = (h / 12) * 2 * Math.PI; m.bar(spin(Math.cos(a) * 2.6, 5.36, 39.4 + Math.sin(a) * 2.6), spin(Math.cos(a) * 3.15, 5.36, 39.4 + Math.sin(a) * 3.15), 0.12, dark) }
    m.bar(spin(0, 5.4, 39.4), spin(1.5, 5.4, 40.7), 0.13, dark); m.bar(spin(0, 5.4, 39.4), spin(-1.2, 5.4, 42), 0.1, dark)
  }
  // The belfry: a dark core behind columns; then smaller and smaller storeys, a round one, a cap and a flagpole.
  const columns = (h: number, z0: number, z1: number, n: number, r: number) => { m.round(side(h - 1.1), z0, z1, { tint: dark, stuff: 'plaster' }); for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) { const u = lerp(-h + r, h - r, i / n), [cx, cy] = [[u, -h + r], [h - r, u], [-u, h - r], [-h + r, -u]][q]; m.post(x + cx, y + cy, r, r, z0, z1, pale, 6) } }
  columns(4.8, 47, 53.6, 5, 0.5); m.band(side(4.8), 53.6, 55, 0.5, pale); m.box(x - 3.9, x + 3.9, y - 3.9, y + 3.9, 55, 57.6, pale); columns(3.4, 57.6, 61.8, 4, 0.36); m.band(side(3.4), 61.8, 62.8, 0.4, pale)
  m.turned(x, y, [[2.5, 62.8], [2.5, 67], [2.9, 67], [2.9, 67.6], [2.1, 68.4], [1.5, 70], [0.9, 71], [0.9, 73.4], [1.1, 73.6], [0.5, 75]], pale, 'stone', 16); m.bar([x, y, 75], [x, y, T], 0.12, '#e8e6de')
  return m
}

/** A long palace of grey granite with a row of columns, a temple front in the middle of each long side, and the dome. */
export function cityHall(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, turn), stone = '#a9a89f', pale = '#bab8ae', R = m.roof, T = m.top, blue = '#7b858b', gold = '#c39b45'
  m.round(m.ring, -1, 7, { tint: stone, pitch: 4.3, tall: 8, win: [1.7, 3.2, 2.6], rise: 0.8, frame: 1, panes: 'two' }); m.round(m.ring, 7, R - 5.5, { tint: '#9c9b92', pitch: 4.3, tall: R - 12.5, win: [2.1, R - 15.5, 1.2], frame: 1, panes: 'steel', round: 'stone', trim: pale }); m.round(m.ring, R - 5.5, R, { tint: stone, pitch: 4.3, tall: 5.5, win: [1.3, 1.5, 2.2], frame: 1 })
  m.band(m.ring, 6.6, 7.3, 0.7, pale); m.band(m.ring, R - 5.8, R - 4.6, 0.9, pale); m.band(m.ring, R - 0.5, R, 0.4, pale); m.flat(m.ring, R - 0.1, '#96968f')
  m.ring.forEach((a, i) => { const b = m.ring[(i + 1) % m.ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 4.3); if (L < 14) return; const ox = (b[1] - a[1]) / L, oy = -(b[0] - a[0]) / L; for (let k = 0; k <= n; k++) { const p = mix(a, b, k / n); m.post(p[0] + ox * 0.35, p[1] + oy * 0.35, 0.62, 0.52, 7.3, R - 5.8, pale, 8) } })
  const y0 = Math.max(...m.ring.map((p) => Math.abs(p[1])))
  for (const s of [-1, 1]) { // steps, six columns and a gable
    const f = s * y0, o = f + s * 5; m.box(-17, 17, Math.min(f - s * 6, o), Math.max(f - s * 6, o), -1, 7, stone); for (let i = 0; i < 6; i++) m.post(lerp(-13.5, 13.5, i / 5), o - s * 1.3, 0.95, 0.8, 7, R - 5.2, pale, 12)
    m.box(-17, 17, Math.min(f - s * 6, o), Math.max(f - s * 6, o), R - 5.2, R - 2.4, pale, 'stone', true); m.plate('y', [[-17.6, R - 2.4], [17.6, R - 2.4], [0, R + 4.4]], f - s * 6, o + s * 0.5, pale)
  }
  // The dome, where the survey saw it: a square foot, two drums with columns, ribs, a lantern and a spire.
  m.box(-19, 19, -19, 19, R - 0.5, 38, stone); m.band(square(19), 37, 38, 0.6, pale)
  const drum = (r: number, z0: number, z1: number, n: number, c: number) => { m.round(circle(0, 0, r, n), z0, z1, { tint: '#aeb0ac', pitch: 9, tall: z1 - z0, win: [1.7, (z1 - z0) * 0.62, (z1 - z0) * 0.2], rise: 0.7, frame: 1 }); if (c) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; m.post(Math.cos(a) * (r + 1.6), Math.sin(a) * (r + 1.6), c, c * 0.88, z0, z1, pale, 8) } }
  drum(14, 38, 50, 24, 0.75); m.turned(0, 0, [[16.9, 50], [16.9, 51.4], [14.2, 51.4]], pale, 'stone', 48); drum(13.9, 51.4, 57, 24, 0); m.turned(0, 0, [[14.9, 57], [14.9, 57.9], [14.2, 57.9]], gold, 'metal', 48)
  const D = 18.6, dome = Array.from({ length: 11 }, (_, i): [number, number] => { const a = (i / 10) * 1.36; return [Math.cos(a) * 14, 57.9 + Math.sin(a) * D] }); m.turned(0, 0, dome, blue, 'metal', 48)
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI; for (let i = 1; i < dome.length; i++) { const [r0, z0] = dome[i - 1], [r1, z1] = dome[i]; m.bar([Math.cos(a) * r0, Math.sin(a) * r0, z0], [Math.cos(a) * r1, Math.sin(a) * r1, z1], 0.2, k % 2 ? '#8f989c' : gold, 'metal') } }
  const z = dome[10][1]; m.turned(0, 0, [[3.7, z], [3.7, z + 0.8], [2.5, z + 0.8], [2.5, z + 6.6], [3, z + 6.6], [3, z + 7.2], [1.5, z + 8.6], [0.8, z + 11], [0.12, T]], gold, 'metal', 16); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; m.post(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0.26, 0.26, z + 0.8, z + 6.6, pale, 6) }
  return m
}

/** Three legs that draw together to a waist and part again, tied at five levels, with three masts. Red and white in turns, as aircraft are warned. */
export function sutro(l: Landmark, city: City): Model {
  const far = l.also?.find((b) => b.pts.length === 3)?.pts ?? l.pts, hub: Vec = [far.reduce((t, p) => t + p[0], 0) / far.length, far.reduce((t, p) => t + p[1], 0) / far.length], first = far.reduce((a, b) => (Math.hypot(b[0] - hub[0], b[1] - hub[1]) > Math.hypot(a[0] - hub[0], a[1] - hub[1]) ? b : a)), m = new Model(l, city, hub, Math.atan2(first[1] - hub[1], first[0] - hub[0]))
  const red = '#b5452f', white = '#e2ded4', H = 298, DECK = 232, r = curve([[0, 27], [57, 18.5], [119, 12.6], [171, 10.6], [204, 12.2], [DECK, 16.5]]), leg = (k: number, q: number): Vec => [Math.cos((k * 2 * Math.PI) / 3) * q, Math.sin((k * 2 * Math.PI) / 3) * q]
  for (let k = 0; k < 3; k++) {
    for (let i = 0, n = 14; i < n; i++) { const z0 = lerp(-1, DECK, i / n), z1 = lerp(-1, DECK, (i + 1) / n); m.bar([...leg(k, r(Math.max(0, z0))), z0], [...leg(k, r(z1)), z1], lerp(2.1, 1.15, i / n), Math.floor(i / 2) % 2 ? red : white, 'paint') }
    for (const z of [57, 119, 171, 204, DECK]) { const a = leg(k, r(z)), b = leg(k + 1, r(z)), deep = z === DECK ? 2.6 : 3.4; for (const h of [0, deep]) m.bar([...a, z - h], [...b, z - h], z === DECK ? 0.8 : 0.6, red); for (let i = 0; i < 6; i++) m.bar([...mix(a, b, i / 6), z - (i % 2 ? deep : 0)], [...mix(a, b, (i + 1) / 6), z - (i % 2 ? 0 : deep)], 0.28, red) }
    // Thin ties cross each upper face.
    for (const [z0, z1] of [[119, 171], [171, 204], [204, DECK]]) { m.bar([...leg(k, r(z0)), z0], [...leg(k + 1, r(z1)), z1 - 3], 0.16, white); m.bar([...leg(k + 1, r(z0)), z0], [...leg(k, r(z1)), z1 - 3], 0.16, white) }
    const p = leg(k, r(DECK)), top = H - [0, 4, 8][k]; for (let i = 0; i < 5; i++) m.bar([...p, lerp(DECK, top, i / 5)], [...p, lerp(DECK, top, (i + 1) / 5)], lerp(1.05, 0.35, i / 5), i % 2 ? red : white); m.box(p[0] - 3, p[0] + 3, p[1] - 3, p[1] + 3, DECK, DECK + 1.2, red, 'paint', true); m.turned(p[0], p[1], [[0.5, top], [0.5, top + 0.9]], '#ff5a3c', 'lamp', 6)
  }
  m.block(square(15), -1, 9, { tint: '#b9b4a8', stuff: 'concrete', pitch: 4, tall: 4.5, win: [1.8, 1.5, 1.2] })
  return m
}
/** Eight sails of white stone that rise from the corners of a square to a cross, with a strip of glass at the end of each arm. */
export function stMary(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, turn), sheer = '#bdb9ae', up = m.roof - l.h, roof = up + 66.6, B = up + 22, H = 31.5, [cx, cy] = m.mine(l.hub ?? mid), shift = (p: Vec): Vec => [p[0] + cx, p[1] + cy]
  m.round(m.ring, -1, m.roof, { tint: '#a39d8f', pitch: 5, tall: 7, win: [2.4, 2.6, 2], share: 0.4 }); m.flat(m.ring, m.roof, '#b8b0a1', 'concrete')
  m.round(square(26).map(shift), m.roof, B - 4, { tint: '#6d6a62', pitch: 3.2, tall: 11, win: [3, 10, 0.4], fill: 'curtain', frame: 1 })
  for (const p of [[-29, -29], [29, -29], [29, 29], [-29, 29]] as Vec[]) { const [a, b] = shift(p); m.box(a - 3.2, a + 3.2, b - 3.2, b + 3.2, m.roof, B - 3, sheer, 'concrete') }
  m.loft(square(38).map(shift), B - 4.6, square(38.4).map(shift), B - 3.6, sheer, 'concrete'); m.flat(square(38).map(shift), B - 4.6, '#a8a49a', 'concrete', -1); m.loft(square(38.4).map(shift), B - 3.6, square(H).map(shift), B, sheer, 'concrete')
  for (let q = 0; q < 4; q++) for (const side of [-1, 1]) {
    // From the middle of a side to its corner; the corner goes to the middle of the church as it climbs, the arm hardly moves.
    const spin = ([a, b]: Vec): Vec => shift([[a, b], [-b, a], [-a, -b], [b, -a]][q] as Vec), N = 12, M = 6, at = (i: number, j: number): P3 => { const t = i / N, arm: Vec = [lerp(H, 19.5, t), side * 0.9], corner: Vec = [lerp(H, 0.9, t), side * lerp(H, 0.9, t)]; return [...spin(mix(arm, corner, j / M)), lerp(B, roof, t)] }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); if (side > 0) m.quad(a, b, c, d, sheer, 'concrete'); else m.quad(b, a, d, c, sheer, 'concrete') }
    if (side > 0) { const e = (z: number, t: number, o: number): P3 => [...spin([lerp(H, 19.5, t) - 0.25, o]), z]; m.quad(e(B, 0, -0.9), e(B, 0, 0.9), e(roof, 1, 0.9), e(roof, 1, -0.9), '#41566b', 'marble'); m.quad([...spin([0, -0.9]), roof], [...spin([19.5, -0.9]), roof], [...spin([19.5, 0.9]), roof], [...spin([0, 0.9]), roof], sheer, 'concrete') }
  }
  const [a, b] = shift([0, 0]); m.bar([a, b, roof], [a, b, roof + 17], 0.32, '#c9a44c', 'metal'); m.bar([a - 2.6, b, roof + 12], [a + 2.6, b, roof + 12], 0.32, '#c9a44c', 'metal')
  return m
}

/** A glasshouse painted white: a dome over the middle, two long wings with round roofs, and a lodge at each end. */
export function conservatory(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 0)), white = '#cdd1cd', pane = '#8fa09f', ribs = (a: Vec[], z0: number, b: Vec[], z1: number) => { m.loft(a, z0, b, z1, pane, 'paint') }
  const wall: Skin = { tint: white, stuff: 'paint', trim: white, pitch: 1.25, tall: 3.2, win: [1.05, 2.3, 0.7], rise: 0.25, panes: 'steel', frame: 0 }
  /** A house with a round roof along x or y, with a rib every metre and a quarter. */
  const vault = (x0: number, x1: number, y0: number, y1: number, z0: number, high: number, along: 'x' | 'y') => {
    m.round(rect(x0, x1, y0, y1), -1, z0, wall); const n = 8, w = along === 'x' ? (y1 - y0) / 2 : (x1 - x0) / 2, c = along === 'x' ? (y0 + y1) / 2 : (x0 + x1) / 2, [a, b] = along === 'x' ? [x0, x1] : [y0, y1], p = (d: number, i: number, o = 0): P3 => { const t = (i / n) * Math.PI, u = c - Math.cos(t) * (w + o) * (along === 'x' ? 1 : -1), z = z0 + Math.sin(t) * (high + o); return along === 'x' ? [d, u, z] : [u, d, z] }
    for (let i = 0; i < n; i++) { m.quad(p(a, i), p(b, i), p(b, i + 1), p(a, i + 1), pane, 'paint'); for (let d = a, k = Math.round((b - a) / 1.25), s = (b - a) / k; d <= b + 0.01; d += s) m.bar(p(d, i, 0.05), p(d, i + 1, 0.05), 0.07, white) }
    for (const d of [a, b]) m.plate(along === 'x' ? 'x' : 'y', Array.from({ length: n + 1 }, (_, i): Vec => { const q = p(d, i); return [along === 'x' ? q[1] : q[0], q[2]] }), d - 0.05, d + 0.05, white, 'paint')
    m.bar(p(a, n / 2, 0.25), p(b, n / 2, 0.25), 0.14, white)
  }
  // The outline's own middle is where its two arms meet; it looks south.
  const X = 2, Y = 4; vault(-34, X - 8, Y - 4.6, Y + 4.6, 3, 3.6, 'x'); vault(X + 8, 36, Y - 4.6, Y + 4.6, 3, 3.6, 'x'); vault(-34, -25, -14, Y + 9, 3, 4, 'y'); vault(29, 38, -9, Y + 9, 3, 4, 'y'); vault(X - 3.4, X + 3.4, -13.5, Y - 6, 3.2, 3.4, 'y')
  const oct = (r: number) => circle(X, Y, r, 16); m.round(oct(9.4), -1, 6, { ...wall, tall: 3.4 }); m.band(oct(9.4), 5.8, 6.2, 0.35, white, 'paint')
  let last: [number, number] = [9.2, 6.2]; for (let i = 1; i <= 9; i++) { const a = (i / 9) * 1.4, q: [number, number] = [Math.cos(a) * 9.2, 6.2 + Math.sin(a) * 9.6]; ribs(oct(last[0]), last[1], oct(q[0]), q[1]); oct(1).forEach((_, k) => { for (const h of [0, 0.5]) { const t = ((k + h) / 16) * 2 * Math.PI, g = h ? Math.cos(Math.PI / 16) : 1; m.bar([X + Math.cos(t) * last[0] * g, Y + Math.sin(t) * last[0] * g, last[1]], [X + Math.cos(t) * q[0] * g, Y + Math.sin(t) * q[0] * g, q[1]], h ? 0.05 : 0.1, white) } }); last = q }
  m.turned(X, Y, [[last[0], last[1]], [1.7, last[1]], [1.7, last[1] + 1.5], [2, last[1] + 1.5], [1.2, last[1] + 2.5], [0.1, last[1] + 3.6]], white, 'paint', 12)
  return m
}
