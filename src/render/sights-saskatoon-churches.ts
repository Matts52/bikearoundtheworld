// The churches of Saskatoon's riverbank and of 24th Street: Saint Paul's, Saint John's, Knox, and Saint Vincent of Lerins, which was Third Avenue United Church. FRQ-60.
// Where they stand and their outlines are the pack's (streets.landmarks). Eaves, ridges and towers stand, and are as high, as the height surveys of 2019 and 2021 saw them; a survey of one point a metre misses the last of a thin spire, so those of Saint Paul's and Saint John's go on 3 and 2 m past its highest point, by eye.
// The shapes are our own simplified models, made after looking at dated photos on Wikimedia Commons: Saint Paul's 2007 and 2021, Saint John's 2007 and 2015, Knox 2006, Saint Vincent of Lerins 2015, 2016 and 2024. No photo is stored or copied.
// INVENTED: sizes of windows and trims, and the sides no photo shows.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { boxOf, circle, Model, quarter, rect, type Skin, square } from './model.ts'
import { cross, disc, eight, hall, lancet, lerp, pinnacles, spire } from './sights-parts.ts'

/** Red brick with pale bands, a tower over the door, an open eight-sided belfry and a green spire. x runs towards the front. */
export function stPaul(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -107)), brick = '#70493d', stone = '#cbbd9f', slate = '#5d5f5c', green = '#56695a', dark = '#3b3d40'
  const skin: Skin = { tint: brick, stuff: 'brickRed', trim: stone, pitch: 4.2, tall: 11.5, win: [1.3, 4.6, 4], rise: 0.65, round: 'arch', frame: 6 }
  m.block(m.ring, -1, 3.8, { ...skin, tall: 4, win: [1.1, 1.6, 1.1] }, '#8a8680'); m.block(rect(-18, -5.4, -4.4, 6), 3, 7.4, { ...skin, tall: 3.6, win: [1.1, 1.7, 0.9] }, '#8a8680')
  hall(m, 'x', -11.5, 17, 0.4, 13.3, 11.6, 16.4, skin, slate, 0.5); m.round(circle(-11.5, 6.9, 5, 10), -1, 9.6, skin); spire(m, circle(-11.5, 6.9, 5.3, 10), 9.6, 14.4, slate)
  // The front: lower shoulders beside the tower, the door in a pale arch.
  const Y = 5.4, X = 18.2, side = (h: number): Vec[] => square(h, X, Y); for (const [a, b] of [[0.2, 2.6], [8.2, 10.3]]) { m.block(rect(16.5, 20.4, a, b), -1, 12.4, { tint: brick, stuff: 'brickRed' }, stone); m.box(16.3, 20.6, a, b, 12.2, 12.8, stone) }
  m.round(side(2.75), -1, 18.6, { tint: brick, stuff: 'brickRed' }); m.band(side(2.75), 18.2, 18.8, 0.3, stone); const F = X + 2.8; m.box(F - 0.2, F + 0.8, Y - 2.6, Y + 2.6, -1, 6.6, stone); lancet(m, 'x', 1, F + 0.83, Y, 0.6, 2.9, 5, '#8d7a4c', 'paint', true); for (const h of [1, 2.4, 3.8, 5.2]) for (const s of [-1, 1]) m.box(F + 0.7, F + 0.86, Y + s * 2.1 - 0.5, Y + s * 2.1 + 0.5, h, h + 0.7, brick, 'brickRed')
  m.plate('x', [[Y - 2.9, 6.6], [Y + 2.9, 6.6], [Y, 9]], F - 0.1, F + 0.4, stone); for (const o of [-1.1, 0, 1.1]) lancet(m, 'x', 1, F, Y + o, 9.4, 0.5, 6.6, dark, 'metal', true); for (const s of [1, -1] as const) lancet(m, 'y', s, Y + s * 2.8, X, 10, 0.7, 4.6, dark, 'metal', true)
  m.loft(eight(X, Y, 2.1), 18.8, eight(X, Y, 2.1), 22, brick, 'brickRed'); for (let i = 0; i < 4; i++) { const s = i % 2 ? -1 : 1, ax = i < 2 ? 'x' : 'y'; lancet(m, ax, s, (ax === 'x' ? X : Y) + s * 2.14, ax === 'x' ? Y : X, 19.2, 1.2, 2.3, '#26282a', 'metal', true) } for (const z of [19, 20.2, 21.6]) m.band(eight(X, Y, 2.1), z, z + 0.3, 0.06, stone)
  spire(m, eight(X, Y, 2.45), 22, m.roof - l.h + Math.max(l.top ?? 0, 24.5) + 3, green, 'metal'); return m
}

