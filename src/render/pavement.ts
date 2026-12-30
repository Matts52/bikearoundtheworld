// The sidewalks near the rider: a raised slab with a kerb, flags with joints, ramps with bumps at crosswalks, wells round street trees, and lawn where a city has lawns.
// Flags, kerbs and ramps look the way each city usually makes them: JUDGED BY EYE from general knowledge, not from records.
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, dFdx, dFdy, float, floor, Fn, fract, fwidth, max, mix, positionWorld, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Edge } from '../world/graph.ts'
import type { PackTile } from '../world/pack.ts'
import { air, noise } from './air.ts'
import { photo } from './ground.ts'
import { once } from './firsts.ts'
import { SURFACES } from './pen.ts'
import { type GroundName, groundLayer, leaning } from './stock.ts'
import { type Pavement, pavementOf, SLAB } from '../world/pavement.ts'

type N = any // a node of three's shading language; its types say less than they cost
const SIZE = 64, STEP = 0.5, REACH = 130
/** What a corner of the slab is made of, in `look`: metres from the kerb, the kind, how dark the foot of a wall is, and where across it the concrete runs between two lawns (0: from edge to edge). */
const KIND = { slab: 0, face: 1, median: 2, pad: 3, soil: 4, rim: 5, steel: 6 } as const
/** How a city lays its sidewalks: metres of a flag, the concrete, the kerb and how long a piece of it is, the plate with bumps, and whether corners are faced with steel. */
interface Laid { flag: number; walk: GroundName; tint: string; other: string; kerb: string; length: number; pad: [string, string]; steel?: true; well: [number, number] }
const LAID: Record<string, Laid> = {
  // Flags five feet square, granite kerbs, steel at the corners, tree beds five feet by up to ten.
  'new-york': { flag: 1.52, walk: 'walk', tint: '#98948b', other: '#86827a', kerb: '#85837f', length: 2.4, pad: ['#8a3a2c', '#c79a2b'], steel: true, well: [1.35, 0.72] },
  saskatoon: { flag: 1.5, walk: 'walk', tint: '#98948c', other: '#87827a', kerb: '#908b82', length: 3, pad: ['#5d4a3d', '#5d4a3d'], well: [0.7, 0.7] },
  baku: { flag: 0.6, walk: 'walk', tint: '#98938a', other: '#88837a', kerb: '#928e86', length: 1, pad: ['#c79a2b', '#c79a2b'], well: [0.6, 0.6] },
}
const USUAL: Laid = { flag: 0.91, walk: 'walk', tint: '#989287', other: '#868076', kerb: '#938e84', length: 2.4, pad: ['#c79a2b', '#c79a2b'], well: [0.6, 0.6] }
export const laidIn = (city: string) => LAID[city] ?? USUAL

/** Where the concrete lies between two strips of lawn, metres from the kerb, or null where it reaches from the kerb to the wall. No record gives the width: 1.5 m is ASSUMED (BUG-26), in the middle of where people walk (walks.ts).
 * A shop stands close to the street and a house does not, so a wide space before the buildings means lawns. */
export function lawnOf(city: City, e: Edge, side: 1 | -1): [number, number] | null {
  if (city.settings.id !== 'saskatoon' || e.inner || e.src.cls === 'service') return null
  const own = side > 0 ? e.section.sidewalkL : e.section.sidewalkR; if (own < 5 && own !== 3) return null
  const m = Math.min(2, Math.max(0.7, own * 0.58)); return [m - 0.75, m + 0.75]
}

