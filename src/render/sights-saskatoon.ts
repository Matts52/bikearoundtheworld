// The Bessborough, the sight of Saskatoon with a shape of its own. Where it stands and its outline are the pack's (streets.landmarks); its wings, terraces and tower stand, and are as high, as the height surveys of 2019 and 2021 saw them.
// The shape is our own simplified model, made after looking at a photo on Wikimedia Commons. No photo is stored or copied.
// INVENTED: windows, dormers and trims, how steep the roofs are, and the turret over the tower's highest surveyed roof.
import type { Vec } from '../geo/coords.ts'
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
