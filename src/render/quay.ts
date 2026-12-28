// Baku's seafront where dated photos show it: a paved promenade with a railing of stone posts and steel bars, and in the bay a slope of stone between the railing and the water.
// WHERE the water begins is the map's coastline. JUDGED BY EYE from the photos: how far the railing stands from the water, the width of the paving, and the size and spacing of the posts. Shore that no photo shows gets a plain edge and no railing.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { dist, Grid, Line } from '../geo/polyline.ts'
import type { City } from '../world/city.ts'
import { Shell, type P3 } from './shell.ts'
import { shareOf } from './stretch.ts'

/** `inset`: metres from the water to the railing. All photos are on Wikimedia Commons. */
interface Quay { from: Vec; to: Vec; inset: number; photo: string }
export const QUAYS: Quay[] = [
  { from: [-347, -538.6], to: [103, -110.2], inset: 9, photo: 'Bulvario- sum2010, 2010-06-30; Baku Bulvar1 and 2, 2010-08-10; Baku Boulevard 1 to 6, 2013-09-17; Panorama of Seafront Promenade (17713697580), 2015-05-20; Man and Infrastructure along Promenade (17715728039), 2015-05-20' },
  { from: [322, -6.3], to: [531, 71.7], inset: 0.5, photo: 'Azerbaijan. Baku. The Park Boulevard. Promenade, 2011-07-21; Baku PrimorskyBoulevard 004 1937, 2019-04-16' },
  // The one of 2024 has no coordinates: the towers, the hotel and the long pier in it say it looks along this stretch.
  { from: [613.5, 73.1], to: [927, 216.7], inset: 0.5, photo: 'Denizkenar Melli Park, 2019-08-21; Baku Boulevard 2024, 2024-07-22' },
]
/** Metres of paving behind the railing. */
const PAVED = 14
export interface Front { quay: Quay; /** The water's edge, the way that has the land on `side` (1: left). */ shore: Line; s0: number; s1: number; side: 1 | -1 }
const known = new WeakMap<City, Front[]>()
export function frontsOf(city: City): Front[] {
  let out = known.get(city); if (out) return out
  const { shore: sea } = city.ground; known.set(city, (out = []))
  if (sea && 'rings' in sea) for (const ring of sea.rings) {
    const shore = new Line([...ring, ring[0]])
    for (const quay of QUAYS) { const at = shareOf(shore, quay.from, quay.to, 0.2); if (at) { const s0 = Math.min(...at), s1 = Math.max(...at); if (s1 - s0 < 2 * dist(quay.from, quay.to)) out.push({ quay, shore, s0, s1, side: city.ground.isSea(...shore.place((s0 + s1) / 2, 0.5).p) ? -1 : 1 }) } }
  }
  return out
}
/** The ground between two distances from the water, as a ring. */
const strip = ({ shore, s0, s1, side }: Front, near: number, far: number): Vec[] => [...shore.offset(side * near, s0, s1), ...shore.offset(side * far, s0, s1).reverse()]
/** Paving for the painter: each piece, and whether it is the rough stone slope by the water. */
export const pavingOf = (city: City): { ring: Vec[]; rough: boolean }[] => frontsOf(city).flatMap((f) => { const deep = f.quay.inset > 2 ? f.quay.inset : 0; return [...(deep ? [{ ring: strip(f, 0, deep), rough: true }] : []), { ring: strip(f, deep, f.quay.inset + PAVED), rough: false }] })

