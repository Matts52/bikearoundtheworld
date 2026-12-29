// Sights of San Francisco's west side: the two windmills, Saint Ignatius, the de Young Museum with its tower, Mission High School, the Spreckels Temple of Music and the Beach Chalet. FRQ-59.
// Where they stand and their outlines are the pack's (streets.landmarks). So are their roofs and highest points, from the city's records of 2010; how roofs, sails and towers lie between them was read off the laser survey of the parks of 2023 (USGS), which saw both windmills and the museum whole.
// The shapes are our own simplified models, made after looking at dated photos on Wikimedia Commons: the Dutch Windmill 2018, the Murphy Windmill 2018, the de Young 2009 and 2017, Mission High School 2011, 2016, 2017 and 2026, the Temple of Music 2009, 2019 and 2026. Saint Ignatius 2021 (a tower) and the Beach Chalet 2026. No photo is stored or copied.
// INVENTED: sizes of windows, columns and trims, the lattice of the sails and the angle they stand at, and the far sides no photo shows.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { arch, boxOf, circle, grown, Model, type P3, quarter, rect, type Skin, square } from './model.ts'
import { cross, disc, eight, hall, lancet, lerp, pinnacles, spire } from './sights-parts.ts'

interface Mill { /** Which way the sails look, degrees from east. */ look: number; sides: number; foot: number; neck: number; /** Under the cap, and the middle of the sails. */ body: number; hub: number; reach: number; turned: number; gallery: number; deck: number; wall: string; sail: string; cap: string; rail: string }
/** A tapering tower of shingles on a foot of concrete, a gallery round it, a cap that turns, four sails before it and the small wheel behind that turns it into the wind. */
function windmill(l: Landmark, city: City, k: Mill): Model {
  const m = new Model(l, city, boxOf(l.pts).mid, (k.look * Math.PI) / 180), at = (z: number) => lerp(k.foot, k.neck, z / k.body), ring = (z: number) => circle(0, 0, at(z), k.sides), dark = '#4a3f37'
  m.loft(ring(0).map(([x, y]): Vec => [x * 1.05, y * 1.05]), -1.5, grown(ring(3.4), 0.25), 3.4, '#a08a74', 'concrete'); m.flat(grown(ring(3.4), 0.25), 3.4, '#a08a74', 'concrete')
  m.loft(ring(3.4), 3.4, ring(k.gallery), k.gallery, dark, 'shingles'); m.loft(ring(k.gallery), k.gallery, ring(k.body), k.body, k.wall, 'shingles')
  // The gallery: a deck, its struts and a rail.
  const deck = circle(0, 0, k.deck, k.sides), n = k.sides > 8 ? 12 : 8; m.band(deck, k.gallery - 0.35, k.gallery, 0, k.rail, 'paint')
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, p = (q: number, t: number, z: number): P3 => [Math.cos(t) * q, Math.sin(t) * q, z], r = k.deck - 0.1; m.bar(p(at(5) - 0.2, a, 4.8), p(r - 0.6, a, k.gallery - 0.3), 0.14, dark, 'paint'); m.bar(p(r, a, k.gallery), p(r, a, k.gallery + 1.1), 0.06, k.rail); for (const h of [0.55, 1.1]) m.bar(p(r, a, k.gallery + h), p(r, b, k.gallery + h), 0.05, k.rail) }
  for (const z of [k.gallery + 0.2, k.gallery + 6, k.gallery + 11]) for (const s of [1, -1] as const) lancet(m, 'y', s, s * (at(z) * (k.sides > 8 ? 1 : Math.cos(Math.PI / 8)) + 0.03), 0, z, 0.9, z < k.gallery + 1 ? 2.1 : 1.3, '#d9d6cc', 'paint', true)
  const R = k.neck + 0.7; m.turned(0, 0, [[k.neck, k.body - 0.3], [R, k.body], [R, k.body + 0.5], [R * 0.93, k.body + 1.5], [R * 0.72, k.body + 2.5], [R * 0.38, k.body + 3.2], [0.02, k.body + 3.45]], k.cap, 'metal', 14)
  // The wheel behind, on its own arm.
  const back = -(R + 3.6); for (const s of [-1, 1]) { m.bar([-R + 1, s * 0.8, k.body + 0.5], [back, s * 0.5, k.body + 0.3], 0.16, k.rail); m.bar([back, s * 0.5, k.body + 0.3], [back, 0, k.body + 3.2], 0.12, k.rail) }
  const wheel = (a: number, q: number): P3 => [back + Math.cos(a) * q, 0.25, k.body + 3.2 + Math.sin(a) * q]; for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI, b = a + 0.5, q = wheel(a, 1.7), r = wheel(b, 1.7), c = wheel(a, 0.2); m.quad(c, q, r, r, k.sail, 'paint'); m.quad(c, r, q, q, k.sail, 'paint') }
  // The sails: a stock from tip to tip and a lattice on one side of it.
  const X = R + 1.3, spin = (a: number, u: number, v: number): P3 => [X + 0.25 - u * 0.03, Math.cos(a) * u - Math.sin(a) * v, k.hub + Math.sin(a) * u + Math.cos(a) * v]
  m.bar([0, 0, k.body + 1.4], [X + 0.6, 0, k.hub], 0.45, dark); for (let q = 0; q < 4; q++) {
    const a = ((k.turned + q * 90) * Math.PI) / 180; m.bar(spin(a, 0, 0), spin(a, k.reach, 0), 0.19, k.sail)
    for (const v of [0.95, 1.9]) m.bar(spin(a, 3, v), spin(a, k.reach, v), 0.05, k.sail); for (let i = 0; i <= 14; i++) { const u = lerp(3, k.reach, i / 14); m.bar(spin(a, u, -0.35), spin(a, u, 1.95), 0.045, k.sail) }
  }
  return m
}
/** The north one, of 1903: round, in brown shingles. It looks at the sea. In 2010 its highest point was 35 m up, in 2023 a sail stood upright at 39. */
export const dutchWindmill = (l: Landmark, city: City) => windmill(l, city, { look: 180, sides: 16, foot: 5.6, neck: 3.5, body: 22.6, hub: 24.4, reach: 14.8, turned: 48, gallery: 8.8, deck: 9, wall: '#85735f', sail: '#8d8475', cap: '#8f958a', rail: '#6e6152' })
/** The south one, of 1908: larger, eight-sided and slate grey, with white sails. */
export const murphyWindmill = (l: Landmark, city: City) => windmill(l, city, { look: 133, sides: 8, foot: 6.6, neck: 3.5, body: 25, hub: 26.8, reach: 16.6, turned: 45, gallery: 9, deck: 11.3, wall: '#5f6670', sail: '#dcdad2', cap: '#4b4a48', rail: '#8a4a35' })

