// The walls of Baku's Old City and Qoşa Qala, its double gate. They stand from the start, like the other sights.
// WHERE they stand is the pack's: the edge of the Old City on the map (streets.landmarks, kind 'wall'), whose round bumps are towers and whose breaks are gates and steps.
// WHICH stretches stand is what dated photos on Wikimedia Commons show; each is listed below. Where none shows a wall there is none, so the east side is open.
// INVENTED, judged by eye from people and doors in those photos: every height, the thickness, the size of battlements and of the smallest towers, and the shades of the stone.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { dist, Line } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { Shell, type P3 } from './shell.ts'

/** A stretch of the outline `line` between two places. `photo`: file on Wikimedia Commons, year taken. `plain`: no photo found, but the map has a strip of building there; it stands without battlements. */
interface Stretch { line: string; from: Vec; to: Vec; photo?: string; plain?: true; group: string }
const EDGE = 'w152190481.'
export const STRETCHES: Stretch[] = [
  { line: '2', from: [-470.4, -15.8], to: [-487, -3.2], group: 'north', photo: 'Əziz Əliyev küçəsinin İçərişəhər qala divarlarına döndüyü hissə, 2025; İçərişəhər qala divarlarının sonu, 2023' },
  { line: '2', from: [-487, -3.2], to: [-507, -4], group: 'north', plain: true },
  { line: '2', from: [-507, -4], to: [-514.3, -4], group: 'north', photo: 'BakuFortress ShamakhyGate 004 1121, 2019' },
  { line: '3', from: [-540.5, -4.1], to: [-562, -2.5], group: 'north', photo: 'BakuFortress ShamakhyGate 004 1121, 2019' },
  { line: '3', from: [-562, -2.5], to: [-634.2, -28.6], group: 'north', plain: true },
  { line: '4', from: [-638.6, -31], to: [-665, -43.4], group: 'north', photo: 'Icheri Sheher walls in 2026 01 and 03, 2026' },
  { line: '4', from: [-665, -43.4], to: [-690, -52.3], group: 'north', plain: true },
  { line: '4', from: [-690, -52.3], to: [-697.2, -54.5], group: 'north', photo: 'Baku Walled City - 54632579654, 2025' },
  { line: '5', from: [-701.7, -56.6], to: [-714.3, -62.6], group: 'west', photo: 'BakuFortress RectangularTower 004 7945, 2019; Baku Walled City - 54631503667, 2025' },
  { line: '5', from: [-724.5, -63.5], to: [-854.3, -193.3], group: 'west', photo: 'BakuFortress RectangularTower 004 7945, 004 8034 and 004 7999, 2019; Baku Walled City - 54632593338, 2025' },
  // Steps go down through a gap beside the open tower (BakuFortress 004 8012 and 8017, 2019).
  { line: '5', from: [-856, -197.5], to: [-898.1, -297.7], group: 'west', photo: 'BakuFortress 004 8017, 2019; Old Town Street Scene 05 (17874955156), 2015; Walls of Baku Fortress and "Ali and Nino" filming, 2015; Baku 15 19 22 635000, 2020' },
  { line: '6', from: [-891.8, -304.2], to: [-888, -317.5], group: 'west', photo: 'BakuFortress Gate 004 1032, 2019' },
  { line: '7', from: [-886.6, -322.3], to: [-742.4, -559.5], group: 'south', photo: 'ВШ Ичери-Шехер Баку, 2014; Baku 15 18 58 260000, 2020; Walls of Baku Fortress 2, 2013; "Baku Fortress" 7, 2015; Fortress of Baku 35, 2014; Park Scene outside Old Town Walls (17310583064), 2015' },
  { line: '8', from: [-734.6, -564], to: [-697.5, -587.2], group: 'south', photo: 'Fortress of Baku 6 and 7, 2014; "Baku Fortress" 1 to 3, 2015' },
  { line: '0', from: [-697.5, -587.2], to: [-678.6, -603], group: 'south', photo: '"Baku Fortress" 2, 2015; Fortress of Baku 5, 2014' },
]
/** Metres. A wall is as high as this over the ground outside, and at least so much over the ground inside. In the photos it is about 8 from outside and 4 to 5 from Kiçik Qala Street, which lies higher; the ground we have does not know that step, so this is between the two. */
const HIGH = 6.4, INSIDE = 3.6, THICK = 1.2, PITCH = 1.65, LEAST = 2.2
/** The tower open to the town, with its wall round the back (BakuFortress 004 7999, 2019; Fortress of Baku 2, 2013), and the one at the south-west corner, which the photos of 2014 and 2015 show and the outline does not. */
const OPEN: Vec = [-852, -188], CORNER: Vec = [-697.5, -587.2]
/** Towers that stand higher over the wall than the others in their photos: place, metres. */
const TALL: [Vec, number][] = [[[-542, -4], 4], [[-513, -4], 2], [[-857, -472], 3.4], [CORNER, 0.7]]
const STONE = new THREE.Color('#bca580'), ink = new THREE.Color(), dim = (k: number) => ink.copy(STONE).multiplyScalar(k), DARK = 0.2

