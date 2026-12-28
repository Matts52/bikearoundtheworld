// The three great bridges over the East River: towers, cables, ropes and trusses, round the roadways of the pack.
// Lengths and heights are the published ones, rounded. How the parts are put together is our own simplified model, and each is set where the pack's lanes leave room, so a few stand a metre or two from their true place.
import * as THREE from 'three/webgpu'
import { abs, attribute, float, int, mix, normalWorld, positionWorld, vec2, vec3, vec4 } from 'three/tsl'
import { projection, type Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Deck } from '../world/ground.ts'
import { leaning, surface, type WallName, wallLayer } from './stock.ts'

type P3 = [number, number, number]
/** Beams and slabs in one mesh, each with a colour and the photograph of what it is made of. Places are east, north and up. */
export class Frame {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private of: number[] = []; private c = new THREE.Color()
  get empty() { return !this.pos.length }
  /** Corners anticlockwise as seen from outside. */
  quad(a: P3, b: P3, c: P3, d: P3, colour: string, stuff: WallName) {
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n) || 1; this.c.set(colour)
    for (const p of [a, b, c, a, c, d]) { this.pos.push(p[0], p[2], -p[1]); this.nor.push(n[0] / L, n[2] / L, -n[1] / L); this.col.push(this.c.r, this.c.g, this.c.b); this.of.push(wallLayer(stuff)) }
  }
  /** A straight bar from a to b, `w` across and `h` high (or the other way across, for one that stands). */
  beam(a: P3, b: P3, w: number, h: number, colour: string, stuff: WallName = 'metal', ends = false) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = Math.abs(d.z) > 0.99 ? this.side : new THREE.Vector3(-d.y, d.x, 0).normalize(), u = new THREE.Vector3().crossVectors(d, s), at = (p: P3, x: number, y: number): P3 => [p[0] + s.x * x + u.x * y, p[1] + s.y * x + u.y * y, p[2] + s.z * x + u.z * y], c = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
    c.forEach(([x, y], i) => { const [p, q] = c[(i + 1) % 4]; this.quad(at(a, x, y), at(a, p, q), at(b, p, q), at(b, x, y), colour, stuff) })
    if (ends) { this.quad(at(a, ...(c[3] as Vec)), at(a, ...(c[2] as Vec)), at(a, ...(c[1] as Vec)), at(a, ...(c[0] as Vec)), colour, stuff); this.quad(at(b, ...(c[0] as Vec)), at(b, ...(c[1] as Vec)), at(b, ...(c[2] as Vec)), at(b, ...(c[3] as Vec)), colour, stuff) }
  }
  /** Which way is across for a bar that stands upright. */
  side = new THREE.Vector3(1, 0, 0)
  mesh(name: string) {
    const g = new THREE.BufferGeometry(); for (const [k, l, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['stuff', this.of, 1]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(l, n))
    const m = new THREE.Mesh(g, builtMaterial()); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m
  }
}
let made: THREE.MeshStandardNodeMaterial | null = null
/** Stone, concrete and painted steel by a number on each corner (`stuff`), laid on from whichever side the surface faces. */
export function builtMaterial() {
  if (made) return made
  const m = (made = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide })), p: any = positionWorld, n: any = abs(normalWorld), metres: any = n.y.greaterThan(0.7).select(p.xz, vec2(n.x.greaterThan(n.z).select(p.z, p.x), p.y)), stuff: any = attribute('stuff', 'float'), s = surface('walls', int(stuff.add(0.5)), metres), steel: any = stuff.sub(wallLayer('metal')).abs().lessThan(0.5).select(1, 0)
  const light: any = s.colour.div(s.mean), grey: any = vec3(light.dot(vec3(0.3, 0.6, 0.1))) // the photographed steel is green: only its light and dark is wanted
  m.colorNode = vec4((attribute('color', 'vec3') as any).mul(mix(light, grey, steel.mul(0.9))), 1); m.roughnessNode = s.rough.sub(steel.mul(0.15)).clamp(0.2, 1); m.metalnessNode = float(0); m.normalNode = leaning(s.lean, metres)
  return m
}