/** Two towers with cupolas towards Fulton Street, a nave with a columned front, a dome over the crossing and a bell tower behind it. Pale brick and terracotta. x runs away from Fulton Street, to the north. */
export function stIgnatius(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 99)), up = m.roof - l.h, T = m.top, wall = '#cdb48c', pale = '#ddd0b4', tile = '#a8583e', dark = '#40403e', green = '#6f8a7c'
  const skin: Skin = { tint: wall, stuff: 'brickTan', trim: pale, pitch: 5.2, tall: 9, win: [2, 5.2, 2.4], rise: 1, frame: 1, panes: 'steel' }
  m.round(m.ring, -1, up + 11, skin); m.band(m.ring, up + 10.2, up + 11, 0.4, pale); m.flat(m.ring, up + 11, '#a79f90')
  // Nave and transept rise over the aisles.
  const nave: Skin = { ...skin, tall: 7, win: [2.2, 4, 1.5] }; hall(m, 'x', -39, 36, -10, 10, up + 21.5, up + 26.5, nave, tile, 0.5, 'roof'); hall(m, 'y', 17.5, 30.5, -21.8, 24, up + 20.5, up + 25, nave, tile, 0.5, 'roof')
  // The front between the towers: a porch of columns, an order over it and a gable.
  const F = -39.6; m.box(F - 1.2, F + 1, -8.6, 11.7, -1, up + 1.4, pale); for (const z of [[up + 1.4, up + 10.4], [up + 12, up + 20.6]]) for (let i = 0; i < 6; i++) m.post(F - 0.7, lerp(-7.4, 10.5, i / 5), 0.55, 0.47, z[0], z[1], pale, 8)
  m.box(F - 1.4, F + 1, -8.8, 11.9, up + 10.4, up + 12, pale, 'stone', true); m.box(F - 1.4, F + 1, -8.8, 11.9, up + 20.6, up + 22, pale, 'stone', true); m.box(F - 0.1, F + 1, -8.6, 11.7, up + 1.4, up + 20.6, wall, 'brickTan'); m.plate('x', [[-9.2, up + 22], [12.3, up + 22], [1.55, up + 27.6]], F - 1.4, F + 0.6, pale)
  for (const y of [-4.2, 1.55, 7.3]) { lancet(m, 'x', -1, F - 0.14, y, up + 1.5, 2.3, 6.4, dark, 'metal', true); lancet(m, 'x', -1, F - 0.14, y, up + 13, 2, 5.6, dark, 'metal', true) }
  // The towers: a shaft, two open storeys, a drum and a cupola.
  for (const y of [-13.35, 16.45]) {
    const X = -35.7, side = (h: number): Vec[] => square(h, X, y); m.round(side(4.8), up + 11, up + 31, { ...skin, pitch: 9.6, tall: 10, win: [1.6, 4.4, 2.6] }); for (const z of [up + 21.4, up + 30.6]) m.band(side(4.8), z, z + 0.9, 0.5, pale)
    let z = up + 31.5; for (const [h, tall] of [[4.1, 9], [3.3, 7]]) { m.loft(side(h), z, side(h), z + tall, wall, 'brickTan'); for (const [s, a] of [['x', 1], ['x', -1], ['y', 1], ['y', -1]] as const) { const c = s === 'x' ? X : y; lancet(m, s, a, c + a * (h + 0.04), s === 'x' ? y : X, z + 0.8, h * 0.8, tall - 2.2, dark, 'metal', true) } for (const [a, b] of side(h)) m.post(a, b, 0.5, 0.45, z, z + tall - 0.6, pale, 6); m.band(side(h), z + tall - 0.7, z + tall, 0.6, pale); z += tall }
    const D = z; m.turned(X, y, [[2.5, D], [2.5, D + 4], [2.9, D + 4], [2.9, D + 4.5], [2.5, D + 5.2], [1.9, D + 6.6], [0.8, D + 7.8], [0.7, D + 9.2], [0.05, T - 2]], green, 'metal', 10); cross(m, X, y, T - 2, 2.4, '#c9a44c', 'y')
  }
  // The dome on its drum over the crossing, and the bell tower at the north-east.
  m.round(eight(24, 1.2, 8.2), up + 20, up + 30, { ...skin, pitch: 3.4, tall: 10, win: [1.5, 5, 3.4] }); m.band(eight(24, 1.2, 8.2), up + 29.4, up + 30.4, 0.6, pale); m.turned(24, 1.2, Array.from({ length: 6 }, (_, i): [number, number] => { const a = (i / 5) * 1.38; return [Math.cos(a) * 8.6, up + 30.4 + Math.sin(a) * 7.6] }), tile, 'roof', 16); m.turned(24, 1.2, [[1.7, up + 37.6], [1.6, up + 41], [1.9, up + 41], [0.05, up + 43.6]], pale, 'stone', 8)
  m.round(square(3.4, 33.5, -17), up + 11, up + 32, { ...skin, pitch: 6.8, tall: 10.5, win: [2.4, 6, 3] }); m.band(square(3.4, 33.5, -17), up + 31.4, up + 32.2, 0.5, pale); spire(m, square(3.8, 33.5, -17), up + 32.2, up + 36.5, tile, 'roof')
  return m
}

