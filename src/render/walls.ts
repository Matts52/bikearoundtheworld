// The walls of Baku's Old City and Qoşa Qala, its double gate. They stand from the start, like the other sights.
// Where they stand, on which evidence, and what stops a rider is in src/world/masonry.ts. INVENTED here, judged by eye from people and doors in the photos listed there: every height, the size of battlements and the shades of the stone.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { dist, Line } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { bow, broadPlan, BROAD, CORNER, curtains, faces, footing, type Gate, gatePlan, gatesOf, LEAN, near, OPEN, PITCH, plans, step, THICK, type Tower } from '../world/masonry.ts'
import { Shell, type P3 } from './shell.ts'

export { isWall } from '../world/masonry.ts'

/** Metres. A wall is as high as this over the ground outside, and at least so much over the ground inside. In the photos it is about 8 from outside and 4 to 5 from Kiçik Qala Street, which lies higher; the ground we have does not know that step, so this is between the two. */
const HIGH = 6.4, INSIDE = 3.6
/** Towers that stand higher over the wall than the others in their photos: place, metres. */
const TALL: [Vec, number][] = [[[-542, -4], 4], [[-513, -4], 2], [[-857, -472], 3.4], [CORNER, 0.7]]
const STONE = new THREE.Color('#bca580'), IRON = new THREE.Color('#1b1a19'), ink = new THREE.Color(), dim = (k: number) => ink.copy(STONE).multiplyScalar(k), DARK = 0.2

