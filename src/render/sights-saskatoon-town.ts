// Saskatoon's Civic Square, downtown, River Landing and Broadway: City Hall, Hotel Senator, the Sturdy Stone Building, the Remai Modern, the Vimy bandshell, the Broadway Theatre and the old CP station. FRQ-60.
// Where they stand and their outlines are the pack's (streets.landmarks). How high each part is was read off the height surveys of 2019 and 2021.
// The shapes are our own simplified models, made after looking at dated photos on Wikimedia Commons: City Hall 2007, 2008 and 2024, the Remai 2024, the bandshell 2013, Hotel Senator 2008 and 2024, the theatre 2008 and 2020, the station 2007. No photo is stored or copied.
// INVENTED: sizes of windows and trims, how far floors stand out over the ground, and the sides no photo shows; for the Sturdy Stone Building, of which no free photo was found, everything but its outline and heights.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { boxOf, grown, Model, type P3, quarter, rect, type Skin } from './model.ts'
import { eight, lancet, lerp, spire } from './sights-parts.ts'
import { strokes } from './sights-letters.ts'

/** Buff brick with strips of windows in pale frames: a high block in the middle and four lower wings. y runs towards 3rd Avenue. */
export function cityHall(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 77)), brick = '#ad8560', pale = '#c9c4b8', roof = '#8c8a85', skin: Skin = { tint: brick, stuff: 'brickTan', trim: pale, pitch: 2.35, tall: 3.5, win: [1.65, 1.75, 1.05], panes: 'single', frame: 4 }
  // Between two storeys of brick runs a strip of pale panels, and the windows stand in it.
  const wing = (ring: Vec[], floors: number, h: number) => { const f = h / (floors + 0.25); m.round(ring, -1, h, { ...skin, tall: f }); m.flat(ring, h, roof); m.band(ring, h - 0.25, h + 0.15, 0.12, pale, 'concrete'); for (let i = 0; i < floors; i++) for (const z of [i * f + 0.8, i * f + 2.95]) ring.forEach((a, k) => { const b = ring[(k + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Vec = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = (s: number, o: number, y: number): P3 => [a[0] + u[0] * s + n[0] * o, a[1] + u[1] * s + n[1] * o, y]; if (L > 9) m.quad(p(1.2, 0.05, z), p(L - 1.2, 0.05, z), p(L - 1.2, 0.05, z + 0.2), p(1.2, 0.05, z + 0.2), pale, 'concrete') }) }
  wing([[-45.9, -31.2], [-31.8, -37.3], [-17.1, -2.9], [-34.1, -2.3]], 4, 14); wing(rect(-32.4, -16.6, 11, 28.2), 4, 14.8); wing(rect(16, 44.4, -29, 17.6), 4, 14); wing(rect(12.8, 37.2, 17.4, 36.4), 3, 10.2)
  wing(rect(-37.2, 16.2, -3.2, 13), 5, 17.5); wing(rect(7.2, 16.4, -15.4, -3), 5, 17.5); m.block(rect(-19.5, -11, 2, 12.4), 17, 22.3, { tint: pale, stuff: 'concrete' }, roof); m.block(rect(9, 19.4, -15, -4.6), 17, 22, { tint: pale, stuff: 'concrete' }, roof)
  // The way in from the square, under a canopy.
  m.block(rect(-9, 11, 12, 15.4), -1, 4, { tint: '#4c4640', stuff: 'metal', trim: '#8f8a80', pitch: 2.2, tall: 4, win: [2, 3.3, 0.1], fill: 'curtain', frame: 4 }, roof); m.box(-10.4, 12.4, 12.6, 18, 4, 5, pale, 'concrete', true)
  return m
}
/** A slab of bare concrete on a wide foot: shops, floors of parking behind parapets, and offices with deep windows over them. x runs towards 3rd Avenue. */
export function sturdyStone(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 164)), T = l.h, grey = '#a8a196', dark = '#33373a', roof = '#89867f'
  m.block(rect(-45, 45, -25.2, 25.2), -1, 9.6, { tint: grey, stuff: 'concrete', trim: '#6d675e', pitch: 5, tall: 4.8, win: [4, 3, 0.8], fill: 'curtain', frame: 4 }, roof); m.round(rect(-43.5, 44, -19.6, 19.6), 9.6, 22.4, { tint: dark, stuff: 'concrete' })
  for (let i = 0; i < 4; i++) { const z = 10.2 + i * 3.2; m.box(-44.2, 44.7, -21, 21, z, z + 1.7, grey, 'concrete', true) } for (let i = 0; i <= 10; i++) { const x = lerp(-43, 43.5, i / 10); for (const s of [-1, 1]) m.box(x - 0.6, x + 0.6, s * 21 - 0.35, s * 21 + 0.35, 9.6, 23, grey, 'concrete') }
  m.block(rect(-43, 44, -18.4, 18.4), 22.4, T, { tint: grey, stuff: 'concrete', trim: '#958e82', pitch: 2.9, tall: (T - 22.4) / 5, win: [2.1, 1.9, 0.9], panes: 'single', frame: 1 }, roof); for (let i = 0; i <= 15; i++) { const x = lerp(-42.6, 43.6, i / 15); for (const s of [-1, 1]) m.box(x - 0.3, x + 0.3, Math.min(s * 18.4, s * 19.2), Math.max(s * 18.4, s * 19.2), 22.4, T + 0.6, grey, 'concrete', true) }
  m.block(rect(-1, 16, -7, 7), T, 43.3, { tint: grey, stuff: 'concrete' }, roof); m.block(rect(-33, -28, -7, -3), T, 43, { tint: grey, stuff: 'concrete' }, roof)
  return m
}
/** Long boxes stacked across each other, copper red and pale glass, that reach out over the riverbank path and over the drive. Axes run with the compass, about the middle of the survey's window. Whoever rides or walks under it has 6 m over the head. */
export function remai(l: Landmark, city: City): Model {
  const m = new Model(l, city, [-410.9, -100.1], 0), red = '#74493c', deep = '#5e392e', glass = '#9fb0b6', dark = '#2b3033', roof = '#86837d', U = 6.2
  const mesh: Skin = { tint: red, stuff: 'metal', trim: '#5e392e', pitch: 1.2, tall: 13.8 }, sky: Skin = { tint: '#a9bccb', pitch: 1.7, tall: 6.4, mirror: true }, lobby: Skin = { tint: dark, stuff: 'metal', trim: dark, pitch: 2.6, tall: 6.2, win: [2.5, 5.9, 0.1], fill: 'curtain', panes: 'single', frame: 1, low: true }
  // The ground floor stands back from every edge towards the river; copper comes down to the ground on the west and north.
  m.round(rect(-29.5, -6, -27.5, -9), -1, U, lobby); m.round(rect(-6, 34, -31.5, -10), -1, U, lobby); m.round(rect(-5.5, 0, -9, 23), -1, U, lobby); m.round(rect(-31, -5.4, -9.5, 36.8), -1, U, { ...mesh, tall: 7 }); for (const [y0, y1] of [[-9, -2], [22, 27]]) m.face([-31.06, y1, 0.2], [-31.06, y0, 0.2], [-31.06, y0, 5.6], [-31.06, y1, 5.6], lobby, 0.2, 1)
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: Skin, top = roof) => { const r = rect(x0, x1, y0, y1); m.block(r, z0, z1, k.mirror ? k : { ...k, tall: z1 - z0 }, top); m.flat(r, z0, k.mirror ? '#b89a86' : '#6b483c', 'metal', -1); m.band(r, z1 - 0.3, z1 + 0.25, 0.05, k.mirror ? '#d3d8da' : deep, 'metal'); if (!k.mirror) for (let z = z0 + 2.7; z < z1 - 1; z += 2.7) m.loft(grown(r, 0.03), z, grown(r, 0.03), z + 0.09, deep, 'metal') }
  box(-31.5, -5, -8.6, 37.2, U, 19.9, mesh); box(-32, -6.6, -40.6, -28.6, U, 21, mesh); box(0.6, 37.4, -34, -8.6, U, 20.1, mesh); m.face([2, -34.06, 7.6], [36, -34.06, 7.6], [36, -34.06, 13], [2, -34.06, 13], { ...lobby, tint: glass }, 7.6, 1); box(-31.8, 1, -29, -8.4, U, 20, mesh); box(-6, 0.9, -8.6, 24.4, U, 20, mesh)
  box(-18.6, 0.8, -8.6, 24.4, 19.9, 27, mesh); box(-39, 8.4, -29.2, -8.6, 20, 26.3, sky); m.block(rect(-7.4, -1.4, -23, -10.4), 26, 28.7, { tint: '#8f8d88', stuff: 'metal' }, roof)
  // The roof over the drive has its posts beside it, not in it.
  m.box(34, 46, -31, -9.8, 11.6, 13, '#6f6a63', 'metal', true); for (const y of [-29.5, -20, -11.2]) m.post(37.2, y, 0.3, 0.3, -1, 11.6, '#4a4643', 8, 'metal')
  return m
}
/** An eight-sided bandstand of white concrete: pillars, a grey frieze and a stepped roof with an urn. */
export function vimy(l: Landmark, city: City): Model {
  const m = new Model(l, city, boxOf(l.pts).mid, boxOf(l.pts).turn), white = '#d9d7cf', grey = '#8c959d', ring = (r: number) => eight(0, 0, r), T = m.top
  m.loft(ring(5.6), -1, ring(5.6), 0.45, '#b9b6ad', 'concrete'); m.flat(ring(5.6), 0.45, '#8c8a80', 'concrete'); m.loft(ring(3.9), 0.4, ring(3.9), 0.95, white, 'concrete'); m.flat(ring(3.9), 0.95, '#a7a49b', 'concrete')
  for (const [x, y] of ring(3.45)) { const a = Math.atan2(y, x), c = Math.cos(a) * 0.3, s = Math.sin(a) * 0.3, p: Vec[] = [[x - c + s, y - s - c], [x + c + s, y + s - c], [x + c - s, y + s + c], [x - c - s, y - s + c]]; m.loft(p, 0.95, p, 4.1, white, 'concrete') } const rail = ring(3.4); rail.forEach((a, i) => { if (i === 5) return; const b = rail[(i + 1) % 8]; for (const z of [1.15, 1.85]) m.bar([...a, z], [...b, z], 0.035, '#2c2d2c'); m.bar([...a, 1.15], [...b, 1.85], 0.025, '#2c2d2c'); m.bar([...a, 1.85], [...b, 1.15], 0.025, '#2c2d2c') })
  for (const [r, z0, z1, tint] of [[3.8, 4.1, 4.4, white], [3.7, 4.4, 5.15, grey], [3.95, 5.15, 5.4, white], [3.3, 5.4, 5.8, white], [2.9, 5.8, T - 0.9, white]] as const) { m.loft(ring(r), z0, ring(r), z1, tint, 'concrete'); m.flat(ring(r), z1, white, 'concrete'); m.flat(ring(r), z0, '#bfbdb5', 'concrete', -1) } m.flat(ring(3.8), 4.1, '#c4c2ba', 'concrete', -1); spire(m, ring(2.7), T - 0.9, T - 0.35, white, 'concrete'); m.turned(0, 0, [[0.3, T - 0.5], [0.16, T - 0.3], [0.32, T + 0.1], [0.05, T + 0.35]], white, 'concrete', 8)
  return m
}
/** Three storeys on a corner, plaster over yellow brick, with an eight-sided bay at the corner and a balcony on columns over the door. The front to 21st Street is at -x. */
export function senator(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -105)), wall = '#9a8f80', brick = '#b1946a', dark = '#4d4844', H = 11.4, skin: Skin = { tint: wall, stuff: 'plaster', trim: '#b9ae9d', pitch: 3, tall: 3.5, win: [1.25, 1.9, 0.9], rise: 0.35, frame: 0, round: 'stone' }
  m.round(m.ring, -1, 4, { tint: brick, stuff: 'brickTan', trim: '#c9b48d', pitch: 3, tall: 4, win: [1.7, 2.3, 0.9], panes: 'single', frame: 7, low: true }); m.band(m.ring, 3.9, 4.3, 0.15, '#c9b48d'); m.round(m.ring, 4.3, H, skin); m.band(m.ring, H - 0.8, H - 0.3, 0.5, dark, 'paint'); m.round(m.ring, H - 0.3, H + 0.7, { tint: wall, stuff: 'plaster' }); m.flat(m.ring, H + 0.1, '#85817a')
  const bay: Vec[] = [[-13.1, 16.6], [-15.2, 18.3], [-17.9, 18.3], [-19.8, 16.9], [-19.9, 13.9], [-17.7, 12.3], [-14.6, 13]]; m.block(bay, H, H + 1.8, { tint: wall, stuff: 'plaster' }, '#85817a'); m.bar([-16.8, 15.4, H + 1.8], [-16.8, 15.4, H + 8], 0.06, '#c9c9c4')
  m.box(-24.4, -17.6, 4.6, 11.6, 4, 4.9, '#c7a46a', 'paint', true); m.round(rect(-24.4, -18, 4.6, 11.6), 4.9, 6.1, { tint: wall, stuff: 'plaster' }); m.flat(rect(-24.4, -18, 4.6, 11.6), 5, '#85817a'); for (const y of [5.2, 11]) { m.box(-24.3, -23.1, y - 0.6, y + 0.6, -1, 1.6, brick, 'brickTan'); m.post(-23.7, y, 0.34, 0.3, 1.6, 4, '#c4b79d', 8) }
  return m
}
/** A cinema of 1946 in white plaster with blue bands: a marquee over the pavement and an upright sign, both lit after dark. x runs towards Broadway Avenue. */
export function broadway(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 180)), F = 21.5, white = '#dcd9d6', blue = '#3f7d9c', dark = '#2c3a44', H = l.h
  m.block(rect(-21.5, F, -7.4, 7.4), -1, H, { tint: '#a89a8c', stuff: 'brickOld' }, '#85817a'); m.plate('x', [[-7.4, -1], [7.4, -1], [7.4, H + 0.3], [-7.4, H + 0.9]], F, F + 0.25, white, 'plaster'); const O = F + 0.25, strip = (y0: number, y1: number, z0: number, z1: number, tint: string, out = 0.05, stuff: 'paint' | 'metal' | 'lamp' = 'paint') => m.box(O - 0.1, O + out, y0, y1, z0, z1, tint, stuff)
  for (const z of [4.05, 5.6]) strip(-7.4, 7.4, z, z + 0.16, blue); m.plate('x', [[-7.4, H + 0.7], [7.4, H + 0.1], [7.4, H + 0.35], [-7.4, H + 0.95]], O - 0.2, O + 0.1, blue, 'paint')
  for (const y of [-5.4, 2.4]) { strip(y - 1.15, y + 1.15, 4.25, 5.6, blue, 0.04); strip(y - 1, y + 1, 4.35, 5.5, dark, 0.07, 'metal') } strip(-6.6, -4.3, 0.5, 3, '#8fa7b0', 0.05, 'metal'); for (const y of [-1.6, 5.6]) { strip(y - 0.95, y + 0.95, 0, 2.7, blue, 0.05); for (const q of [-0.42, 0.42]) strip(y + q - 0.2, y + q + 0.2, 0.7, 2.2, dark, 0.08, 'metal') } strip(1.1, 2.9, 0.6, 2.7, dark, 0.06, 'metal')
  // The marquee: three lit boards between blue edges, on a wedge that hangs from the wall.
  const plan: Vec[] = [[O, -3.6], [O + 2.1, -1.8], [O + 2.1, 5.6], [O, 7.3]], z0 = 3, z1 = 4.75; m.loft(plan, z0, plan, z1, blue, 'paint'); m.flat(plan, z1, blue, 'paint'); m.flat(plan, z0, '#e9e2cc', 'lamp', -1)
  for (let i = 0; i < 3; i++) { const a = plan[i], b = plan[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Vec = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], p = (t: number, z: number, o: number): P3 => [lerp(a[0], b[0], t) + n[0] * o, lerp(a[1], b[1], t) + n[1] * o, z], e = 0.22 / L; m.quad(p(e, z0 + 0.3, 0.04), p(1 - e, z0 + 0.3, 0.04), p(1 - e, z1 - 0.25, 0.04), p(e, z1 - 0.25, 0.04), '#f1ecd9', 'lamp'); for (const z of [z0 + 0.72, z0 + 1.1]) m.quad(p(e, z, 0.06), p(1 - e, z, 0.06), p(1 - e, z + 0.03, 0.06), p(e, z + 0.03, 0.06), '#8d8a80', 'paint') }
  // The upright sign stands out over the marquee and reads from both ways along the street. y is its thin side.
  const Y = 5, Z = 11.8, X0 = O + 0.1, X1 = O + 1.6; m.box(X0, X1, Y - 0.28, Y + 0.28, z1 - 0.1, Z - 0.5, blue, 'paint'); m.plate('y', [[X0 - 0.9, Z - 0.5], [X1, Z - 0.5], [X1, Z - 0.15], [X1 - 0.35, Z + 0.1], [X0 - 0.9, Z + 0.1]], Y - 0.28, Y + 0.28, blue, 'paint'); for (const s of [1, -1] as const) strokes(m, 'BROADWAY', (X0 + X1) / 2, Y + s * 0.33, Z - 1.35, 0.68, s, undefined, '#f4efe0', true)
  return m
}
/** A long low station of yellow brick on a stone foot, under a steep roof that hangs far over on brackets; two storeys and an eight-sided turret near its north-east end. The tracks are at -y. */
export function cpStation(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -135)), T = m.top, brick = '#9d8a66', stone = '#a5a094', wood = '#5a2a26', slate = '#5f6062', skin: Skin = { tint: brick, stuff: 'brickTan', trim: stone, pitch: 3.6, tall: 4.4, win: [1.7, 2, 1.3], frame: 5, panes: 'two' }
  const body = rect(-45, 45, -6.2, 6.2); m.round(body, -1, 1, { tint: stone }); m.band(body, 0.9, 1.1, 0.12, stone); m.round(body, 1, 4.6, skin, body); const eave = rect(-47, 47, -8.2, 8.2); m.flat(eave, 4, wood, 'paint', -1); m.loft(eave, 4, eave, 4.25, '#cfc7b4', 'paint'); m.ridge(-47, 47, -8.2, 8.2, 4.25, 8.4, slate, 'shingles', 8)
  for (let i = 0; i <= 16; i++) { const x = lerp(-44, 44, i / 16); for (const s of [-1, 1]) m.bar([x, s * 6.2, 2.4], [x, s * 7.9, 4], 0.11, wood) }
  // The two-storey part, small dormers along the roof, and the turret by the tracks.
  m.round(rect(-34, -12, -5.6, 5.6), 4, 8.2, { ...skin, tall: 4.2 }); m.ridge(-35.2, -10.8, -6.8, 6.8, 8.2, T - 0.4, slate, 'shingles', 5.5); m.flat(rect(-35.2, -10.8, -6.8, 6.8), 8.2, wood, 'paint', -1); for (const x of [0, 16, 32]) { m.round(rect(x - 2, x + 2, -4.6, 4.6), 5, 7.6, { tint: '#6e3530', stuff: 'wood', pitch: 1.3, tall: 2.6, win: [0.9, 1, 1], frame: 5 }); m.ridge(x - 2.7, x + 2.7, -5.4, 5.4, 7.6, 9.4, slate, 'shingles', 2.6) }
  const t = (r: number) => eight(-21, -5.6, r); m.round(t(3.5), 1, 9, { ...skin, pitch: 2.9, tall: 4 }); m.band(t(3.5), 8.7, 9.1, 0.5, '#cfc7b4', 'paint'); spire(m, t(4.2), 9.1, T + 0.4, slate); m.post(-21, -5.6, 0.12, 0.28, T + 0.2, T + 1, stone, 6); m.box(-9.5, -8.3, 1, 2.2, 7, 11.4, '#7d4636', 'brickRed'); lancet(m, 'y', 1, 6.24, -23, 0.2, 2.2, 3.2, wood, 'paint', true)
  return m
}