/** A low museum in dented copper whose roof climbs and falls, and a tower at its north-east corner that turns as it rises, from the lines of the museum to those of the streets. */
export function deYoung(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 42)), up = city.ground.height(...m.at(45, 25)) - m.low, copper = '#6b5b4e', dull = '#7c7166', dark = '#24282a', skin: Skin = { tint: copper, stuff: 'metal', trim: '#54483e', pitch: 13, tall: 13, win: [6, 3.2, 0.5], fill: 'curtain', frame: 1, share: 0.5 }
  const base = city.ground.height(...m.at(0, 0)) - m.low
  // The long halls: strips whose height changes along them, as the survey has it. The courtyards between them are only dark on the roof.
  const strip = (at: [number, number][], y0: number, y1: number, tilt: number) => { for (let i = 1; i < at.length; i++) { const [a, z0] = at[i - 1], [b, z1] = at[i], p = (x: number, y: number, z: number): P3 => [x, y, base + z + (y === y1 ? tilt : 0)]; m.face([a, y0, -1], [b, y0, -1], p(b, y0, z1), p(a, y0, z0), skin); m.face([b, y1, -1], [a, y1, -1], p(a, y1, z0), p(b, y1, z1), skin); m.quad(p(a, y0, z0), p(b, y0, z1), p(b, y1, z1), p(a, y1, z0), dull, 'metal') } const [a, z0] = at[0], [b, z1] = at[at.length - 1]; m.face([a, y1, -1], [a, y0, -1], [a, y0, base + z0], [a, y1, base + z0 + tilt], skin); m.face([b, y0, -1], [b, y1, -1], [b, y1, base + z1 + tilt], [b, y0, base + z1], skin) }
  strip([[-76.5, 11], [-48, 14], [-18, 15], [12, 17], [30, 17.5], [48, 15.5]], 9.4, 38, 2.5); strip([[-76.5, 11], [-36, 13.8], [14, 13.4], [68.6, 11]], -38.3, 3, 0.4); strip([[-76.5, 11], [-40, 13.8], [-4, 14]], 3, 9.4, 0.5)
  for (const [yard, z] of [[[[-10.6, 9.3], [-25.6, 14.8], [-72, 14.8], [-60.4, 8.7]], 15.6], [[[-60.8, -19.6], [-29.2, -14], [-60.3, -8.4]], 14.2], [[[15.2, -19.4], [30.8, -22.5], [52.8, -14], [30.2, -6.2], [15.2, -8.7]], 13.9]] as [Vec[], number][]) m.flat(yard.map(([x, y]): Vec => [x, y]), base + z, '#3b4238', 'roof')
  // The tower. Corners in the world's own axes, about the middle of the survey's window; the foot is the outline's.
  const O: Vec = [-3112.6, 336.9], own = (p: Vec[]) => p.map(([x, y]) => m.mine([O[0] + x, O[1] + y])), head = own([[-8.5, 10], [-2, -21], [8, -11], [2.5, 20]]), foot = own([[-14, 7], [-7.5, -24], [12.5, -7], [-0.5, 20]]), tops = [46.6, 46.4, 42.6, 39.6], N = 5
  const row = (t: number) => foot.map((p, i): P3 => [lerp(p[0], head[i][0], t), lerp(p[1], head[i][1], t), lerp(-1, up + tops[i] - 10, t)]), wrap = (a: P3[], b: P3[], tint: string) => a.forEach((p, i) => { const j = (i + 1) % 4; m.quad(p, a[j], b[j], b[i], tint, 'metal') })
  for (let i = 0; i < N; i++) wrap(row(i / N), row((i + 1) / N), i % 2 ? '#7a7269' : '#746c63')
  const level = (drop: number, by = 0): P3[] => grown(head, by).map((p, i) => [...p, up + tops[i] - drop]); wrap(level(10, -0.9), level(7.6, -0.9), dark); const lid = level(10); m.quad(lid[0], lid[1], lid[2], lid[3], '#5f5850', 'metal'); const under = level(7.6); m.quad(under[3], under[2], under[1], under[0], '#5f5850', 'metal'); wrap(under, level(0), '#827a70'); const roof = level(0.2); m.quad(roof[0], roof[1], roof[2], roof[3], '#6f6a62', 'metal')
  return m
}