/** One material for all of it. */
function stone(way: Laid) {
  const m = new THREE.MeshStandardNodeMaterial(), a: N = attribute('uvA', 'vec2'), b: N = attribute('uvB', 'vec2'), look: N = attribute('look', 'vec4'), col = (h: string): N => uniform(new THREE.Color(h))
  const glow: N = vec3(0).toVar('slabGlow'), bent: N = vec2(0).toVar('slabLean')
  const all: N = Fn(() => {
    const p: N = positionWorld, side: N = look.y.equal(KIND.face).or(look.y.equal(KIND.steel)), metres: N = side.select(vec2(uv().x, p.y), p.xz).toVar(), off: N = p.sub(cameraPosition).length(), fade: N = float(1).sub(smoothstep(25, 70, off)), is = (k: number): N => look.y.sub(k).abs().lessThan(0.5)
    const dx: N = dFdx(metres).toVar(), dy: N = dFdy(metres).toVar(), broad: N = texture(noise, p.xz.mul(0.033)).toVar(), fine: N = texture(noise, metres.mul(0.7)).toVar()
    // A joint is never thinner than a pixel: it gets paler instead, so it cannot shimmer.
    const joint = (at: N, blur: N, thick = 0.011): N => { const half: N = max(float(thick), blur.mul(0.75)); return float(thick).div(half).mul(float(1).sub(smoothstep(half.mul(0.6), half.mul(1.4), at))) }
    const size = way.flag || 1.5, grid = (q: N): N => { const v: N = vec2(q.x, q.y.sub(SLAB.kerb)), cell: N = v.div(size), blur: N = fwidth(v), from: N = abs(fract(cell.add(0.5)).sub(0.5)).mul(size), id: N = floor(cell); return vec3(max(joint(from.x, blur.x), joint(from.y, blur.y)), fract(sin(id.x.mul(12.99).add(id.y.mul(78.23))).mul(437.5)), fract(sin(id.x.mul(39.3).add(id.y.mul(11.1))).mul(915.3))) }
    const one: N = grid(a).toVar(), two: N = grid(b).toVar(), gap: N = a.y.sub(b.y), mine: N = gap.lessThan(0).select(one, two), seam: N = joint(abs(gap).mul(0.7), fwidth(gap).mul(0.7))
    const line: N = way.flag ? max(mine.x, seam).mul(fade) : float(0), kerb: N = float(1).sub(smoothstep(0, max(fwidth(look.x), 0.006), look.x.sub(SLAB.kerb))).mul(is(KIND.slab).or(is(KIND.median)).select(1, 0)).max(is(KIND.face).select(1, 0)).toVar()
    // Lawn on both sides of the concrete. Its edge is as ragged as grass is.
    const lawn: N = look.w.greaterThan(0).select(smoothstep(0.72, 0.8, abs(a.y.sub(look.w)).add(fine.g.sub(0.5).mul(0.16))), 0).mul(kerb.oneMinus()).toVar()
    const layer: N = is(KIND.soil).select(float(groundLayer('soil')), is(KIND.rim).select(float(groundLayer('cobbles')), lawn.greaterThan(0.5).select(float(groundLayer('grass')), kerb.greaterThan(0.5).select(float(groundLayer('concrete')), float(groundLayer(way.walk)))))).toVar()
    const drawn = photo(layer, metres, dx, dy), light: N = drawn.colour, high: N = drawn.slope.a
    // Concrete: each flag was poured on its own day; some were poured again. Stains, gum, and dirt in the joints.
    const flag: N = way.flag ? mine.y.sub(0.5).mul(0.16).add(mine.z.greaterThan(0.93).select(0.16, 0)).mul(fade).add(1) : float(1), stain: N = smoothstep(0.5, 0.75, broad.r.mul(0.6).add(broad.g.mul(0.45))), spot: N = way.flag ? smoothstep(0.78, 0.86, texture(noise, p.xz.mul(1.9)).g).mul(fade) : float(0)
    const slab: N = mix(col(way.tint), col(way.other), smoothstep(0.35, 0.65, broad.g)).mul(light).mul(flag).mul(stain.mul(0.3).oneMinus()).mul(spot.mul(0.35).oneMinus()).mul(line.mul(0.75).oneMinus())
    // Kerb stones: speckled, chipped, blackened at the foot by tyres.
    const piece: N = joint(abs(fract(uv().x.div(way.length).add(0.5)).sub(0.5)).mul(way.length), fwidth(uv().x)).mul(fade), cut: N = side.select(piece, joint(abs(fract(a.x.div(way.length).add(0.5)).sub(0.5)).mul(way.length), fwidth(a.x)).mul(fade)), speck: N = texture(noise, metres.mul(7.3)).g.sub(0.5).mul(fade).mul(0.5).add(1)
    const stones: N = col(way.kerb).mul(light).mul(speck).mul(cut.mul(0.6).oneMinus()).mul(mix(float(1), float(0.55).add(fine.r.mul(0.3)), side.select(smoothstep(0.15, 0, uv().y), 0)))
    const grass: N = mix(col(SURFACES.grass.tint), col(SURFACES.grass.other), smoothstep(0.4, 0.62, broad.r)).mul(light)
    const colour: N = mix(mix(slab, grass, lawn), stones, kerb).toVar(), rough: N = drawn.slope.b.add(line.mul(0.1)).toVar()
    // Plates with bumps, in rows, worn pale on top.
    const pad: N = is(KIND.pad).select(1, 0), dot: N = smoothstep(0.02, 0.012, fract(uv().div(0.06)).sub(0.5).length().mul(0.06)).mul(float(1).sub(smoothstep(8, 16, off)))
    colour.assign(mix(colour, mix(col(way.pad[0]), col(way.pad[1]), look.w).mul(mix(float(0.78), 1.18, dot)).mul(fine.g.mul(0.5).add(0.7)), pad))
    colour.assign(is(KIND.soil).select(col('#4d3e2c').mul(light), is(KIND.rim).select(col('#77736d').mul(light), is(KIND.steel).select(col('#5a4a40').mul(fine.g.mul(0.7).add(0.6)), colour))))
    // Leaves in the wells and a few on the flags.
    colour.mulAssign(look.z.mul(high.mul(0.3).add(0.85))); rough.assign(is(KIND.steel).select(float(0.5), rough))
    glow.assign(colour.mul(colour.r).mul(air.night).mul(0.1)); bent.assign(drawn.slope.rg.mul(2).sub(1).mul(mix(float(0.8), 1.4, lawn)).mul(pad.oneMinus()))
    return vec4(colour, rough.clamp(0.1, 1))
  })().toVar('slabLook')
  m.colorNode = vec4(all.rgb, 1); m.roughnessNode = all.a; m.emissiveNode = glow; m.normalNode = leaning(bent, positionWorld.xz.add(vec2(0, positionWorld.y)))
  return m
}
/** The corners of a piece as they are found, in lists that grow and are used again for the next piece. */
class Corners {
  n = 0
  private room = 0
  pos!: Float32Array; nor!: Float32Array; uv!: Float32Array; a!: Float32Array; b!: Float32Array; look!: Float32Array
  constructor() { this.widen(1 << 15) }
  private widen(room: number) { this.room = room; const more = (old: Float32Array | undefined, each: number) => { const l = new Float32Array(room * each); if (old) l.set(old); return l }; this.pos = more(this.pos, 3); this.nor = more(this.nor, 3); this.uv = more(this.uv, 2); this.a = more(this.a, 2); this.b = more(this.b, 2); this.look = more(this.look, 4) }
  put(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, a0: number, a1: number, b0: number, b1: number, l0: number, l1: number, l2: number, l3: number) {
    if (this.n === this.room) this.widen(this.room * 2)
    const { pos, nor, uv, a, b, look } = this, i = this.n++, i2 = i * 2, i3 = i * 3, i4 = i * 4
    pos[i3] = x; pos[i3 + 1] = z; pos[i3 + 2] = -y; nor[i3] = nx; nor[i3 + 1] = nz; nor[i3 + 2] = -ny; uv[i2] = u; uv[i2 + 1] = v; a[i2] = a0; a[i2 + 1] = a1; b[i2] = b0; b[i2 + 1] = b1; look[i4] = l0; look[i4 + 1] = l1; look[i4 + 2] = l2; look[i4 + 3] = l3
  }
}
const N = SIZE / STEP, W = N + 1, BLOCK = 8, NONE = 99
/** What is known of each corner of the half-metre grid, by `v * W + u`: found when first asked for, and kept while the piece is made. Only one piece is made at a time. */
class Lattice {
  /** 0: not asked yet. 1: known. 2: its height and slope too. */
  known = new Uint8Array(W * W)
  /** How far inside the slab: above 0 on it. */
  on = new Float64Array(W * W); road = new Float64Array(W * W); walk = new Float64Array(W * W); wall = new Float64Array(W * W); median = new Uint8Array(W * W)
  /** Metres along the street, out from its kerb, its number, the side, and which way it runs; then the same of the street it meets. A side of 0 is no street. */
  seen = new Float64Array(W * W * 12)
  z = new Float64Array(W * W); n = new Float64Array(W * W * 3)
}

