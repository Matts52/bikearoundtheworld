// The sights of Saskatoon with a shape of their own: the Bessborough, and the two glass towers of River Landing at the end of this file. Where they stand and their outlines are the pack's (streets.landmarks); the Bessborough's wings, terraces and tower stand, and are as high, as the height surveys of 2019 and 2021 saw them.
// The shapes are our own simplified models, made after looking at photos on Wikimedia Commons. No photo is stored or copied.
// INVENTED: windows, dormers and trims, how steep the roofs are, and the turret over the tower's highest surveyed roof.
import type { Vec } from '../geo/coords.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { Landmark } from '../world/pack.ts'
import { boxOf, circle, grown, Model, type P3, quarter, rect, type Skin, square } from './model.ts'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, mix = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]

/** The castle by the river: wings that open towards the water under steep slate roofs, terraces between them, and the tower in the middle. */
export function bessborough(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 70)), brick = '#946a4c', sand = '#ae9a7b', slate = '#4d5152', T = m.top, EAVE = 30.5
  const skin: Skin = { tint: brick, stuff: 'brickTan', trim: sand, pitch: 2.9, tall: 3.35, win: [1.15, 1.75, 0.85], panes: 'one', round: 'stone', frame: 0 }
  // River side is towards -y. Middle lines of the wings, west to east, from the survey.
  const line: Vec[] = [[-39.5, -18], [-37, -4], [-30, 3.5], [-19, 9.5], [0, 11], [19, 9.5], [29, 3], [36, -4], [39.5, -18]], W = 6.8
  const left = line.map((p, i): Vec => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L] }), side = (i: number, o: number): Vec => [line[i][0] + left[i][0] * o, line[i][1] + left[i][1] * o]
  const plan = [...line.map((_, i) => side(i, -W)), ...line.map((_, i) => side(i, W)).reverse()]
  m.round(plan, -1, 7.5, { ...skin, tint: sand, stuff: 'stone', tall: 4, win: [1.4, 2.4, 0.9] }); m.round(plan, 7.5, EAVE, skin); m.band(plan, 7.2, 7.7, 0.25, sand); m.band(plan, EAVE - 0.6, EAVE, 0.45, sand)
  const n = line.length - 1, ridge = (i: number): P3 => { const p = i === 0 ? mix(line[0], line[1], 0.42) : i === n ? mix(line[n], line[n - 1], 0.42) : line[i]; return [...p, 40.5] }
  for (let i = 0; i < n; i++) { m.quad([...side(i, -W), EAVE], [...side(i + 1, -W), EAVE], ridge(i + 1), ridge(i), slate, 'shingles'); m.quad([...side(i + 1, W), EAVE], [...side(i, W), EAVE], ridge(i), ridge(i + 1), slate, 'shingles') }
  m.quad([...side(0, W), EAVE], [...side(0, -W), EAVE], ridge(0), ridge(0), slate, 'shingles'); m.quad([...side(n, -W), EAVE], [...side(n, W), EAVE], ridge(n), ridge(n), slate, 'shingles')
  // Dormers on both slopes, a gable of brick with a small roof.
  for (let i = 0; i < n; i++) { const L = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]), k = Math.max(1, Math.round(L / 5.5)); for (let j = 0; j < k; j++) for (const s of [-1, 1]) {
    const t = (j + 0.5) / k, e = mix(side(i, s * W), side(i + 1, s * W), t), c = mix(line[i], line[i + 1], t), d = Math.hypot(c[0] - e[0], c[1] - e[1]), u: Vec = [(c[0] - e[0]) / d, (c[1] - e[1]) / d], v: Vec = [-u[1], u[0]], q = (a: number, o: number, z: number): P3 => [e[0] + v[0] * a + u[0] * o, e[1] + v[1] * a + u[1] * o, z], z0 = EAVE + 0.2, z1 = EAVE + 2.6, top = EAVE + 4.4
    m.face(q(1.1, 0.4, z0), q(-1.1, 0.4, z0), q(-1.1, 0.4, z1), q(1.1, 0.4, z1), { ...skin, pitch: 2.2, tall: 2.4, win: [1.1, 1.5, 0.5] }, z0, 1); m.quad(q(1.1, 0.4, z1), q(-1.1, 0.4, z1), q(0, 0.4, top), q(0, 0.4, top), sand, 'stone')
    m.quad(q(-1.1, 0.4, z0), q(-1.1, 3.4, z1), q(-1.1, 3.4, z1), q(-1.1, 0.4, z1), brick, 'brickTan'); m.quad(q(1.1, 3.4, z1), q(1.1, 0.4, z0), q(1.1, 0.4, z1), q(1.1, 0.4, z1), brick, 'brickTan'); m.quad(q(-1.3, 0.1, z1 - 0.1), q(-1.3, 3.4, z1 - 0.1), q(0, 3.9, top), q(0, 0.1, top), slate, 'shingles'); m.quad(q(1.3, 3.4, z1 - 0.1), q(1.3, 0.1, z1 - 0.1), q(0, 0.1, top), q(0, 3.9, top), slate, 'shingles') } }
  // Terraces between the wings, 16 and 10 m high, and the entrance towards the street.
  m.block(rect(-21, 21, -9, 6), -1, 16.2, { ...skin, win: [1.4, 2.2, 0.8], tall: 4 }, '#a29a8c'); m.band(rect(-21, 21, -9, 6), 15.7, 16.4, 0.25, sand); m.block(rect(-22, 27, -22, -9), -1, 10.2, { ...skin, tint: sand, stuff: 'stone', pitch: 4, tall: 5, win: [2.2, 3.4, 0.8], rise: 1 }, '#a29a8c'); m.block(rect(-8, 8, 15, 25), -1, 8.4, { ...skin, tint: sand, stuff: 'stone', tall: 4.4 }, '#a29a8c')
  // The middle block, the tower and its turret.
  m.round(rect(-19, 3, 0, 17), 16, 44.5, skin); m.ridge(-19.5, 3.5, -0.5, 17.5, 44.5, 50, slate, 'shingles', 6); m.band(rect(-19, 3, 0, 17), 43.9, 44.5, 0.4, sand)
  const hub: Vec = [-7.5, 6.5], tower = square(5.6, ...hub), P = T - 3.4; m.round(tower, 16, P, skin); m.band(tower, P - 3.4, P - 2.8, 0.3, sand); m.band(tower, P - 0.5, P, 0.4, sand); for (let q = 0; q < 4; q++) for (let i = -2; i <= 2; i++) { const [a, b] = [[i * 2.3, -5.4], [5.4, i * 2.3], [i * 2.3, 5.4], [-5.4, i * 2.3]][q]; m.box(hub[0] + a - 0.55, hub[0] + a + 0.55, hub[1] + b - 0.4, hub[1] + b + 0.4, P, P + 1.2, sand) }
  const lodge = square(2.6, ...hub); m.round(lodge, P, T, { ...skin, tall: 3.4, pitch: 2.6 }); m.loft(grown(lodge, 0.3), T, circle(hub[0], hub[1], 0.9, 4).map(([x, y]): Vec => { const a = Math.atan2(y - hub[1], x - hub[0]) - Math.PI * 0.75; return [hub[0] + Math.cos(a) * 0.9, hub[1] + Math.sin(a) * 0.9] }), T + 5.5, slate, 'shingles'); m.turned(hub[0], hub[1], [[0.95, T + 5.5], [0.7, T + 7.5], [0.08, T + 10.5]], slate, 'shingles', 8)
  return m
}