/** A battlement with a round top: its middle at the foot, the way along the wall and the way out, all level. */
function merlon(s: Shell, at: Vec, z: number, u: Vec, n: Vec, wide: number, k: number) {
  const plan = [[-0.5, 0], [0.5, 0], [0.5, 0.5], [0.33, 0.82], [0, 0.95], [-0.33, 0.82], [-0.5, 0.5]], put = (out: number) => plan.map(([a, h]): P3 => [at[0] + u[0] * a * wide + n[0] * out, at[1] + u[1] * a * wide + n[1] * out, z + h]), f = put(0.3), b = put(-0.3)
  dim(k); s.quad(f[0], f[1], f[2], f[6], ink); s.quad(f[6], f[2], f[3], f[5], ink); s.quad(f[5], f[3], f[4], f[4], ink)
  s.quad(b[1], b[0], b[6], b[2], ink); s.quad(b[2], b[6], b[5], b[3], ink); s.quad(b[3], b[5], b[4], b[4], ink)
  dim(k * 0.93); for (let i = 1; i < 6; i++) s.quad(f[i], b[i], b[i + 1], f[i + 1], ink); s.quad(f[6], b[6], b[0], f[0], ink)
}
/** Battlements stand a little apart; `high` is the top of the wall below them at each place. */
function curtain(s: Shell, city: City, path: Vec[], out: 1 | -1, plain: boolean, chance: () => number, lift = 0) {
  const { at, way, n, front, back } = faces(path, out), h = (p: Vec) => city.ground.height(...p)
  const low = at.map((p, i) => h(step(p, n[i], 1.5))), inner = at.map((p, i) => h(step(p, n[i], -1.5))), want = low.map((z, i) => Math.max(z + HIGH, inner[i] + INSIDE) + lift)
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
  const ring = (grow: number): Vec[] => footing(t, grow, n), left = t.u[0] * t.n[1] - t.u[1] * t.n[0] > 0
  const round = (a: Vec[], z0: number, b: Vec[], z1: number, k: number) => a.forEach((p, i) => { const j = (i + 1) % a.length; dim(k + (chance() - 0.5) * 0.08); if (left) s.quad([...a[j], z0], [...p, z0], [...b[i], z1], [...b[j], z1], ink); else s.quad([...p, z0], [...a[j], z0], [...b[j], z1], [...b[i], z1], ink) })
  const neck = top - (plain ? 0 : 1.35), lean = LEAN, tall = neck - low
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
function broad(s: Shell, city: City, chance: () => number) {
  const tall = BROAD[3], { ring, put, u, L, flat } = broadPlan(), front = ring.slice(1, -1), low = Math.min(...front.map((p) => city.ground.height(...p))) - 0.5, top = low + 0.5 + tall
  for (let k = 0; k < 7; k++) { const z0 = low + ((top - low) * k) / 7, z1 = low + ((top - low) * (k + 1)) / 7; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; dim(0.86 + k * 0.02 + (chance() - 0.5) * 0.07); s.quad([...q, z0], [...p, z0], [...p, z1], [...q, z1], ink) }) }
  s.lid([...ring].reverse(), top, dim(0.8))
  const back: Vec = [-u[0], -u[1]]; hole(s, put(L * 0.5, flat + 0.05), back, low + 0.4, 1.3, 2.3)
  for (const [x, z] of [[0.44, 6.6], [0.52, 10.8], [0.38, 10.2]]) hole(s, put(L * x, flat + 0.05), back, low + z, 0.28, 1)
}
function gate(s: Shell, city: City, g: Gate, chance: () => number) {
  const { half, spring, crown, high, deep } = g, { L, u, n, back, doors, solid, put } = gatePlan(city, g), zero = Math.max(...[2, L / 2, L - 2].map((x) => city.ground.height(...put(x, 0)))), low = Math.min(...[0, L / 2, L].flatMap((x) => [-1, deep + 1].map((y) => city.ground.height(...put(x, y))))) - 0.6, top = zero + high
  // The arch: two arcs that meet in a point.
  const N = 10, R = 1.4, arch = (t: number) => zero + spring + (crown - spring) * Math.sqrt(Math.max(0, R * R - (Math.abs(t) + R - 1) ** 2) / (2 * R - 1))
  const wall = (x0: number, x1: number, z0: number, z1: number, top0: number, top1: number, k: number) => { dim(k); s.quad([...put(x1, -back), z1], [...put(x0, -back), z0], [...put(x0, -back), top0], [...put(x1, -back), top1], ink); s.quad([...put(x0, deep - back), z0], [...put(x1, deep - back), z1], [...put(x1, deep - back), top1], [...put(x0, deep - back), top0], ink) }
  for (const [x0, x1] of solid) { const k = Math.max(1, Math.round((x1 - x0) / 1.7)); for (let i = 0; i < k; i++) for (const [f, g, t] of [[low, zero + high / 3, 0.88], [zero + high / 3, zero + (high * 2) / 3, 0.95], [zero + (high * 2) / 3, top, 1]]) wall(x0 + ((x1 - x0) * i) / k, x0 + ((x1 - x0) * (i + 1)) / k, f, f, g, g, t + (chance() - 0.5) * 0.08) }
  for (const c of doors) {
    for (let i = 0; i < N; i++) { const t0 = -1 + (2 * i) / N, t1 = -1 + (2 * (i + 1)) / N, z0 = arch(t0), z1 = arch(t1); wall(c + t0 * half, c + t1 * half, z0, z1, top, top, 1.03); dim(0.6); s.quad([...put(c + t0 * half, -back), z0], [...put(c + t1 * half, -back), z1], [...put(c + t1 * half, deep - back), z1], [...put(c + t0 * half, deep - back), z0], ink) }
    for (const side of [-1, 1]) { const p = put(c + side * half, -back), q = put(c + side * half, deep - back), z = zero + spring; dim(0.7); if (side < 0) s.quad([...p, low], [...q, low], [...q, z], [...p, z], ink); else s.quad([...q, low], [...p, low], [...p, z], [...q, z], ink) }
    if (g.slots) for (let i = 0; i < 8; i++) { const x = c - 1.9 + (i * 3.8) / 7; hole(s, put(x, -back - 0.05), [-u[0], -u[1]], zero + 6.6, 0.26, 0.6); hole(s, put(x, deep - back + 0.05), u, zero + 6.6, 0.26, 0.6) }
    // Iron bars in the top of the arch, over the heads of those who go through. INVENTED: how many there are.
    if (g.iron) {
      const y = deep / 2 - back, foot = zero + spring - 0.04, flat = (x0: number, x1: number, z0: number, z1: number, z2 = z1) => { for (const [a, b, h, k] of [[x1, x0, z2, z1], [x0, x1, z1, z2]]) { const o = a > b ? y - 0.02 : y + 0.02; s.quad([...put(c + a, o), z0], [...put(c + b, o), z0], [...put(c + b, o), k], [...put(c + a, o), h], IRON) } }
      for (const z of [foot, foot + (crown - spring) * 0.42]) { const reach = z === foot ? half : half * 0.86; flat(-reach, reach, z, z + 0.07) }
      for (let x = -half + 0.17; x < half - 0.1; x += 0.19) flat(x - 0.018, x + 0.018, foot, arch((x - 0.018) / half), arch((x + 0.018) / half))
    }
    // Dressed stone round the arch, a little proud of the wall, on both faces.
    if (g.frame) for (const [y, face] of [[-back - 0.09, -1], [deep - back + 0.09, 1]]) {
      const inner: [number, number][] = [[-half, low], ...Array.from({ length: N + 1 }, (_, i): [number, number] => { const t = -1 + (2 * i) / N; return [t * half, arch(t)] }), [half, low]], wide = 0.42, mid0 = zero + spring, outer = inner.map(([x, z]): [number, number] => { const k = z <= mid0 ? 0 : (z - mid0) / (crown - spring); return [x + Math.sign(x) * wide * (1 - k * 0.35), z <= mid0 ? z : z + wide * (0.35 + 0.9 * k)] })
      for (let i = 0; i + 1 < inner.length; i++) {
        const [p, q, v, w] = [inner[i], inner[i + 1], outer[i + 1], outer[i]].map(([x, z]): P3 => [...put(c + x, y), z]), b0: P3 = [...put(c + outer[i][0], y - face * 0.1), outer[i][1]], b1: P3 = [...put(c + outer[i + 1][0], y - face * 0.1), outer[i + 1][1]]
        dim(1.1 + (chance() - 0.5) * 0.08); if (face < 0) s.quad(p, w, v, q, ink); else s.quad(q, v, w, p, ink)
        dim(0.8); if (face < 0) s.quad(w, b0, b1, v, ink); else s.quad(v, b1, b0, w, ink)
      }
    }
  }
  s.quad([...put(L, -back), top], [...put(0, -back), top], [...put(0, deep - back), top], [...put(L, deep - back), top], dim(0.85))
  for (const x of [0, L]) { const p = put(x, -back), q = put(x, deep - back); dim(0.88); if (x) s.quad([...p, low], [...q, low], [...q, top], [...p, top], ink); else s.quad([...q, low], [...p, low], [...p, top], [...q, top], ink) }
  if (g.top === 'square') for (let i = 0; i < 5; i++) crate(s, put(((i + 0.5) * L) / 5, deep / 2 - back), u, n, 0.34, deep / 2, top - 0.05, i % 4 ? 1.1 : 0.5, 1.02)
  else for (let i = 0, k = Math.round(L / PITCH); i < k; i++) merlon(s, put(((i + 0.5) * L) / k, 0.3 - back), top - 0.1, [-u[0], -u[1]], [-n[0], -n[1]], 1.02, 0.98 + (chance() - 0.5) * 0.08)
}
/** A square block on top of a wall: half sizes along and across it. */
function crate(s: Shell, at: Vec, u: Vec, n: Vec, along: number, across: number, z: number, tall: number, k: number) {
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => step(step(at, u, x * along), n, y * across)); dim(k * 0.94)
  ring.forEach((p, i) => { const q = ring[(i + 1) % 4]; s.quad([...p, z], [...q, z], [...q, z + tall], [...p, z + tall], ink) }); s.quad([...ring[0], z + tall], [...ring[1], z + tall], [...ring[2], z + tall], [...ring[3], z + tall], dim(k))
}
/** One mesh for each side of the Old City, or none in a city whose pack has no such outline. Stops for breath after each stretch. */
export function* walls(city: City): Generator<void, THREE.Mesh[]> {
  const sides = new Map<string, Shell>()
  for (const plan of plans(city)) {
    const { path, towers, stretch, out } = plan, runs = curtains(plan)
    let s = sides.get(stretch.group); if (!s) sides.set(stretch.group, (s = new Shell()))
    const chance = rng(hash(`${stretch.from}:${path[0].map(Math.round)}`)), open = runs.length > 1 ? towers.find((t) => near(t.mid, OPEN)) : undefined
    for (const run of runs) curtain(s, city, run.path, out, !!stretch.plain, chance, run.lift)
    yield
    for (const t of towers) if (t !== open) tower(s, city, t, !!stretch.plain, chance)
    yield
  }
  if (sides.has('west')) broad(sides.get('west')!, city, rng(7))
  for (const g of gatesOf(city)) { gate(sides.get(g.group)!, city, g, rng(g.id ? 8 : hash(`${g.from}`))); yield }
  const out: THREE.Mesh[] = []; for (const [side, s] of sides) { yield; out.push(s.mesh(`Old City wall, ${side}`)) }
  return out
}
