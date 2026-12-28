// The sidewalks near the rider: a raised slab with a kerb, scored concrete, ramps at crosswalks and wells round street trees.
import * as THREE from 'three/webgpu'
import { abs, attribute, float, floor, fract, fwidth, max, mix, positionView, sin, smoothstep, vec2, vec3, vec4 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { PackTile } from '../world/pack.ts'
import { air } from './air.ts'
import { clip, type Pavement, pavementOf, type Seen, SLAB, type Spot } from '../world/pavement.ts'

export const STONE = { slab: '#a5a196', top: '#b5b0a4', face: '#86837c', median: '#9a968c', pad: '#c79a2b', soil: '#5f5142', rim: '#8f8b82' }
const SIZE = 64, STEP = 0.5, REACH = 130, SQUARE = 0.9
const rgb = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] }
const TINT = Object.fromEntries(Object.entries(STONE).map(([k, v]) => [k, rgb(v)])) as Record<keyof typeof STONE, number[]>

/** One material for all of it. `look` is metres from the kerb, and 1 for scored concrete, 0 for plain, -1 for the bumps of a tactile pad. */
function stone() {
  const m = new THREE.MeshStandardNodeMaterial(), a = attribute<'vec2'>('uvA', 'vec2'), b = attribute<'vec2'>('uvB', 'vec2'), look = attribute<'vec2'>('look', 'vec2'), tint = attribute<'vec3'>('color', 'vec3')
  const away = positionView.z.negate(), fade = float(1).sub(smoothstep(18, 45, away))
  // A joint is never thinner than a pixel: it gets paler instead, so it cannot shimmer.
  const joint = (at: THREE.Node<'float'>, blur: THREE.Node<'float'>) => { const half = max(float(0.01), blur.mul(0.75)); return float(0.01).div(half).mul(float(1).sub(smoothstep(half.mul(0.6), half.mul(1.4), at))) }
  const grid = (uv: typeof a) => {
    const v = vec2(uv.x, uv.y.sub(SLAB.kerb)), cell = v.div(SQUARE), blur = fwidth(v), off = abs(fract(cell.add(0.5)).sub(0.5)).mul(SQUARE), id = floor(cell)
    return vec2(max(joint(off.x, blur.x), joint(off.y, blur.y)), fract(sin(id.x.mul(12.99).add(id.y.mul(78.23))).mul(4375.5)).sub(0.5).mul(0.06))
  }
  const one = grid(a), two = grid(b), gap = a.y.sub(b.y), first = gap.lessThan(0), seam = joint(abs(gap).mul(0.7), fwidth(gap).mul(0.7))
  const line = max(first.select(one.x, two.x), seam), tone = first.select(one.y, two.y), scored = max(look.y, 0), edge = smoothstep(float(0), max(fwidth(look.x), 0.005), look.x.sub(SLAB.kerb))
  const squares = tint.mul(float(1).add(tone.sub(line.mul(0.11)).mul(fade).mul(scored).mul(edge)))
  const bumps = float(1).sub(smoothstep(0.02, 0.035, fract(a.div(0.06)).sub(0.5).length().mul(0.06))).mul(0.16).mul(float(1).sub(smoothstep(6, 12, away))).mul(max(look.y.negate(), 0))
  const top = vec3(...(TINT.top as [number, number, number]))
  const own = mix(top, squares, edge).mul(float(1).add(bumps))
  m.colorNode = vec4(own, 1)
  // At dusk the painted ground throws a little light back (land.ts). So must this, or the two would part.
  m.emissiveNode = own.mul(own.r).mul(air.night).mul(0.42)
  return m
}
interface Build { pos: number[]; nor: number[]; tint: number[]; a: number[]; b: number[]; look: number[] }

