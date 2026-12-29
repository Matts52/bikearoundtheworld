// Masonry that stands where dated photos show it: the walls and gates of Baku's Old City and the railing of its seafront. The one place that says where it is: src/render draws these lines and src/world/solid.ts stops the rider at them.
// WHERE the walls stand is the pack's: the edge of the Old City on the map (streets.landmarks, kind 'wall'), whose round bumps are towers and whose breaks are gates and steps. WHERE the water begins is the map's coastline.
// WHICH stretches stand is what dated photos on Wikimedia Commons show; each is listed below. Where none shows a wall there is none, so the east side is open, and shore that no photo shows has no railing.
// JUDGED BY EYE from the photos: the thickness of the walls, the size of the smallest towers and of the gates, how far the railing stands from the water, and the size and spacing of its posts.
import type { Vec } from '../geo/coords.ts'
import { dist, Grid, Line } from '../geo/polyline.ts'
import { archOf } from './bridge-arch.ts'
import type { City } from './city.ts'
import { footOf } from './crescent-foot.ts'

/** The part of a line that a stretch between two places runs along: metres on the line, in the order of the two places, or null. Found by nearness, so it holds when the map cuts the line into other pieces. `bow`: how far the way may leave the straight line between the two, as a part of its length. */
export function shareOf(l: Line, from: Vec, to: Vec, bow = 0): [number, number] | null {
  const a = l.nearest(from).s, b = l.nearest(to).s
  return Math.abs(b - a) > 0.5 && new Line([from, to]).nearest(l.place((a + b) / 2).p).d < 3 + bow * dist(from, to) ? [a, b] : null
}