/** White walls and red tiles, a carved bay of brown terracotta and the tall bell tower with its tiled dome. x runs west, y south to 18th Street and the park. */
export function missionHigh(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -176)), up = m.roof - l.h, T = up + (l.top ?? 44.2), white = '#e3dccd', clay = '#b0794a', tile = '#a34a30', dark = '#3f3a36'
  const skin: Skin = { tint: white, stuff: 'plaster', trim: clay, pitch: 3.4, tall: 4.6, win: [2.5, 2.4, 1.1], panes: 'steel', frame: 1 }
  m.round(m.ring, -1, up + 8.5, skin); m.flat(m.ring, up + 8.5, '#aaa49a')
  // To the left of the bay, seen from the park: classrooms under a tiled roof with the blank wall of the hall behind them.
  m.round(rect(-20, 36, 16, 28), up + 8, up + 12.5, skin); m.ridge(-20.6, 36.6, 14, 28.9, up + 12.5, up + 15.6, tile, 'roof', 3); m.block(rect(-26, 30, -8, 15), up + 8, up + 19, { tint: white, stuff: 'plaster' }, '#b8b1a4'); for (let i = 0; i <= 8; i++) { const x = lerp(-25, 29.4, i / 8); m.box(x - 0.5, x + 0.5, 15, 16, up + 14, up + 20, white, 'plaster') }
  m.block(rect(36, 85, -30, 34), up + 8, up + 14.2, skin, '#aaa49a'); m.block(rect(-85, -39, -33, 8), up + 8, up + 15.5, skin, '#aaa49a')
  // To its right: the gymnasium in front, under another tiled roof.
  m.ridge(-86, -36.4, 17, 35.9, up + 8.5, up + 12, tile, 'roof', 4); for (const x of [-76, -61, -46]) lancet(m, 'y', 1, 35.14, x, up + 1.5, 5, 5.4, '#4f5a60', 'metal', true)
  // The carved bay over the doors.
  m.round(rect(-31.1, -20.1, 20, 28.8), -1, up + 18, { tint: clay, stuff: 'brownstone', trim: '#c08a58', pitch: 3.6, tall: 4.4, win: [2, 2.7, 0.9], panes: 'steel', frame: 6, round: 'stone' }); m.flat(rect(-31.1, -20.1, 20, 28.8), up + 18, clay, 'brownstone'); for (let i = 0; i <= 3; i++) { const x = lerp(-30.9, -20.3, i / 3); m.box(x - 0.45, x + 0.45, 28.6, 29.4, up + 4, up + 19.4, '#bd8654', 'brownstone') }
  m.plate('y', [[-30, up + 18], [-21, up + 18], [-22.5, up + 20], [-24, up + 20.4], ...arch(-25.6, up + 20, 3.2, 3, 6).slice(2), [-27.4, up + 20.4], [-28.8, up + 20]], 19, 20, white, 'plaster')
  // The tower stands behind the bay, where the survey of 2023 has it.
  const X = -34.5, Y = 16.7, side = (h: number) => square(h, X, Y), S = T - 14.6; m.round(side(4), up + 8, S, { tint: white, stuff: 'plaster' }); for (const s of [1, -1] as const) { lancet(m, 'y', s, Y + s * 4.05, X, S - 6, 0.9, 2.6, dark, 'metal', true); lancet(m, 'x', s, X + s * 4.05, Y, S - 6, 0.9, 2.6, dark, 'metal', true) }
  m.band(side(4), S - 0.6, S + 0.6, 0.55, clay, 'brownstone'); m.loft(eight(X, Y, 3.6), S + 0.6, eight(X, Y, 3.1), T - 4.6, clay, 'brownstone'); pinnacles(m, X, Y, 3.4, 0.55, S + 0.6, S + 5, S + 7.4, clay)
  for (const s of [1, -1] as const) for (const ax of ['x', 'y'] as const) { const c = ax === 'x' ? X : Y, o = ax === 'x' ? Y : X; lancet(m, ax, s, c + s * 3.5, o, S + 1.6, 1.7, 4.4, dark, 'metal', true); disc(m, ax, s, c + s * 3.32, o, T - 6.2, 0.75, dark, 'metal', 10) }
  m.turned(X, Y, [[3.5, T - 4.6], [3.5, T - 4], [2.9, T - 3.7], [2.75, T - 2.5], [2, T - 1.1], [0.9, T - 0.3], [0.5, T], [0.05, T + 0.6]], '#8a7f72', 'roof', 12); m.bar([X, Y, T], [X, Y, T + 8.6], 0.08, '#d8d8d4')
  return m
}