/** Middle of the main span; main and side spans; height of the towers over the water, all in metres. `axis`: metres from the line of the roadway named by `way` to the middle of the bridge, left of the way it runs. */
interface Span { name: RegExp; at: [number, number]; main: number; side: number; high: number; kind: 'stone' | 'steel' | 'lattice'; paint: string; /** Offsets from the middle of the bridge, metres. */ cables: number[]; trusses: [offset: number, foot: number, tall: number][]; legs: number[]; hung: boolean }
/** Offsets run across the bridge, to the left looking along `heading` from Brooklyn, from the point `at`. */
const SPANS: Span[] = [
  // Two pointed arches 36 m over the roadway, in granite and limestone. Ropes fan out from the tower tops as well as hanging from the cables.
  { name: /^Brooklyn Bridge/, at: [-73.9964, 40.7057], main: 486, side: 284, high: 84, kind: 'stone', paint: '#9a8468', cables: [-14.6, -2.2, 0.8, 18.2], trusses: [[-14.6, -0.6, 2.8], [-2.2, -0.4, 2.2], [0.8, -0.4, 2.2], [18.2, -0.6, 2.8]], legs: [], hung: true },
  { name: /^Manhattan Bridge/, at: [-73.99058, 40.7075], main: 448, side: 221, high: 98, kind: 'steel', paint: '#58758a', cables: [0.9, 9.1, 21.3, 33.2], trusses: [[0.9, -1.2, 7.2], [33.2, -1.2, 7.2]], legs: [0.9, 9.1, 21.3, 33.2], hung: true },
  { name: /^Williamsburg Bridge/, at: [-73.97221, 40.71364], main: 488, side: 182, high: 102, kind: 'lattice', paint: '#7d8383', cables: [-15.8, -6.6, 6.6, 23], trusses: [[-15.8, -1, 11], [23, -1, 11]], legs: [-16.6, 23.8], hung: false },
]
/** Is this place on a deck that hangs from cables or trusses here, and so has no piers? */
export function hangs(city: City, d: Deck, p: Vec): boolean {
  if (city.settings.id !== 'new-york') return false
  const { toLocal } = projection(city.info.origin), name = city.graph.edges[d.edge].src.name
  return SPANS.some((s) => { const c = toLocal(...s.at); return s.name.test(name) && Math.hypot(p[0] - c[0], p[1] - c[1]) < s.main / 2 + s.side - 5 })
}
export function greatBridges(city: City): THREE.Mesh[] { return city.settings.id === 'new-york' ? SPANS.flatMap((s) => { const m = build(city, s); return m ? [m] : [] }) : [] }
function build(city: City, b: Span): THREE.Mesh | null {
  const c = projection(city.info.origin).toLocal(...b.at), { ground, graph } = city, decks = [...ground.decks.values()].filter((d) => b.name.test(graph.edges[d.edge].src.name)), own = decks.filter((d) => d.line.nearest(c).d < 45).sort((x, y) => y.line.length - x.line.length), first = own.find((d) => graph.edges[d.edge].src.kind === 'path')
  if (!first) return null
  let turn = first.line.nearest(c).heading; const ux = Math.cos(turn), uy = Math.sin(turn), f = new Frame(); f.side.set(-uy, ux, 0)
  const at = (s: number, o: number): Vec => [c[0] + ux * s - uy * o, c[1] + uy * s + ux * o], p3 = (s: number, o: number, z: number): P3 => [...at(s, o), z]
  /** Height of the roadway nearest to a place. */
  const deck = (s: number, o: number) => { const p = at(s, o); let best = Infinity, z = 0; for (const d of own) { const h = d.line.nearest(p); if (h.s < 1 || h.s > d.line.length - 1) continue; if (h.d < best) { best = h.d; z = ground.on(d.edge, h.p) } } return z || ground.on(first.edge, first.line.nearest(p).p) }
  const half = b.main / 2, end = half + b.side, water = -2, stone = '#b8ad99'
  const top = b.high - 2
  for (const o of b.cables) {
    const low = deck(0, o) + (b.trusses.some((t) => t[2] > 5) ? 6 : 3), y = (s: number) => { const a = Math.abs(s); if (a <= half) return low + (top - low) * (a / half) ** 2; const t = (a - half) / b.side, z = deck(Math.sign(s) * end, o) + 1; return top + (z - top) * t - (b.hung ? 14 : 3) * 4 * t * (1 - t) * 0.5 }
    const N = 72; for (let i = 0; i < N; i++) { const s0 = -end + (2 * end * i) / N, s1 = -end + (2 * end * (i + 1)) / N; f.beam(p3(s0, o, y(s0)), p3(s1, o, y(s1)), 0.42, 0.42, b.kind === 'stone' ? '#8d8a84' : b.paint) }
    // Ropes. The side spans of the Williamsburg Bridge have none.
    const gap = b.kind === 'stone' ? 4.6 : 6
    for (let s = -(b.hung ? end : half) + gap; s < (b.hung ? end : half); s += gap) { const z = deck(s, o), h = y(s); if (h - z > 1.5 && Math.abs(Math.abs(s) - half) > 4) f.beam(p3(s, o, z), p3(s, o, h), 0.07, 0.07, '#77746e') }
    if (b.kind === 'stone') for (const t of [-half, half]) for (const way of [1, -1]) for (let k = 1; k <= 16; k++) { const s = t + way * k * 7.6; f.beam(p3(t, o, top - 1), p3(s, o, deck(s, o)), 0.06, 0.06, '#77746e') }
  }
  for (const [o, foot, tall] of b.trusses) {
    const step = tall > 5 ? 7.2 : 4.6, n = Math.round((2 * end) / step), big = tall > 5 ? 0.42 : 0.2
    let up = false
    for (let i = 0; i < n; i++) {
      const s0 = -end + (2 * end * i) / n, s1 = -end + (2 * end * (i + 1)) / n, z0 = deck(s0, o), z1 = deck(s1, o); if (Math.abs(z1 - z0) > 1.5) continue
      f.beam(p3(s0, o, z0 + foot), p3(s1, o, z1 + foot), big, big * 1.3, b.paint); f.beam(p3(s0, o, z0 + foot + tall), p3(s1, o, z1 + foot + tall), big, big * 1.3, b.paint)
      f.beam(p3(s0, o, z0 + foot), p3(s0, o, z0 + foot + tall), big * 0.7, big * 0.7, b.paint); f.beam(p3(s0, o, up ? z0 + foot + tall : z0 + foot), p3(s1, o, up ? z1 + foot : z1 + foot + tall), big * 0.6, big * 0.6, b.paint); up = !up
      if (tall < 5) f.beam(p3(s0, o, up ? z0 + foot + tall : z0 + foot), p3(s1, o, up ? z1 + foot : z1 + foot + tall), big * 0.5, big * 0.5, b.paint)
    }
  }
  for (const t of [-half, half]) {
    if (b.kind === 'stone') { arches(f, p3, t, deck(t, -9), b.high, water, stone); continue }
    const z = Math.min(...b.legs.map((o) => deck(t, o))), lo = Math.min(...b.legs), hi = Math.max(...b.legs), W = b.kind === 'steel' ? 1.5 : 1.1, deep = b.kind === 'steel' ? 7 : 9
    // A tower stands on a pier of stone. Each leg is a pair of posts with lacing between them; portals and crosses tie the legs together above and below the roadway.
    f.beam(p3(t - 11, (lo + hi) / 2, 1.5), p3(t + 11, (lo + hi) / 2, 1.5), hi - lo + 10, 9, stone, 'stone', true)
    for (const o of b.legs) for (const e of [-1, 1]) {
      const spread = b.kind === 'lattice' ? 1.5 : 1.1
      f.beam(p3(t + e * (deep / 2) * spread, o, 5), p3(t + e * (deep / 2) * 0.55, o, top), W, 1.7, b.paint, 'metal', true)
      for (let k = 0, h = 8; h < top - 6; h += 6.2, k++) { const x = (v: number) => (deep / 2) * (spread + (0.55 - spread) * ((v - 5) / (top - 5))); f.beam(p3(t - e * x(h), o, h), p3(t + e * x(h + 6.2), o, h + 6.2), 0.4, 0.4, b.paint) }
    }
    const rows = b.legs.slice().sort((x, y) => x - y)
    for (let i = 1; i < rows.length; i++) {
      const [l, r] = [rows[i - 1], rows[i]], wide = r - l > 11, bars: [number, number][] = [[z - 5, 3], [z + (b.kind === 'steel' ? 15 : 22), 2.4], [top - 2, 3.4]]
      for (const [h, thick] of bars) for (const e of [-1, 1]) f.beam(p3(t + e * deep * 0.3, l, h), p3(t + e * deep * 0.3, r, h), 0.7, thick, b.paint)
      // Crosses between the legs, above the traffic.
      const from = bars[1][0], N = b.kind === 'steel' ? (wide ? 1 : 2) : 2
      for (let k = 0; k < N; k++) { const h0 = from + ((top - 3 - from) * k) / N, h1 = from + ((top - 3 - from) * (k + 1)) / N; for (const [p, q] of [[h0, h1], [h1, h0]]) f.beam(p3(t, l, p), p3(t, r, q), 0.9, 0.9, b.paint) }
      for (const [p, q] of [[8, z - 7], [z - 7, 8]]) f.beam(p3(t, l, p), p3(t, r, q), 0.9, 0.9, b.paint)
    }
    // The Manhattan Bridge ends its legs in balls on an open crown.
    if (b.kind === 'steel') for (const o of rows) { f.beam(p3(t, o, top), p3(t, o, top + 3.5), 1.5, 3, b.paint, 'metal', true); f.beam(p3(t, o, top + 3.5), p3(t, o, top + 5.6), 1, 1, b.paint, 'metal', true) }
  }
  turn = 0
  return f.mesh('A great bridge')
}
/** A tower of the Brooklyn Bridge: a wall of stone with two pointed openings, buttresses, a string course and a cornice. */
function arches(f: Frame, p3: (s: number, o: number, z: number) => P3, t: number, deck: number, high: number, water: number, colour: string) {
  const open = [[-15.2, -2.7], [1.3, 13.8]] as const, l = -21.8, r = 20.4, D = 7.2, foot = deck - 5, spring = deck + 25
  const wall = (o0: number, o1: number, z0: number, z1: number, d = D, c = colour) => { for (const e of [1, -1]) f.quad(...((e > 0 ? [p3(t + d, o0, z0), p3(t + d, o1, z0), p3(t + d, o1, z1), p3(t + d, o0, z1)] : [p3(t - d, o1, z0), p3(t - d, o0, z0), p3(t - d, o0, z1), p3(t - d, o1, z1)]) as [P3, P3, P3, P3]), c, 'stone'); f.quad(p3(t - d, o0, z0), p3(t + d, o0, z0), p3(t + d, o0, z1), p3(t - d, o0, z1), c, 'stone'); f.quad(p3(t + d, o1, z0), p3(t - d, o1, z0), p3(t - d, o1, z1), p3(t + d, o1, z1), c, 'stone'); f.quad(p3(t - d, o0, z1), p3(t + d, o0, z1), p3(t + d, o1, z1), p3(t - d, o1, z1), c, 'stone') }
  wall(l - 1.2, r + 1.2, water, 8, D + 1.6); wall(l, r, 8, foot)
  for (const [a, b] of [[l, open[0][0]], [open[0][1], open[1][0]], [open[1][1], r]]) wall(a, b, foot, high - 5)
  for (const [a, b] of open) {
    // Two arcs, each about the other's foot.
    const w = b - a, N = 10, h = (o: number) => spring + Math.sqrt(Math.max(0, w * w - (Math.max(o - a, b - o)) ** 2))
    for (let i = 0; i < N * 2; i++) {
      const o0 = a + (w * i) / (N * 2), o1 = a + (w * (i + 1)) / (N * 2), z0 = h(o0), z1 = h(o1), up = high - 5
      f.quad(p3(t + D, o0, z0), p3(t + D, o1, z1), p3(t + D, o1, up), p3(t + D, o0, up), colour, 'stone'); f.quad(p3(t - D, o1, z1), p3(t - D, o0, z0), p3(t - D, o0, up), p3(t - D, o1, up), colour, 'stone'); f.quad(p3(t - D, o0, z0), p3(t - D, o1, z1), p3(t + D, o1, z1), p3(t + D, o0, z0), '#9c917f', 'stone')
    }
  }
  // Buttresses, thinner as they rise.
  for (const [o, w] of [[l + 2.6, 3.4], [-0.7, 3], [r - 2.6, 3.4]]) for (const [z1, d] of [[deck + 8, 1.5], [spring + 4, 0.9]]) wall(o - w / 2, o + w / 2, foot, z1, D + d)
  for (const [a, b] of [[l - 0.5, open[0][0]], [open[0][1], open[1][0]], [open[1][1], r + 0.5]]) wall(a, b, spring - 1.2, spring - 0.2, D + 0.45)
  wall(l - 0.5, r + 0.5, high - 5, high - 3.6, D + 0.6); wall(l, r, high - 3.6, high - 1.2, D + 0.2); wall(l - 1.1, r + 1.1, high - 1.2, high, D + 1.3)
}
