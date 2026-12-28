// Everything that stands on or moves along the street, drawn as instances.
import * as THREE from 'three/webgpu'
import { smoothstep, uv as spot } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { light } from '../sim/signals.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge, Junction } from '../world/graph.ts'
import { type PackTile, tileOf } from '../world/pack.ts'
import { pavementOf } from '../world/pavement.ts'
import type { Parked } from '../world/solid.ts'
import { streetTrees } from '../world/street-trees.ts'
import { air, modelMaterial } from './air.ts'
import { furniture } from './furniture.ts'
import { ParkedCars } from './movers.ts'
import { pose, stand as footing } from './place.ts'
import { type AddPool, type Item, Pool, Pools } from './pool.ts'
import { Meadow, ParkThings } from './parks.ts'
import { StreetPools } from './street-trees.ts'
import { Grove } from './grove.ts'
import { ParkTrees } from './trees.ts'
import { standing } from '../world/standing.ts'
import { bin, box, hydrant, lampPost, merge, rod, utilityPole } from './shapes.ts'

/** Where something beside a street stands: on a bridge, at its height. */
const lift = (city: City, e: Edge, q: { p: Vec }) => pose(q.p[0], city.ground.on(e.id, q.p), q.p[1], 0).clone()

/** What stands on one tile and is drawn as a whole: `near` close by only, `mid` a little further. Trees and small things go to the pools instead. */
export interface Block { near: THREE.Mesh[]; mid: (THREE.Mesh | THREE.LineSegments)[] }
/** Where the upright posts of a separated bikeway stand. None in Baku: the map does not say what divides a bikeway from the cars there, and the one photo that shows it has low rubber blocks. */
export function* postsOf(city: City, e: Edge) {
  if (city.settings.cycleMarks) return
  for (const s of e.section.strips) if (s.guard === 'posts') {
    const way = (e.section.strips.find((b) => b.kind === 'bike' && (Math.abs(b.to - s.from) < 0.05 || Math.abs(b.from - s.to) < 0.05))?.dir || 1) as Dir
    for (let d = e.trimA + city.graph.mixing(e, -1, way); d < e.line.length - e.trimB - city.graph.mixing(e, 1, way); d += 4) yield e.line.place(d, (s.from + s.to) / 2)
  }
}
/** Makes what stands still, tile by tile. Shapes, paints and the sheet of street names are shared by all tiles. */
export class Still {
  private city: City
  /** Everything here that is not in a tile's own group. */
  readonly group = new THREE.Group()
  readonly pools = new Pools()
  readonly parked: ParkedCars
  private thin = modelMaterial({ least: 0.12 })
  private kinds: Record<'posts' | 'poles' | 'signs' | 'yields' | 'lamps' | 'wood' | 'bins' | 'hydrants' | 'glow', Pool>
  private trees: StreetPools
  private grove: Grove
  private wire = new THREE.LineBasicNodeMaterial({ color: '#3a3f44', transparent: true, opacity: 0.55 })
  private sheet: ReturnType<typeof nameSheet>
  private parkTrees: ParkTrees
  private parks: ParkThings
  private meadow: Meadow
  private edges = new Map<string, Edge[]>()
  private junctions = new Map<string, Junction[]>()
  constructor(city: City, anisotropy: number) {
    this.city = city
    const size = city.info.tiles.size, put = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }
    for (const e of city.graph.edges) put(this.edges, tileOf(e.line.place(e.line.length / 2).p, size), e)
    for (const j of city.graph.junctions) put(this.junctions, tileOf(j.p, size), j)
    const face = document.createElement('canvas'); face.width = face.height = 128
    const f = face.getContext('2d')!; f.fillStyle = '#ffffff'; f.fillRect(0, 0, 128, 128); f.fillStyle = '#c0271d'; f.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; f.lineTo(64 + 63 * Math.cos(a), 64 + 63 * Math.sin(a)) } f.fill(); f.fillStyle = '#fff'; f.font = '700 40px sans-serif'; f.textAlign = 'center'; f.fillText('STOP', 64, 78)
    const map = new THREE.CanvasTexture(face); map.colorSpace = THREE.SRGBColorSpace
    this.sheet = nameSheet(city, anisotropy); this.parked = new ParkedCars(city.ground); this.group.add(this.parked.group)
    const { thin } = this, pool: AddPool = (parts, o) => this.pools.add(new Pool(this.group, parts, o)), grove = new Grove(this.group, { near: 36, mid: 112, reach: 760, far: true }), still = { reach: 280, shadow: false }
    const plate = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(-Math.PI / 2).translate(-0.05, 2.5, 0), back = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(Math.PI / 2).translate(-0.04, 2.5, 0)
    const shine = new THREE.MeshBasicNodeMaterial({ color: '#ffcf8a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })
    shine.opacityNode = smoothstep(0.5, 0, spot().sub(0.5).length()).mul(air.night).mul(0.34)
    const matt = modelMaterial(), down = (r: number, x: number) => new THREE.CircleGeometry(r, 3, -Math.PI / 2).rotateY(-Math.PI / 2).translate(x, 2.45, 0), flat = (color: string) => new THREE.MeshStandardNodeMaterial({ color, emissive: color, emissiveIntensity: 0.12, side: THREE.DoubleSide })
    this.trees = new StreetPools({ height: (x, y) => city.ground.height(x, y) + pavementOf(city).lift(x, y) }, grove, city.info.id); this.grove = grove; this.pools.add(grove)
    const low = new Grove(this.group, { near: 15, mid: 70, reach: 90, far: false }); this.pools.add(low) // shrubs, hedges and beds
    const stand = standing(city.graph, city.streets, []); this.parkTrees = new ParkTrees(city, pool, grove, matt); this.parks = new ParkThings(city, pool, stand, low); this.meadow = new Meadow(city, pool, this.pools, stand, grove)
    this.kinds = {
      posts: pool([{ geometry: merge([rod([0, 0, 0], [0, 0.95, 0], 0.045, '#f3f1ea'), rod([0, 0.62, 0], [0, 0.72, 0], 0.048, '#c9ccd0')]), material: matt }], still),
      poles: pool([{ geometry: rod([0, 0, 0], [0, 2.75, 0], 0.035, '#9a9da0'), material: thin }], still),
      signs: pool([{ geometry: plate, material: new THREE.MeshStandardNodeMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.12 }) }, { geometry: back, material: new THREE.MeshStandardNodeMaterial({ color: '#8f9396' }) }], still),
      yields: pool([{ geometry: down(0.5, -0.04), material: flat('#c0271d') }, { geometry: down(0.3, -0.055), material: flat('#ffffff') }], still), // white with a red edge, point down
      lamps: pool([{ geometry: lampPost(), material: thin }], { reach: 420 }), wood: pool([{ geometry: utilityPole(), material: thin }], { reach: 420 }),
      bins: pool([{ geometry: bin(), material: thin }], { reach: 160 }), hydrants: pool([{ geometry: hydrant(), material: thin }], { reach: 120 }),
      glow: pool([{ geometry: new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), material: shine }], { reach: 200, shadow: false }),
    }
  }
  *build(key: string, tile: PackTile, parked: Parked[]): Generator<void, Block> {
    const { city } = this, { graph, ground } = city, near: Block['near'] = [], mid: Block['mid'] = [], edges = this.edges.get(key) ?? []
    const cars = yield* this.parked.build(parked); near.push(...cars.flatMap((c) => c.meshes))
    // Street trees are the city's records. Those in parks come from the laser survey: see trees.ts.
    const planted = yield* this.trees.items(streetTrees(city, tile.trees).map((t) => ({ ...t, p: pavementOf(city).clear(t.p) ?? t.p })))
    yield
    // Posts beside separated bikeways, stop signs, street names.
    const posts: Item[] = [], poles: Item[] = [], signs: Item[] = [], yields: Item[] = []
    for (const e of edges) {
      if (e.inner) continue
      for (const q of postsOf(city, e)) posts.push({ p: q.p, m: lift(city, e, q) })
      for (const dir of [1, -1] as Dir[]) if (['stop', 'yield'].includes(graph.approachOf(e.id, dir)?.control ?? '')) {
        const q = e.line.place(dir === 1 ? e.line.length - e.trimB - 3 : e.trimA + 3, dir === 1 ? -e.section.right - 0.7 : e.section.left + 0.7)
        const { p, z } = footing(city, q.p, e.id), post: Item = { p, m: pose(p[0], z, p[1], q.heading + (dir === 1 ? 0 : Math.PI)).clone() }
        poles.push(post); (graph.approachOf(e.id, dir)!.control === 'stop' ? signs : yields).push(post)
      }
    }
    yield
    // Street furniture, invented, and the light on the street under each lamp, laid along the slope, above the sidewalk.
    const extra = furniture(city, tile, edges, (p, z, h) => pose(p[0], z, p[1], h)); yield
    const glow = extra.lamps.map(({ p, m }): Item => { const h = new THREE.Euler().setFromRotationMatrix(m, 'YZX').y, q: Vec = [p[0] + Math.cos(h) * 1.9, p[1] + Math.sin(h) * 1.9]; return { p: q, m: pose(q[0], ground.height(q[0], q[1]) + 0.19, q[1], h, Math.atan(ground.grade(q[0], q[1], h, 6)), -Math.atan(ground.grade(q[0], q[1], h + Math.PI / 2, 6))).clone() } })
    if (extra.wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(extra.wires, 3)); mid.push(new THREE.LineSegments(g, this.wire)) }
    yield
    mid.push(...this.names(this.junctions.get(key) ?? [])); yield
    const grown = yield* this.parkTrees.build(tile.parkTrees ?? [], planted), parks = yield* this.parks.build(key, tile); mid.push(...parks.meshes)
    // Last, so that they come with the rest of their tile.
    this.parked.add(key, cars)
    for (const [pool, items] of [[this.grove, planted] as [Pool, Item[]], ...grown, ...parks.items]) this.pools.put(pool, key, items)
    for (const [k, items] of Object.entries({ posts, poles, signs, yields, lamps: extra.lamps, wood: extra.poles, bins: extra.bins, hydrants: extra.hydrants, glow })) this.pools.put(this.kinds[k as 'posts'], key, items)
    return { near, mid }
  }
  drop(key: string) { this.parked.drop(key); this.pools.drop(key) }
  /** Writes the street signs again, each with what `say` makes of the map's name. */
  setNames(say: (name: string) => string) { this.sheet.write(say) }
  /** Grows grass around a place for some milliseconds. True when all of it is there. */
  tend(p: Vec, reach: number, ms: number) { return this.meadow.grow(p, reach, ms) }
  /** White street-name blades at junctions, as in San Francisco. Other cities have others; theirs are not drawn yet. */
  private names(junctions: Junction[]): THREE.Mesh[] {
    const { city } = this, g = city.graph, pos: number[] = [], nor: number[] = [], uv: number[] = [], poles: THREE.BufferGeometry[] = []
    for (const j of junctions) {
      const street = j.approaches.filter((a) => g.edges[a.edge].src.kind === 'street' && g.edges[a.edge].src.name)
      if (new Set(street.map((a) => g.edges[a.edge].src.name)).size < 2) continue
      const a0 = street[0], e = g.edges[a0.edge], at = e.line.place(a0.dir === 1 ? e.line.length - e.trimB : e.trimA, a0.dir === 1 ? -e.section.right - 0.9 : e.section.left + 0.9).p
      // A name with no sidewalk to stand on is left out. Signals and stop signs never are: riders act on them.
      if (!city.ground.decks.has(e.id) && !pavementOf(city).clear(at)) continue
      const q = footing(city, at, e.id), z = q.z, done = new Set<string>()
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
}
const COLS = 8, ROWS = 128
/** A street's name as its sign has it: in the capitals of the city's own language, an i with a dot keeping it in Azerbaijani, and with the usual English endings cut short. No language means plain capitals, which never depend on the player's computer. */
export const signText = (name: string, language?: string) => (language ? name.toLocaleUpperCase(language) : name.toUpperCase()).replace(/ STREET$/, ' ST').replace(/ AVENUE/, ' AVE').replace(/ BOULEVARD$/, ' BLVD').replace(/ TERRACE$/, ' TER').replace(/ PLACE$/, ' PL').replace(/ ALLEY$/, ' AL')
/** What stands on the sign for a street when the player reads its name as `said`. Another name than the map's own is the English one, and takes plain capitals. */
export const signFor = (name: string, said: string, language?: string) => signText(said, said === name ? language : undefined)
/** Every street name in the city on one picture. `write` draws it again with other names in the same places, so no sign is built anew. */
export function nameSheet(city: City, anisotropy: number) {
  const all = [...new Set(city.graph.edges.map((e) => e.src.name).filter(Boolean))].sort().slice(0, COLS * ROWS), c = document.createElement('canvas')
  c.width = 2048; c.height = ROWS * 32
  const x = c.getContext('2d')!, { language } = city.settings; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 21px sans-serif'
  const map = new THREE.CanvasTexture(c); let shown = ''
  const write = (say: (name: string) => string) => {
    const text = all.map((n) => signFor(n, say(n), language)), now = text.join('\n')
    if (now === shown) return
    shown = now; x.fillStyle = '#f6f5f0'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#17181a'
    text.forEach((t, i) => x.fillText(t, (i % COLS) * 256 + 128, Math.floor(i / COLS) * 32 + 17, 246)); map.needsUpdate = true
  }
  write((n) => n)
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy
  return { at: new Map(all.map((n, i) => [n, i])), write, material: new THREE.MeshStandardNodeMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.12 }) }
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
        const q = footing(this.city, e.line.place(a.dir === 1 ? e.line.length - e.trimB + 0.2 : e.trimA - 0.2, a.dir * -side * (e.section.left + 0.7)).p, e.id), z = q.z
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