const DARK = '#23282c', LIMESTONE = '#a9a496', WOOD = '#7d5233'
/** One upright part of a glass tower: from `x0` to `x1` along the front, from `y0` to `y1` across it, `floors` high. `front`: how far the wall at its outer y stands in at the foot and at the top; `end`: the same for the wall at its outer x. */
interface Bay { x0: number; x1: number; y0: number; y1: number; floors: number; front?: [number, number]; end?: [number, number] }
const MIRROR: Skin = { tint: '#82a1bb', pitch: 1.58, tall: 4, mirror: true }, LOBBY: Skin = { tint: DARK, stuff: 'metal', trim: DARK, pitch: 2.4, tall: 4.8, win: [2.3, 4.5, 0.1], fill: 'curtain', panes: 'single', frame: 1, low: true }
/** The two glass towers of River Landing are one design, by Gibbs Gage Architects: two halves side by side that step down in opposite directions, so that each end shows three heights. The fronts of the highest parts lean out over the street and those of the lowest lean in. Read off photos of 2021, 2023 and 2024 on Wikimedia Commons.
 * INVENTED: how far they lean, and where each fin and each strip of light is. The floors are the published number, at one height each. */
function facets(m: Model, bays: Bay[], foot: number, storey: number) {
  const top = (b: Bay) => foot + b.floors * storey, skin = { ...MIRROR, tall: storey }, chance = rng(hash(m.name))
  for (const b of bays) {
    const T = top(b), [f0, f1] = b.front ?? [0, 0], [e0, e1] = b.end ?? [0, 0], south = b.y0 + b.y1 > 0, east = b.x0 + b.x1 > 0
    const plan = (f: number, e: number) => rect(b.x0 + (east ? 0 : e), b.x1 - (east ? e : 0), b.y0 + (south ? 0 : f), b.y1 - (south ? f : 0)), low = plan(f0, e0), high = plan(f1, e1)
    m.round(low, foot, T, skin, high); m.flat(low, foot, DARK, 'metal', -1)
    // The glass goes on over the roof as a rim, with a pale edge on top.
    m.flat(high, T - 1.1, '#6f7577'); m.loft(high.slice().reverse(), T - 1.1, high.slice().reverse(), T, DARK, 'metal'); m.loft(grown(high, 0.07), T - 0.22, grown(high, 0.07), T, '#d3d8da', 'paint'); high.forEach((p, i) => { const j = (i + 1) % 4, r = grown(high, 0.07); m.quad([...r[i], T], [...r[j], T], [...high[j], T], [...p, T], '#d3d8da', 'paint') })
    // Dark fins on the ends, thin at both tips and thick in the middle, no two alike.
    if (b.end) {
      const n = Math.max(2, Math.round((b.y1 - b.y0) / MIRROR.pitch!)), side = east ? 1 : -1, X = (z: number) => (east ? b.x1 : b.x0) - side * (lerp(e0, e1, (z - foot) / (T - foot)) - 0.06)
      for (let k = 1; k < n; k++) for (let z = foot + chance() * 9; z < T - 9;) {
        const long = Math.min(T - 1.5 - z, 13 + chance() * 22), y = lerp(b.y0, b.y1, k / n), half = 0.12 + chance() * 0.24, belly = z + long * (0.35 + chance() * 0.3), tip = z + long, in0 = (south ? b.y1 - y : y - b.y0) - lerp(f0, f1, (tip - foot) / (T - foot))
        if (in0 < 0.6) break // the leaning front has cut this corner off
        m.quad([X(z), y, z], [X(z), y, z], [X(belly), y + half * side, belly], [X(belly), y - half * side, belly], DARK, 'metal'); m.quad([X(belly), y - half * side, belly], [X(belly), y + half * side, belly], [X(tip), y, tip], [X(tip), y, tip], DARK, 'metal'); z = tip + 1 + chance() * 5
      }
    }
    // Thin upright strips on the fronts of the highest parts, white by day and lit after dark.
    if (b.front && f1 < f0) {
      const n = Math.round((b.x1 - b.x0) / MIRROR.pitch!), side = south ? 1 : -1, Y = (z: number) => (south ? b.y1 : b.y0) - side * (lerp(f0, f1, (z - foot) / (T - foot)) - 0.07)
      for (let k = 1; k < n; k++) if (chance() < 0.72) { const z = foot + Math.floor(chance() * (b.floors - 5)) * storey, up = z + (2 + Math.floor(chance() * 2)) * storey, x = lerp(b.x0, b.x1, k / n), w = 0.1 * side; m.quad([x + w, Y(z), z], [x - w, Y(z), z], [x - w, Y(up), up], [x + w, Y(up), up], '#e9edf2', 'lamp') }
    }
  }
}
/** Letters as strokes, a unit high, for a name in plain letters: words only, never a logo. */
export const ROUND = (x: number, from: number, to: number): Vec[] => Array.from({ length: 7 }, (_, i): Vec => { const a = lerp(from, to, i / 6) * Math.PI; return [x + Math.cos(a) * 0.24, 0.42 + Math.sin(a) * 0.24] })
const LETTERS: Record<string, [number, Vec[][]]> = {
  N: [0.84, [[[0, 0], [0, 1], [0.58, 0], [0.58, 1]]]], u: [0.66, [[[0, 0.66], ...ROUND(0.24, 1, 2).map(([x, y]): Vec => [x, y - 0.18]), [0.48, 0.66]], [[0.48, 0.66], [0.48, 0]]]], t: [0.5, [[[0.16, 0.92], [0.16, 0.12], [0.24, 0.02], [0.38, 0.02]], [[0, 0.66], [0.36, 0.66]]]],
  r: [0.46, [[[0, 0], [0, 0.66]], [[0, 0.42], [0.1, 0.6], [0.32, 0.64]]]], i: [0.2, [[[0, 0], [0, 0.66]], [[0, 0.84], [0, 0.96]]]], e: [0.66, [[[0.02, 0.34], [0.48, 0.34], ...ROUND(0.24, 0, 1), [0, 0.24], [0.1, 0.05], [0.26, 0], [0.44, 0.08]]]], n: [0.62, [[[0, 0], [0, 0.66]], [...ROUND(0.24, 1, 0), [0.48, 0]]]],
}
/** The word on a front that faces along y, its middle at `x`, its foot at `z`. */
function word(m: Model, text: string, x: number, y: number, z: number, size: number, side: 1 | -1) {
  const wide = [...text].reduce((t, c) => t + LETTERS[c][0], 0) - 0.14
  let at = -wide / 2
  for (const c of text) { const [w, lines] = LETTERS[c]; for (const line of lines) {
    // A stroke is a ribbon with mitred corners that stands out from the glass, a face and two edges.
    const n = line.map((_, i): Vec => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], q = line[i], d = (s: Vec, e: Vec): Vec => { const L = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1; return [-(e[1] - s[1]) / L, (e[0] - s[0]) / L] }, u = d(i ? a : q, i ? q : b), v = d(i < line.length - 1 ? q : a, i < line.length - 1 ? b : q), k = 1 / Math.max(0.3, 1 + u[0] * v[0] + u[1] * v[1]); return [(u[0] + v[0]) * k, (u[1] + v[1]) * k] })
    const p = (i: number, o: number, out: number): P3 => [x - side * (at + line[i][0] + n[i][0] * o) * size, y + side * out, z + (line[i][1] + n[i][1] * o) * size], H = 0.075, white = '#f1f3f4', edge = '#8f979c'
    for (let i = 1; i < line.length; i++) { m.quad(p(i - 1, -H, 0.5), p(i, -H, 0.5), p(i, H, 0.5), p(i - 1, H, 0.5), white, 'lamp'); m.quad(p(i - 1, H, 0.5), p(i, H, 0.5), p(i, H, 0.1), p(i - 1, H, 0.1), edge, 'metal'); m.quad(p(i - 1, -H, 0.1), p(i, -H, 0.1), p(i, -H, 0.5), p(i - 1, -H, 0.5), edge, 'metal') }
  } at += w }
}
/** Eighteen storeys, the highest building in Saskatchewan. The surveys of 2019 and 2021 are older than it: its height is the map's. x runs along 19th Street to the west, y towards the river. */
export function nutrien(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 164)), FOOT = 9.6, F = (m.roof - FOOT) / 18
  // On the ground: a glass lobby on the outline of the map, a stone base towards 3rd Avenue, and a dark box under a timbered eave on the square.
  m.block(m.ring, -1, FOOT, LOBBY, DARK); m.block(rect(-31.6, -22.8, -19.2, 0.2), -1, 5.6, { tint: LIMESTONE, stuff: 'stone' }, '#8d8a82')
  m.block(rect(-24.5, 2.6, 13, 19.4), -1, FOOT + 0.4, LOBBY, DARK); m.box(-26, 3, 12, 21, FOOT + 0.4, FOOT + 1.9, DARK, 'metal'); m.box(-25.9, 2.9, 12, 20.9, FOOT + 0.1, FOOT + 0.42, WOOD, 'paint', true)
  facets(m, [
    { x0: -22.4, x1: 2.3, y0: 4, y1: 17.9, floors: 18, front: [2.4, 0], end: [0, 0] }, { x0: -26.8, x1: 2.3, y0: -6.5, y1: 4, floors: 17, end: [0, 0] }, { x0: -31.1, x1: 2.3, y0: -18.6, y1: -6.5, floors: 15, front: [0, 4.6], end: [0, 1.8] },
    { x0: 2.3, x1: 30.9, y0: -18.6, y1: -4, floors: 18, front: [2.4, 0], end: [0, 0] }, { x0: 2.3, x1: 29.7, y0: -4, y1: 6.5, floors: 17, end: [0, 0] }, { x0: 2.3, x1: 30.5, y0: 6.5, y1: 17.9, floors: 15, front: [0, 4.6], end: [0, 2.6] },
  ], FOOT, F)
  word(m, 'Nutrien', -11, 17.75, m.roof - 6.2, 4.1, 1); word(m, 'Nutrien', 18, -18.45, m.roof - 6.2, 4.1, -1)
  return m
}
/** Thirteen storeys, turned by a quarter: its fronts are its short sides. The roofs of its parts are as the survey of 2019 saw them, within a metre or two. x runs towards 3rd Avenue, y towards 19th Street. */
export function eastTower(l: Landmark, city: City): Model {
  const { mid, turn } = boxOf(l.pts), m = new Model(l, city, mid, quarter(turn, 23)), FOOT = 6.6, F = 3.99
  m.block(m.ring, -1, FOOT, { ...LOBBY, tint: LIMESTONE, trim: LIMESTONE, stuff: 'stone', tall: 6, pitch: 4.8, win: [3.4, 3.6, 0.8] }, '#8d8a82')
  facets(m, [
    { x0: -16.2, x1: 0, y0: -28.8, y1: -14, floors: 13, front: [2.4, 0], end: [0, 0] }, { x0: -17.4, x1: 0, y0: -14, y1: 4, floors: 12, end: [0, 0] }, { x0: -18.5, x1: 0, y0: 4, y1: 20.5, floors: 11, front: [0, 2.6], end: [0, 0.8] },
    { x0: 0, x1: 15.1, y0: -23.6, y1: -16.5, floors: 10, front: [-1.6, 0.8], end: [0, 0] }, { x0: 0, x1: 16.7, y0: -16.5, y1: 3, floors: 11, end: [0, 0] }, { x0: 0, x1: 18.3, y0: 3, y1: 22, floors: 12, front: [2.4, 0], end: [0, 0] },
  ], FOOT, F)
  return m
}