// ---------- The walls
/** A stretch of the outline between two places, found on whichever pieces of it lie nearest. `photo`: file on Wikimedia Commons, year taken. `plain`: no photo found, but the map has a strip of building there; it stands without battlements. */
export interface Stretch { from: Vec; to: Vec; photo?: string; plain?: true; group: string }
export const STRETCHES: Stretch[] = [
  { from: [-470.4, -15.8], to: [-487, -3.2], group: 'north', photo: 'Əziz Əliyev küçəsinin İçərişəhər qala divarlarına döndüyü hissə, 2025; İçərişəhər qala divarlarının sonu, 2023' },
  { from: [-487, -3.2], to: [-507, -4], group: 'north', plain: true },
  { from: [-507, -4], to: [-514.3, -4], group: 'north', photo: 'BakuFortress ShamakhyGate 004 1121, 2019' },
  { from: [-540.5, -4.1], to: [-562, -2.5], group: 'north', photo: 'BakuFortress ShamakhyGate 004 1121, 2019' },
  { from: [-562, -2.5], to: [-634.2, -28.6], group: 'north', plain: true },
  { from: [-638.6, -31], to: [-665, -43.4], group: 'north', photo: 'Icheri Sheher walls in 2026 01 and 03, 2026' },
  { from: [-665, -43.4], to: [-690, -52.3], group: 'north', plain: true },
  { from: [-690, -52.3], to: [-697.2, -54.5], group: 'north', photo: 'Baku Walled City - 54632579654, 2025' },
  { from: [-701.7, -56.6], to: [-714.3, -62.6], group: 'west', photo: 'BakuFortress RectangularTower 004 7945, 2019; Baku Walled City - 54631503667, 2025' },
  { from: [-724.5, -63.5], to: [-854.3, -193.3], group: 'west', photo: 'BakuFortress RectangularTower 004 7945, 004 8034 and 004 7999, 2019; Baku Walled City - 54632593338, 2025' },
  // Steps go down through a gap beside the open tower (BakuFortress 004 8012 and 8017, 2019).
  { from: [-856, -197.5], to: [-898.1, -297.7], group: 'west', photo: 'BakuFortress 004 8017, 2019; Old Town Street Scene 05 (17874955156), 2015; Walls of Baku Fortress and "Ali and Nino" filming, 2015; Baku 15 19 22 635000, 2020' },
  { from: [-891.8, -304.2], to: [-888, -317.5], group: 'west', photo: 'BakuFortress Gate 004 1032, 2019' },
  { from: [-886.6, -322.3], to: [-742.4, -559.5], group: 'south', photo: 'ВШ Ичери-Шехер Баку, 2014; Baku 15 18 58 260000, 2020; Walls of Baku Fortress 2, 2013; "Baku Fortress" 7, 2015; Fortress of Baku 35, 2014; Park Scene outside Old Town Walls (17310583064), 2015' },
  { from: [-734.6, -564], to: [-697.5, -587.2], group: 'south', photo: 'Fortress of Baku 6 and 7, 2014; "Baku Fortress" 1 to 3, 2015' },
  { from: [-697.5, -587.2], to: [-678.6, -603], group: 'south', photo: '"Baku Fortress" 2, 2015; Fortress of Baku 5, 2014' },
]
/** Metres: how thick a wall is, how far apart its battlements stand, and the least a tower measures. */
export const THICK = 1.2, PITCH = 1.65
const LEAST = 2.2
/** The tower open to the town, with its wall round the back (BakuFortress 004 7999, 2019; Fortress of Baku 2, 2013), and the one at the south-west corner, which the photos of 2014 and 2015 show and the outline does not. */
export const OPEN: Vec = [-852, -188], CORNER: Vec = [-697.5, -587.2]
export const step = (p: Vec, d: Vec, by: number): Vec => [p[0] + d[0] * by, p[1] + d[1] * by]
export interface Tower { a: Vec; b: Vec; mid: Vec; u: Vec; n: Vec; wide: number; deep: number }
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
export const near = (p: Vec, q: Vec) => dist(p, q) < 6
export const bow = (t: Tower, sides: number, grow = 0): Vec[] => Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides) * Math.PI; return step(step(t.mid, t.u, -Math.cos(a) * (t.wide + grow)), t.n, Math.sin(a) * (t.deep + grow)) })
/** The broad tower on the side towards the town, with two round corners, slits and a low door (BakuFortress RectangularTower 004 7945, 2019; Fortress of Baku Walls, 2014). Its place is the notch in the outline. */
export const BROAD: [Vec, Vec, number, number] = [[-714.3, -62.6], [-724.5, -63.5], 5.4, 14.5]
/** The ground it covers: from the wall round one corner, across a front that lies a little back, and round the other. `flat` is how far out the front is. */
export function broadPlan() {
  const [a, b, deep] = BROAD, L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: Vec = [-u[1], u[0]], put = (x: number, y: number): Vec => step(step(a, u, x), n, y), r = 1.9
  const arc = (cx: number, from: number, to: number) => Array.from({ length: 7 }, (_, i): Vec => { const t = from + ((to - from) * i) / 6; return put(cx + Math.cos(t) * r, deep - r + Math.sin(t) * r) })
  return { ring: [put(0, 0), ...arc(r, Math.PI, 0.35), ...arc(L - r, Math.PI - 0.35, 0), put(L, 0)], put, u, L, flat: deep - r + Math.sin(0.35) * r }
}
/** A gate in the wall from `from` to `to`, with the town to the left. `doors`: metres from `from` to the middle of each arch, or the map's own point for the gate. Heights over the ground, metres. */
export interface Gate { id?: string; group: string; from: Vec; to: Vec; doors: number[]; half: number; spring: number; crown: number; high: number; deep: number; top: 'round' | 'square'; slots?: true; frame?: true; /** Ironwork fills the arch over the way through. */ iron?: true; photo: string }
/** Qoşa Qala: two pointed arches side by side with a row of slots over each. The point is the map's. The barriers and guard boxes of 2025 are not drawn. */
export const GATE: Gate = { id: 'n4827120023', group: 'north', from: [-514.3, -4], to: [-540.5, -4.1], doors: [-5.3, 5.3], half: 2.1, spring: 2.9, crown: 5.2, high: 9, deep: 2.4, top: 'round', slots: true, photo: 'BakuFortress ShamakhyGate 004 1121, 2019; Baku Walled City - 54632599163, 2025' }
/** Single gates, each in a gap of the outline where the map has a walk or steps. Their iron doors are not drawn. One more gap in the west, at (-887, -320), has a walk but no photo that must be of it, so it stays open. */
export const GATES: Gate[] = [
  GATE,
  { group: 'west', from: [-697.2, -54.5], to: [-701.7, -56.6], doors: [2.5], half: 1.5, spring: 2.5, crown: 4.3, high: 6.2, deep: 1.7, top: 'square', frame: true, photo: 'Baku Walled City - 54632579654, 2025-04-24' },
  // The photo is close up; its place and its square battlements say it is this gap. It shows ironwork in the top of the arch and not whether the gate below is shut: the way stays open, and cities.ts has what the game says there (BUG-40).
  { group: 'north', from: [-634.2, -28.6], to: [-638.6, -31], doors: [2.5], half: 1.5, spring: 2.5, crown: 4.3, high: 6.2, deep: 1.7, top: 'square', frame: true, iron: true, photo: 'Icheri Sheher walls in 2026 05, 2026' },
  // Right of the big round tower, as seen from the west.
  { group: 'west', from: [-898.1, -297.7], to: [-891.8, -304.2], doors: [4.5], half: 2.8, spring: 2, crown: 5.3, high: 6.6, deep: THICK, top: 'round', frame: true, photo: 'BakuFortress Gate 004 1032, 2019-04-15; Baku 15 19 22 635000, 2020-01-20; Baku, old and new (3408472447), 2009' },
  { group: 'south', from: [-742.4, -559.5], to: [-734.6, -564], doors: [3.8], half: 1.5, spring: 2, crown: 3.8, high: 5.6, deep: THICK, top: 'round', frame: true, photo: 'Fortress of Baku 7 and 8, 2014-06-13; "Baku Fortress" 3, 2015-12-24' },
]
/** The ground plan of a gate: `u` runs along it and `n` into the town, `doors` are the middles of the arches and `solid` what stands beside and between them, metres from `from`. The outer face keeps to the outline, `back` metres before it. */
export function gatePlan(city: City, g: Gate) {
  const { from: a, to: b, half } = g, mark = city.streets.landmarks!.find((l) => l.id === g.id), L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: Vec = [-u[1], u[0]], line = new Line([a, b])
  const mid = mark ? line.nearest(line.nearest([(mark.pts[0][0] + mark.pts[1][0]) / 2, (mark.pts[0][1] + mark.pts[1][1]) / 2]).p).s : 0, doors = g.doors.map((d) => mid + d)
  return { L, u, n, back: THICK / 2, doors, solid: [...doors, L + half].map((d, i): [number, number] => [i ? doors[i - 1] + half : 0, d - half]), put: (x: number, y: number): Vec => step(step(a, u, x), n, y) }
}
const between = (l: Line, pts: Vec[], from: Vec, to: Vec): Vec[] => { const a = l.nearest(from), b = l.nearest(to); let s = 0; const keep = pts.filter((p, i) => { if (i) s += dist(pts[i - 1], p); return s > a.s + 0.2 && s < b.s - 0.2 }); return [a.p, ...keep, b.p] }
/** Everything that stands, as plans: for drawing, and to prove that no street or path runs into it. */
export interface Plan { path: Vec[]; towers: Tower[]; stretch: Stretch; out: 1 | -1 }
export function plans(city: City): Plan[] {
  const marks = (city.streets.landmarks ?? []).filter((l) => l.kind === 'wall').map((l) => ({ pts: l.pts, line: new Line(l.pts) })), all = marks.flatMap((l) => l.pts), hub: Vec = [all.reduce((t, p) => t + p[0], 0) / all.length, all.reduce((t, p) => t + p[1], 0) / all.length]
  return STRETCHES.flatMap((stretch) => marks.flatMap(({ pts, line }) => {
    const at = shareOf(line, stretch.from, stretch.to, 0.2); if (!at || at[1] < at[0]) return []
    const { path, towers } = read(between(line, pts, stretch.from, stretch.to)), a = path[0], b = path[path.length - 1], out = (b[0] - a[0]) * (hub[1] - a[1]) - (b[1] - a[1]) * (hub[0] - a[0]) > 0 ? -1 : 1
    if (near(stretch.from, CORNER) && near(a, CORNER)) { const L = dist(a, b), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: Vec = [-u[1] * out, u[0] * out]; towers.push({ a, b, mid: a, u, n, wide: 2.4, deep: 2.6 }) }
    return [{ path, towers, stretch, out: out as 1 | -1 }]
  }))
}
/** The gates that stand: those whose side of the wall does. Qoşa Qala also needs its point on the map. */
export function gatesOf(city: City): Gate[] { const sides = new Set(plans(city).map((p) => p.stretch.group)); return GATES.filter((g) => sides.has(g.group) && (!g.id || city.streets.landmarks!.some((l) => l.id === g.id))) }
/** The walls of a plan without its towers: a tower open to the town is a wall round a bow, `lift` metres higher. */
export function curtains({ path, towers }: Plan): { path: Vec[]; lift: number }[] {
  const open = towers.find((t) => near(t.mid, OPEN)); if (!open) return [{ path, lift: 0 }]
  return [{ path: path.slice(0, path.findIndex((p) => dist(p, open.a) < 0.1) + 1), lift: 0 }, { path: bow(open, 9), lift: 1.4 }]
}
/** The two faces of a wall, a place for each battlement: `at` on its middle line, the way along it and the way out. */
export function faces(path: Vec[], out: 1 | -1): { at: Vec[]; way: Vec[]; n: Vec[]; front: Vec[]; back: Vec[] } {
  const at: Vec[] = [], way: Vec[] = []
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], L = dist(a, b); if (L < 0.4) continue; const k = Math.max(1, Math.round(L / PITCH)), u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (let j = 0; j < k; j++) { at.push(step(a, u, (L * j) / k)); way.push(u) } }
  at.push(path[path.length - 1]); way.push(way[way.length - 1])
  const n = at.map((_, i): Vec => { const a = way[Math.max(0, i - 1)], b = way[i], x = -(a[1] + b[1]) * out, y = (a[0] + b[0]) * out, L = Math.hypot(x, y) || 1; return [x / L, y / L] })
  return { at, way, n, front: at.map((p, i) => step(p, n[i], THICK / 2)), back: at.map((p, i) => step(p, n[i], -THICK / 2)) }
}
/** How far a tower spreads at its foot, and the ground it covers: round on the outside and flat towards the town. */
export const LEAN = 0.35
export const footing = (t: Tower, grow = LEAN, sides = 12): Vec[] => [...bow(t, sides, grow), step(step(t.mid, t.u, t.wide + grow), t.n, -THICK / 2), step(step(t.mid, t.u, -t.wide - grow), t.n, -THICK / 2)]
/** Whether a building of the pack is a piece of the wall that the map drew as a strip: long, thin, and on the outline all the way. */
export function isWall(city: City, ring: Vec[]): boolean {
  if (ring.length < 8) return false
  const lines = (city.streets.landmarks ?? []).filter((l) => l.kind === 'wall' || l.id === GATE.id); if (!lines.length) return false
  let area = 0, round = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; round += dist(p, q) })
  return Math.abs(area) / round < 2.5 && ring.every((p) => lines.some((l) => new Line(l.pts).nearest(p).d < 3.5))
}

