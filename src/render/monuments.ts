// Sights that can be seen from far away, so they stand from the start and not tile by tile. Where they stand, their outlines and heights are the pack's (streets.landmarks).
// The shapes above the outline are our own simplified models, made after looking at dated photos on Wikimedia Commons: Flame Towers 2016, 2019 and 2025, Maiden Tower 2014, 2016 and 2025. No photo is stored or copied.
// INVENTED: how fast each Flame Tower narrows (read off photos by eye), its panels and their shades, and the Maiden Tower's low side walls, which the map does not have.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { outline, roofOf } from '../world/fronts.ts'
import type { Landmark } from '../world/pack.ts'
import { finish, STUFF, type Stuff } from './finish.ts'

type P3 = [number, number, number]
/** Flat pieces with a colour and a finish each. Places are east, north and up. */
class Shell {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private how: number[] = []
  private tri(a: P3, b: P3, c: P3, colour: THREE.Color, stuff: Stuff) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.sqrt(nx * nx + ny * ny + nz * nz), [rough, metal] = STUFF[stuff]
    if (L < 1e-6) return
    for (let i = 0; i < 3; i++) { const p = i === 0 ? a : i === 1 ? b : c; this.pos.push(p[0], p[2], -p[1]); this.nor.push(nx / L, nz / L, -ny / L); this.col.push(colour.r, colour.g, colour.b); this.how.push(rough, metal) }
  }
  /** Corners anticlockwise as seen from outside. */
  quad(a: P3, b: P3, c: P3, d: P3, colour: THREE.Color, stuff: Stuff = 'cloth') { this.tri(a, b, c, colour, stuff); this.tri(a, c, d, colour, stuff) }
  /** A flat top. */
  lid(ring: Vec[], z: number, colour: THREE.Color, stuff: Stuff = 'cloth') { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) this.tri([...ring[a], z], [...ring[b], z], [...ring[c], z], colour, stuff) }
  mesh(name: string): THREE.Mesh {
    const g = new THREE.BufferGeometry(), set = (k: string, list: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(list, n))
    set('position', this.pos, 3); set('normal', this.nor, 3); set('color', this.col, 3); set('finish', this.how, 2); g.computeBoundingSphere()
    const m = new THREE.Mesh(g, finish('parked')); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false
    return m
  }
}
/** A closed outline with a point every `gap` metres. Sharp corners stay; the runs between them are made round. `sharp` marks the corners, which turn by more than `corner`. */
function rounded(ring: Vec[], gap: number, corner = 0.7): { ring: Vec[]; sharp: boolean[] } {
  let out: Vec[] = []; const sharp: boolean[] = [], n = ring.length
  ring.forEach((b, i) => {
    const a = ring[(i + n - 1) % n], c = ring[(i + 1) % n], turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))), k = Math.max(1, Math.round(dist(b, c) / gap))
    for (let j = 0; j < k; j++) { out.push([b[0] + ((c[0] - b[0]) * j) / k, b[1] + ((c[1] - b[1]) * j) / k]); sharp.push(j === 0 && turn > corner) }
  })
  for (let pass = 0; pass < 3; pass++) { const was = out, N = was.length; out = was.map((p, i) => { const a = was[(i + N - 1) % N], b = was[(i + 1) % N]; return sharp[i] ? p : [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] }) }
  return { ring: out, sharp }
}
/** A smooth line through points given from left to right. */
const curve = (at: [number, number][]) => (x: number) => {
  let i = 0; while (i < at.length - 2 && at[i + 1][0] < x) i++
  const slope = (k: number) => { const a = at[Math.max(0, k - 1)], b = at[Math.min(at.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) }, [x0, y0] = at[i], [x1, y1] = at[i + 1], w = x1 - x0, t = Math.min(1, Math.max(0, (x - x0) / w))
  return y0 + (y1 - y0) * t * t * (3 - 2 * t) + w * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
}
/** How a Flame Tower narrows, by share of its height: its sharp edge, the round back across from it (0 back, 1 edge, at the foot), and its width. */
const EDGE = curve([[0, 1], [0.3, 0.98], [0.6, 0.87], [0.78, 0.79], [1, 0.73]]), BACK = curve([[0, 0], [0.3, 0.02], [0.55, 0.09], [0.76, 0.21], [0.86, 0.3], [0.94, 0.44], [1, 0.73]]), WIDE = curve([[0, 1], [0.3, 0.99], [0.57, 0.88], [0.76, 0.72], [0.89, 0.6], [0.96, 0.38], [1, 0]])
const FLOOR = 3.9, GAP = 4.4
/** Glass from the ground to a point that stands over one corner of the outline. `hub` is the middle of the group: the points stand away from it. */
function flame(l: Landmark, city: City, hub: Vec): THREE.Mesh {
  const s = new Shell(), { ring, sharp } = rounded(outline(l.pts), GAP), { low, top } = roofOf(city.ground, l.pts, l.h), z0 = low - 1, tall = top - z0, chance = rng(hash(l.id))
  const tip = ring.reduce((best, p, i) => (sharp[i] && dist(p, hub) > dist(best, hub) ? p : best), hub), mid: Vec = [ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length], L = dist(tip, mid), u: Vec = [(tip[0] - mid[0]) / L, (tip[1] - mid[1]) / L]
  const along = ring.map((p) => (p[0] - tip[0]) * u[0] + (p[1] - tip[1]) * u[1]), across = ring.map((p) => (p[1] - tip[1]) * u[0] - (p[0] - tip[0]) * u[1]), back = Math.min(...along), deep = -back
  const rows = Math.round(tall / FLOOR), dark = Math.round(rows * 0.8), glass = new THREE.Color('#a3c6ce'), shade = new THREE.Color(), band = new THREE.Color('#20282d')
  const row = (k: number): P3[] => { const f = k / rows, a = BACK(f), b = EDGE(f), w = WIDE(f); return ring.map((_, i) => { const e = back + deep * (a + ((along[i] - back) / deep) * (b - a)), v = across[i] * w; return [tip[0] + e * u[0] - v * u[1], tip[1] + e * u[1] + v * u[0], z0 + tall * f] }) }
  for (let k = 0, under = row(0); k < rows; k++) {
    const over = row(k + 1)
    under.forEach((a, i) => { const j = (i + 1) % under.length; s.quad(a, under[j], over[j], over[i], k === dark ? band : shade.copy(glass).multiplyScalar(0.8 + 0.2 * (k / rows) + (chance() - 0.5) * 0.1), 'glass') })
    under = over
  }
  return s.mesh(l.name)
}
const SAND = '#cdb48c', COURSE = 0.8
/** The outline drawn in or out by so many metres. */
const grown = (ring: Vec[], by: number): Vec[] => ring.map((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], L = dist(a, b) || 1; return [p[0] + ((b[1] - a[1]) / L) * by, p[1] - ((b[0] - a[0]) / L) * by] })
/** A wall round an outline between two heights, which may lean. */
const round = (s: Shell, a: Vec[], z0: number, b: Vec[], z1: number, colour: THREE.Color) => a.forEach((p, i) => { const j = (i + 1) % a.length; s.quad([...p, z0], [...a[j], z0], [...b[j], z1], [...b[i], z1], colour) })
/** The Maiden Tower: a round body and a narrow round-ended buttress. Courses of stone stand out from the upper part one over the other; below it is smooth and a little wider. */
function maiden(l: Landmark, city: City): THREE.Mesh {
  const s = new Shell(), base = outline(l.pts), { ring } = rounded(base, 1.05, 9), { low, top } = roofOf(city.ground, l.pts, l.h), z0 = low - 1, tall = top - low, ribs = low + tall * 0.44, rim = top - 1.7, chance = rng(hash(l.id)), sand = new THREE.Color(SAND), c = new THREE.Color(), dim = (k: number) => c.copy(sand).multiplyScalar(k)
  for (let z = z0; z < ribs - 0.01;) { const next = Math.min(ribs, z + 1.6), lean = (h: number) => grown(ring, 0.75 * Math.max(0, (ribs - h) / (ribs - low)) ** 1.5); round(s, lean(z), z, lean(next), next, dim(0.86 + chance() * 0.07)); z = next }
  for (let z = ribs, n = Math.round((rim - ribs) / COURSE), step = (rim - ribs) / n, k = 0; k < n; k++, z += step) { round(s, ring, z, grown(ring, 0.24), z + 0.02, dim(0.42)); round(s, grown(ring, 0.24), z + 0.02, ring, z + step, dim(0.9 + chance() * 0.1)) }
  round(s, ring, rim, ring, top - 0.4, dim(0.97)); round(s, ring, top - 0.4, grown(ring, 0.2), top - 0.35, dim(0.6)); round(s, grown(ring, 0.2), top - 0.35, grown(ring, 0.2), top, dim(1)); s.lid(grown(ring, 0.2), top, dim(0.8))
  // The round body by itself. The buttress leaves it to the east, so its west, north and south sides give the circle.
  const far = base.reduce((a, b) => (b[0] > a[0] ? b : a)), ys = base.map((p) => p[1]), R = (Math.max(...ys) - Math.min(...ys)) / 2, hub: Vec = [Math.min(...base.map((p) => p[0])) + R, (Math.max(...ys) + Math.min(...ys)) / 2]
  // Slits towards the sea and the door towards the Old City, where the photos have them.
  const slot = (deg: number, z: number, w: number, h: number) => { const a = (deg * Math.PI) / 180, n: Vec = [Math.cos(a), Math.sin(a)], at = (side: number, out: number): Vec => [hub[0] + n[0] * out - n[1] * side, hub[1] + n[1] * out + n[0] * side], r = R + (z < ribs - 3 ? 0.62 : 0.3), q = [at(-w / 2, r - 1.2), at(w / 2, r - 1.2), at(w / 2, r), at(-w / 2, r)].reverse(); round(s, outline(q), z, outline(q), z + h, dim(0.2)) }
  for (const [deg, share, w, h] of [[-2, 0.9, 0.35, 1], [2, 0.8, 0.35, 1.1], [13, 0.73, 0.35, 0.9], [21, 0.64, 0.35, 0.8], [-43, 0.57, 0.35, 0.9], [-43, 0.48, 0.35, 1.2]]) slot(deg, low + tall * share, w, h)
  const door = (171 * Math.PI) / 180; slot(171, city.ground.height(hub[0] + Math.cos(door) * (R + 1), hub[1] + Math.sin(door) * (R + 1)) - 0.4, 1.5, 2.7)
  // The buttress is thicker up to 0.58 of the height, and a low wall with a round end leaves it towards the north-east. Neither is on the map.
  const m = Math.atan2(far[1] - hub[1], far[0] - hub[0]), post = (at: Vec, turn: number, long: number, half: number, z1: number, k: number) => {
    const plan: Vec[] = [[-long / 2, -half], [long / 2 - half, -half], ...Array.from({ length: 9 }, (_, i): Vec => { const a = -Math.PI / 2 + ((i + 1) / 10) * Math.PI; return [long / 2 - half + Math.cos(a) * half, Math.sin(a) * half] }), [long / 2 - half, half], [-long / 2, half]]
    const put = (by: number) => grown(plan, by).map(([x, y]): Vec => [at[0] + x * Math.cos(turn) - y * Math.sin(turn), at[1] + x * Math.sin(turn) + y * Math.cos(turn)])
    for (let z = z0; z < z1 - 0.01;) { const next = Math.min(z1, z + 1.6), lean = (h: number) => 0.7 * Math.max(0, (z1 - h) / (z1 - low)) ** 1.5; round(s, put(lean(z)), z, put(lean(next)), next, dim(k + chance() * 0.08)); z = next }
    s.lid(put(0), z1, dim(0.75))
  }
  post([far[0] - Math.cos(m) * 2.6, far[1] - Math.sin(m) * 2.6], m, 6, 2.1, low + tall * 0.58, 0.9)
  post([far[0] + Math.cos(NNE) * 5 - Math.cos(m) * 4.2, far[1] + Math.sin(NNE) * 5 - Math.sin(m) * 4.2], NNE, 13, 2.5, low + tall * 0.42, 0.86)
  return s.mesh(l.name)
}
/** Which way the low wall leaves the Maiden Tower: the line of the quarter's edge on the map. */
const NNE = Math.PI / 3
const middle = (ring: Vec[]): Vec => [ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length]

/** The models we have, by the map's own record. A tower without one is drawn in its tile like any building. */
const FLAMES = ['w253081850', 'w253082095', 'w253081914'], MAIDEN = 'w299418016'
/** `skip` are the buildings they take the place of. */
export function monuments(city: City): { meshes: THREE.Mesh[]; skip: Set<number> } {
  const marks = city.streets.landmarks ?? [], flames = marks.filter((l) => FLAMES.includes(l.id)), hub = middle(flames.map((l) => middle(l.pts))), meshes: THREE.Mesh[] = [], skip = new Set<number>()
  for (const l of marks) {
    const mesh = FLAMES.includes(l.id) ? flame(l, city, hub) : l.id === MAIDEN ? maiden(l, city) : null
    if (!mesh) continue
    meshes.push(mesh); if (l.building !== undefined) skip.add(l.building)
  }
  return { meshes, skip }
}