export class Slabs {
  readonly group = new THREE.Group()
  private city: City
  private shape: Pavement
  private way: Laid
  private material: THREE.MeshStandardNodeMaterial
  private chunks = new Map<string, { mesh: THREE.Mesh | null; x: number; y: number }>()
  /** Street trees of the open tiles, by the piece they stand in. */
  private trees = new Map<string, Map<string, Vec[]>>()
  constructor(city: City) {
    this.city = city; this.shape = pavementOf(city); this.way = laidIn(city.settings.id); this.material = stone(this.way)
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
  private strips = new Map<number, number>()
  /** The middle of the concrete between two lawns, metres from the kerb of a street, or 0. */
  private strip(edge: number, side: 1 | -1): number { if (this.city.settings.id !== 'saskatoon') return 0; const k = edge * 2 + (side > 0 ? 1 : 0); let v = this.strips.get(k); if (v === undefined) { const l = lawnOf(this.city, this.city.graph.edges[edge], side); this.strips.set(k, (v = l ? (l[0] + l[1]) / 2 : 0)) } return v }
  private out = new Corners()
  private grid = new Lattice()
  /** Builds one piece, stopping often so that the work can be spread over frames. */
  private *make(i: number, j: number): Generator<void, THREE.Mesh | null> {
    const x0 = i * SIZE, y0 = j * SIZE, { shape, out, grid } = this, ground = this.city.ground, { known, on, road, walk, wall, median, seen, z: high, n: up } = grid
    out.n = 0; known.fill(0)
    /** Makes sure that a corner of the grid is known. */
    const ask = (k: number) => {
      if (known[k]) return
      const s = shape.look(x0 + (k % W) * STEP, y0 + Math.floor(k / W) * STEP), f = Math.min(s.road, -s.walk); known[k] = 1; on[k] = f; road[k] = s.road; walk[k] = s.walk
      if (f <= 0) return
      wall[k] = s.wall; median[k] = +s.median
      for (let t = 0, o = k * 12; t < 2; t++, o += 6) { const q = t ? s.b : s.a; if (q) { seen[o] = q.s; seen[o + 1] = q.out; seen[o + 2] = q.edge!; seen[o + 3] = q.side; seen[o + 4] = q.ux; seen[o + 5] = q.uy } else seen[o + 3] = 0 }
    }
    // The pieces of the ring round one square: a corner of the grid, or -1 for a point where the edge of the slab crosses, with its place.
    const ring = [0, 0, 0, 0], poly = Array.from({ length: 6 }, () => ({ k: 0, x: 0, y: 0, road: 0, dark: 0, z: 0, nx: 0, ny: 0, nz: 0, a0: 0, a1: 0, b0: 0, b1: 0 })), put = out.put.bind(out)
    for (let bv = 0; bv < N; bv += BLOCK) for (let bu = 0; bu < N; bu += BLOCK) {
      yield
      // Nothing within 4 m of the middle of a 4 m block: skip it.
      const mid = (bv + BLOCK / 2) * W + bu + BLOCK / 2; ask(mid)
      if (road[mid] < -3 || walk[mid] > 3 + SLAB.reach + SLAB.widest) continue
      for (let v = bv; v < bv + BLOCK; v++, yield) for (let u = bu; u < bu + BLOCK; u++) {
        const k0 = v * W + u; ring[0] = k0; ring[1] = k0 + 1; ring[2] = k0 + W + 1; ring[3] = k0 + W
        let c = -1; for (let t = 0; t < 4; t++) { ask(ring[t]); if (c < 0 || on[ring[t]] > on[c]) c = ring[t] }
        // The nearest corner that is on the slab says which street all of it belongs to.
        if (!(on[c] > 0) || !seen[c * 12 + 3]) continue
        let m = 0, px = 0, py = 0, qx = 0, qy = 0, into = false, from = false
        for (let t = 0; t < 4; t++) {
          const k = ring[t], l = ring[(t + 1) % 4], f = on[k], g = on[l], x = x0 + (k % W) * STEP, y = y0 + Math.floor(k / W) * STEP
          if (f > 0) { const p = poly[m++]; p.k = k; p.x = x; p.y = y }
          if (f > 0 !== g > 0) { const w = f / (f - g), p = poly[m++], nx = x0 + (l % W) * STEP, ny = y0 + Math.floor(l / W) * STEP; p.k = -1; p.x = x + (nx - x) * w; p.y = y + (ny - y) * w; if (f > 0) { px = p.x; py = p.y; from = true } else { qx = p.x; qy = p.y; into = true } }
        }
        if (m < 3) continue
        const o = c * 12, cx = x0 + (c % W) * STEP, cy = y0 + Math.floor(c / W) * STEP, more = seen[o + 9] !== 0, edge = from && into
        /** Metres along the street from a point near the corner. */
        const along = (x: number, y: number) => seen[o] + (x - cx) * seen[o + 4] + (y - cy) * seen[o + 5]
        const kind = median[c] ? KIND.median : KIND.slab, strip = more || wall[c] < 1.2 ? 0 : this.strip(seen[o + 2], seen[o + 3] as 1 | -1)
        for (let t = 0; t < m; t++) {
          const p = poly[t], { k, x, y } = p
          if (k >= 0 && known[k] === 2) { p.z = high[k]; p.nx = up[k * 3]; p.ny = up[k * 3 + 1]; p.nz = up[k * 3 + 2] } else {
            const n = ground.normal(x, y); p.nx = n[0]; p.ny = n[1]; p.nz = n[2]
            if (k < 0) { const s = shape.look(x, y); p.road = Math.max(0, s.road); p.dark = s.wall }
            p.z = ground.height(x, y) + shape.rise(x, y, k < 0 ? p.road : Math.max(0, road[k]))
            if (k >= 0) { known[k] = 2; high[k] = p.z; up[k * 3] = n[0]; up[k * 3 + 1] = n[1]; up[k * 3 + 2] = n[2] }
          }
          if (k >= 0) { p.road = Math.max(0, road[k]); p.dark = wall[k] }
          p.dark = 1 - 0.25 * Math.max(0, 1 - p.dark / 1.7)
          const dx = x - cx, dy = y - cy
          p.a0 = seen[o] + dx * seen[o + 4] + dy * seen[o + 5]; p.a1 = seen[o + 1] + seen[o + 3] * (dy * seen[o + 4] - dx * seen[o + 5])
          if (more) { p.b0 = seen[o + 6] + dx * seen[o + 10] + dy * seen[o + 11]; p.b1 = seen[o + 7] + seen[o + 9] * (dy * seen[o + 10] - dx * seen[o + 11]) } else { p.b0 = 0; p.b1 = NONE }
        }
        for (let t = 1; t < m - 1; t++) for (let r = 0; r < 3; r++) { const p = poly[r ? t + r - 1 : 0]; put(p.x, p.y, p.z, p.nx, p.ny, p.nz, 0, NONE, p.a0, p.a1, p.b0, p.b1, p.road, kind, p.dark, strip) }
        if (edge) { // The kerb's face, or the back of the slab where no wall hides it.
          const L = Math.hypot(qx - px, qy - py)
          if (L < 1e-4) continue
          // The slab lies to the left going round its ring, so its outside is to the right.
          const nx = (qy - py) / L, ny = -(qx - px) / L, h = shape.look((px + qx) / 2, (py + qy) / 2), hr = h.road, hw = h.walk, deep = hr < -hw ? 0.06 : 0.25
          const zp = ground.height(px, py), zq = ground.height(qx, qy), hp = shape.rise(px, py, Math.max(0, shape.look(px, py).road)), hq = shape.rise(qx, qy, Math.max(0, shape.look(qx, qy).road))
          // Metres along the kerb go by the street, so that the pieces of stone match over the squares of the slab. Corners are faced with steel in New York.
          const steel = this.way.steel && more && seen[o + 7] < SLAB.curve && seen[o + 1] < SLAB.curve && hr > -hw - 5 && deep === 0.06 ? KIND.steel : KIND.face, sp = along(px, py), sq = along(qx, qy)
          const face = (x: number, y: number, z: number, s: number, t: number) => put(x, y, z, nx, ny, 0.05, s, t, 0, NONE, 0, NONE, 1, steel, 1, 0)
          face(px, py, zp - deep, sp, 0); face(qx, qy, zq - deep, sq, 0); face(qx, qy, zq + hq, sq, hq); face(px, py, zp - deep, sp, 0); face(qx, qy, zq + hq, sq, hq); face(px, py, zp + hp, sp, hp)
        }
      }
    }
    /** A flat patch laid on the slab: `along` and `across` are half sizes, turned to a direction. */
    const patch = (p: Vec, d: Vec, along: number, across: number, kind: number, up: number, more = 0) => {
      const n = 6, at = (u: number, v: number) => { const a = (u / n * 2 - 1) * along, b = (v / n * 2 - 1) * across, x = p[0] + d[0] * a - d[1] * b, y = p[1] + d[1] * a + d[0] * b; return { x, y, z: ground.height(x, y) + shape.rise(x, y, Math.max(0, shape.look(x, y).road)) + up, n: ground.normal(x, y), a, b } }, spots = Array.from({ length: (n + 1) * (n + 1) }, (_, k) => at(k % (n + 1), Math.floor(k / (n + 1))))
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) for (const [s, t] of [[u, v], [u + 1, v], [u + 1, v + 1], [u, v], [u + 1, v + 1], [u, v + 1]]) { const q = spots[t * (n + 1) + s]; put(q.x, q.y, q.z, q.n[0], q.n[1], q.n[2], q.a, q.b, 0, NONE, 0, NONE, 1, kind, 1, more) }
    }
    const holds = (p: Vec, d: Vec, along: number, across: number, room: number) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([s, t]) => { const q = shape.look(p[0] + d[0] * along * s - d[1] * across * t, p[1] + d[1] * along * s + d[0] * across * t); return q.road >= room && q.walk < -0.02 })
    yield
    for (const r of shape.ramps(x0, y0, x0 + SIZE, y0 + SIZE)) for (let k = 0.45; k < 1.3; k += 0.1) {
      // On a curve the pad moves back until all of it is behind the kerb.
      const p: Vec = [r.p[0] + r.n[0] * k, r.p[1] + r.n[1] * k]
      if (holds(p, r.n, 0.3, 0.6, SLAB.kerb - 0.02)) { patch(p, r.n, 0.3, 0.6, KIND.pad, 0.03, (Math.abs(Math.round(r.p[0] * 7 + r.p[1] * 3)) % 10) / 10 > 0.6 ? 1 : 0); break }
    }
    for (const t of [...this.trees.values()].flatMap((m) => m.get(`${i},${j}`) ?? [])) {
      yield
      const at = shape.at(t[0], t[1])
      if (!at.a || at.median || at.road <= 0 || at.walk >= 0) continue
      const d: Vec = [at.a.ux, at.a.uy], narrow = -at.walk + at.road < 2.4, [long, half] = narrow ? [0.6, 0.45] : this.way.well, need = SLAB.kerb + half + 0.06, o = at.a.side
      // The well moves off the kerb if it must, as long as the trunk still stands in it.
      const slide = Math.min(half - 0.2, Math.max(0, need - at.road)), p: Vec = [t[0] - d[1] * o * slide, t[1] + d[0] * o * slide]
      if (!holds(p, d, long, half, 0.05)) continue
      patch(p, d, long, half, KIND.rim, 0.012); patch(p, d, long - 0.12, half - 0.12, KIND.soil, 0.018)
    }
    // The painter needs the curves of these corners soon (paint.ts). Worked out here they cost no single frame much.
    for (let x = x0; x < x0 + SIZE; x += 8) for (let y = y0; y < y0 + SIZE; y += 8) for (const step of [0.25, 0.5]) { shape.cuts(x, y, x + 8, y + 8, step); yield }
    yield
    if (!out.n) return null
    const g = new THREE.BufferGeometry()
    for (const [name, list, n] of [['position', out.pos, 3], ['normal', out.nor, 3], ['uv', out.uv, 2], ['uvA', out.a, 2], ['uvB', out.b, 2], ['look', out.look, 4]] as const) g.setAttribute(name, new THREE.BufferAttribute(list.slice(0, out.n * n), n))
    const mesh = new THREE.Mesh(once(g), this.material); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false
    return mesh
  }
}