// ---------- The railing by the sea
/** `inset`: metres from the water to the railing. All photos are on Wikimedia Commons. */
export interface Quay { from: Vec; to: Vec; inset: number; photo: string }
export const QUAYS: Quay[] = [
  { from: [-347, -538.6], to: [103, -110.2], inset: 9, photo: 'Bulvario- sum2010, 2010-06-30; Baku Bulvar1 and 2, 2010-08-10; Baku Boulevard 1 to 6, 2013-09-17; Panorama of Seafront Promenade (17713697580), 2015-05-20; Man and Infrastructure along Promenade (17715728039), 2015-05-20' },
  { from: [322, -6.3], to: [531, 71.7], inset: 0.5, photo: 'Azerbaijan. Baku. The Park Boulevard. Promenade, 2011-07-21; Baku PrimorskyBoulevard 004 1937, 2019-04-16' },
  // The one of 2024 has no coordinates: the towers, the hotel and the long pier in it say it looks along this stretch.
  { from: [613.5, 73.1], to: [927, 216.7], inset: 0.5, photo: 'Denizkenar Melli Park, 2019-08-21; Baku Boulevard 2024, 2024-07-22' },
]
export interface Front { quay: Quay; /** The water's edge, the way that has the land on `side` (1: left). */ shore: Line; s0: number; s1: number; side: 1 | -1 }
const fronts = new WeakMap<City, Front[]>()
export function frontsOf(city: City): Front[] {
  let out = fronts.get(city); if (out) return out
  const { shore: sea } = city.ground; fronts.set(city, (out = []))
  if (sea && 'rings' in sea && !sea.flow) for (const ring of sea.rings) {
    const shore = new Line([...ring, ring[0]])
    for (const quay of QUAYS) { const at = shareOf(shore, quay.from, quay.to, 0.2); if (at) { const s0 = Math.min(...at), s1 = Math.max(...at); if (s1 - s0 < 2 * dist(quay.from, quay.to)) out.push({ quay, shore, s0, s1, side: city.ground.isSea(...shore.place((s0 + s1) / 2, 0.5).p) ? -1 : 1 }) } }
  }
  return out
}
/** Metres between the posts, and half of what one measures. */
export const POSTS = 3.4, POST = 0.27
/** Where the railing runs, in pieces: it opens where a walk or path goes through. */
export function railing(city: City, f: Front): Vec[][] { const work = railings(city, f); for (;;) { const s = work.next(); if (s.done) return s.value } }
/** The same with stops for breath: a stretch of the shore is a lot of looking. */
export function* railings(city: City, f: Front): Generator<void, Vec[][]> {
  const l = new Line(f.shore.offset(f.side * f.quay.inset, f.s0, f.s1)), n = Math.round(l.length / POSTS), at = Array.from({ length: n + 1 }, (_, i) => l.place((l.length * i) / n).p), out: Vec[][] = [[at[0]]], [x0, y0, x1, y1] = [0, 1].flatMap((k) => [Math.min(...at.map((p) => p[k])), Math.max(...at.map((p) => p[k]))]).map((v, k, a) => a[[0, 2, 1, 3][k]])
  // What passes close by, sorted into squares.
  const near = new Grid<{ line: Line; half: number }>(20), put = (pts: Vec[], half: number) => pts.forEach((b, i) => { if (!i) return; const a = pts[i - 1], u = Math.min(a[0], b[0]) - 5, v = Math.min(a[1], b[1]) - 5, w = Math.max(a[0], b[0]) + 5, z = Math.max(a[1], b[1]) + 5; if (u < x1 && w > x0 && v < y1 && z > y0) near.add({ line: new Line([a, b]), half }, u, v, w, z) })
  for (const w of city.streets.walks) if (!w.shape) put(w.pts, 1.1)
  for (const e of city.graph.edges) put(e.line.pts, e.section.left)
  yield
  for (let i = 1; i <= n; i++) {
    const [a, b] = [at[i - 1], at[i]], ways = [...near.near(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))]
    if (Array.from({ length: 8 }, (_, k): Vec => [a[0] + ((b[0] - a[0]) * k) / 7, a[1] + ((b[1] - a[1]) * k) / 7]).every((p) => ways.every(({ line, half }) => line.nearest(p).d > half + 0.35))) out[out.length - 1].push(b); else out.push([b])
    if (i % 60 === 0) yield
  }
  return out.filter((r) => r.length > 1)
}