export class Slabs {
  readonly group = new THREE.Group()
  private city: City
  private shape: Pavement
  private material = stone()
  private chunks = new Map<string, { mesh: THREE.Mesh | null; x: number; y: number }>()
  /** Street trees of the open tiles, by the piece they stand in. */
  private trees = new Map<string, Map<string, Vec[]>>()
  constructor(city: City) {
    this.city = city; this.shape = pavementOf(city)
  }
  /** Takes note of a tile's walls and street trees. Pieces already built beside them are built again. */
  open(key: string, tile: PackTile) {
    const box = this.shape.open(key, tile), mine = new Map<string, Vec[]>(), meets = (x: number, y: number) => box !== null && box[0] < x + SIZE && box[2] > x && box[1] < y + SIZE && box[3] > y
    for (const [x, y] of tile.trees) { const k = `${Math.floor(x / SIZE)},${Math.floor(y / SIZE)}`, l = mine.get(k); if (l) l.push([x, y]); else mine.set(k, [[x, y]]) }
    this.trees.set(key, mine)
    for (const [k, c] of this.chunks) if (mine.has(k) || meets(c.x, c.y)) this.drop(k)
    if (this.doing && (mine.has(this.doing.key) || meets(this.doing.x, this.doing.y))) this.doing = null
  }
  close(key: string) { this.shape.close(key); this.trees.delete(key) }
  /** The renderer remembers each mesh, and so its arrays, until the mesh or its material is told to go. The material here is everyone's. */
  private drop(k: string) { const mesh = this.chunks.get(k)?.mesh; if (mesh) { this.group.remove(mesh); mesh.geometry.dispose(); mesh.dispose() } this.chunks.delete(k) }
  private doing: { key: string; x: number; y: number; work: Generator<void, THREE.Mesh | null> } | null = null
  /** Builds missing pieces, nearest first, until `spent` says to stop, and drops far ones. Returns how many are still missing. */
  update(px: number, py: number, spent: () => boolean): number {
    const away = (x: number, y: number) => Math.hypot(Math.max(x - px, 0, px - x - SIZE), Math.max(y - py, 0, py - y - SIZE)), want: { key: string; x: number; y: number; d: number }[] = []
    for (let i = Math.floor((px - REACH) / SIZE); i <= (px + REACH) / SIZE; i++) for (let j = Math.floor((py - REACH) / SIZE); j <= (py + REACH) / SIZE; j++) { const d = away(i * SIZE, j * SIZE); if (d < REACH && !this.chunks.has(`${i},${j}`)) want.push({ key: `${i},${j}`, x: i * SIZE, y: j * SIZE, d }) }
    want.sort((a, b) => a.d - b.d)
    if (this.doing && away(this.doing.x, this.doing.y) > REACH) this.doing = null
    while (want.length) {
      if (!this.doing) { const { key, x, y } = want[0]; this.doing = { key, x, y, work: this.make(x / SIZE, y / SIZE) } }
      const { key, x, y, work } = this.doing, step = work.next()
      if (step.done) { if (step.value) this.group.add(step.value); this.chunks.set(key, { mesh: step.value, x, y }); want.splice(want.findIndex((w) => w.key === key), 1); this.doing = null }
      if (spent()) break
    }
    for (const [k, c] of this.chunks) if (away(c.x, c.y) > REACH + 40) this.drop(k)
    return want.length
  }
  /** Builds one piece, stopping often so that the work can be spread over frames. */
  private *make(i: number, j: number): Generator<void, THREE.Mesh | null> {
    const x0 = i * SIZE, y0 = j * SIZE, out: Build = { pos: [], nor: [], tint: [], a: [], b: [], look: [] }, shape = this.shape, ground = this.city.ground, N = SIZE / STEP, W = N + 1, BLOCK = 8
    const spots: (Spot | undefined)[] = new Array(W * W), spot = (u: number, v: number) => (spots[v * W + u] ??= shape.at(x0 + u * STEP, y0 + v * STEP))
    const put = (x: number, y: number, z: number, n: number[], tint: number[], a: number[], b: number[], look: number[]) => { out.pos.push(x, z, -y); out.nor.push(n[0], n[2], -n[1]); out.tint.push(...tint); out.a.push(...a); out.b.push(...b); out.look.push(...look) }
    const none = [0, 99]
    for (let bv = 0; bv < N; bv += BLOCK) for (let bu = 0; bu < N; bu += BLOCK) {
      yield
      // Nothing within 4 m of the middle of a 4 m block: skip it.
      const mid = spot(bu + BLOCK / 2, bv + BLOCK / 2)
      if (mid.road < -3 || mid.walk > 3 + SLAB.reach + SLAB.widest) continue
      for (let v = bv; v < bv + BLOCK; v++, yield) for (let u = bu; u < bu + BLOCK; u++) {
        const ring = [[u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1]].map(([a, b]) => { const s = spot(a, b); return { p: [x0 + a * STEP, y0 + b * STEP] as Vec, f: Math.min(s.road, -s.walk), s, at: [x0 + a * STEP, y0 + b * STEP] } })
        if (ring.every((r) => r.f <= 0)) continue
        const { ring: poly, edge } = clip(ring), c = ring.reduce((m, r) => (r.f > m.f ? r : m)), near = c.s
        if (!near.a || poly.length < 3) continue
        const see = (o: Seen | null, p: Vec) => { if (!o) return none; const dx = p[0] - c.at[0], dy = p[1] - c.at[1]; return [o.s + dx * o.ux + dy * o.uy, o.out + o.side * (dy * o.ux - dx * o.uy)] }
        const whole = poly.length === 4 && !edge, tint = near.median ? TINT.median : TINT.slab
        const tops = poly.map((p, k) => { const at = whole ? ring[k].s : shape.at(p[0], p[1]), road = Math.max(0, at.road), dark = 1 - 0.25 * Math.max(0, 1 - at.wall / 1.7), h = shape.rise(p[0], p[1], road); return { p, road, dark, z: ground.height(p[0], p[1]) + h, n: ground.normal(p[0], p[1]), a: see(near.a, p), b: see(near.b, p) } })
        for (let k = 1; k < tops.length - 1; k++) for (const t of [tops[0], tops[k], tops[k + 1]]) put(t.p[0], t.p[1], t.z, t.n, t.dark < 1 ? tint.map((c) => c * t.dark) : tint, t.a, t.b, [t.road, near.median ? 0 : 1])
        if (edge) { // The kerb's face, or the back of the slab where no wall hides it.
          const [p, q] = edge, L = Math.hypot(q[0] - p[0], q[1] - p[1])
          if (L < 1e-4) continue
          // The slab lies to the left going round its ring, so its outside is to the right.
          const n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0.05], m = shape.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), deep = m.road < -m.walk ? 0.06 : 0.25
          const [zp, zq] = [p, q].map((e) => ground.height(e[0], e[1])), [hp, hq] = [p, q].map((e) => shape.rise(e[0], e[1], Math.max(0, shape.at(e[0], e[1]).road)))
          for (const [e, z] of [[p, zp - deep], [q, zq - deep], [q, zq + hq], [p, zp - deep], [q, zq + hq], [p, zp + hp]] as [Vec, number][]) put(e[0], e[1], z, n, TINT.face, none, none, [1, 0])
        }
      }
    }
    /** A flat patch laid on the slab: `along` and `across` are half sizes, turned to a direction. */
    const patch = (p: Vec, d: Vec, along: number, across: number, tint: number[], up: number, look: number) => {
      const n = 6, at = (u: number, v: number) => { const a = (u / n * 2 - 1) * along, b = (v / n * 2 - 1) * across, x = p[0] + d[0] * a - d[1] * b, y = p[1] + d[1] * a + d[0] * b; return { x, y, z: ground.height(x, y) + shape.rise(x, y, Math.max(0, shape.at(x, y).road)) + up, a: [a, b] } }
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) for (const [s, t] of [[u, v], [u + 1, v], [u + 1, v + 1], [u, v], [u + 1, v + 1], [u, v + 1]]) { const q = at(s, t); put(q.x, q.y, q.z, ground.normal(q.x, q.y), tint, q.a, none, [1, look]) }
    }
    const holds = (p: Vec, d: Vec, along: number, across: number, room: number) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([s, t]) => { const q = shape.at(p[0] + d[0] * along * s - d[1] * across * t, p[1] + d[1] * along * s + d[0] * across * t); return q.road >= room && q.walk < -0.02 })
    yield
    for (const r of shape.ramps(x0, y0, x0 + SIZE, y0 + SIZE)) for (let k = 0.45; k < 1.3; k += 0.1) {
      // On a curve the pad moves back until all of it is behind the kerb.
      const p: Vec = [r.p[0] + r.n[0] * k, r.p[1] + r.n[1] * k]
      if (holds(p, r.n, 0.3, 0.6, SLAB.kerb - 0.02)) { patch(p, r.n, 0.3, 0.6, TINT.pad, 0.03, -1); break }
    }
    for (const t of [...this.trees.values()].flatMap((m) => m.get(`${i},${j}`) ?? [])) {
      yield
      const at = shape.at(t[0], t[1])
      if (!at.a || at.median || at.road <= 0 || at.walk >= 0) continue
      const d: Vec = [at.a.ux, at.a.uy], half = -at.walk + at.road < 1.8 ? 0.45 : 0.6, need = SLAB.kerb + half, o = at.a.side
      // The well moves off the kerb if it must, as long as the trunk still stands in it.
      const slide = Math.min(half - 0.2, Math.max(0, need - at.road)), p: Vec = [t[0] - d[1] * o * slide, t[1] + d[0] * o * slide]
      if (!holds(p, d, half, half, 0.05)) continue
      patch(p, d, half, half, TINT.rim, 0.012, 0); patch(p, d, half - 0.08, half - 0.08, TINT.soil, 0.018, 0)
    }
    // The painter needs the curves of these corners soon (paint.ts). Worked out here they cost no single frame much.
    for (let x = x0; x < x0 + SIZE; x += 8) for (let y = y0; y < y0 + SIZE; y += 8) for (const step of [0.25, 0.5]) { shape.cuts(x, y, x + 8, y + 8, step); yield }
    yield
    if (!out.pos.length) return null
    const g = new THREE.BufferGeometry()
    for (const [name, list, n] of [['position', out.pos, 3], ['normal', out.nor, 3], ['color', out.tint, 3], ['uvA', out.a, 2], ['uvB', out.b, 2], ['look', out.look, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n))
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, this.material); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false
    return mesh
  }
}