/** A battlement with a round top: its middle at the foot, the way along the wall and the way out, all level. */
function merlon(s: Shell, at: Vec, z: number, u: Vec, n: Vec, wide: number, k: number) {
  const plan = [[-0.5, 0], [0.5, 0], [0.5, 0.5], [0.33, 0.82], [0, 0.95], [-0.33, 0.82], [-0.5, 0.5]], put = (out: number) => plan.map(([a, h]): P3 => [at[0] + u[0] * a * wide + n[0] * out, at[1] + u[1] * a * wide + n[1] * out, z + h]), f = put(0.3), b = put(-0.3)
  dim(k); s.quad(f[0], f[1], f[2], f[6], ink); s.quad(f[6], f[2], f[3], f[5], ink); s.quad(f[5], f[3], f[4], f[4], ink)
  s.quad(b[1], b[0], b[6], b[2], ink); s.quad(b[2], b[6], b[5], b[3], ink); s.quad(b[3], b[5], b[4], b[4], ink)
  dim(k * 0.93); for (let i = 1; i < 6; i++) s.quad(f[i], b[i], b[i + 1], f[i + 1], ink); s.quad(f[6], b[6], b[0], f[0], ink)
}
const step = (p: Vec, d: Vec, by: number): Vec => [p[0] + d[0] * by, p[1] + d[1] * by]
interface Tower { a: Vec; b: Vec; mid: Vec; u: Vec; n: Vec; wide: number; deep: number }
/** The straight runs of a piece of outline, and the towers between them: four short sides or more that leave the line and come back to it. */
function read(pts: Vec[]): { path: Vec[]; towers: Tower[] } {
  const path: Vec[] = [], towers: Tower[] = []
  for (let i = 0; i < pts.length; ) {
    let j = i; while (j + 1 < pts.length && dist(pts[j], pts[j + 1]) < 4.3) j++
    if (j - i < 4) { path.push(pts[i]); i++; continue }
    const a = pts[i], b = pts[j], L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], mid: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], out = pts.slice(i, j + 1).map((p) => -(p[0] - mid[0]) * u[1] + (p[1] - mid[1]) * u[0]), far = out.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0)
    towers.push({ a, b, mid, u, n: [-u[1] * Math.sign(far), u[0] * Math.sign(far)], wide: Math.max(LEAST, L / 2), deep: Math.max(LEAST, Math.abs(far)) })
    path.push(a, b); i = j + 1
  }
  return { path, towers }
}
const near = (p: Vec, q: Vec) => dist(p, q) < 6
const bow = (t: Tower, sides: number, grow = 0): Vec[] => Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides) * Math.PI; return step(step(t.mid, t.u, -Math.cos(a) * (t.wide + grow)), t.n, Math.sin(a) * (t.deep + grow)) })
/** Battlements stand a little apart; `high` is the top of the wall below them at each place. */
function curtain(s: Shell, city: City, path: Vec[], out: 1 | -1, plain: boolean, chance: () => number, lift = 0) {
  const at: Vec[] = [], way: Vec[] = []
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], L = dist(a, b); if (L < 0.4) continue; const k = Math.max(1, Math.round(L / PITCH)), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (let j = 0; j < k; j++) { at.push(step(a, u, (L * j) / k)); way.push(u) } }
  at.push(path[path.length - 1]); way.push(way[way.length - 1])
  const n = at.map((_, i): Vec => { const a = way[Math.max(0, i - 1)], b = way[i], x = -(a[1] + b[1]) * out, y = (a[0] + b[0]) * out, L = Math.hypot(x, y) || 1; return [x / L, y / L] }), h = (p: Vec) => city.ground.height(...p)
  const front = at.map((p, i) => step(p, n[i], THICK / 2)), back = at.map((p, i) => step(p, n[i], -THICK / 2)), low = at.map((p, i) => h(step(p, n[i], 1.5))), inner = at.map((p, i) => h(step(p, n[i], -1.5))), want = low.map((z, i) => Math.max(z + HIGH, inner[i] + INSIDE) + lift)
  const top = want.map((_, i) => { let t = 0, c = 0; for (let k = Math.max(0, i - 6); k <= Math.min(want.length - 1, i + 6); k++) { t += want[k]; c++ } return t / c }), foot = low.map((z, i) => Math.min(z, inner[i]) - 0.6)
  // Corners go anticlockwise as seen from outside, whichever side that is.
  const face = (a: Vec, b: Vec, a0: number, b0: number, a1: number, b1: number) => (out > 0 ? s.quad([...b, b0], [...a, a0], [...a, a1], [...b, b1], ink) : s.quad([...a, a0], [...b, b0], [...b, b1], [...a, a1], ink))
  for (let i = 0; i + 1 < at.length; i++) {
    const j = i + 1, u: Vec = out > 0 ? [-way[i][0], -way[i][1]] : way[i], mid: Vec = [(at[i][0] + at[j][0]) / 2, (at[i][1] + at[j][1]) / 2], z = (top[i] + top[j]) / 2, wide = dist(at[i], at[j]), cuts = [[0, 0.3], [0.3, 0.72], [0.72, 1]]
    for (const [f, g] of cuts) { dim((f === 0 ? 0.82 : f < 0.5 ? 0.93 : 1) + (chance() - 0.5) * 0.09); const z0 = (k: number, w: number) => foot[k] + (top[k] - foot[k]) * w; face(front[i], front[j], z0(i, f), z0(j, f), z0(i, g), z0(j, g)) }
    dim(0.9 + (chance() - 0.5) * 0.09); face(back[j], back[i], foot[j], foot[i], top[j], top[i])
    dim(0.86); if (out > 0) s.quad([...front[j], top[j]], [...front[i], top[i]], [...back[i], top[i]], [...back[j], top[j]], ink); else s.quad([...front[i], top[i]], [...front[j], top[j]], [...back[j], top[j]], [...back[i], top[i]], ink)
    if (plain) continue
    merlon(s, step(mid, n[i], THICK / 2 - 0.3), z - 0.12, u, n[i], wide * 0.62, 0.97 + (chance() - 0.5) * 0.08)
    // A small square opening in each gap, on both faces.
    for (const [side, m] of [[1, n[i]], [-1, [-n[i][0], -n[i][1]]]] as [number, Vec][]) hole(s, step(step(mid, u, wide / 2), m, THICK / 2 + 0.04), [u[0] * side, u[1] * side], z - 0.95, 0.34, 0.36)
  }
  for (const i of [0, at.length - 1]) { const d = way[i], a = i === 0 ? front[i] : back[i], b = i === 0 ? back[i] : front[i], turn = out > 0; void d; dim(0.88); if (turn) s.quad([...a, foot[i]], [...b, foot[i]], [...b, top[i]], [...a, top[i]], ink); else s.quad([...b, foot[i]], [...a, foot[i]], [...a, top[i]], [...b, top[i]], ink) }
}
/** A dark opening, drawn on the face of a wall: `u` runs to the right as one looks at it. */
function hole(s: Shell, at: Vec, u: Vec, z: number, wide: number, tall: number) {
  const a = step(at, u, -wide / 2), b = step(at, u, wide / 2); s.quad([...a, z], [...b, z], [...b, z + tall], [...a, z + tall], dim(DARK))
}
/** A tower round on the outside and flat towards the town. */
function tower(s: Shell, city: City, t: Tower, plain: boolean, chance: () => number) {
  const n = 12, h = (p: Vec) => city.ground.height(...p), rise = plain ? 0.4 : TALL.find(([p]) => near(p, t.mid))?.[1] ?? 1.6, low = Math.min(h(step(t.mid, t.n, t.deep)), h(step(t.mid, t.n, -1.5)), h(step(t.mid, t.u, t.wide)), h(step(t.mid, t.u, -t.wide))) - 0.6, top = Math.max(h(step(t.mid, t.n, t.deep + 1.5)) + HIGH, h(step(t.mid, t.n, -1.5)) + INSIDE) + rise
  const ring = (grow: number): Vec[] => [...bow(t, n, grow), step(step(t.mid, t.u, t.wide + grow), t.n, -THICK / 2), step(step(t.mid, t.u, -t.wide - grow), t.n, -THICK / 2)], left = t.u[0] * t.n[1] - t.u[1] * t.n[0] > 0
  const round = (a: Vec[], z0: number, b: Vec[], z1: number, k: number) => a.forEach((p, i) => { const j = (i + 1) % a.length; dim(k + (chance() - 0.5) * 0.08); if (left) s.quad([...a[j], z0], [...p, z0], [...b[i], z1], [...b[j], z1], ink); else s.quad([...p, z0], [...a[j], z0], [...b[j], z1], [...b[i], z1], ink) })
  const neck = top - (plain ? 0 : 1.35), lean = 0.35, tall = neck - low
  round(ring(lean), low, ring(lean * 0.6), low + tall * 0.33, 0.84); round(ring(lean * 0.6), low + tall * 0.33, ring(lean * 0.25), low + tall * 0.68, 0.92); round(ring(lean * 0.25), low + tall * 0.68, ring(0), neck, 0.98)
  const cap = plain ? ring(0) : ring(0.3); s.lid(left ? [...cap].reverse() : cap, top, dim(0.8))
  if (plain) return
  // The top stands out on small brackets, with dark between them.
  round(ring(0), neck, ring(0.3), neck + 0.22, 0.42); round(ring(0.3), neck + 0.22, ring(0.3), top, 1)
  const rim = bow(t, 60, 0.06), length = new Line(rim).length, k = Math.max(4, Math.round(length / 1.35)), line = new Line(rim)
  for (let i = 0; i < k; i++) { const q = line.place(((i + 0.5) * length) / k), d: Vec = [Math.cos(q.heading), Math.sin(q.heading)], o: Vec = left ? [-d[1], d[0]] : [d[1], -d[0]]; merlon(s, q.p, top - 0.1, left ? [-d[0], -d[1]] : d, o, 0.85, 0.98 + (chance() - 0.5) * 0.08) }
  // An arched opening: photos show one or two on most towers, not always on this side.
  for (const at of [0.33, 0.68]) { const q = new Line(bow(t, 24, lean * 0.25 + 0.05)), w = q.place(q.length * at), d: Vec = [Math.cos(w.heading), Math.sin(w.heading)]; hole(s, w.p, left ? [-d[0], -d[1]] : d, neck - 1.75, 0.8, 1.15) }
}
/** The broad tower on the side towards the town, with two round corners, slits and a low door (BakuFortress RectangularTower 004 7945, 2019; Fortress of Baku Walls, 2014). Its place is the notch in the outline. */
const BROAD: [Vec, Vec, number, number] = [[-714.3, -62.6], [-724.5, -63.5], 5.4, 14.5]
function broad(s: Shell, city: City, chance: () => number) {
  const [a, b, deep, tall] = BROAD, L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: Vec = [-u[1], u[0]], put = (x: number, y: number): Vec => step(step(a, u, x), n, y), r = 1.9
  const arc = (cx: number, from: number, to: number) => Array.from({ length: 7 }, (_, i): Vec => { const t = from + ((to - from) * i) / 6; return put(cx + Math.cos(t) * r, deep - r + Math.sin(t) * r) })
  // From the wall round one corner, across a front that lies a little back, and round the other.
  const ring = [put(0, 0), ...arc(r, Math.PI, 0.35), ...arc(L - r, Math.PI - 0.35, 0), put(L, 0)], front = ring.slice(1, -1), low = Math.min(...front.map((p) => city.ground.height(...p))) - 0.5, top = low + 0.5 + tall
  for (let k = 0; k < 7; k++) { const z0 = low + ((top - low) * k) / 7, z1 = low + ((top - low) * (k + 1)) / 7; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; dim(0.86 + k * 0.02 + (chance() - 0.5) * 0.07); s.quad([...q, z0], [...p, z0], [...p, z1], [...q, z1], ink) }) }
  s.lid([...ring].reverse(), top, dim(0.8))
  const flat = deep - r + Math.sin(0.35) * r + 0.05, back: Vec = [-u[0], -u[1]]; hole(s, put(L * 0.5, flat), back, low + 0.4, 1.3, 2.3)
  for (const [x, z] of [[0.44, 6.6], [0.52, 10.8], [0.38, 10.2]]) hole(s, put(L * x, flat), back, low + z, 0.28, 1)
}
/** Qoşa Qala: two pointed arches side by side with a row of slots over each (BakuFortress ShamakhyGate 004 1121, 2019; Baku Walled City - 54632599163, 2025). The point is the map's. The barriers and guard boxes of 2025 are not drawn. */
export const GATE = { id: 'n4827120023', from: [-514.3, -4] as Vec, to: [-540.5, -4.1] as Vec, apart: 5.3, half: 2.1, spring: 2.9, crown: 5.2, high: 9, deep: 2.4 }
function gate(s: Shell, city: City, chance: () => number) {
  const { from: a, to: b, apart, half, spring, crown, high, deep } = GATE, mark = city.streets.landmarks!.find((l) => l.id === GATE.id)!, L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: Vec = [-u[1], u[0]], line = new Line([a, b]), mid = line.nearest(line.nearest([(mark.pts[0][0] + mark.pts[1][0]) / 2, (mark.pts[0][1] + mark.pts[1][1]) / 2]).p).s
  // `n` points into the town. The outer face keeps to the outline.
  const put = (x: number, y: number): Vec => step(step(a, u, x), n, y), zero = Math.max(...[2, L / 2, L - 2].map((x) => city.ground.height(...put(x, 0)))), low = Math.min(...[0, L / 2, L].flatMap((x) => [-1, deep + 1].map((y) => city.ground.height(...put(x, y))))) - 0.6, top = zero + high
  // The arch: two arcs that meet in a point.
  const N = 10, R = 1.4, arch = (t: number) => zero + spring + (crown - spring) * Math.sqrt(Math.max(0, R * R - (Math.abs(t) + R - 1) ** 2) / (2 * R - 1))
  const wall = (x0: number, x1: number, z0: number, z1: number, top0: number, top1: number, k: number) => { dim(k); s.quad([...put(x1, -0.6), z1], [...put(x0, -0.6), z0], [...put(x0, -0.6), top0], [...put(x1, -0.6), top1], ink); s.quad([...put(x0, deep - 0.6), z0], [...put(x1, deep - 0.6), z1], [...put(x1, deep - 0.6), top1], [...put(x0, deep - 0.6), top0], ink) }
  const doors = [mid - apart, mid + apart], solid: [number, number][] = [[0, doors[0] - half], [doors[0] + half, doors[1] - half], [doors[1] + half, L]]
  for (const [x0, x1] of solid) { const k = Math.max(1, Math.round((x1 - x0) / 1.7)); for (let i = 0; i < k; i++) for (const [f, g, t] of [[low, zero + 3, 0.88], [zero + 3, zero + 6, 0.95], [zero + 6, top, 1]]) wall(x0 + ((x1 - x0) * i) / k, x0 + ((x1 - x0) * (i + 1)) / k, f, f, g, g, t + (chance() - 0.5) * 0.08) }
  for (const c of doors) {
    for (let i = 0; i < N; i++) { const t0 = -1 + (2 * i) / N, t1 = -1 + (2 * (i + 1)) / N, z0 = arch(t0), z1 = arch(t1); wall(c + t0 * half, c + t1 * half, z0, z1, top, top, 1.03); dim(0.6); s.quad([...put(c + t0 * half, -0.6), z0], [...put(c + t1 * half, -0.6), z1], [...put(c + t1 * half, deep - 0.6), z1], [...put(c + t0 * half, deep - 0.6), z0], ink) }
    for (const side of [-1, 1]) { const p = put(c + side * half, -0.6), q = put(c + side * half, deep - 0.6), z = zero + spring; dim(0.7); if (side < 0) s.quad([...p, low], [...q, low], [...q, z], [...p, z], ink); else s.quad([...q, low], [...p, low], [...p, z], [...q, z], ink) }
    for (let i = 0; i < 8; i++) { const x = c - 1.9 + (i * 3.8) / 7; hole(s, put(x, -0.65), [-u[0], -u[1]], zero + 6.6, 0.26, 0.6); hole(s, put(x, deep - 0.55), u, zero + 6.6, 0.26, 0.6) }
  }
  s.quad([...put(L, -0.6), top], [...put(0, -0.6), top], [...put(0, deep - 0.6), top], [...put(L, deep - 0.6), top], dim(0.85))
  for (let i = 0, k = Math.round(L / PITCH); i < k; i++) merlon(s, put(((i + 0.5) * L) / k, -0.3), top - 0.1, [-u[0], -u[1]], [-n[0], -n[1]], 1.02, 0.98 + (chance() - 0.5) * 0.08)
}
const between = (l: Line, pts: Vec[], from: Vec, to: Vec): Vec[] => { const a = l.nearest(from), b = l.nearest(to); let s = 0; const keep = pts.filter((p, i) => { if (i) s += dist(pts[i - 1], p); return s > a.s + 0.2 && s < b.s - 0.2 }); return [a.p, ...keep, b.p] }
/** Everything that stands, as plans: for drawing, and to prove that no street or path runs into it. */
export function plans(city: City): { path: Vec[]; towers: Tower[]; stretch: Stretch; out: 1 | -1 }[] {
  const marks = city.streets.landmarks ?? [], all = marks.filter((l) => l.kind === 'wall').flatMap((l) => l.pts), hub: Vec = [all.reduce((t, p) => t + p[0], 0) / all.length, all.reduce((t, p) => t + p[1], 0) / all.length]
  return STRETCHES.flatMap((stretch) => {
    const l = marks.find((m) => m.id === EDGE + stretch.line); if (!l) return []
    const { path, towers } = read(between(new Line(l.pts), l.pts, stretch.from, stretch.to)), a = path[0], b = path[path.length - 1], out = (b[0] - a[0]) * (hub[1] - a[1]) - (b[1] - a[1]) * (hub[0] - a[0]) > 0 ? -1 : 1
    if (near(stretch.from, CORNER)) { const L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: Vec = [-u[1] * out, u[0] * out]; towers.push({ a, b, mid: a, u, n, wide: 2.4, deep: 2.6 }) }
    return [{ path, towers, stretch, out: out as 1 | -1 }]
  })
}
/** Whether a building of the pack is a piece of the wall that the map drew as a strip: long, thin, and on the outline all the way. */
export function isWall(city: City, ring: Vec[]): boolean {
  if (ring.length < 8) return false
  const lines = (city.streets.landmarks ?? []).filter((l) => l.kind === 'wall' || l.id === GATE.id); if (!lines.length) return false
  let area = 0, round = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; round += dist(p, q) })
  return Math.abs(area) / round < 2.5 && ring.every((p) => lines.some((l) => new Line(l.pts).nearest(p).d < 3.5))
}
/** One mesh for each side of the Old City, or none in a city whose pack has no such outline. Stops for breath after each stretch. */
export function* walls(city: City): Generator<void, THREE.Mesh[]> {
  const sides = new Map<string, Shell>()
  for (const { path, towers, stretch, out } of plans(city)) {
    let s = sides.get(stretch.group); if (!s) sides.set(stretch.group, (s = new Shell()))
    const chance = rng(hash(stretch.line + stretch.from)), open = towers.find((t) => near(t.mid, OPEN))
    if (open) { const i = path.findIndex((p) => dist(p, open.a) < 0.1); curtain(s, city, path.slice(0, i + 1), out, false, chance); curtain(s, city, bow(open, 9), out, false, chance, 1.4) } else curtain(s, city, path, out, !!stretch.plain, chance)
    yield
    for (const t of towers) if (t !== open) tower(s, city, t, !!stretch.plain, chance)
    yield
  }
  if (sides.has('west')) broad(sides.get('west')!, city, rng(7))
  if (sides.has('north') && city.streets.landmarks!.some((l) => l.id === GATE.id)) gate(sides.get('north')!, city, rng(8))
  const out: THREE.Mesh[] = []; for (const [side, s] of sides) { yield; out.push(s.mesh(`Old City wall, ${side}`)) }
  return out
}