// ---------- What stops a rider
/** The outline of a line `half` metres thick. */
const round = (pts: Vec[], half: number): Vec[] => { const l = new Line(pts); return [...l.offset(half), ...l.offset(-half).reverse()] }
/** Side by side, in short lines, as they are looked up by the square they lie in; corners that turn by less than a centimetre go. */
function sidesOf(ring: Vec[]): [Vec, Vec][] {
  const keep: Vec[] = []
  ring.forEach((p, i) => { const a = keep[keep.length - 1], b = ring[(i + 1) % ring.length]; if (a && i < ring.length - 1 && new Line([a, b]).nearest(p).d < 0.01) return; keep.push(p) })
  return keep.flatMap((a, i) => { const b = keep[(i + 1) % keep.length], n = Math.max(1, Math.ceil(dist(a, b) / 20)), at = (k: number): Vec => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; return Array.from({ length: n }, (_, k): [Vec, Vec] => [at(k), at(k + 1)]) })
}
/** One wall, gate or railing: the box it lies in, and its lines, worked out when they are first asked for. */
export interface Piece { box: [number, number, number, number]; sides: () => [Vec, Vec][] }
export class Masonry {
  private pieces: Piece[]
  private city: City
  constructor(city: City, pieces: Piece[]) { this.city = city; this.pieces = pieces }
  /** Whether a building of the pack is drawn as masonry instead: then its own outline, which knows no gates, stops nobody. */
  replaces(ring: Vec[]): boolean { return isWall(this.city, ring) || (this.city.streets.landmarks ?? []).some((l) => l.id === 'bridge-arch' && dist(l.pts[0], ring[0]) < 0.05 && l.pts.length === ring.length) }
  /** What stands in a tile or in one next to it: a tile without buildings, as by the sea, is not in the pack and is never opened. */
  round(key: string, size: number): Piece[] {
    const [x, y] = key.split(',').map((v) => Number(v) * size); return this.pieces.filter(({ box }) => box[0] < x + 2 * size && box[2] > x - size && box[1] < y + 2 * size && box[3] > y - size)
  }
}
const stands = new WeakMap<City, Masonry | null>()
/** What stands in a city, or null where nothing does: then all is as it would be without this file. */
export function masonryOf(city: City): Masonry | null {
  let out = stands.get(city); if (out !== undefined) return out
  const pieces: Piece[] = [], add = (pts: Vec[], rings: () => Vec[][]) => { let sides: [Vec, Vec][] | undefined; const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); pieces.push({ box: [Math.min(...xs) - 9, Math.min(...ys) - 9, Math.max(...xs) + 9, Math.max(...ys) + 9], sides: () => (sides ??= rings().flatMap(sidesOf)) }) }, all = plans(city)
  for (const plan of all) add(plan.path, () => { const walls = curtains(plan); return [...walls.map(({ path }) => { const { front, back } = faces(path, plan.out); return [...front, ...back.reverse()] }), ...plan.towers.filter((t) => walls.length < 2 || !near(t.mid, OPEN)).map((t) => footing(t))] })
  if (all.some((p) => p.stretch.group === 'west')) add([BROAD[0], BROAD[1]], () => [broadPlan().ring])
  for (const g of gatesOf(city)) add([g.from, g.to], () => { const { solid, put, back } = gatePlan(city, g); return solid.map(([x0, x1]) => [put(x0, -back), put(x1, -back), put(x1, g.deep - back), put(x0, g.deep - back)]) })
  for (const l of city.streets.landmarks ?? []) if (l.id === 'bridge-arch') add(l.pts, () => { const { solid, put } = archOf(l.pts); return solid.map((r) => r.map(put)) }); else if (l.id === 'crescent') add(l.pts, () => [footOf(l.pts)])
  for (const f of frontsOf(city)) add(f.shore.offset(f.side * f.quay.inset, f.s0, f.s1), () => railing(city, f).map((run) => round(run, POST)))
  stands.set(city, (out = pieces.length ? new Masonry(city, pieces) : null)); return out
}