/** Red brick and terracotta, a cross in plan, with the tallest spire of the riverbank, itself of brick. x runs towards the river. */
export function stJohn(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -16)), T = m.top + 2, brick = '#7a473e', clay = '#b9784f', slate = '#5b6266', glass = '#59646c'
  const skin: Skin = { tint: brick, stuff: 'brickRed', trim: clay, pitch: 4.4, tall: 10.6, win: [2, 5, 2.6], rise: 1.6, frame: 6, panes: 'three', round: 'stone' }
  m.block(m.ring, -1, 5, { ...skin, tall: 5, win: [1.2, 2, 1.6], rise: 0.8 }, '#85837d'); hall(m, 'x', -22.4, 21.4, -7.8, 7.6, 10.6, 16.4, skin, slate, 0.7); hall(m, 'y', 2.6, 12.4, -13.8, 13.8, 10.4, 15, skin, slate, 0.7); m.round(circle(21.2, -0.4, 5.6, 10), -1, 10.8, { ...skin, pitch: 3.6 }); spire(m, circle(21.2, -0.4, 5.9, 10), 10.8, 15.8, slate)
  for (const s of [1, -1] as const) { const y = s * 13.85; for (const [w, h, o, tint] of [[4.6, 7.2, 0, clay], [3.9, 6.5, 0.05, glass]] as const) lancet(m, 'y', s, y + s * o, 7.5, 3, w, h, tint, o ? 'metal' : 'stone'); for (const o of [-0.65, 0.65]) m.box(7.5 + o - 0.09, 7.5 + o + 0.09, Math.min(y, y + s * 0.12), Math.max(y, y + s * 0.12), 3, 7.6, clay) }
  // The tower with its clock, a belfry of terracotta among small spires, and the spire.
  const X = 17.2, Y = -9.4, side = (h: number): Vec[] => square(h, X, Y), S = 19; m.loft(side(3.75), -1, side(3.35), S, brick, 'brickRed'); for (const [a, b] of side(3.5)) m.box(a - 0.6, a + 0.6, b - 0.6, b + 0.6, -1, 14.5, brick, 'brickRed'); for (const z of [5, 13.4]) m.band(side(3.5), z, z + 0.4, 0.15, clay)
  for (const ax of ['x', 'y'] as const) for (const s of [1, -1] as const) { const c = ax === 'x' ? X : Y, o = ax === 'x' ? Y : X; lancet(m, ax, s, c + s * 3.64, o, 7.4, 2.7, 4.8, clay, 'stone'); lancet(m, ax, s, c + s * 3.68, o, 7.6, 2.1, 4.3, glass); disc(m, ax, s, c + s * 3.5, o, 15.9, 1.2, clay, 'stone', 14); disc(m, ax, s, c + s * 3.55, o, 15.9, 1, '#e8e2d2', 'lamp', 14); m.plate(ax, [[o - 1.7, 17.2], [o + 1.7, 17.2], [o, 20.2]], c + s * 3.2, c + s * 3.5, clay) }
  const B = S + 4.6; m.loft(side(3.35), S, side(2.9), S + 0.8, clay); m.loft(eight(X, Y, 2.5), S, eight(X, Y, 2.4), B, clay); for (let i = 0; i < 4; i++) { const s = i % 2 ? -1 : 1, ax = i < 2 ? 'x' : 'y'; lancet(m, ax, s, (ax === 'x' ? X : Y) + s * 2.53, ax === 'x' ? Y : X, S + 0.9, 1, 3.4, '#2d2a29') } pinnacles(m, X, Y, 2.75, 0.42, S + 0.6, B - 0.4, B + 1.9, clay)
  const at = (z: number) => lerp(2.45, 0.08, (z - B) / (T - B)), W = lerp(B, T, 0.52); m.loft(eight(X, Y, at(B)), B, eight(X, Y, at(W)), W, brick, 'brickRed'); m.band(eight(X, Y, at(W)), W - 0.3, W, 0.12, clay); m.loft(eight(X, Y, at(W)), W, eight(X, Y, at(T)), T, clay, 'brickRed'); cross(m, X, Y, T - 0.2, 1.6, '#3a3632', 'x')
  return m
}

