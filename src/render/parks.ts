// What stands in the parks besides trees. Where benches, fences, walls and play equipment are is the map's; how they look is ours.
// Boulders and the hedge-like planting in beds are INVENTED inside outlines the map gives as bare rock, scrub or garden.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { Grid, Line, within } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { type Area, type Barrier, type PackTile, type Thing, tileOf } from '../world/pack.ts'
import type { Standing } from '../world/standing.ts'
import { type Court, courtOf, marked } from './courts.ts'
import { lookOf } from './parkland.ts'
import { ball, box, merge, paint, rod } from './shapes.ts'
import { pose } from './place.ts'
import type { AddPool, Item, Pool, Pools } from './pool.ts'
import { modelMaterial } from './air.ts'
import { boulder } from './trees.ts'
import { type Grove, type Planted, planted } from './grove.ts'
import { strewnMaterial } from './leaves.ts'
import { seasonOf } from './season.ts'
import { surface, wallLayer } from './stock.ts'
import { dressed } from './street-trees.ts'
import { pavementOf } from '../world/pavement.ts'
import { attribute, float, mix, normalGeometry, positionGeometry, vec2, vec3 } from 'three/tsl'

/** Marks for the photographed wood and stone below, kept where other models keep what lights up. */
const GRAIN = 4, ROCK = 5
const WOOD = '#8a6a48', IRON = '#39433d', STONE = '#cfc6b2', STEEL = '#a9adb0'
/** x is the way a thing faces. */
const MODELS: Record<Thing, () => THREE.BufferGeometry> = {
  bench: () => merge([...[-0.02, 0.14, 0.28].map((x) => box(0.11, 0.05, 1.75, x, 0.45, 0, WOOD, GRAIN)), ...[0.62, 0.78].map((y) => box(0.05, 0.12, 1.75, -0.14 - (y - 0.6) * 0.3, y, 0, WOOD, GRAIN)), ...[-0.72, 0.72].flatMap((z) => [box(0.42, 0.06, 0.06, 0.12, 0.4, z, IRON), rod([0.28, 0, z], [0.28, 0.42, z], 0.03, IRON, 4), rod([-0.06, 0, z], [-0.2, 0.86, z], 0.03, IRON, 4)])]),
  table: () => merge([box(0.8, 0.07, 1.9, 0, 0.75, 0, WOOD, GRAIN), ...[-0.72, 0.72].flatMap((x) => [box(0.28, 0.06, 1.9, x, 0.45, 0, WOOD, GRAIN)]), ...[-0.65, 0.65].flatMap((z) => [box(1.6, 0.08, 0.07, 0, 0.4, z, WOOD, GRAIN), rod([-0.55, 0, z], [-0.2, 0.74, z], 0.045, WOOD, 4), rod([0.55, 0, z], [0.2, 0.74, z], 0.045, WOOD, 4)])]),
  bin: () => merge([paint(new THREE.CylinderGeometry(0.3, 0.27, 0.85, 10).translate(0, 0.43, 0), IRON), paint(new THREE.CylinderGeometry(0.33, 0.33, 0.07, 10).translate(0, 0.88, 0), '#232a26')]),
  water: () => merge([box(0.3, 0.85, 0.3, 0, 0.42, 0, '#9aa19b'), box(0.42, 0.12, 0.42, 0.04, 0.9, 0, STEEL), rod([0, 0.95, 0.1], [0.08, 1.05, 0.1], 0.02, STEEL, 4)]),
  // The dark green posts with a lantern on top that stand along park paths.
  lamp: () => merge([paint(new THREE.CylinderGeometry(0.22, 0.27, 0.5, 8).translate(0, 0.25, 0), IRON), rod([0, 0.4, 0], [0, 3.7, 0], 0.075, IRON, 8), paint(new THREE.CylinderGeometry(0.2, 0.13, 0.5, 8).translate(0, 3.95, 0), '#f3ead0'), paint(new THREE.ConeGeometry(0.25, 0.25, 8).translate(0, 4.32, 0), IRON)]),
  // The survey has those at the Dolores courts at about 6.8 m.
  mast: () => merge([rod([0, 0, 0], [0, 6.8, 0], 0.1, STEEL, 7), box(0.3, 0.35, 1.3, 0.1, 6.8, 0, '#50565a')]),
  flagpole: () => merge([rod([0, 0, 0], [0, 12, 0], 0.09, '#e4e2dc', 7), ball(0.14, 0, 12.1, 0, '#c9a94e')]),
  climb: () => merge([...[-1.1, 1.1].flatMap((x) => [-1.1, 1.1].map((z) => rod([x, 0, z], [x, 3, z], 0.07, '#2f6f8f', 6))), box(2.3, 0.1, 2.3, 0, 1.5, 0, '#c9a24a'), paint(new THREE.ConeGeometry(2, 1, 4).rotateY(Math.PI / 4).translate(0, 3.45, 0), '#b5493a'), box(2.6, 0.06, 0.65, 2.3, 0.85, 0, '#d9a03a').rotateZ(0), ...[0.3, 0.6, 0.9, 1.2].map((y) => rod([-1.15, y, -0.4], [-1.15, y, 0.4], 0.03, STEEL, 4)), rod([-1.1, 2.1, -1.1], [1.1, 2.1, -1.1], 0.035, '#c9a24a', 4), rod([-1.1, 2.1, 1.1], [1.1, 2.1, 1.1], 0.035, '#c9a24a', 4)]),
  swing: () => merge([rod([0, 2.4, -1.9], [0, 2.4, 1.9], 0.05, '#2f6f8f', 6), ...[-1.9, 1.9].flatMap((z) => [rod([0, 2.4, z], [0.95, 0, z], 0.05, '#2f6f8f', 5), rod([0, 2.4, z], [-0.95, 0, z], 0.05, '#2f6f8f', 5)]), ...[-0.85, 0.85].flatMap((z) => [box(0.2, 0.04, 0.46, 0, 0.5, z, '#2a2c2e'), rod([0, 0.5, z - 0.22], [0, 2.4, z - 0.22], 0.012, STEEL, 3), rod([0, 0.5, z + 0.22], [0, 2.4, z + 0.22], 0.012, STEEL, 3)])]),
  slide: () => merge([rod([-1.2, 1.7, 0], [1.4, 0.25, 0], 0.28, '#d9a03a', 5), ...[-0.3, 0.3].map((z) => rod([-1.3, 0, z], [-1.3, 2.3, z], 0.04, '#2f6f8f', 5)), ...[0.4, 0.8, 1.2, 1.6].map((y) => rod([-1.3, y, -0.3], [-1.3, y, 0.3], 0.03, STEEL, 4))]),
  // The columns of the Pink Triangle Memorial: three-sided granite.
  stone: () => paint(new THREE.CylinderGeometry(0.2, 0.24, 2, 3).translate(0, 1, 0), '#b9aeab'),
  // The McKinley memorial of 1904: steps, a tall pale plinth, and a standing robed figure 3 m high.
  statue: () => merge([box(6, 0.35, 6, 0, 0.1, 0, STONE), box(4.8, 0.35, 4.8, 0, 0.45, 0, '#d8cfbc'), box(3.6, 0.35, 3.6, 0, 0.8, 0, STONE), box(2.6, 0.7, 2.6, 0, 1.3, 0, '#d8cfbc'), box(2, 3.4, 2, 0, 3.3, 0, STONE), box(2.5, 0.35, 2.5, 0, 5.1, 0, '#d8cfbc'), box(1.5, 0.3, 1.5, 0, 5.4, 0, STONE),
    paint(new THREE.CylinderGeometry(0.38, 0.62, 1.7, 9).translate(0, 6.4, 0), '#5d6f63'), paint(new THREE.CylinderGeometry(0.3, 0.42, 0.75, 9).translate(0, 7.55, 0), '#64776a'), ball(0.2, 0, 8.18, 0, '#6b7f71', 1, 1.2, 1), rod([0.05, 7.75, 0.35], [0.3, 7.1, 0.62], 0.1, '#64776a'), rod([0.05, 7.8, -0.35], [0.35, 8.5, -0.55], 0.1, '#64776a'), rod([0.35, 5.6, -0.6], [0.35, 9.3, -0.6], 0.035, '#5d6f63', 4)]),
  // Triumph of Light on Mount Olympus: only the base is left.
  monument: () => merge([box(3.4, 0.4, 3.4, 0, 0.2, 0, '#a7a297'), box(2.4, 0.5, 2.4, 0, 0.6, 0, '#b4aea2'), box(1.6, 2.8, 1.6, 0, 2.2, 0, '#a7a297'), box(1.9, 0.3, 1.9, 0, 3.7, 0, '#b4aea2')]),
}
type Box = [number, number, number, number]
const boxOf = (pts: Vec[]): Box => { const b: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of pts) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]) } return b }
const meet = (a: Box, b: Box): Box | null => { const c: Box = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]; return c[0] < c[2] && c[1] < c[3] ? c : null }
/** What stands in the parks, tile by tile. */
export class ParkThings {
  private city: City
  private stand: Standing
  private areas: { a: Area; box: Box }[]
  private courts = new Map<string, Court[]>()
  private walks = new Grid<Line>(30)
  private things: Partial<Record<Thing, Pool>> = {}
  private nets: Pool; private hoops: Pool; private rocks: Pool[]; private low: Grove
  private solid = stuffed(THREE.DoubleSide)
  private mesh = wire()
  constructor(city: City, pool: AddPool, stand: Standing, low: Grove) {
    this.city = city; this.stand = stand; this.low = low
    this.areas = city.streets.areas.map((a) => ({ a, box: boxOf(a.ring) }))
    for (const w of city.streets.walks) { const b = boxOf(w.pts); this.walks.add(new Line(w.pts), ...b) }
    for (const a of city.streets.areas) { const c = courtOf(a); if (c) { const k = tileOf(c.at, city.info.tiles.size), l = this.courts.get(k); if (l) l.push(c); else this.courts.set(k, [c]) } }
    const solid = stuffed()
    for (const kind of Object.keys(MODELS) as Thing[]) this.things[kind] = pool([{ geometry: MODELS[kind](), material: solid }], { reach: /^(mast|flagpole|statue|monument|climb)$/.test(kind) ? 620 : 260 })
    this.nets = pool([{ geometry: merge([box(0.03, 0.72, 11.6, 0, 0.5, 0, '#5b6468'), box(0.05, 0.07, 11.6, 0, 0.9, 0, '#f1efe8'), rod([0, 0, -5.8], [0, 1.05, -5.8], 0.05, '#39433d'), rod([0, 0, 5.8], [0, 1.05, 5.8], 0.05, '#39433d')]), material: solid }], { reach: 260, shadow: false })
    this.hoops = pool([{ geometry: merge([rod([0, 0, 0], [0, 3.2, 0], 0.08, '#4a5154'), rod([0, 3.1, 0], [1.1, 3.4, 0], 0.06, '#4a5154'), box(0.05, 1.05, 1.8, 1.15, 3.45, 0, '#eeeeea'), paint(new THREE.TorusGeometry(0.23, 0.02, 4, 12).rotateX(Math.PI / 2).translate(1.45, 3.05, 0), '#d2562c')]), material: solid }], { reach: 260 })
    this.rocks = ['#8c583d', '#a56c4a'].map((colour, i) => pool([{ geometry: boulder(i + 3, colour), material: solid }], { reach: 620 }))
  }
  private put(p: Vec, h: number, sink = 0): Item { return { p, m: pose(p[0], this.city.ground.height(p[0], p[1]) - sink, p[1], h).clone() } }
  /** Things face the nearest walk, path or street unless the map says otherwise. */
  private facing(p: Vec) {
    let best = Infinity, h = 0
    const look = (l: Line) => { const q = l.nearest(p); if (q.d < best) { best = q.d; h = Math.atan2(q.p[1] - p[1], q.p[0] - p[0]) } }
    for (const l of this.walks.around(p, 60)) look(l)
    for (const e of this.city.graph.around(p, 60)) if (e.src.kind !== 'freeway') look(e.line)
    return h
  }
  /** What one tile holds: copies for the pools, and fences and walls as meshes of their own. */
  *build(key: string, tile: PackTile): Generator<void, { items: [Pool, Item[]][]; meshes: THREE.Mesh[] }> {
    const { stand } = this, out = new Map<Pool, Item[]>(), { size } = this.city.info.tiles, [i, j] = key.split(',').map(Number), here: Box = [i * size, j * size, (i + 1) * size, (j + 1) * size]
    const add = (pool: Pool, it: Item) => { const l = out.get(pool); if (l) l.push(it); else out.set(pool, [it]) }
    for (const t of tile.things ?? []) { add(this.things[t.kind]!, this.put(t.p, t.h ?? this.facing(t.p) + (t.kind === 'climb' || t.kind === 'slide' ? Math.PI : 0), 0.05)); yield }
    for (const c of this.courts.get(key) ?? []) {
      const m = marked(c), at = (s: number): Vec => [c.at[0] + Math.cos(c.heading) * s, c.at[1] + Math.sin(c.heading) * s]
      if (/tennis|pickleball|volleyball/.test(c.sport)) { const n = this.put(c.at, c.heading); n.m.scale(new THREE.Vector3(1, c.sport === 'volleyball' ? 2 : 1, m.wide / 10.97)); add(this.nets, n) }
      if (c.sport === 'basketball') { add(this.hoops, this.put(at(-m.long / 2 - 0.3), c.heading)); if (!m.half) add(this.hoops, this.put(at(m.long / 2 + 0.3), c.heading + Math.PI)) }
    }
    const plants: Planted[] = [], season = seasonOf(this.city.info.id)
    /** One shrub. Kinds, sizes and colours are INVENTED: the map says only that something is planted. */
    const shrub = (p: Vec, form: 'bush' | 'bed' | 'hedge', wide: number, high: number, c: () => number, turn = c() * 6.283) => plants.push(planted({ form, look: 0, p, foot: this.city.ground.height(p[0], p[1]) - 0.06, wide, high, clear: 0.05, r: 0.035, turn, lean: [0, 0], ...dressed(season.shrubs, c, [0.8 + c() * 0.35, 0.92 + c() * 0.16, 0.9 + c() * 0.2]) }))
    const meshes = yield* barriers(this.city, tile.barriers ?? [], this.solid, this.mesh)
    for (const b of tile.barriers ?? []) if (b.kind === 'hedge') { const l = new Line(b.pts), c = rng(hash(`hedge${b.pts[0]}`)); for (let s = 0.4; s < l.length; s += 0.85) { const q = l.place(s, 0); shrub(q.p, 'hedge', 1.15, b.high * (0.98 + c() * 0.12), c) } yield }
    // Rock: boulders heaped over the outcrop and along the cliff.
    const heap = (p: Vec, size: number, c: () => number) => { if (!stand.clear(p, size * 1.5)) return; const r = this.put(p, c() * 6.283, size * 0.35); r.m.scale(new THREE.Vector3(size * (0.8 + c() * 0.6), size * (0.55 + c() * 0.6), size * (0.7 + c() * 0.6))); add(this.rocks[c() < 0.5 ? 0 : 1], r) }
    for (const b of tile.barriers ?? []) if (b.kind === 'cliff') { const l = new Line(b.pts), c = rng(hash(`cliff${b.pts[0]}`)); for (let s = 0; s < l.length; s += 1.6) heap(l.place(s, (c() - 0.5) * 2.4).p, 1 + c() * 1.5, c); yield }
    // Beds of low planting.
    for (const { a, box } of this.areas) {
      const part = meet(box, here)
      if (!part) continue
      if (a.kind === 'rock') yield* spread(a, part, 0.09, 1, (p, c) => heap(p, 0.7 + c() * c() * 2.2, c))
      if (a.kind === 'garden') yield* spread(a, part, 0.3, 2, (p, c) => { if (stand.open(p, 0.5)) { if (c() < 0.16) shrub(p, 'bush', 1.1 + c() * 1.1, 0.7 + c() * 0.8, c); else shrub(p, 'bed', 0.7 + c() * 0.7, 0.28 + c() * 0.35, c) } })
      if (a.kind === 'scrub' || a.kind === 'shrubs') yield* spread(a, part, 0.2, 2, (p, c) => { if (stand.open(p, 0.7)) shrub(p, 'bush', 1 + c() * 1.5, 0.5 + c() * c() * 1.3, c) })
    }
    yield* this.low.ready(plants); out.set(this.low, plants)
    return { items: [...out], meshes }
  }
}
/** Even chance over the part of an area inside a box. The seed is its outline and the box, so the same map gives the same picture. */
function* spread(a: Area, [x0, y0, x1, y1]: Box, many: number, salt: number, visit: (p: Vec, chance: () => number) => void): Generator<void, void> {
  const c = rng(hash(`${salt}${a.kind}${a.ring[0]}${x0},${y0}`)), w = x1 - x0, h = y1 - y0
  for (let i = 0; i < w * h * many; i++) { const p: Vec = [x0 + c() * w, y0 + c() * h]; if (within(p, a.ring)) visit(p, c); if (i % 40 === 39) yield }
}
/** Wood, stone and painted metal from photographs, laid on each side of a model, in the colour the model asks for. */
function stuffed(side: THREE.Side = THREE.FrontSide) {
  const m = modelMaterial({ least: 0.12 }) as THREE.MeshStandardNodeMaterial, part = attribute<'float'>('part', 'float') as any, p = positionGeometry as any, n = (normalGeometry as any).abs(), is = (k: number) => part.sub(k).abs().lessThan(0.5)
  // Planks run along the longest side of a bench or a table, which is z.
  const flat = n.y.greaterThan(n.x).and(n.y.greaterThan(n.z)).select(vec2(p.x, p.z), n.x.greaterThan(n.z).select(vec2(p.y, p.z), vec2(p.x, p.y))), at = is(GRAIN).select(flat.mul(2.2), flat), layer = is(GRAIN).select(float(wallLayer('wood')), is(ROCK).select(float(wallLayer('stone')), float(wallLayer('metal')))), s = surface('walls', layer, at)
  const worn = s.colour.dot(vec3(0.35, 0.5, 0.15)).div(s.mean.dot(vec3(0.35, 0.5, 0.15)).max(0.02)).clamp(0.2, 1.9)
  m.side = side; m.colorNode = vec3(mix(float(1), worn, 0.9)); m.roughnessNode = s.rough.mul(0.5).add(0.4)
  return m
}
const CELL = 24, GRASS = 44, DENSE = 1.8
/** Grass that stands up close to the rider, and the leaves that have fallen from the trees there. They come in small squares just ahead and go again behind: a whole park of them would fill the memory and never be seen. */
export class Meadow {
  private city: City
  private stand: Standing
  private pools: Pools
  private areas = new Grid<{ a: Area; i: number }>(64)
  private grass: Pool[]; private litter: Pool[]; private trees: Grove
  private there = new Set<string>()
  private job: { key: string; work: Generator<void, void> } | null = null
  constructor(city: City, pool: AddPool, pools: Pools, stand: Standing, trees: Grove) {
    this.city = city; this.stand = stand; this.pools = pools; this.trees = trees
    const season = seasonOf(city.info.id), blades = strewnMaterial('grass', season.grass), fallen = strewnMaterial('litter', ['#ffffff', '#c98f5a'])
    this.grass = [0, 1].map((look) => pool([{ geometry: tuft(look), material: blades, tinted: true }], { reach: GRASS, shadow: false, most: 7000 }))
    this.litter = [0, 1].map((look) => pool([{ geometry: heap(look), material: fallen, tinted: true }], { reach: GRASS, shadow: false, most: 2400 }))
    city.streets.areas.forEach((a, i) => this.areas.add({ a, i }, ...boxOf(a.ring)))
    // Ground that was sown before its trees came is sown again, now with their leaves on it.
    trees.came = (b) => { this.job = null; for (const key of this.there) { const [i, j] = key.split(',').map(Number); if (i * CELL < b[2] && (i + 1) * CELL > b[0] && j * CELL < b[3] && (j + 1) * CELL > b[1]) this.there.delete(key) } }
  }
  /** Grows what is near for at most some milliseconds, nearest first. True when all of it is there. */
  grow([x, y]: Vec, reach: number, ms: number): boolean {
    const end = performance.now() + ms, far = GRASS * reach + 6, off = (i: number, j: number) => Math.hypot(Math.max(i * CELL - x, 0, x - (i + 1) * CELL), Math.max(j * CELL - y, 0, y - (j + 1) * CELL))
    for (const key of this.there) { const [i, j] = key.split(',').map(Number); if (off(i, j) > far + CELL) { this.there.delete(key); this.pools.drop(`grass${key}`) } }
    for (;;) {
      if (!this.job) {
        let best: string | null = null, d = far
        for (let i = Math.floor((x - far) / CELL); i <= (x + far) / CELL; i++) for (let j = Math.floor((y - far) / CELL); j <= (y + far) / CELL; j++) { const o = off(i, j), key = `${i},${j}`; if (o < d && !this.there.has(key)) { d = o; best = key } }
        if (!best) return true
        this.job = { key: best, work: this.sow(best) }
      }
      for (;;) { if (performance.now() >= end) return false; if (this.job.work.next().done) break }
      this.there.add(this.job.key); this.job = null
    }
  }
  private *sow(key: string): Generator<void, void> {
    const [i, j] = key.split(',').map(Number), x0 = i * CELL, y0 = j * CELL, { graph, ground } = this.city
    yield* this.shed(key, x0, y0)
    const areas = [...this.areas.near(x0, y0, x0 + CELL, y0 + CELL)].sort((a, b) => b.i - a.i).map(({ a }) => a), ways = [...graph.near(x0 - 20, y0 - 20, x0 + CELL + 20, y0 + CELL + 20)].filter((e) => e.src.bikeOk), out: Item[][] = [[], []]
    if (!ways.length || !areas.some((a) => a.kind !== 'pitch' && lookOf(a).tuft)) return
    const c = rng(hash(`grass${key}`))
    for (let n = 0; n < CELL * CELL * DENSE; n++) {
      if (n % 25 === 24) yield
      const p: Vec = [x0 + c() * CELL, y0 + c() * CELL], pick = c(), turn = c() * 6.283, size = c(), light = c(), a = areas.find((o) => within(p, o.ring)), look = a && a.kind !== 'pitch' ? lookOf(a).tuft : undefined // the areas lie largest first, so the last one that holds a place is the one on top
      if (!look || pick > look[2] / 1.4 || !ways.some((e) => e.line.nearest(p).d < 26) || !this.stand.open(p, 0.3)) continue
      const s = look[1] * (0.7 + size * 0.7) * 1.25, v = 0.75 + light * 0.45
      out[n & 1].push({ p, m: pose(p[0], ground.height(p[0], p[1]) - 0.015, p[1], turn).clone().scale(new THREE.Vector3(0.34 + s * 0.7, s, 0.34 + s * 0.7)), c: new THREE.Color(v, v, v * 0.95) })
    }
    out.forEach((items, k) => this.pools.put(this.grass[k], `grass${key}`, items))
  }
  /** Fallen leaves: thickest under the trees that have lost most, and blown together along the kerb. They keep off the road itself, so that no line, crossing or bike lane is hidden. */
  private *shed(key: string, x0: number, y0: number): Generator<void, void> {
    const season = seasonOf(this.city.info.id), c = rng(hash(`leaves${key}`)), out: Item[][] = [[], []], { graph, ground } = this.city, walk = pavementOf(this.city), lies = (p: Vec) => ground.height(p[0], p[1]) + walk.lift(p[0], p[1])
    if (!season.litter) return
    for (const t of this.trees.around(x0, y0, x0 + CELL, y0 + CELL)) {
      yield
      const wide = t.own[4] * 2, gone = t.own[8], n = Math.round(season.litter * Math.min(110, 6 + wide * wide * 1.1) * Math.max(0, gone - 0.1) * (0.5 + t.own[9])), edges = [...graph.around(t.p, wide + 6)].filter((e) => e.src.kind !== 'freeway')
      for (let q = 0; q < n; q++) {
        const a = c() * 6.283, r = wide * 0.72 * Math.sqrt(c()), drift = c(), turn = c() * 6.283, s = 0.55 + c() * 0.6, v = 0.62 + c() * 0.45; let p: Vec = [t.p[0] + Math.cos(a) * r, t.p[1] + Math.sin(a) * r], thin = 1, heading = turn, on = false
        for (const e of edges) { const h = e.line.nearest(p), half = h.side > 0 ? e.section.left : e.section.right; if (h.d < half) { on = true; if (e.src.kind !== 'street' || half - h.d > 3.4 || drift < 0.25) break; const k = half - 0.12 - c() * 0.2, dir = h.side > 0 ? 1 : -1; p = [h.p[0] - Math.sin(h.heading) * k * dir, h.p[1] + Math.cos(h.heading) * k * dir]; thin = 0.3; heading = h.heading; on = false; break } }
        if (on) continue
        const z = lies(p), ex: Vec = [Math.cos(heading), Math.sin(heading)], gx = Math.atan2(ground.height(p[0] + ex[0], p[1] + ex[1]) - ground.height(p[0] - ex[0], p[1] - ex[1]), 2), gy = Math.atan2(ground.height(p[0] - ex[1], p[1] + ex[0]) - ground.height(p[0] + ex[1], p[1] - ex[0]), 2)
        out[q & 1].push({ p, m: pose(p[0], z + 0.03 + c() * 0.015, p[1], heading, gx, -gy).clone().scale(new THREE.Vector3(thin < 1 ? s * 1.5 : s, 1, s * thin)), c: new THREE.Color(t.own[16] * v, t.own[17] * v, t.own[18] * v) })
      }
    }
    out.forEach((items, k) => this.pools.put(this.litter[k], `grass${key}`, items))
  }
}
const looked = (g: THREE.BufferGeometry, look: number) => { g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(look), 1)); return g }
/** Three cards of photographed blades that cross, one metre high and wide before it is scaled. */
function tuft(look: number) {
  const pos: number[] = [], uvs: number[] = [], nor: number[] = [], ids: number[] = []
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI + 0.3, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, ox = -z * 0.3, oz = x * 0.3; pos.push(ox - x, 0, oz - z, ox + x, 0, oz + z, ox + x, 1, oz + z, ox - x, 1, oz - z); uvs.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) nor.push(0, 1, 0); const b = i * 4; ids.push(b, b + 1, b + 2, b, b + 2, b + 3) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(ids); return looked(g, look)
}
const heap = (look: number) => looked(new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), look)
/** Fences of wire on posts, low walls and hedges, following the ground. */
function* barriers(city: City, list: Barrier[], material: THREE.Material, mesh: THREE.Material): Generator<void, THREE.Mesh[]> {
  const up = (p: Vec) => city.ground.height(p[0], p[1]), solid: THREE.BufferGeometry[] = [], wire = { pos: [] as number[], uv: [] as number[], nor: [] as number[] }
  const strip = (l: Line, side: number, low: number, high: number, colour: string) => { // a standing or, with two sides, a lying band
    const pts = l.offset(side, 0, l.length, 2), pos: number[] = []
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], za = up(a), zb = up(b); for (const [p, z, h] of [[a, za, low], [b, zb, low], [b, zb, high], [a, za, low], [b, zb, high], [a, za, high]] as [Vec, number, number][]) pos.push(p[0], z + h, -p[1]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); solid.push(paint(g, colour))
  }
  const lid = (l: Line, half: number, high: number, colour: string) => {
    const a = l.offset(half, 0, l.length, 2), b = l.offset(-half, 0, l.length, 2), c = l.offset(0, 0, l.length, 2), pos: number[] = []
    for (let i = 1; i < Math.min(a.length, b.length); i++) { const z0 = up(c[i - 1]) + high, z1 = up(c[i]) + high; for (const [p, z] of [[a[i - 1], z0], [b[i - 1], z0], [b[i], z1], [a[i - 1], z0], [b[i], z1], [a[i], z1]] as [Vec, number][]) pos.push(p[0], z, -p[1]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); solid.push(paint(g, colour))
  }
  for (const b of list) {
    const l = new Line(b.pts); yield
    if (b.kind === 'cliff' || l.length < 0.6) continue
    if (b.kind === 'fence') {
      const n = Math.max(1, Math.round(l.length / 2.6)), tall = b.high > 2
      for (let i = 0; i <= n; i++) { const p = l.place((l.length * i) / n).p, z = up(p); solid.push(rod([p[0], z - 0.2, -p[1]], [p[0], z + b.high, -p[1]], tall ? 0.04 : 0.05, tall ? '#4b5a50' : '#6f5b45', 4)) }
      for (const h of tall ? [b.high] : [b.high * 0.55, b.high * 0.95]) for (let i = 1; i <= n; i++) { const p = l.place((l.length * (i - 1)) / n).p, q = l.place((l.length * i) / n).p; solid.push(rod([p[0], up(p) + h, -p[1]], [q[0], up(q) + h, -q[1]], tall ? 0.025 : 0.04, tall ? '#4b5a50' : '#7a654c', 4)) }
      if (tall) for (let i = 1; i <= n; i++) { const s0 = (l.length * (i - 1)) / n, s1 = (l.length * i) / n, p = l.place(s0).p, q = l.place(s1).p; for (const [v, s, h] of [[p, s0, 0], [q, s1, 0], [q, s1, b.high], [p, s0, 0], [q, s1, b.high], [p, s0, b.high]] as [Vec, number, number][]) { wire.pos.push(v[0], up(v) + h, -v[1]); wire.uv.push(s, h); wire.nor.push(0, 1, 0) } }
    } else {
      // A hedge is shrubs in a row; this is only the dark inside of it.
      const half = b.kind === 'hedge' ? 0.22 : 0.18, tall = b.kind === 'hedge' ? b.high * 0.8 : b.high, colour = b.kind === 'hedge' ? '#28331a' : '#a9a294'
      for (const side of [half, -half]) strip(l, side, -0.5, tall, colour); lid(l, half, tall, b.kind === 'hedge' ? '#2c381d' : '#c0b9aa')
    }
  }
  const out: THREE.Mesh[] = []
  if (solid.length) { const m = new THREE.Mesh(merge(solid), material); m.castShadow = true; m.receiveShadow = true; out.push(m) }
  if (wire.pos.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(wire.uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(wire.nor, 3))
    out.push(new THREE.Mesh(g, mesh))
  }
  return out
}
/** Chain link, seen through. */
function wire() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')!; x.strokeStyle = 'rgba(78,94,84,.85)'; x.lineWidth = 3; for (const s of [-64, 0, 64]) for (const t of [0, 32]) { x.beginPath(); x.moveTo(s + t, 0); x.lineTo(s + t + 64, 64); x.moveTo(s + t + 64, 0); x.lineTo(s + t, 64); x.stroke() }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3); map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshStandardNodeMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false })
}