/** A shell under a triumphal arch, with a row of columns on either side. y runs out to the Music Concourse. */
export function spreckels(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, -48)), up = city.ground.height(...m.at(0, 9)) - m.low, stone = '#b9a37c', pale = '#c9b690', inner = '#d5c6a3', T = up + (l.top ?? 20.3), W = 9.4, B = 9.4, S = up + 7.4
  m.round(rect(-9, 9, -10.4, -3), -1, up + 4, { tint: stone, stuff: 'stone', pitch: 4.5, tall: 4 }); m.flat(rect(-9, 9, -10.4, -3), up + 4, '#98907f')
  // The arch: front, sides and back, and the shell in it.
  const hole = arch(0, up + 1.2, 11.6, 12, 14); m.plate('y', [[-W, -1], [W, -1], [W, up + 14.6], [-W, up + 14.6]], 8, B, stone, 'stone', [hole]); for (const [a, b] of [[[-W, 8], [-W, -3]], [[-W, -3], [W, -3]], [[W, -3], [W, 8]]] as [Vec, Vec][]) m.quad([...a, -1], [...b, -1], [...b, up + 14.6], [...a, up + 14.6], stone)
  const N = 10, H = 4, r = 5.75, bowl = (i: number, j: number): P3 => { const a = (i / N) * Math.PI, e = (j / H) * (Math.PI / 2); return [Math.cos(a) * r * Math.cos(e), 8.1 - Math.sin(a) * r * Math.cos(e) * 1.3, S + Math.sin(e) * r] }
  for (let i = 0; i < N; i++) { const a = bowl(i, 0), b = bowl(i + 1, 0); m.quad([a[0], a[1], up + 1.2], [b[0], b[1], up + 1.2], b, a, inner, 'plaster'); for (let j = 0; j < H; j++) m.quad(bowl(i, j), bowl(i + 1, j), bowl(i + 1, j + 1), bowl(i, j + 1), (i + j) % 2 ? inner : '#c4b48f', 'plaster') }
  m.box(-6.4, 6.4, 2, 11.5, -1, up + 1.2, '#8b8578', 'concrete'); m.box(-9.6, 9.6, 9, 12.4, -1, up + 0.6, '#9b9484', 'concrete')
  for (const s of [-1, 1]) { m.box(s * 7.8 - 1.3, s * 7.8 + 1.3, B, B + 0.9, -1, up + 3, pale); m.post(s * 7.8, B + 0.5, 0.62, 0.52, up + 3, up + 13, pale, 10); m.box(s * 7.8 - 0.8, s * 7.8 + 0.8, B, B + 1.1, up + 13, up + 14, pale, 'stone', true) }
  m.box(-W, W, -3, B, up + 14.6, up + 16, pale); m.box(-W - 1, W + 1, -4, B + 1.4, up + 16, up + 16.9, pale, 'stone', true); m.box(-W + 0.6, W - 0.6, -2.4, B - 0.6, up + 16.9, T - 0.4, stone); m.band(rect(-W + 0.6, W - 0.6, -2.4, B - 0.6), T - 0.5, T, 0.25, pale)
  // The colonnades: two rows of columns on a step, a roof and a balustrade.
  for (const s of [-1, 1]) { const x0 = Math.min(s * 9.4, s * 25), x1 = Math.max(s * 9.4, s * 25); m.box(x0 - 0.4, x1 + 0.4, 0, 7.2, -1, up + 1, '#a39a86'); for (let i = 0; i < 7; i++) for (const y of [1.6, 5.6]) m.post(s * lerp(11.3, 24.4, i / 6), y, 0.4, 0.33, up + 1, up + 7.2, pale, 7); m.box(x0, x1, 0.9, 6.3, up + 7.2, up + 8.6, pale, 'stone', true); for (const y of [1, 6.1]) { m.box(x0, x1, y - 0.12, y + 0.12, up + 9.5, up + 9.8, pale, 'stone', true); for (let i = 0; i <= 8; i++) { const x = lerp(x0 + 0.2, x1 - 0.2, i / 8); m.box(x - 0.17, x + 0.17, y - 0.1, y + 0.1, up + 8.6, up + 9.5, pale) } } }
  return m
}
/** A cream house by the ocean under a low roof of red tiles: its upper floor stands out in front as one long window of brown timber, on pairs of round columns. y runs west, to the Great Highway. */
export function beachChalet(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 95)), up = m.roof - l.h, cream = '#d9cda9', wood = '#6d4338', tile = '#8a4a38', dark = '#3b2f2c', E = up + 7.7, M = up + 4.2, back = 5.2
  const arches: Skin = { tint: cream, stuff: 'plaster', trim: '#e6dcbf', pitch: 4.6, tall: 4.2, win: [2.5, 3.2, 0.2], rise: 1.25, fill: 'curtain', frame: 0 }, plain: Skin = { tint: cream, stuff: 'plaster', trim: wood, pitch: 4.8, tall: 3.5, win: [1.4, 1.9, 0.9], panes: 'three', frame: 3 }, glazed: Skin = { tint: wood, stuff: 'wood', trim: wood, pitch: 2.7, tall: 2.9, win: [2.4, 2.6, 0.15], panes: 'three', fill: 'curtain', frame: 0 }
  m.round(rect(-16.2, 16.2, -9.1, back), -1, up + 0.3, { tint: cream, stuff: 'plaster' }); m.round(rect(-16.2, 16.2, -9.1, back), up + 0.3, M, { ...arches, tall: M - up - 0.3 }); m.round(rect(-16.2, 16.2, -9.1, back), M, E, plain); const front = rect(-16.3, 16.3, back, 9); m.round(front, M - 0.1, M + 0.7, { tint: wood, stuff: 'wood' }); m.round(front, M + 0.7, E, glazed, front); m.flat(front, M - 0.1, wood, 'wood', -1)
  m.box(-17.6, 17.6, back, 10.4, -1, up + 0.1, '#8e5a4c', 'concrete'); m.box(-17.2, 17.2, back, 9.9, up + 0.1, up + 0.4, '#8e5a4c', 'concrete'); for (let i = 0; i < 8; i++) for (const o of [-0.42, 0.42]) m.post(lerp(-15.4, 15.4, i / 7) + o, 8.5, 0.34, 0.27, up + 0.4, M - 0.1, cream, 8, 'plaster')
  m.ridge(-17.2, 17.2, -10.1, 9.9, E, up + 11, tile, 'roof', 9); m.flat(rect(-17.2, 17.2, -10.1, 9.9), E, dark, 'wood', -1); m.box(4.2, 5.8, -1.8, -0.2, up + 9, up + 14.6, cream, 'plaster')
  return m
}