/** A broad church of dark brick with a stepped gable at each end of its cross and a great window over the doors. x runs towards the river. */
export function knox(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -15)), brick = '#70493f', stone = '#cdc1a9', slate = '#54585a', glass = '#65798a', EAVE = 14.4, RIDGE = 19
  const skin: Skin = { tint: brick, stuff: 'brickOld', trim: stone, pitch: 4.6, tall: 7.4, win: [1.8, 4, 2], rise: 1.1, frame: 6, panes: 'three', round: 'stone' }
  hall(m, 'x', -18.4, 18.4, -5.4, 5.6, EAVE, RIDGE, skin, slate, 0); hall(m, 'y', -9.3, 4.2, -12.4, 12.4, EAVE, RIDGE, skin, slate, 0); m.round(m.ring, -1, 0.9, { tint: stone })
  // Gables in steps, higher than the roofs, with a pale coping, and the window in each.
  for (const [ax, s, d, c, h] of [['x', 1, 18.4, 0.1, 5.6], ['x', -1, -18.4, 0.1, 5.6], ['y', 1, 12.4, -2.55, 6.8], ['y', -1, -12.4, -2.55, 6.8]] as const) {
    const steps: Vec[] = [[1, 12.8], [1, 15.4], [0.72, 15.8], [0.68, 17.6], [0.42, 18], [0.38, 19.6], [0.2, 20.2]], half = steps.map(([u, z]): Vec => [c + u * h, z]), other = steps.map(([u, z]): Vec => [c - u * h, z]).reverse(); m.plate(ax, [[c - h, -1], [c + h, -1], ...half, ...other], d - s * 0.5, d + s * 0.35, brick, 'brickOld'); const o = d + s * 0.38
    for (const u of [0.86, 0.55, 0.2]) { const z = u > 0.8 ? 15.6 : u > 0.5 ? 17.8 : 20.2, w = u > 0.3 ? 0.145 : 0.2; for (const q of u > 0.3 ? [-1, 1] : [0]) { const y = c + q * u * h; if (ax === 'x') m.box(Math.min(d - s * 0.52, d + s * 0.45), Math.max(d - s * 0.52, d + s * 0.45), y - w * h, y + w * h, z, z + 0.35, stone); else m.box(y - w * h, y + w * h, Math.min(d - s * 0.52, d + s * 0.45), Math.max(d - s * 0.52, d + s * 0.45), z, z + 0.35, stone) } }
    lancet(m, ax, s, o, c, 6, h * 1.15, 10.4, stone, 'stone'); lancet(m, ax, s, o + s * 0.05, c, 6.3, h * 1.02, 9.6, glass, 'metal'); for (const q of [-1, 1]) { const y = c + q * h * 0.19; if (ax === 'x') m.box(Math.min(o, o + s * 0.3), Math.max(o, o + s * 0.3), y - 0.2, y + 0.2, 6, 14.4, stone); else m.box(y - 0.2, y + 0.2, Math.min(o, o + s * 0.3), Math.max(o, o + s * 0.3), 6, 14.4, stone) }
    if (ax === 'x' && s > 0) { m.plate('x', [[c - 2.9, -1], [c + 2.9, -1], [c + 2.9, 4.6], [c, 5.8], [c - 2.9, 4.6]], o - 0.2, o + 0.7, stone); lancet(m, 'x', 1, o + 0.74, c, 0.3, 4, 4.2, '#8a5630', 'paint', true) }
    for (const q of [-1, 1]) { const y = c + q * h * 0.93; if (ax === 'x') m.box(Math.min(d, d + s), Math.max(d, d + s), y - 0.45, y + 0.45, -1, 13.4, brick, 'brickOld'); else m.box(y - 0.45, y + 0.45, Math.min(d, d + s), Math.max(d, d + s), -1, 13.4, brick, 'brickOld') }
  }
  return m
}

