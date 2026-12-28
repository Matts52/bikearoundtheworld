// Baku's seafront where dated photos show it: a paved promenade with a railing of stone posts and steel bars, and in the bay a slope of stone between the railing and the water.
// Where the railing stands and on which evidence is in src/world/masonry.ts. JUDGED BY EYE from the photos listed there: the width of the paving, and the height and shape of posts and bars.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import type { City } from '../world/city.ts'
import { type Front, frontsOf, POST, railings } from '../world/masonry.ts'
import { Shell, type P3 } from './shell.ts'

/** Metres of paving behind the railing. */
const PAVED = 14
/** The ground between two distances from the water, as a ring. */
const strip = ({ shore, s0, s1, side }: Front, near: number, far: number): Vec[] => [...shore.offset(side * near, s0, s1), ...shore.offset(side * far, s0, s1).reverse()]
/** Paving for the painter: each piece, and whether it is the rough stone slope by the water. */
export const pavingOf = (city: City): { ring: Vec[]; rough: boolean }[] => frontsOf(city).flatMap((f) => { const deep = f.quay.inset > 2 ? f.quay.inset : 0; return [...(deep ? [{ ring: strip(f, 0, deep), rough: true }] : []), { ring: strip(f, deep, f.quay.inset + PAVED), rough: false }] })

const TALL = 1.12, BASE = 0.34, stone = new THREE.Color('#d3c8b2'), low = new THREE.Color('#c2b69f'), steel = new THREE.Color('#9aa0a3')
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
    for (const run of yield* railings(city, f)) {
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
