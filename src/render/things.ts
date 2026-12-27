// Everything that stands on or moves along the street, drawn as instances.
import * as THREE from 'three/webgpu'
import { smoothstep, uv as spot } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { hash, rng } from '../geo/random.ts'
import { light } from '../sim/signals.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge, Junction } from '../world/graph.ts'
import { type PackTile, tileOf } from '../world/pack.ts'
import type { Parked } from '../world/solid.ts'
import { area, inside } from '../geo/polyline.ts'
import { air, modelMaterial } from './air.ts'
import { furniture } from './furniture.ts'
import { ParkedCars } from './movers.ts'
import { pose } from './place.ts'
import { type Item, type Part, Pool, Pools } from './pool.ts'
import { bench, bin, box, hydrant, lampPost, merge, rod, treeShapes, utilityPole } from './shapes.ts'

const kerbSide = (n: number, w: number) => (n >= 0 ? n + w : n - w)

const near2 = (p: Vec, a: Vec, b: Vec) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t) }
type Box = [number, number, number, number]
const boxOf = (pts: Vec[]): Box => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]
const meet = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
const lift = (city: City, q: { p: Vec }, heading = 0) => pose(q.p[0], city.ground.height(...q.p), q.p[1], heading).clone()

/** What stands on one tile and is drawn as a whole: `near` close by only, `mid` a little further. Trees and small things go to the pools instead. */
export interface Block { near: THREE.Mesh[]; mid: (THREE.Mesh | THREE.LineSegments)[] }
/** Makes what stands still, tile by tile. Shapes, paints and the sheet of street names are shared by all tiles. */
export class Still {
  private city: City
  /** Everything here that is not in a tile's own group. */
  readonly group = new THREE.Group()
  readonly pools = new Pools()
  readonly parked: ParkedCars
  private thin = modelMaterial({ least: 0.12 })
  private kinds: Record<'posts' | 'poles' | 'signs' | 'lamps' | 'wood' | 'bins' | 'benches' | 'hydrants' | 'glow', Pool>
  private trees: Pool[][]
  private wire = new THREE.LineBasicNodeMaterial({ color: '#3a3f44', transparent: true, opacity: 0.55 })
  private stone = new THREE.MeshLambertNodeMaterial({ color: '#c6c1b6', side: THREE.DoubleSide })
  private sheet: { at: Map<string, number>; material: THREE.Material }
  private areas: { ring: Vec[]; kind: string; box: Box }[]
  private walks: { pts: Vec[]; box: Box }[]
  private edges = new Map<string, Edge[]>()
  private junctions = new Map<string, Junction[]>()
  constructor(city: City, anisotropy: number) {
    this.city = city
    const size = city.info.tiles.size, put = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }
    for (const e of city.graph.edges) put(this.edges, tileOf(e.line.place(e.line.length / 2).p, size), e)
    for (const j of city.graph.junctions) put(this.junctions, tileOf(j.p, size), j)
    this.areas = city.streets.areas.map((a) => ({ ring: a.ring, kind: a.kind, box: boxOf(a.ring) })); this.walks = city.streets.walks.map((pts) => ({ pts, box: boxOf(pts) }))
    const face = document.createElement('canvas'); face.width = face.height = 128
    const f = face.getContext('2d')!; f.fillStyle = '#ffffff'; f.fillRect(0, 0, 128, 128); f.fillStyle = '#c0271d'; f.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; f.lineTo(64 + 63 * Math.cos(a), 64 + 63 * Math.sin(a)) } f.fill(); f.fillStyle = '#fff'; f.font = '700 40px sans-serif'; f.textAlign = 'center'; f.fillText('STOP', 64, 78)
    const map = new THREE.CanvasTexture(face); map.colorSpace = THREE.SRGBColorSpace
    this.sheet = nameSheet(city, anisotropy); this.parked = new ParkedCars(city.ground); this.group.add(this.parked.group)
    const { thin } = this, pool = (parts: Part[], o: ConstructorParameters<typeof Pool>[2]) => this.pools.add(new Pool(this.group, parts, o)), leafy = modelMaterial({ leaves: true }), farLeafy = modelMaterial({ leaves: true, far: true }), still = { reach: 280, shadow: false }
    const plate = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(-Math.PI / 2).translate(-0.05, 2.5, 0), back = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(Math.PI / 2).translate(-0.04, 2.5, 0)
    const shine = new THREE.MeshBasicNodeMaterial({ color: '#ffcf8a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })
    shine.opacityNode = smoothstep(0.5, 0, spot().sub(0.5).length()).mul(air.night).mul(0.34)
    this.trees = treeShapes().map((set) => set.map((s) => pool([{ geometry: s.fine, material: leafy, tinted: true }], { reach: 640, farShadow: false, far: [{ geometry: s.far, material: farLeafy, tinted: true }] })))
    this.kinds = {
      posts: pool([{ geometry: merge([rod([0, 0, 0], [0, 0.95, 0], 0.045, '#f3f1ea'), rod([0, 0.62, 0], [0, 0.72, 0], 0.048, '#c9ccd0')]), material: modelMaterial() }], still),
      poles: pool([{ geometry: rod([0, 0, 0], [0, 2.75, 0], 0.035, '#9a9da0'), material: thin }], still),
      signs: pool([{ geometry: plate, material: new THREE.MeshLambertNodeMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.12 }) }, { geometry: back, material: new THREE.MeshLambertNodeMaterial({ color: '#8f9396' }) }], still),
      lamps: pool([{ geometry: lampPost(), material: thin }], { reach: 420 }), wood: pool([{ geometry: utilityPole(), material: thin }], { reach: 420 }),
      bins: pool([{ geometry: bin(), material: thin }], { reach: 160 }), benches: pool([{ geometry: bench(), material: thin }], { reach: 160 }), hydrants: pool([{ geometry: hydrant(), material: thin }], { reach: 120 }),
      glow: pool([{ geometry: new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), material: shine }], { reach: 200, shadow: false }),
    }
  }
  *build(key: string, tile: PackTile, parked: Parked[]): Generator<void, Block> {
    const { city } = this, { graph, ground } = city, near: Block['near'] = [], mid: Block['mid'] = [], edges = this.edges.get(key) ?? []
    const cars = yield* this.parked.build(parked); near.push(...cars.flatMap((c) => c.meshes))
    const planted = this.trees.map((set) => set.map((): Item[] => []))
    for (const x of [...tile.trees, ...(yield* this.woods(key))]) {
      const r = rng(Math.round(x[0] * 100 + x[1])), size = 0.5 + Math.min(1, (x[2] || 5) / 24) * 0.75 + r() * 0.2, set = planted[x[3]] ?? planted[0], turn = r() * 6.28, c = new THREE.Color().setHSL(0.09 + r() * 0.12, 0.25, 0.84 + r() * 0.1)
      set[Math.floor(r() * set.length)].push({ p: [x[0], x[1]], m: pose(x[0], ground.height(x[0], x[1]), x[1], turn, 0, 0, size).clone(), c })
    }
    yield
    // Posts beside separated bikeways, stop signs, street names, kerbs.
    const posts: Item[] = [], signs: Item[] = []
    for (const e of edges) {
      if (e.inner) continue
      for (const s of e.section.strips) if (s.guard === 'posts') for (let way = (e.section.strips.find((b) => b.kind === 'bike' && (Math.abs(b.to - s.from) < 0.05 || Math.abs(b.from - s.to) < 0.05))?.dir || 1) as Dir, d = e.trimA + graph.mixing(e, -1, way); d < e.line.length - e.trimB - graph.mixing(e, 1, way); d += 4) { const q = e.line.place(d, (s.from + s.to) / 2); posts.push({ p: q.p, m: lift(city, q) }) }
      for (const dir of [1, -1] as Dir[]) if (graph.approachOf(e.id, dir)?.control === 'stop') {
        const q = e.line.place(dir === 1 ? e.line.length - e.trimB - 3 : e.trimA + 3, dir === 1 ? -e.section.right - 0.7 : e.section.left + 0.7)
        signs.push({ p: q.p, m: lift(city, q, q.heading + (dir === 1 ? 0 : Math.PI)) })
      }
    }
    yield
    // Street furniture, invented, and the light on the street under each lamp, laid along the slope.
    const extra = furniture(city, key, tile, edges, this.walksIn(key), (p, z, h) => pose(p[0], z, p[1], h)); yield
    const glow = extra.lamps.map(({ p, m }): Item => { const h = new THREE.Euler().setFromRotationMatrix(m, 'YZX').y, q: Vec = [p[0] + Math.cos(h) * 1.9, p[1] + Math.sin(h) * 1.9]; return { p: q, m: pose(q[0], ground.height(q[0], q[1]) + 0.07, q[1], h, Math.atan(ground.grade(q[0], q[1], h, 6)), -Math.atan(ground.grade(q[0], q[1], h + Math.PI / 2, 6))).clone() } })
    if (extra.wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(extra.wires, 3)); mid.push(new THREE.LineSegments(g, this.wire)) }
    yield
    mid.push(...this.names(this.junctions.get(key) ?? [])); yield
    mid.push(...this.kerbs(edges))
    // Last, so that they come with the rest of their tile.
    this.parked.add(key, cars); this.trees.forEach((set, k) => set.forEach((p, i) => this.pools.put(p, key, planted[k][i])))
    for (const [k, items] of Object.entries({ posts, poles: signs, signs, lamps: extra.lamps, wood: extra.poles, bins: extra.bins, benches: extra.benches, hydrants: extra.hydrants, glow })) this.pools.put(this.kinds[k as 'posts'], key, items)
    return { near, mid }
  }
  drop(key: string) { this.parked.drop(key); this.pools.drop(key) }
  private square(key: string): Box { const { size } = this.city.info.tiles, [i, j] = key.split(',').map(Number); return [i * size, j * size, (i + 1) * size, (j + 1) * size] }
  private walksIn(key: string) { const [w, s, e, n] = this.square(key); return this.walks.filter((l) => meet(l.box, [w - 3, s - 3, e + 3, n + 3])).map((l) => l.pts) }
  /** Street trees are the city's records. Park trees are SCATTERED: no source here maps them one by one. */
  private *woods(key: string): Generator<void, [number, number, number, number][]> {
    const here = this.square(key), out: [number, number, number, number][] = []
    const areas = this.areas.filter((a) => meet(a.box, here)), walks = this.walksIn(key), bare = areas.filter((a) => a.kind !== 'park' && a.kind !== 'wood')
    for (const [n, a] of areas.entries()) {
      if ((a.kind !== 'park' && a.kind !== 'wood') || Math.abs(area(a.ring)) < 900) continue
      const x0 = Math.max(here[0], a.box[0]), y0 = Math.max(here[1], a.box[1]), w = Math.min(here[2], a.box[2]) - x0, h = Math.min(here[3], a.box[3]) - y0, gap = a.kind === 'wood' ? 9 : 17, chance = rng(hash(`${key}:${n}`))
      for (let k = 0; k < (w * h) / (gap * gap); k++) {
        const p: Vec = [x0 + chance() * w, y0 + chance() * h], girth = 10 + chance() * 22, shape = chance() < 0.55 ? 0 : 1
        if (k % 20 === 19) yield
        if (!inside(p, a.ring) || [...this.city.graph.around(p, 6)].some((e) => e.line.nearest(p).d < e.section.left + 3)) continue
        // An island is a wood inside a lake: only what is smaller than this area can keep trees off it.
        if (walks.some((l) => l.some((q, i) => i > 0 && near2(p, l[i - 1], q) < 2)) || bare.some((o) => areas.indexOf(o) > n && inside(p, o.ring))) continue
        out.push([p[0], p[1], girth, shape])
      }
    }
    return out
  }
  /** White street-name blades at junctions, as in San Francisco. */
  private names(junctions: Junction[]): THREE.Mesh[] {
    const { city } = this, g = city.graph, pos: number[] = [], nor: number[] = [], uv: number[] = [], poles: THREE.BufferGeometry[] = []
    for (const j of junctions) {
      const street = j.approaches.filter((a) => g.edges[a.edge].src.kind === 'street' && g.edges[a.edge].src.name)
      if (new Set(street.map((a) => g.edges[a.edge].src.name)).size < 2) continue
      const a0 = street[0], e = g.edges[a0.edge], q = e.line.place(a0.dir === 1 ? e.line.length - e.trimB : e.trimA, a0.dir === 1 ? -e.section.right - 0.9 : e.section.left + 0.9), z = city.ground.height(...q.p), done = new Set<string>()
      poles.push(rod([q.p[0], z, -q.p[1]], [q.p[0], z + 3.7, -q.p[1]], 0.04, '#8f9396', 5))
      for (const a of street) {
        const name = g.edges[a.edge].src.name, i = this.sheet.at.get(name)
        if (done.has(name) || i === undefined) continue
        const up = z + 3.15 + done.size * 0.27, u0 = (i % COLS) / COLS, v1 = 1 - Math.floor(i / COLS) / ROWS, dx = Math.cos(a.heading) * 0.75, dy = Math.sin(a.heading) * 0.75
        done.add(name)
        for (const f of [1, -1]) { // both faces read the right way round
          const nx = dy * f, ny = -dx * f, P4 = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, t]) => [q.p[0] + dx * s * f + nx * 0.02, up + t * 0.24, -(q.p[1] + dy * s * f + ny * 0.02), u0 + (s + 1) / 2 / COLS, v1 - (1 - t) / ROWS])
          for (const k of [0, 1, 2, 0, 2, 3]) { const p = P4[k]; pos.push(p[0], p[1], p[2]); uv.push(p[3], p[4]); nor.push(nx, 0.3, -ny) }
        }
      }
    }
    if (!pos.length) return []
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    return [new THREE.Mesh(geo, this.sheet.material), new THREE.Mesh(merge(poles), this.thin)]
  }
  /** Raised kerb stones along every block; they stop at the corners, where the ramps are. */
  private kerbs(edges: Edge[]): THREE.Mesh[] {
    const { city } = this, pos: number[] = [], nor: number[] = [], ids: number[] = []
    for (const e of edges) {
      if (e.src.kind !== 'street' || e.inner || e.src.cls === 'service' || e.line.length - e.trimA - e.trimB < 6) continue
      for (const side of [e.section.left, -e.section.right]) {
        const s0 = e.trimA + 1, s1 = e.line.length - e.trimB - 1, rows = [[0, -0.02], [0, 0.13], [0.16, 0.13], [0.7, 0.01]].map(([o, h]) => ({ pts: e.line.offset(kerbSide(side, o), s0, s1, 5), h })), start = pos.length / 3, n = rows[0].pts.length
        rows.forEach(({ pts, h }, r) => pts.forEach((p) => { pos.push(p[0], city.ground.height(p[0], p[1]) + h, -p[1]); nor.push(0, r === 0 ? 0.35 : 1, 0) }))
        for (let r = 0; r < 3; r++) for (let i = 0; i < n - 1; i++) { const a = start + r * n + i, b = a + 1, d = a + n, f = d + 1; ids.push(...(side > 0 ? [a, b, f, a, f, d] : [a, f, b, a, d, f])) }
      }
    }
    if (!ids.length) return []
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ids); g.computeBoundingSphere()
    const m = new THREE.Mesh(g, this.stone); m.receiveShadow = true
    return [m]
  }
}
const COLS = 8, ROWS = 128
/** Every street name in the city on one picture. */
function nameSheet(city: City, anisotropy: number) {
  const all = [...new Set(city.graph.edges.map((e) => e.src.name).filter(Boolean))].sort().slice(0, COLS * ROWS), c = document.createElement('canvas')
  c.width = 2048; c.height = ROWS * 32
  const x = c.getContext('2d')!; x.fillStyle = '#f6f5f0'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#17181a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 21px sans-serif'
  const short = (n: string) => n.toUpperCase().replace(/ STREET$/, ' ST').replace(/ AVENUE/, ' AVE').replace(/ BOULEVARD$/, ' BLVD').replace(/ TERRACE$/, ' TER').replace(/ PLACE$/, ' PL').replace(/ ALLEY$/, ' AL')
  all.forEach((n, i) => x.fillText(short(n), (i % COLS) * 256 + 128, Math.floor(i / COLS) * 32 + 17, 246))
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy
  return { at: new Map(all.map((n, i) => [n, i])), material: new THREE.MeshLambertNodeMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.12 }) }
}

