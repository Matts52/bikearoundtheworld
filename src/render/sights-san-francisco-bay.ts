// Sights of San Francisco's north and east shores and of Nob Hill: Saints Peter and Paul, Grace Cathedral, Oracle Park and the Ghirardelli sign. FRQ-59.
// Where they stand and their outlines are the pack's (streets.landmarks); towers, spires, stands and masts stand, and are as high, as the laser survey of downtown of 2023 (USGS) saw them.
// The shapes are our own simplified models, made after looking at dated photos on Wikimedia Commons: Saints Peter and Paul 2013, 2017 and 2025, the ballpark 2006, 2008 and 2016, the Ghirardelli sign 2013, and Grace Cathedral from Huntington Park and from California Street (looked at December 2026). No photo is stored or copied.
// INVENTED: sizes of windows, trims and rows of seats, and how the frame of the sign is braced.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { boxOf, circle, Model, type P3, quarter, rect, type Skin, square } from './model.ts'
import { cross, disc, eight, hall, lancet, lerp, pinnacles, spire } from './sights-parts.ts'
import { strokes } from './sights-letters.ts'

/** A white church with two lace-like spires over Washington Square. x runs south, to the square. */
export function peterPaul(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -81)), up = m.roof - l.h, white = '#d8d1c1', pale = '#e4decf', dark = '#4a4742', gold = '#c9a44c', C = 6.05
  const skin: Skin = { tint: white, trim: pale, pitch: 5, tall: 11, win: [1.5, 5.5, 3], rise: 0.75, frame: 1, panes: 'steel' }
  m.round(m.ring, -1, up + 13.4, skin); m.flat(m.ring, up + 13.4, '#a39d91'); hall(m, 'x', -23.5, 23.6, -8, 20, up + 21, up + 26.5, skin, '#8d8a83', 0.3, 'roof')
  // The front: a gable between the towers, a rose window, an arcade under it and the great door.
  const F = 24.1; m.plate('x', [[-8.6, -1], [20.8, -1], [20.8, up + 23], [16.3, up + 26.4], [C + 6, up + 23.6], [C, up + 30.4], [C - 6, up + 23.6], [-4.2, up + 26.4], [-8.6, up + 23]], F - 1, F, white); cross(m, F - 0.5, C, up + 30.4, 3.2, gold, 'y')
  m.box(F, F + 0.25, -8.6, 20.8, up + 14.6, up + 15.1, pale); m.box(F, F + 0.25, -8.6, 20.8, up + 11.6, up + 12, pale); for (let i = 0; i < 17; i++) lancet(m, 'x', 1, F + 0.03, lerp(-7.6, 19.7, i / 16), up + 12.1, 0.8, 2.3, dark, 'metal', true)
  disc(m, 'x', 1, F + 0.05, C, up + 19.4, 2.7, pale, 'stone', 18); disc(m, 'x', 1, F + 0.1, C, up + 19.4, 2.2, '#3c434d', 'metal', 18); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; m.bar([F + 0.14, C, up + 19.4], [F + 0.14, C + Math.cos(a) * 2.2, up + 19.4 + Math.sin(a) * 2.2], 0.08, pale, 'stone') }
  for (const [w, h, o, tint] of [[8, 10, 0.06, pale], [6.8, 9.2, 0.1, '#bfb7a6'], [5.6, 8.4, 0.14, pale], [4.4, 7.6, 0.18, '#aba392'], [3, 5.4, 0.22, '#3a2f28']] as const) lancet(m, 'x', 1, F + o, C, up + 0.4, w, h, tint, 'stone', true)
  for (const y of [-4.2, 16.3]) { lancet(m, 'x', 1, F + 0.06, y, up + 0.3, 2.6, 4.4, dark, 'metal', true); disc(m, 'x', 1, F + 0.06, y, up + 8.6, 1.5, '#c3bbaa', 'stone', 12) }
  for (const y of [-8.2, 0, 12.1, 20.4]) m.box(F, F + 0.6, y - 0.6, y + 0.6, -1, up + 23, white)
  // The towers.
  for (const y of [-4.2, 16.3]) {
    const X = 19.7, side = (h: number) => square(h, X, y); m.round(side(4.3), up + 12, up + 25, { tint: white }); m.band(side(4.3), up + 24.6, up + 25.2, 0.3, pale); pinnacles(m, X, y, 3.9, 0.55, up + 25, up + 28.4, up + 31.6, pale)
    m.loft(side(3.3), up + 25, side(3.3), up + 35.6, white); for (const s of [1, -1] as const) { for (const ax of ['x', 'y'] as const) { const c = ax === 'x' ? X : y, o = ax === 'x' ? y : X; lancet(m, ax, s, c + s * 3.34, o, up + 26, 3.4, 5.6, pale, 'stone', true); lancet(m, ax, s, c + s * 3.4, o, up + 26.2, 2.6, 5, dark, 'metal', true); disc(m, ax, s, c + s * 3.36, o, up + 33.4, 0.95, ax === 'x' && s > 0 && y < 0 ? '#e9e4d6' : '#8b8579', ax === 'x' && s > 0 && y < 0 ? 'lamp' : 'stone', 12) } }
    m.band(side(3.3), up + 35.2, up + 36, 0.35, pale); pinnacles(m, X, y, 2.9, 0.42, up + 36, up + 39, up + 42.6, pale)
    m.loft(eight(X, y, 2.1), up + 36, eight(X, y, 1.9), up + 46.4, white); for (let i = 0; i < 4; i++) { const s = i % 2 ? -1 : 1, ax = i < 2 ? 'x' : 'y'; lancet(m, ax, s, (ax === 'x' ? X : y) + s * 2.1, ax === 'x' ? y : X, up + 38.6, 0.95, 5.6, dark, 'metal', true) } m.band(eight(X, y, 1.9), up + 46.2, up + 46.8, 0.35, pale); spire(m, eight(X, y, 1.75), up + 46.8, up + 56.4, pale, 'stone'); cross(m, X, y, up + 56, 2.6, gold, 'y')
  }
  return m
}

