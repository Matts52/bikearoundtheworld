// Everything that stands on or moves along the street, drawn as instances.
import * as THREE from 'three/webgpu'
import { smoothstep, uv as spot } from 'three/tsl'
import { hash } from '../geo/random.ts'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge, Junction } from '../world/graph.ts'
import { ARMED, ARMS, type Kind, type Placed, thingsIn } from '../world/furniture.ts'
import { type PackTile, tileOf } from '../world/pack.ts'
import { pavementOf } from '../world/pavement.ts'
import type { Parked } from '../world/solid.ts'
import { streetTrees } from '../world/street-trees.ts'
import { air, modelMaterial } from './air.ts'
import { facing, type Frame, behind, moved, openLetters, rewrite, type Writer, written } from './letters.ts'
import { lightsOf, plan } from './lights.ts'
import { ParkedCars } from './movers.ts'
import { pose, stand as footing } from './place.ts'
import { type AddPool, type Item, type Part, Pool, Pools } from './pool.ts'
import { openProps, type Prop, streetMaterial } from './props.ts'
import { Meadow, ParkThings } from './parks.ts'
import { StreetPools } from './street-trees.ts'
import { Grove } from './grove.ts'
import { ParkTrees } from './trees.ts'
import { standing } from '../world/standing.ts'
import { bin, fruit, hoopRack, hydrant, lampPost, merge, newsBox, rod, roundRack, shedBay, signalHead, signalMast, signalPost, signPost, slatBench, treeGuard, utilityPole, walkHead } from './shapes.ts'
import { arrived } from './stock.ts'