const BAY = 3.4, POST = 0.27, TALL = 1.12, BASE = 0.34, stone = new THREE.Color('#d3c8b2'), low = new THREE.Color('#c2b69f'), steel = new THREE.Color('#9aa0a3')
/** Where the railing runs, in pieces: it opens where a walk or path goes through. */
export function railing(city: City, f: Front): Vec[][] { const work = runs(city, f); for (;;) { const s = work.next(); if (s.done) return s.value } }
/** The same with stops for breath: a stretch of the shore is a lot of looking. */
function* runs(city: City, f: Front): Generator<void, Vec[][]> {
  const l = new Line(f.shore.offset(f.side * f.quay.inset, f.s0, f.s1)), n = Math.round(l.length / BAY), at = Array.from({ length: n + 1 }, (_, i) => l.place((l.length * i) / n).p), out: Vec[][] = [[at[0]]], [x0, y0, x1, y1] = [0, 1].flatMap((k) => [Math.min(...at.map((p) => p[k])), Math.max(...at.map((p) => p[k]))]).map((v, k, a) => a[[0, 2, 1, 3][k]])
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
/** One mesh for each stretch, or none in a city without them. Stops for breath as it goes. */
export function* quays(city: City): Generator<void, THREE.Mesh[]> {
  const out: THREE.Mesh[] = []
  for (const f of frontsOf(city)) {
    const s = new Shell(), ground = (p: Vec) => city.ground.height(...p)
    const bars = (p: Vec, q: Vec) => {
      const M = dist(p, q), u: Vec = [(q[0] - p[0]) / M, (q[1] - p[1]) / M], z = ground(p), zq = ground(q), side = (e: Vec, h: number, y: number): P3 => [e[0] - u[1] * y, e[1] + u[0] * y, h]
      const beam = (z0: number, z1: number, half: number, colour: THREE.Color, lid: boolean) => { s.quad(side(p, z + z0, -half), side(q, zq + z0, -half), side(q, zq + z1, -half), side(p, z + z1, -half), colour); s.quad(side(q, zq + z0, half), side(p, z + z0, half), side(p, z + z1, half), side(q, zq + z1, half), colour); if (lid) s.quad(side(p, z + z1, -half), side(q, zq + z1, -half), side(q, zq + z1, half), side(p, z + z1, half), colour) }
      beam(-0.4, BASE, 0.19, low, true); for (const h of [0.52, 0.72, 0.92]) beam(h, h + 0.055, 0.03, steel, false)
    }
    for (const run of yield* runs(city, f)) {
      // Base and bars go past as many posts as stand in one straight line, up to six: it looks the same and saves memory.
      let from = 0
      const straight = (a: number, b: number) => { const [p, q] = [run[a], run[b]], [z, w] = [ground(p), ground(q)]; for (let i = a + 1; i < b; i++) { const t = (i - a) / (b - a), o = run[i]; if (Math.hypot(p[0] + (q[0] - p[0]) * t - o[0], p[1] + (q[1] - p[1]) * t - o[1]) > 0.06 || Math.abs(z + (w - z) * t - ground(o)) > 0.08) return false } return true }
      run.forEach((p, i) => {
        const q = run[Math.min(i + 1, run.length - 1)], o = run[Math.max(0, i - 1)], L = dist(o, q), d: Vec = [(q[0] - o[0]) / L, (q[1] - o[1]) / L], z = ground(p), at = (x: number, y: number, h: number): P3 => [p[0] + d[0] * x - d[1] * y, p[1] + d[1] * x + d[0] * y, h], c = [[-POST, -POST], [POST, -POST], [POST, POST], [-POST, POST]]
        c.forEach(([x, y], k) => { const [u, v] = c[(k + 1) % 4]; s.quad(at(x, y, z - 0.4), at(u, v, z - 0.4), at(u, v, z + TALL), at(x, y, z + TALL), stone) }); s.quad(at(...(c[0] as Vec), z + TALL), at(...(c[1] as Vec), z + TALL), at(...(c[2] as Vec), z + TALL), at(...(c[3] as Vec), z + TALL), stone)
        if (i === 0 || (i < run.length - 1 && i - from < 6 && straight(from, i + 1))) return
        bars(run[from], p); from = i
      })
      yield
    }
    yield; out.push(s.mesh(`Seafront railing by ${f.quay.from.map(Math.round)}`)); yield
  }
  return out
}