/** Bare concrete in the manner of a French cathedral: two square towers towards Taylor Street, a rose window between them, a long nave and a thin spire over the crossing. x runs east. */
export function grace(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 9)), up = m.roof - l.h, stone = '#aaa498', pale = '#b9b3a6', dark = '#41454a', roof = '#76797a'
  const tall: Skin = { tint: stone, stuff: 'concrete', trim: pale, pitch: 5.8, tall: 11, win: [2.1, 6.6, 2.4], rise: 1.5, frame: 1, panes: 'steel' }
  m.round(m.ring, -1, up + 18.8, { ...tall, tall: 14, win: [2.2, 7, 5] }); m.flat(m.ring, up + 18.8, '#918d84')
  // The aisles lean against the nave, whose windows stand over them; buttresses part the bays.
  m.round(rect(-40, 36, -9.4, 9), up + 18, up + 31, tall); m.ridge(-44, 38, -9.8, 9.4, up + 31, up + 39.4, roof, 'metal'); hall(m, 'y', -18.6, -7.6, -21.8, 21.8, up + 30, up + 36.5, tall, roof, 0.6, 'metal')
  m.round(circle(-40, -0.4, 8.6, 10), up + 14, up + 29.5, { ...tall, pitch: 5.2 }); spire(m, circle(-40, -0.4, 9, 10), up + 29.5, up + 37, roof, 'metal')
  for (let x = -1; x <= 33; x += 5.8) for (const s of [-1, 1]) { const y = s < 0 ? -14.1 : 12.7; m.box(x - 0.55, x + 0.55, Math.min(y, y - s * 1.6), Math.max(y, y - s * 1.6), up, up + 24.6, pale, 'concrete'); m.quad([x - 0.4, y - s, up + 24], [x + 0.4, y - s, up + 24], [x + 0.4, s * 9.2, up + 28.6], [x - 0.4, s * 9.2, up + 28.6], pale, 'concrete'); m.quad([x + 0.4, y - s, up + 22.8], [x - 0.4, y - s, up + 22.8], [x - 0.4, s * 9.2, up + 27.4], [x + 0.4, s * 9.2, up + 27.4], pale, 'concrete') }
  // The front.
  const F = 47.9, C = -0.6; m.plate('x', [[-6.2, -1], [5.2, -1], [5.2, up + 32], [C, up + 38.6], [-6.2, up + 32]], 45, F, stone, 'concrete'); disc(m, 'x', 1, F + 0.05, C, up + 25, 4.4, pale, 'concrete', 20); disc(m, 'x', 1, F + 0.1, C, up + 25, 3.8, '#34455e', 'metal', 20); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI; m.bar([F + 0.14, C, up + 25], [F + 0.14, C + Math.cos(a) * 3.8, up + 25 + Math.sin(a) * 3.8], 0.09, pale, 'concrete') }
  for (const [w, h, o, tint] of [[7, 11.5, 0.06, pale], [5.6, 10, 0.1, '#8d887d'], [3.6, 6.4, 0.14, '#a58a4c']] as const) lancet(m, 'x', 1, F + o, C, up + 1, w, h, tint, 'concrete'); m.box(46, 52, -9, 8, -1, up + 0.8, pale, 'concrete')
  for (const y of [-11.2, 9.9]) {
    const X = 41, h = 4.9, side = (q: number) => square(q, X, y); m.round(side(h), up + 14, up + 45.4, { tint: stone, stuff: 'concrete' }); m.round(side(h), -1, up + 14, { tint: stone, stuff: 'concrete' })
    for (const ax of ['x', 'y'] as const) for (const s of [1, -1] as const) { const c = (ax === 'x' ? X : y) + s * (h + 0.04), o = ax === 'x' ? y : X; for (const k of [-1.9, 1.9]) { lancet(m, ax, s, c, o + k, up + 33.4, 2, 10, dark); lancet(m, ax, s, c, o + k, up + 20, 1.5, 7.4, dark) } }
    for (const [a, b] of side(h)) { m.box(a - 0.75, a + 0.75, b - 0.75, b + 0.75, -1, up + 46, pale, 'concrete'); spire(m, square(0.75, a, b), up + 46, up + 47.4, pale, 'concrete') } m.band(side(h), up + 31.4, up + 32, 0.3, pale, 'concrete'); m.band(side(h), up + 45, up + 46.6, 0.3, pale, 'concrete')
  }
  m.loft(eight(-13.6, 0.4, 2), up + 36, eight(-13.6, 0.4, 1.7), up + 51, '#8b8f8e', 'metal'); pinnacles(m, -13.6, 0.4, 1.9, 0.3, up + 44, up + 50, up + 54, '#8b8f8e'); spire(m, eight(-13.6, 0.4, 1.6), up + 51, up + 72.4, '#7f8887', 'metal'); cross(m, -13.6, 0.4, up + 71.8, 3.2, '#c9a44c', 'y')
  return m
}