export { Signals } from './lights.ts'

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
  private kinds: Record<string, Pool>
  /** What stands in the pools that wait for borrowed models, by pool and tile. */
  private held = new Map<string, Map<string, Item[]>>()
  /** Signs with street names that stand now, to be written again when the player chooses other names. */
  private named = new Map<string, { meshes: THREE.Mesh[]; draw: (w: Writer) => void }>()
  private say: (name: string) => string = (n) => n
  private trees: StreetPools
  private grove: Grove
  private wire = new THREE.LineBasicNodeMaterial({ color: '#3a3f44', transparent: true, opacity: 0.55 })
  private parkTrees: ParkTrees
  private parks: ParkThings
  private meadow: Meadow
  private edges = new Map<string, Edge[]>()
  private junctions = new Map<string, Junction[]>()
  constructor(city: City, _anisotropy: number) {
    this.city = city
    const size = city.info.tiles.size, put = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }
    for (const e of city.graph.edges) put(this.edges, tileOf(e.line.place(e.line.length / 2).p, size), e)
    for (const j of city.graph.junctions) put(this.junctions, tileOf(j.p, size), j)
    openLetters().catch((e) => console.warn('No letters', e)); this.parked = new ParkedCars(city.ground, city.settings.id); this.group.add(this.parked.group)
    const { thin } = this, pool: AddPool = (parts, o) => this.pools.add(new Pool(this.group, parts, o)), grove = new Grove(this.group, { near: 30, mid: 105, reach: 760, far: true }), still = { reach: 280, shadow: false }
    const shine = new THREE.MeshBasicNodeMaterial({ color: '#ffcf8a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })
    shine.opacityNode = smoothstep(0.5, 0, spot().sub(0.5).length()).mul(air.night).mul(0.34)
    const matt = modelMaterial()
    this.trees = new StreetPools({ height: (x, y) => city.ground.height(x, y) + pavementOf(city).lift(x, y) }, grove, city.info.id); this.grove = grove; this.pools.add(grove)
    const low = new Grove(this.group, { near: 15, mid: 70, reach: 90, far: false }); this.pools.add(low) // shrubs, hedges and beds
    const stand = standing(city.graph, city.streets, [], [], city.streets.flow ? (p) => city.ground.isSea(p[0], p[1]) : undefined); this.parkTrees = new ParkTrees(city, pool, grove, matt); this.parks = new ParkThings(city, pool, stand, low); this.meadow = new Meadow(city, pool, this.pools, stand, grove)
    const own = streetMaterial(), id = city.info.id, look = lightsOf(city), mine = (geometry: THREE.BufferGeometry, tinted = false): Part[] => [{ geometry, material: own, tinted }], close = { reach: 90, shadow: true }
    const dye = { 'new-york': '#2b2d2f', saskatoon: '#d39a1e' }[id] ?? '#e4e1d6'
    this.kinds = {
      posts: pool([{ geometry: merge([rod([0, 0, 0], [0, 0.95, 0], 0.045, '#f3f1ea'), rod([0, 0.62, 0], [0, 0.72, 0], 0.048, '#c9ccd0')]), material: matt }], still),
      poles: pool(mine(signPost()), still), glow: pool([{ geometry: new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), material: shine }], { reach: 200, shadow: false }),
      lamps: pool(mine(lampPost()), { reach: 340 }), wood: pool(mine(utilityPole()), { reach: 420 }), sheds: pool(mine(shedBay()), { reach: 260 }),
      racks: pool(mine(id === 'new-york' ? roundRack() : hoopRack()), close), news: pool(mine(newsBox(), true), close), benches: pool(mine(slatBench()), close), guards: pool(mine(treeGuard()), { reach: 70, shadow: false }), fruit: pool(mine(fruit(), true), { reach: 60, shadow: false }),
      signalPosts: pool(mine(signalPost(look.steel)), { reach: 320 }), heads: pool(mine(signalHead(look.head)), { reach: 420, shadow: false }), walks: pool(mine(walkHead(look.head)), { reach: 160, shadow: false }),
      bins: pool([{ geometry: bin(), material: thin }], { reach: 160 }), hydrants: pool([{ geometry: hydrant(dye), material: thin }], { reach: 120 }),
    }
    ARMS.forEach((l, i) => { if (ARMED.has(id)) this.kinds[`mast${i}`] = pool(mine(signalMast(look.steel, l)), { reach: 420 }) })
    // Models by others come later than the ride begins. They take the place of the plain ones, or appear.
    const american = city.settings.wires !== false, wanted: [string, Prop, number, boolean?][] = [['hydrants', ({ 'new-york': 'hydrantBlack', saskatoon: 'hydrantYellow' } as Record<string, Prop>)[id] ?? 'hydrantWhite', 120], ['bins', 'basket', 170], ['bags', 'bag', 90], ['cans', 'can', 90], ['cartons', 'carton', 80], ['plants', 'plant', 70], ['planters', 'planter', 80], ['bushes', 'bush', 70], ['crates', 'crate', 70, true], ['chalk', 'chalkboard', 80], ['cafes', 'cafe', 90], ['cabinets', 'cabinet', 150]]
    // Baskets of green wire are New York's. Baku keeps the plain bin.
    if (!american) wanted.splice(wanted.findIndex(([k]) => k === 'bins'), 1)
    // Blue boxes of the post office stand only where that post office works.
    if (american && id !== 'saskatoon') wanted.push(['mail', 'mailbox', 150])
    for (const [k] of wanted) this.held.set(k, new Map())
    openProps().then(({ material, shapes }) => {
      for (const [k, name, reach, tinted] of wanted) {
        const was = this.kinds[k], [fine, plain] = shapes[name], held = this.held.get(k)!
        this.kinds[k] = pool([{ geometry: fine, material, tinted }], { reach, shadow: true, far: [{ geometry: plain, material, tinted }], farShadow: false, detail: 0.3 })
        for (const [key, items] of held) { was?.drop(key); this.pools.put(this.kinds[k], key, items) } was?.fill([0, 0], { reach: 0, fine: 0 } as never)
      }
      arrived()
    }, (e) => console.warn('No borrowed models', e))
  }
  *build(key: string, tile: PackTile, parked: Parked[]): Generator<void, Block> {
    const { city } = this, { graph, ground } = city, near: Block['near'] = [], mid: Block['mid'] = [], edges = this.edges.get(key) ?? []
    const cars = yield* this.parked.build(parked)
    // Street trees are the city's records. Those in parks come from the laser survey: see trees.ts.
    const planted = yield* this.trees.items(streetTrees(city, tile.trees).map((t) => ({ ...t, p: pavementOf(city).clear(t.p) ?? t.p })))
    yield
    // Posts beside separated bikeways, stop signs, street names.
    const posts: Item[] = [], poles: Item[] = [], control: [Frame, 'stop' | 'yield'][] = []
    for (const e of edges) {
      if (e.inner) continue
      for (const q of postsOf(city, e)) posts.push({ p: q.p, m: lift(city, e, q) })
      for (const dir of [1, -1] as Dir[]) if (['stop', 'yield'].includes(graph.approachOf(e.id, dir)?.control ?? '')) {
        const q = e.line.place(dir === 1 ? e.line.length - e.trimB - 3 : e.trimA + 3, dir === 1 ? -e.section.right - 0.7 : e.section.left + 0.7)
        const { p, z } = footing(city, q.p, e.id), h = q.heading + (dir === 1 ? 0 : Math.PI)
        poles.push({ p, m: pose(p[0], z, p[1], h).clone() }); control.push([moved(facing(p, z + 2.45, h + Math.PI), 0, 0, 0.04), graph.approachOf(e.id, dir)!.control as 'stop'])
      }
    }
    yield
    // Street furniture, invented, and the light on the street under each lamp, laid along the slope, above the sidewalk.
    const { furniture: { wires, ...placed }, posts: signals } = yield* thingsIn(city, key, tile), extra = Object.fromEntries(Object.entries(placed).map(([k, list]) => [k, list.map(({ p, z, h, size, c }: Placed): Item => ({ p, m: pose(p[0], z, p[1], h, 0, 0, size).clone(), ...(c ? { c: new THREE.Color(c) } : {}) }))])) as Record<Kind, Item[]>; yield
    const glow = extra.lamps.map(({ p, m }): Item => { const h = new THREE.Euler().setFromRotationMatrix(m, 'YZX').y, q: Vec = [p[0] + Math.cos(h) * 2.4, p[1] + Math.sin(h) * 2.4]; return { p: q, m: pose(q[0], ground.height(q[0], q[1]) + 0.19, q[1], h, Math.atan(ground.grade(q[0], q[1], h, 6)), -Math.atan(ground.grade(q[0], q[1], h + Math.PI / 2, 6))).clone() } })
    if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); mid.push(new THREE.LineSegments(g, this.wire)) }
    yield
    const { posts: signalPosts, masts, heads, walks } = plan(signals); yield
    const written1 = this.signs(this.junctions.get(key) ?? [], edges, control, poles), words = written(written1); this.named.set(key, { meshes: words, draw: written1 }); mid.push(...words); yield
    const guards = city.info.id === 'new-york' ? this.guards(tile) : []; yield
    const grown = yield* this.parkTrees.build(tile.parkTrees ?? [], planted), parks = yield* this.parks.build(key, tile); mid.push(...parks.meshes)
    // Last, so that they come with the rest of their tile.
    this.parked.add(key, cars)
    for (const [pool, items] of [[this.grove, planted] as [Pool, Item[]], ...grown, ...parks.items]) this.pools.put(pool, key, items)
    const { poles: wood, ...kinds } = extra, all: Record<string, Item[]> = { ...(kinds as Record<Exclude<Kind, 'poles'>, Item[]>), posts, poles, wood, glow, guards, signalPosts, heads, walks, ...Object.fromEntries(masts.map((m, i) => [`mast${i}`, m])) }
    for (const [k, items] of Object.entries(all)) { if (!items.length) continue; this.held.get(k)?.set(key, items); if (this.kinds[k]) this.pools.put(this.kinds[k], key, items) }
    return { near, mid }
  }
  drop(key: string) { this.parked.drop(key); this.pools.drop(key); this.named.delete(key); for (const h of this.held.values()) h.delete(key) }
  /** Writes the street signs again, each with what `say` makes of the map's name. */
  setNames(say: (name: string) => string) { this.say = say; for (const { meshes, draw } of this.named.values()) rewrite(meshes, draw) }
  /** Grows grass around a place for some milliseconds. True when all of it is there. */
  tend(p: Vec, reach: number, ms: number) { return this.meadow.grow(p, reach, ms) }
  /** Low rails round the feet of some street trees, set square to the street. */
  private guards(tile: PackTile): Item[] {
    const { city } = this, out: Item[] = []
    for (const { p: at } of streetTrees(city, tile.trees)) {
      const p = pavementOf(city).clear(at) ?? at; if (hash(`guard${Math.round(p[0] * 10)}:${Math.round(p[1] * 10)}`) % 100 >= 34) continue
      let best: { d: number; h: number; e: Edge } | null = null; for (const e of city.graph.around(p, 10)) { const n = e.line.nearest(p); if (e.src.kind === 'street' && (!best || n.d < best.d)) best = { d: n.d, h: e.line.place(n.s).heading + (n.side > 0 ? 0 : Math.PI), e } }
      if (!best || best.d - best.e.section.left < 0.62 || best.d - best.e.section.left > 2.2) continue
      const q = footing(city, p); out.push({ p: q.p, m: pose(q.p[0], q.z, q.p[1], best.h).clone() })
    }
    return out
  }
  /** Every sign on a post: stop and yield where the pack has them, street names at corners, one-way arrows on one-way streets, bike lanes and parking where streets have them. Adds the posts they need. */
  private signs(junctions: Junction[], edges: Edge[], control: [Frame, 'stop' | 'yield'][], poles: Item[]): (w: Writer) => void {
    const { city } = this, g = city.graph, blades: { f: Frame; name: string }[] = [], ways: { f: Frame; flip: boolean }[] = [], small: { f: Frame; kind: 'bike' | 'park' }[] = [], western = !city.settings.cycleMarks, style = BLADES[city.info.id] ?? BLADES.other
    const post = (p: Vec, z: number, h: number) => { poles.push({ p, m: pose(p[0], z, p[1], h).clone() }) }
    for (const j of junctions) {
      const street = j.approaches.filter((a) => g.edges[a.edge].src.kind === 'street' && g.edges[a.edge].src.name)
      if (new Set(street.map((a) => g.edges[a.edge].src.name)).size < 2) continue
      const a0 = street[0], e = g.edges[a0.edge], at = e.line.place(a0.dir === 1 ? e.line.length - e.trimB : e.trimA, a0.dir === 1 ? -e.section.right - 0.9 : e.section.left + 0.9).p
      // A name with no sidewalk to stand on is left out. Signals and stop signs never are: riders act on them.
      if (!city.ground.decks.has(e.id) && !pavementOf(city).clear(at)) continue
      const q = footing(city, at, e.id), done = new Set<string>(); post(q.p, q.z, a0.heading)
      for (const a of street) { const name = g.edges[a.edge].src.name; if (done.has(name)) continue; blades.push({ f: moved(facing(q.p, q.z + 2.98 + done.size * 0.25, a.heading + Math.PI / 2), 0, 0), name }); done.add(name) }
      // One-way streets say so at the corners where others meet them.
      if (western) for (const a of street) {
        const o = g.edges[a.edge], fwd = g.carMay(o, 1), back = g.carMay(o, -1); if (fwd === back || o.src.bridge || o.line.length < 25) continue
        const end = a.dir === 1, p = o.line.place(end ? o.line.length - o.trimB - 1.2 : o.trimA + 1.2, (end ? 1 : -1) * ((end ? o.section.left : o.section.right) + 0.75)); if (pavementOf(city).clear(p.p) !== p.p) continue
        const s = footing(city, p.p, o.id), along = p.heading + (fwd ? 0 : Math.PI); post(s.p, s.z, p.heading)
        ways.push({ f: facing(s.p, s.z + 2.55, along - Math.PI / 2), flip: false }, { f: facing(s.p, s.z + 2.55, along + Math.PI / 2), flip: true })
      }
    }
    if (western) for (const e of edges) {
      if (e.src.kind !== 'street' || e.inner || e.src.bridge || e.line.length - e.trimA - e.trimB < 45) continue
      for (const [bike, dir] of [[e.bikeF, 1], [e.bikeB, -1]] as const) if (bike && !['none', 'shared', 'path'].includes(bike.type) && hash(`lane${e.id}:${dir}`) % 100 < 45) {
        const p = e.line.place(dir === 1 ? e.trimA + 9 : e.line.length - e.trimB - 9, dir === 1 ? -e.section.right - 0.55 : e.section.left + 0.55); if (pavementOf(city).clear(p.p) !== p.p) continue
        const s = footing(city, p.p, e.id); post(s.p, s.z, p.heading); small.push({ f: facing(s.p, s.z + 2.4, p.heading + (dir === 1 ? Math.PI : 0)), kind: 'bike' })
      }
      for (const strip of e.section.strips) if (strip.kind === 'park') for (let s = e.trimA + 16 + (hash(`park${e.id}`) % 14); s < e.line.length - e.trimB - 12; s += 38) {
        const left = strip.from + strip.to > 0, p = e.line.place(s, left ? e.section.left + 0.5 : -e.section.right - 0.5); if (pavementOf(city).clear(p.p) !== p.p) continue
        const q = footing(city, p.p, e.id); post(q.p, q.z, p.heading); for (const h of [0, Math.PI]) small.push({ f: facing(q.p, q.z + 2.3, p.heading + h), kind: 'park' })
      }
    }
    return (w) => {
      for (const [f, kind] of control) if (kind === 'stop') { w.shape(f, ring(8, 0.4), 0, '#e9e8e4', { gloss: 0.3 }); w.shape(f, ring(8, 0.375), 0.004, '#b01a1c', { gloss: 0.3 }); w.shape(behind(f), ring(8, 0.4), 0, '#8f9396'); w.text(f, 'STOP', 0, -0.125, 0.25, '#f4f3ef', { face: 'street', width: 0.62, out: 0.008 }) }
        else { w.shape(f, ring(3, 0.5, -Math.PI / 2), 0, '#b01a1c', { gloss: 0.3 }); w.shape(f, ring(3, 0.3, -Math.PI / 2), 0.004, '#efeeea', { gloss: 0.3 }); w.shape(behind(f), ring(3, 0.5, -Math.PI / 2), 0, '#8f9396'); if (western) w.text(f, 'YIELD', 0, 0.02, 0.075, '#b01a1c', { face: 'street', width: 0.28, out: 0.008 }) }
      for (const { f, name } of blades) {
        const said = this.say(name), text = style.mixed && said === name ? shortName(name) : signFor(name, said, city.settings.language), half = Math.min(0.62, Math.max(0.34, text.length * 0.031 + 0.07)), up = 0.115
        for (const q of [f, behind(f)]) { w.panel(q, -half, -up, half, up, 0.012, style.edge, { gloss: 0.25 }); w.panel(q, -half + 0.012, -up + 0.012, half - 0.012, up - 0.012, 0.014, style.board, { gloss: 0.25 }); w.text(q, text, 0, -0.056, 0.115, style.ink, { face: style.face, width: half * 2 - 0.09, out: 0.017 }) }
        w.box(f, -half, up, half, up + 0.012, -0.012, 0.012, '#9a9ea0')
      }
      for (const { f, flip } of ways) { w.panel(f, -0.46, -0.155, 0.46, 0.155, 0.045, '#121314', { gloss: 0.3 }); w.panel(f, -0.36 + (flip ? 0.12 : 0), -0.075, 0.24 + (flip ? 0.12 : 0), 0.075, 0.048, '#efeeea', { gloss: 0.3 }); const s = flip ? -1 : 1, tip = [[0.24, -0.13], [0.43, 0], [0.24, 0.13]] as [number, number][]; w.shape(f, flip ? tip.map(([x, y]): [number, number] => [x * s, -y]) : tip, 0.048, '#efeeea', { gloss: 0.3 }); w.text(f, 'ONE WAY', s * -0.03, -0.045, 0.09, '#121314', { face: 'street', width: 0.5, out: 0.052 }) }
      for (const { f, kind } of small) {
        if (kind === 'bike') { w.panel(f, -0.23, -0.3, 0.23, 0.3, 0.04, '#121314', { gloss: 0.3 }); w.panel(f, -0.215, -0.285, 0.215, 0.285, 0.042, '#efeeea', { gloss: 0.3 }); w.panel(behind(f), -0.23, -0.3, 0.23, 0.3, -0.036, '#9a9ea0'); w.icon(f, 'bike', 0, 0.07, 0.34, '#121314', { out: 0.046 }); w.text(f, 'LANE', 0, -0.235, 0.09, '#121314', { face: 'street', width: 0.36, out: 0.046 }) }
        else { w.panel(f, -0.15, -0.225, 0.15, 0.225, 0.036, '#efeeea', { gloss: 0.3 }); w.text(f, 'P', 0, -0.02, 0.17, '#17703f', { face: 'archivo', out: 0.04 }); w.icon(f, 'arrow', 0.06, -0.12, 0.11, '#17703f', { out: 0.04 }); w.icon(f, 'arrow', -0.06, -0.12, 0.11, '#17703f', { out: 0.04, flip: true }) }
      }
    }
  }
}
/** Corners of an even shape, one flat side down unless turned. */
const ring = (n: number, r: number, turn = Math.PI / n - Math.PI / 2): [number, number][] => Array.from({ length: n }, (_, i) => { const a = turn + (i * 2 * Math.PI) / n; return [r * Math.cos(a), r * Math.sin(a)] })
/** Street-name blades: New York's green ones and San Francisco's white ones, from memory and photos. Baku's plates are dark teal with a thin white line (docs/research/07-baku-photos.md). Saskatoon's are not known: they are drawn as San Francisco's. */
const BLADES: Record<string, { board: string; edge: string; ink: string; face: 'street' | 'dmserif'; mixed?: true }> = { 'new-york': { board: '#0b5b3b', edge: '#0b5b3b', ink: '#f3f4f0', face: 'street', mixed: true }, baku: { board: '#23434c', edge: '#e6e9e8', ink: '#f3f4f0', face: 'dmserif' }, other: { board: '#efeeea', edge: '#1a1b1d', ink: '#17181a', face: 'street' } }
/** A name as New York writes it: in small letters, with East, Street and the like cut short. */
export const shortName = (name: string) => name.replace(/^(East|West|North|South) (?=\S+ )/, (_, d: string) => `${d[0]} `).replace(/ Street$/, ' St').replace(/ Avenue\b/, ' Av').replace(/ Boulevard$/, ' Blvd').replace(/ Place$/, ' Pl').replace(/ Square$/, ' Sq').replace(/ Road$/, ' Rd').replace(/ Parkway$/, ' Pkwy')
/** A street's name as its sign has it: in the capitals of the city's own language, an i with a dot keeping it in Azerbaijani, and with the usual English endings cut short. No language means plain capitals, which never depend on the player's computer. */
export const signText = (name: string, language?: string) => (language ? name.toLocaleUpperCase(language) : name.toUpperCase()).replace(/ STREET$/, ' ST').replace(/ AVENUE/, ' AVE').replace(/ BOULEVARD$/, ' BLVD').replace(/ TERRACE$/, ' TER').replace(/ PLACE$/, ' PL').replace(/ ALLEY$/, ' AL')
/** What stands on the sign for a street when the player reads its name as `said`. Another name than the map's own is the English one, and takes plain capitals. */
export const signFor = (name: string, said: string, language?: string) => signText(said, said === name ? language : undefined)