const hood = (y: number) => [box(0.17, 0.02, 0.25, -0.2, y + 0.135, 0, '#1b1d1f'), box(0.13, 0.16, 0.02, -0.18, y + 0.05, 0.125, '#1b1d1f'), box(0.13, 0.16, 0.02, -0.18, y + 0.05, -0.125, '#1b1d1f')]
/** Traffic lights: a pole each side of the road at every signalled approach. Red is always at the top. */
export class Signals {
  private tiles = new Map<string, { lamps: THREE.InstancedMesh; heads: { junction: Junction; group: number; first: number; shown: string }[] }>()
  private pole = merge([rod([0, 0, 0], [0, 0.35, 0], 0.13, '#5f666a', 8, 0.09), rod([0, 0, 0], [0, 3.1, 0], 0.06, '#6f7376', 8), box(0.24, 0.98, 0.34, 0, 3.45, 0, '#24272a'), box(0.02, 1.14, 0.5, 0.02, 3.45, 0, '#1b1d1f'), ...[3.75, 3.45, 3.15].flatMap(hood)])
  private bulb = new THREE.SphereGeometry(0.115, 10, 6)
  private paint = modelMaterial({ least: 0.3 })
  /** Lamps shine through fog: a rider must be able to see a light as far off as on a clear day. */
  private glow = new THREE.MeshBasicNodeMaterial({ fog: false })
  private city: City
  private at = new Map<string, Junction[]>()
  constructor(city: City) {
    this.city = city; this.pole.userData.shared = this.bulb.userData.shared = true
    for (const j of city.graph.junctions) if (j.signal) { const k = tileOf(j.p, city.info.tiles.size); this.at.set(k, [...(this.at.get(k) ?? []), j]) }
  }
  /** The lights of one tile. */
  build(key: string): THREE.Mesh[] {
    const poles: THREE.Matrix4[] = [], bulbs: THREE.Matrix4[] = [], g = this.city.graph, heads: { junction: Junction; group: number; first: number; shown: string }[] = []
    for (const j of this.at.get(key) ?? []) for (const a of j.approaches) {
      const e = g.edges[a.edge]
      if (!g.carMay(e, a.dir) && !g.bikeMay(e, a.dir)) continue
      for (const side of e.src.kind === 'path' ? [1] : [1, -1]) {
        const q = e.line.place(a.dir === 1 ? e.line.length - e.trimB + 0.2 : e.trimA - 0.2, a.dir * -side * (e.section.left + 0.7)), z = this.city.ground.height(...q.p)
        poles.push(pose(q.p[0], z, q.p[1], a.heading).clone())
        heads.push({ junction: j, group: a.group, first: bulbs.length, shown: '' })
        for (let k = 0; k < 3; k++) { const back = 0.17; bulbs.push(pose(q.p[0] - Math.cos(a.heading) * back, z + 3.75 - k * 0.3, q.p[1] - Math.sin(a.heading) * back, a.heading).clone()) }
      }
    }
    if (!heads.length) return []
    const lamps = new THREE.InstancedMesh(this.bulb, this.glow, bulbs.length)
    bulbs.forEach((m, i) => { lamps.setMatrixAt(i, m); lamps.setColorAt(i, new THREE.Color('#222')) }); lamps.computeBoundingSphere()
    this.tiles.set(key, { lamps, heads })
    const stand = new THREE.InstancedMesh(this.pole, this.paint, poles.length); poles.forEach((m, i) => stand.setMatrixAt(i, m)); stand.computeBoundingSphere(); stand.matrixAutoUpdate = false
    return [stand, lamps]
  }
  drop(key: string) { this.tiles.delete(key) }
  update(t: number) {
    for (const { lamps, heads } of this.tiles.values()) {
      let changed = false
      for (const h of heads) {
        const l = light(h.junction, h.group, t).light
        if (l === h.shown) continue
        h.shown = l; changed = true
        ;(['red', 'yellow', 'green'] as const).forEach((c, k) => lamps.setColorAt(h.first + k, C.set(c === l ? { red: '#ff3b2a', yellow: '#ffc21f', green: '#2ee58a' }[c] : { red: '#3a1512', yellow: '#3a2c10', green: '#10301f' }[c])))
      }
      if (changed) lamps.instanceColor!.needsUpdate = true
    }
  }
}
const C = new THREE.Color()