/** Rough stone in tan, a great gable towards 24th Street and a square tower with three tall louvres on each side. x runs away from the street. */
export function thirdAvenue(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 74)), T = m.top, stone = '#ab9672', pale = '#c3b18d', slate = '#6a6e68', dark = '#3a3a38', C = -3.2
  const skin: Skin = { tint: stone, trim: pale, pitch: 4.4, tall: 6.2, win: [1.4, 2.8, 1.7], rise: 0.8, frame: 1 }
  m.block(m.ring, -1, 7, skin, '#8d897f'); hall(m, 'x', -19.6, 17.2, C - 7.5, C + 7.5, 12.6, 19.4, skin, slate, 0.7); hall(m, 'y', -8.2, 6.9, -16.2, 9.9, 12.6, 19.4, skin, slate, 0.7)
  m.turned(-0.6, C, [[1.4, 18.4], [1.4, 21.4], [1.7, 21.4], [0.05, 23.4]], slate, 'metal', 8)
  for (const [ax, s, d, c] of [['x', -1, -19.6, C], ['y', -1, -16.2, -0.65], ['y', 1, 9.9, -0.65]] as const) { const o = d + s * 0.05; lancet(m, ax, s, o, c, 6.4, 7.4, 8.4, pale, 'stone'); lancet(m, ax, s, o + s * 0.05, c, 6.7, 6.6, 7.6, '#5a6870', 'metal'); for (const q of [-1.6, 0, 1.6]) { const y = c + q; if (ax === 'x') m.box(o - 0.25, o, y - 0.14, y + 0.14, 6.7, 12.8, pale); else m.box(y - 0.14, y + 0.14, Math.min(o, o + s * 0.25), Math.max(o, o + s * 0.25), 6.7, 12.8, pale) } }
  // The low tower on the right, its door, and the high one on the left.
  const door = (y: number, x: number) => { lancet(m, 'x', -1, x - 0.05, y, 0.6, 3.4, 5.4, pale, 'stone', true); lancet(m, 'x', -1, x - 0.1, y, 0.6, 2.4, 4.5, '#a06a34', 'paint', true) }; m.block(rect(-21.7, -15.4, -17, -10.8), -1, 17.6, { ...skin, pitch: 6.3, tall: 9, win: [1.2, 3, 4.6] }, stone); m.band(rect(-21.7, -15.4, -17, -10.8), 17, 17.7, 0.2, pale); door(-13.9, -21.7)
  const X = -18.5, Y = 7.8, side = (h: number): Vec[] => square(h, X, Y); m.loft(side(3.6), -1, side(3.2), T - 1, stone); for (const [a, b] of side(3.25)) { m.box(a - 0.75, a + 0.75, b - 0.75, b + 0.75, -1, 10, stone); m.box(a - 0.6, a + 0.6, b - 0.6, b + 0.6, 10, T + 0.6, stone) } m.flat(side(3.2), T - 1.2, '#8d897f'); m.band(side(3.2), T - 1.8, T - 0.6, 0.12, pale)
  for (const ax of ['x', 'y'] as const) for (const s of [1, -1] as const) { const c = ax === 'x' ? X : Y, o = ax === 'x' ? Y : X; for (const q of [-1.45, 0, 1.45]) { lancet(m, ax, s, c + s * 3.38, o + q, T - 11, 0.95, 8.8, dark); } lancet(m, ax, s, c + s * 3.46, o, 12.6, 1, 2.2, dark, 'metal', true); lancet(m, ax, s, c + s * 3.55, o, 7, 1, 2.2, dark, 'metal', true) } door(Y, X - 3.6)
  return m
}
