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
import { SURFACES } from './pen.ts'
import { type GroundName, groundLayer, leaning } from './stock.ts'
import { clip, type Pavement, pavementOf, type Seen, SLAB, type Spot } from '../world/pavement.ts'

type N = any // a node of three's shading language; its types say less than they cost
const SIZE = 64, STEP = 0.5, REACH = 130
/** What a corner of the slab is made of, in `look`: metres from the kerb, the kind, how dark the foot of a wall is, and where across it the concrete runs between two lawns (0: from edge to edge). */
const KIND = { slab: 0, face: 1, median: 2, pad: 3, soil: 4, rim: 5, steel: 6 } as const
/** How a city lays its sidewalks: metres of a flag, the concrete, the kerb and how long a piece of it is, the plate with bumps, and whether corners are faced with steel. */
interface Laid { flag: number; walk: GroundName; tint: string; other: string; kerb: string; length: number; pad: [string, string]; steel?: true; well: [number, number] }
const LAID: Record<string, Laid> = {
  // Flags five feet square, granite kerbs, steel at the corners, tree beds five feet by up to ten.
  'new-york': { flag: 1.52, walk: 'walk', tint: '#b3aea4', other: '#99948a', kerb: '#8f8d89', length: 2.4, pad: ['#8a3a2c', '#c79a2b'], steel: true, well: [1.35, 0.72] },
  saskatoon: { flag: 1.5, walk: 'walk', tint: '#b4afa5', other: '#9c968c', kerb: '#a19b91', length: 3, pad: ['#5d4a3d', '#5d4a3d'], well: [0.7, 0.7] },
  baku: { flag: 0, walk: 'pavers', tint: '#a59c89', other: '#8f8573', kerb: '#a7a297', length: 1, pad: ['#c79a2b', '#c79a2b'], well: [0.6, 0.6] },
}
const USUAL: Laid = { flag: 0.91, walk: 'walk', tint: '#b3ac9f', other: '#9a9387', kerb: '#a59f94', length: 2.4, pad: ['#c79a2b', '#c79a2b'], well: [0.6, 0.6] }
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
interface Build { pos: number[]; nor: number[]; uv: number[]; a: number[]; b: number[]; look: number[] }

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
  private strips = new Map<string, number>()
  /** The middle of the concrete between two lawns, metres from the kerb of the street seen, or 0. */
  private strip(a: Seen): number { if (this.city.settings.id !== 'saskatoon' || a.edge === undefined) return 0; const k = `${a.edge},${a.side}`; let v = this.strips.get(k); if (v === undefined) { const l = lawnOf(this.city, this.city.graph.edges[a.edge], a.side); this.strips.set(k, (v = l ? (l[0] + l[1]) / 2 : 0)) } return v }
  /** Builds one piece, stopping often so that the work can be spread over frames. */
  private *make(i: number, j: number): Generator<void, THREE.Mesh | null> {
    const x0 = i * SIZE, y0 = j * SIZE, out: Build = { pos: [], nor: [], uv: [], a: [], b: [], look: [] }, shape = this.shape, ground = this.city.ground, N = SIZE / STEP, W = N + 1, BLOCK = 8
    const spots: (Spot | undefined)[] = new Array(W * W), spot = (u: number, v: number) => (spots[v * W + u] ??= shape.at(x0 + u * STEP, y0 + v * STEP))
    const put = (x: number, y: number, z: number, n: number[], uv: number[], a: number[], b: number[], look: number[]) => { out.pos.push(x, z, -y); out.nor.push(n[0], n[2], -n[1]); out.uv.push(...uv); out.a.push(...a); out.b.push(...b); out.look.push(...look) }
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
        const whole = poly.length === 4 && !edge, kind = near.median ? KIND.median : KIND.slab, strip = near.b || near.wall < 1.2 ? 0 : this.strip(near.a)
        const tops = poly.map((p, k) => { const at = whole ? ring[k].s : shape.at(p[0], p[1]), road = Math.max(0, at.road), dark = 1 - 0.25 * Math.max(0, 1 - at.wall / 1.7), h = shape.rise(p[0], p[1], road); return { p, road, dark, z: ground.height(p[0], p[1]) + h, n: ground.normal(p[0], p[1]), a: see(near.a, p), b: see(near.b, p) } })
        for (let k = 1; k < tops.length - 1; k++) for (const t of [tops[0], tops[k], tops[k + 1]]) put(t.p[0], t.p[1], t.z, t.n, none, t.a, t.b, [t.road, kind, t.dark, strip])
        if (edge) { // The kerb's face, or the back of the slab where no wall hides it.
          const [p, q] = edge, L = Math.hypot(q[0] - p[0], q[1] - p[1])
          if (L < 1e-4) continue
          // The slab lies to the left going round its ring, so its outside is to the right.
          const n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0.05], m = shape.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), deep = m.road < -m.walk ? 0.06 : 0.25
          const [zp, zq] = [p, q].map((e) => ground.height(e[0], e[1])), [hp, hq] = [p, q].map((e) => shape.rise(e[0], e[1], Math.max(0, shape.at(e[0], e[1]).road)))
          // Metres along the kerb go by the street, so that the pieces of stone match over the squares of the slab. Corners are faced with steel in New York.
          const along = (e: Vec) => see(near.a, e)[0], corner = this.way.steel && near.b && near.b.out < SLAB.curve && near.a.out < SLAB.curve && m.road > -m.walk - 5 && deep === 0.06
          for (const [e, z, up] of [[p, zp - deep, 0], [q, zq - deep, 0], [q, zq + hq, hq], [p, zp - deep, 0], [q, zq + hq, hq], [p, zp + hp, hp]] as [Vec, number, number][]) put(e[0], e[1], z, n, [along(e), up], none, none, [1, corner ? KIND.steel : KIND.face, 1, 0])
        }
      }
    }
    /** A flat patch laid on the slab: `along` and `across` are half sizes, turned to a direction. */
    const patch = (p: Vec, d: Vec, along: number, across: number, kind: number, up: number, more = 0) => {
      const n = 6, at = (u: number, v: number) => { const a = (u / n * 2 - 1) * along, b = (v / n * 2 - 1) * across, x = p[0] + d[0] * a - d[1] * b, y = p[1] + d[1] * a + d[0] * b; return { x, y, z: ground.height(x, y) + shape.rise(x, y, Math.max(0, shape.at(x, y).road)) + up, a: [a, b] } }
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) for (const [s, t] of [[u, v], [u + 1, v], [u + 1, v + 1], [u, v], [u + 1, v + 1], [u, v + 1]]) { const q = at(s, t); put(q.x, q.y, q.z, ground.normal(q.x, q.y), q.a, none, none, [1, kind, 1, more]) }
    }
    const holds = (p: Vec, d: Vec, along: number, across: number, room: number) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([s, t]) => { const q = shape.at(p[0] + d[0] * along * s - d[1] * across * t, p[1] + d[1] * along * s + d[0] * across * t); return q.road >= room && q.walk < -0.02 })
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
    if (!out.pos.length) return null
    const g = new THREE.BufferGeometry()
    for (const [name, list, n] of [['position', out.pos, 3], ['normal', out.nor, 3], ['uv', out.uv, 2], ['uvA', out.a, 2], ['uvB', out.b, 2], ['look', out.look, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n))
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, this.material); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false
    return mesh
  }
}