/** Where a stand is cut across: the brick front on the street, the rim of the upper deck, the break between the decks and the rail at the field. */
interface Cut { front: Vec; rim: Vec; middle: Vec; rail: Vec; /** How high the rim is. */ high: number }
/** A ballpark by the water: brick towards the streets, two decks of green seats round a field, low bleachers beyond it, a score board, and an arcade along the cove. x runs north-east, y towards King Street. */
export function oraclePark(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 45)), up = city.ground.height(...m.at(0, 0)) - m.low + 0.35, brick = '#8a4a3a', band = '#cfc3ae', seats = '#2c5244', steel = '#28463d', grass = '#4d7a34', clay = '#a8704a'
  const cut = (f: Vec, r: Vec, c: Vec, i: Vec, high = 37): Cut => ({ front: f, rim: r, middle: c, rail: i, high })
  const cuts = [
    cut([-71, -43], [-57, -49], [-49, -49.5], [-40, -51], 27), cut([-100, -36], [-69, -36], [-55, -35], [-40, -36]), cut([-114, -8], [-78, -10], [-59, -9], [-42, -10]), cut([-132, 24], [-79, 20], [-59, 19], [-41, 18]), cut([-134, 58], [-76, 46], [-57, 42], [-39, 36]), cut([-127, 92], [-66, 68], [-51, 60], [-33, 49]), cut([-84, 102], [-52, 84], [-40, 72], [-23, 58]),
    cut([-40, 102.5], [-32, 95], [-25, 80], [-11, 64]), cut([0, 102.5], [0, 98], [1, 81], [3, 66]), cut([36, 102.5], [36, 98], [36, 81], [36, 67]), cut([68, 102.5], [66, 93], [63, 78], [60, 67]), cut([104, 102.5], [96, 86], [89, 74], [80, 62]), cut([131, 92], [111, 70], [100, 63], [87, 54]), cut([131, 46], [115, 45], [105, 44], [92, 43], 34),
  ], at = (p: Vec, z: number): P3 => [...p, up + z], K = 20.5
  const wall: Skin = { tint: brick, stuff: 'brickRed', trim: band, pitch: 7.4, tall: 10.4, win: [4.4, 8, 1.4], fill: 'curtain', panes: 'steel', frame: 2, low: true }
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1], b = cuts[i]
    m.face([...b.front, -1], [...a.front, -1], at(a.front, K), at(b.front, K), wall, up); m.quad(at(b.front, K), at(a.front, K), at(a.front, K + 1), at(b.front, K + 1), band, 'concrete'); m.quad(at(b.front, 10), at(a.front, 10), at(a.front, 10.6), at(b.front, 10.6), band, 'concrete')
    m.quad(at(a.front, K), at(a.rim, K), at(b.rim, K), at(b.front, K), '#7e7c76', 'roof')
    // The back of the upper deck, its seats with a cross aisle, the front of the deck over the shade, and the lower seats.
    m.quad(at(b.rim, K), at(a.rim, K), at(a.rim, a.high), at(b.rim, b.high), steel, 'metal'); const w = (p: Cut, t: number): Vec => [lerp(p.rim[0], p.middle[0], t), lerp(p.rim[1], p.middle[1], t)], h = (p: Cut, t: number) => lerp(p.high, 20, t)
    for (const [t0, t1, tint] of [[0, 0.48, seats], [0.48, 0.54, '#9a978f'], [0.54, 1, seats]] as const) m.quad(at(w(a, t0), h(a, t0)), at(w(a, t1), h(a, t1)), at(w(b, t1), h(b, t1)), at(w(b, t0), h(b, t0)), tint, 'paint')
    m.quad(at(a.middle, 16.8), at(b.middle, 16.8), at(b.middle, 20.8), at(a.middle, 20.8), '#31574a', 'paint')
    const v = (p: Cut, t: number): Vec => [lerp(p.middle[0], p.rail[0], t), lerp(p.middle[1], p.rail[1], t)]; m.quad(at(a.rim, 13), at(a.middle, 11.5), at(b.middle, 11.5), at(b.rim, 13), '#1f2f2a', 'paint'); for (const [t0, t1, tint] of [[0, 0.5, seats], [0.5, 0.56, '#9a978f'], [0.56, 1, seats]] as const) m.quad(at(v(a, t0), lerp(11.5, 2, t0)), at(v(a, t1), lerp(11.5, 2, t1)), at(v(b, t1), lerp(11.5, 2, t1)), at(v(b, t0), lerp(11.5, 2, t0)), tint, 'paint')
    m.quad(at(a.rail, 0), at(b.rail, 0), at(b.rail, 2), at(a.rail, 2), '#234637', 'paint')
  }
  // The two open ends of the stands.
  for (const [c, flip] of [[cuts[0], false], [cuts[cuts.length - 1], true]] as const) { const q = (p: P3, r: P3, s: P3, t: P3, tint: string, stuff: 'metal' | 'brickRed') => (flip ? m.quad(p, r, s, t, tint, stuff) : m.quad(r, p, t, s, tint, stuff)); q(at(c.rail, 0), at(c.middle, 0), at(c.middle, 11.5), at(c.rail, 2), steel, 'metal'); q(at(c.middle, 0), at(c.rim, 0), at(c.rim, c.high), at(c.middle, 20.5), steel, 'metal'); q([...c.rim, -1], [...c.front, -1], at(c.front, K), at(c.rim, K), brick, 'brickRed') }
  // The field: grass, the clay of the diamond with its corner at the home plate, and a track round the edge.
  const edge: Vec[] = [...cuts.map((c) => c.rail), [99, 38], [100, -10], [97, -40], [66, -76], [54, -81]]; m.flat(edge.slice().reverse(), up - 0.1, clay, 'plaster')
  const inner = edge.map(([x, y]): Vec => [lerp(26, x, 0.94), lerp(-4, y, 0.94)]); m.flat(inner.slice().reverse(), up, grass, 'plaster'); const home: Vec = [-22, 30], fan = (r: number, z: number, tint: string) => m.flat([home, ...Array.from({ length: 9 }, (_, i): Vec => { const a = ((-78 + (i / 8) * 90) * Math.PI) / 180; return [home[0] + Math.cos(a) * r, home[1] + Math.sin(a) * r] })], up + z, tint, 'plaster'); fan(39, 0.05, clay); m.flat([[-17, 24], [-11.5, 2], [13, 8], [7.5, 30]].map(([x, y]): Vec => [x, y]), up + 0.1, grass, 'plaster'); m.flat(circle(-2, 16, 2.7, 10), up + 0.14, clay, 'plaster')
  // Bleachers beyond the field, the score board on its legs, and the arcade over the cove, five metres back from the path along the water.
  m.quad(at([100, -38], 2.4), at([118, -38], 8), at([117, 40], 8), at([99, 38], 2.4), seats, 'paint'); m.quad(at([100, -38], 0), at([100, -38], 2.4), at([99, 38], 2.4), at([99, 38], 0), '#234637', 'paint'); const deck: Vec[] = [[84, -92], [91, -101], [111, -81], [133, -79], [131, -20], [118, -38], [82, -80]]; m.flat(deck, up + 7, '#96918a', 'concrete'); for (let i = 1; i < 5; i++) m.face([...deck[i - 1], -2], [...deck[i], -2], at(deck[i], 8), at(deck[i - 1], 8), { ...wall, tall: 8, win: [4.4, 5, 1] }, up); m.face([131, -20, -1], [131, 46, -1], at([131, 46], 8), at([131, -20], 8), { ...wall, tall: 8, win: [4.4, 5, 1] }, up); m.quad(at([118, -38], 8), at([131, -20], 8), at([131, 46], 8), at([117, 40], 8), '#8a877f', 'roof')
  const b0: Vec = [121, -43], b1: Vec = [84, -86], out: Vec = [-0.758, 0.652], shift = (p: Vec, o: number): Vec => [p[0] + out[0] * o, p[1] + out[1] * o], slab = (t0: number, t1: number, z0: number, z1: number, o0: number, o1: number, tint: string, stuff: 'metal' | 'lamp' | 'paint') => { const p: Vec = [lerp(b0[0], b1[0], t0), lerp(b0[1], b1[1], t0)], q: Vec = [lerp(b0[0], b1[0], t1), lerp(b0[1], b1[1], t1)], r = [shift(p, o0), shift(p, o1), shift(q, o1), shift(q, o0)].reverse(); m.loft(r, up + z0, r, up + z1, tint, stuff); m.flat(r, up + z1, tint, stuff); m.flat(r, up + z0, tint, stuff, -1) }
  slab(0.08, 0.92, 17, 41, 0, 2.4, '#20302b', 'metal'); slab(0.12, 0.88, 19, 39, 2.4, 2.6, '#1d2a3a', 'paint'); for (const t of [0.1, 0.36, 0.64, 0.9]) slab(t - 0.015, t + 0.015, -1, 41, -1.4, 0, steel, 'metal'); for (const t of [0.03, 0.97]) { slab(t - 0.03, t + 0.03, -1, 47, 0, 1, steel, 'metal'); slab(t - 0.1, t + 0.1, 47, 54, 0.4, 1, '#e8ecee', 'lamp') }
  const cove: Vec[] = [[-38, -55.3], [54, -87.5], [84, -92]]; for (let i = 1; i < cove.length; i++) { const p = cove[i - 1], q = cove[i], arcade: Skin = { tint: brick, stuff: 'brickRed', trim: band, pitch: 7, tall: 8, win: [5, 5.4, 0.3], rise: 1.6, fill: 'curtain', frame: 2 }, L = Math.hypot(q[0] - p[0], q[1] - p[1]), n: Vec = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], pi: Vec = [p[0] + n[0] * 5, p[1] + n[1] * 5], qi: Vec = [q[0] + n[0] * 5, q[1] + n[1] * 5]; m.face([...p, -2], [...q, -2], at(q, 8), at(p, 8), arcade, up, 1); m.quad(at(p, 8), at(q, 8), at(q, 9), at(p, 9), band, 'concrete'); m.quad(at(p, 9), at(q, 9), at(qi, 9), at(pi, 9), '#a39b8c', 'concrete'); m.quad(at(qi, 0), at(pi, 0), at(pi, 9), at(qi, 9), '#2c5244', 'paint') }
  // Banks of lights on the rim, and brick towers with green caps at the corners of the front.
  for (const [p, q] of [[[-79, 4], [-77, -20]], [[-75, 52], [-64, 72]], [[-18, 97], [18, 98.5]], [[48, 96.5], [72, 92]]] as [Vec, Vec][]) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n: Vec = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], inward = n[0] * (20 - p[0]) + n[1] * (10 - p[1]) > 0; for (const e of [p, q]) m.bar(at(e, 34), at(e, 56), 0.5, steel, 'metal'); const [a, b] = inward ? [q, p] : [p, q]; m.quad(at(a, 50), at(b, 50), at(b, 56), at(a, 56), '#5c6a66', 'metal'); m.quad(at(b, 50), at(a, 50), at(a, 56), at(b, 56), '#e8ecee', 'lamp') }
  for (const [x, y] of [[-72, 96.5], [112, 94.5]]) { m.round(square(7, x, y), -1, up + 29, { ...wall, pitch: 14, win: [4, 8, 1.4] }); m.band(square(7, x, y), up + 28, up + 29.4, 0.8, band, 'concrete'); spire(m, square(7.4, x, y), up + 29.4, up + 34, '#5f8a78', 'metal'); disc(m, 'y', 1, y + 7.06, x, up + 24.4, 2, '#ece6d6', 'lamp', 14) }
  return m
}

/** Letters over five metres high on a frame of steel, on a roof over the bay. They look north, and are lit after dark. */
export function ghirardelli(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 9.5)), T = m.roof, S = 5.6, foot = T - 9.4, steel = '#5d5a55', W = 19.4
  const n = 13; for (let i = 0; i <= n; i++) { const x = lerp(-W, W, i / n); m.bar([x, 0, foot], [x, 0, T - 0.6], 0.07, steel); m.bar([x, -2.6, foot], [x, 0, T - 3.4], 0.06, steel); if (i) { const w = lerp(-W, W, (i - 1) / n), z = i % 2 ? [foot, T - S] : [T - S, foot]; m.bar([w, 0, z[0]], [x, 0, z[1]], 0.05, steel) } }
  for (const z of [foot + 0.2, foot + 2, T - S - 0.3, T - S / 2]) m.bar([-W, 0, z], [W, 0, z], 0.06, steel)
  strokes(m, 'Ghirardelli', 0, 0.25, T - S, S, 1, W * 2)
  return m
}
