// Everything that stands on or moves along the street, drawn as instances.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { hash, rng } from '../geo/random.ts'
import { light } from '../sim/signals.ts'
import type { Traffic, Vehicle } from '../sim/traffic.ts'
import type { City } from '../world/city.ts'
import type { Dir, Edge, Junction } from '../world/graph.ts'
import { type PackTile, tileOf } from '../world/pack.ts'
import type { Parked } from '../world/solid.ts'
import { area, inside } from '../geo/polyline.ts'
import { box, busShape, carShapes, cyclist, merge, rod, treeShapes } from './shapes.ts'

const CARS = ['#f2f2f0', '#e3e4e4', '#34373c', '#43474d', '#8c9196', '#b8bcbf', '#5d6166', '#7a2323', '#27405f', '#3b5a7a', '#38503f', '#c8b88a', '#93351f', '#46494f', '#d9d6cd']
const colour = (t: number) => new THREE.Color(CARS[Math.floor(t * CARS.length) % CARS.length])
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1)
export const pose = (x: number, z: number, y: number, heading: number, pitch = 0, roll = 0, scale = 1) => M.compose(P.set(x, z, -y), Q.setFromEuler(E.set(roll, heading, pitch, 'YZX')), S.setScalar(scale))
const lambert = () => new THREE.MeshLambertNodeMaterial({ vertexColors: true })
const kerbSide = (n: number, w: number) => (n >= 0 ? n + w : n - w)

type Item = { p: Vec; m: THREE.Matrix4; c?: THREE.Color }
/** Instances sorted into squares, so far ones cost nothing. */
function scatter(geometry: THREE.BufferGeometry, material: THREE.Material, items: Item[], cell: number, shadow = true): THREE.InstancedMesh[] {
  const cells = new Map<string, Item[]>()
  for (const i of items) { const k = `${Math.floor(i.p[0] / cell)},${Math.floor(i.p[1] / cell)}`; const l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]) }
  return [...cells.values()].map((list) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length)
    list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); if (it.c) mesh.setColorAt(i, it.c) })
    mesh.computeBoundingSphere(); mesh.castShadow = shadow; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false
    mesh.userData.at = list.reduce((a, i) => [a[0] + i.p[0] / list.length, a[1] + i.p[1] / list.length], [0, 0]); mesh.userData.r = cell * 0.7
    return mesh
  })
}
const near2 = (p: Vec, a: Vec, b: Vec) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t) }
type Box = [number, number, number, number]
const boxOf = (pts: Vec[]): Box => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]
const meet = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
const lift = (city: City, q: { p: Vec }, heading = 0) => pose(q.p[0], city.ground.height(...q.p), q.p[1], heading).clone()

/** What stands on one tile. `near` is drawn close by only, `mid` a little further. */
export interface Block { near: THREE.Mesh[]; mid: THREE.Mesh[] }
/** Makes what stands still, tile by tile. Shapes, paints and the sheet of street names are shared by all tiles. */
export class Still {
  private city: City
  private paint = lambert()
  private cars = carShapes()
  private trees = treeShapes()
  private post = merge([rod([0, 0, 0], [0, 0.95, 0], 0.045, '#f3f1ea'), rod([0, 0.62, 0], [0, 0.72, 0], 0.048, '#c9ccd0')])
  private pole = rod([0, 0, 0], [0, 2.75, 0], 0.035, '#9a9da0')
  private plate = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(-Math.PI / 2).translate(-0.05, 2.5, 0)
  private back = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(Math.PI / 2).translate(-0.04, 2.5, 0)
  private stop: THREE.Material
  private grey = new THREE.MeshLambertNodeMaterial({ color: '#8f9396' })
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
    const map = new THREE.CanvasTexture(face); map.colorSpace = THREE.SRGBColorSpace; this.stop = new THREE.MeshLambertNodeMaterial({ map })
    this.sheet = nameSheet(city, anisotropy)
    for (const g of [...this.cars.flatMap((c) => [c.body, c.rest]), ...this.trees, this.post, this.pole, this.plate, this.back]) g.userData.shared = true
  }
  *build(key: string, tile: PackTile, parked: Parked[]): Generator<void, Block> {
    const { city } = this, { graph, ground } = city, near: THREE.Mesh[] = [], mid: THREE.Mesh[] = [], edges = this.edges.get(key) ?? []
    for (const [k, shape] of this.cars.entries()) {
      const list = parked.filter((c) => c.shape === k).map((c) => ({ p: c.p, m: pose(c.p[0], ground.height(...c.p), c.p[1], c.heading, Math.atan(ground.grade(c.p[0], c.p[1], c.heading, 3))).clone(), c: colour(c.tint) }))
      near.push(...scatter(shape.body, this.paint, list, 128), ...scatter(shape.rest, this.paint, list.map(({ p, m }) => ({ p, m })), 128)); yield
    }
    const trees = [...tile.trees, ...(yield* this.woods(key))]
    for (const [k, shape] of this.trees.entries()) {
      mid.push(...scatter(shape, this.paint, trees.filter((t) => t[3] === k).map((t) => {
        const r = rng(Math.round(t[0] * 100 + t[1])), size = 0.5 + Math.min(1, (t[2] || 5) / 24) * 0.75 + r() * 0.2, c = new THREE.Color().setHSL(0, 0, 0.86 + r() * 0.14)
        return { p: [t[0], t[1]] as Vec, m: pose(t[0], ground.height(t[0], t[1]), t[1], r() * 6.28, 0, 0, size).clone(), c }
      }), 128)); yield
    }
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
    near.push(...scatter(this.post, this.paint, posts, 128, false), ...scatter(this.pole, this.paint, signs, 256, false), ...scatter(this.plate, this.stop, signs, 256, false), ...scatter(this.back, this.grey, signs, 256, false)); yield
    mid.push(...this.names(this.junctions.get(key) ?? [])); yield
    mid.push(...this.kerbs(edges))
    return { near, mid }
  }
  /** Street trees are the city's records. Park trees are SCATTERED: no source here maps them one by one. */
  private *woods(key: string): Generator<void, [number, number, number, number][]> {
    const { size } = this.city.info.tiles, [i, j] = key.split(',').map(Number), here: Box = [i * size, j * size, (i + 1) * size, (j + 1) * size], out: [number, number, number, number][] = []
    const areas = this.areas.filter((a) => meet(a.box, here)), walks = this.walks.filter((l) => meet(l.box, [here[0] - 3, here[1] - 3, here[2] + 3, here[3] + 3])), bare = areas.filter((a) => a.kind !== 'park' && a.kind !== 'wood')
    for (const [n, a] of areas.entries()) {
      if ((a.kind !== 'park' && a.kind !== 'wood') || Math.abs(area(a.ring)) < 900) continue
      const x0 = Math.max(here[0], a.box[0]), y0 = Math.max(here[1], a.box[1]), w = Math.min(here[2], a.box[2]) - x0, h = Math.min(here[3], a.box[3]) - y0, gap = a.kind === 'wood' ? 9 : 17, chance = rng(hash(`${key}:${n}`))
      for (let k = 0; k < (w * h) / (gap * gap); k++) {
        const p: Vec = [x0 + chance() * w, y0 + chance() * h], girth = 10 + chance() * 22, shape = chance() < 0.55 ? 0 : 1
        if (k % 20 === 19) yield
        if (!inside(p, a.ring) || [...this.city.graph.around(p, 6)].some((e) => e.line.nearest(p).d < e.section.left + 3)) continue
        // An island is a wood inside a lake: only what is smaller than this area can keep trees off it.
        if (walks.some((l) => l.pts.some((q, i) => i > 0 && near2(p, l.pts[i - 1], q) < 2)) || bare.some((o) => areas.indexOf(o) > n && inside(p, o.ring))) continue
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
    return [new THREE.Mesh(geo, this.sheet.material), new THREE.Mesh(merge(poles), this.paint)]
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
  return { at: new Map(all.map((n, i) => [n, i])), material: new THREE.MeshLambertNodeMaterial({ map }) }
}

/** Traffic lights: a pole each side of the road at every signalled approach. Red is always at the top. */
export class Signals {
  private tiles = new Map<string, { lamps: THREE.InstancedMesh; heads: { junction: Junction; group: number; first: number; shown: string }[] }>()
  private pole = merge([rod([0, 0, 0], [0, 3.1, 0], 0.06, '#6f7376'), box(0.24, 0.98, 0.34, 0, 3.45, 0, '#24272a'), box(0.02, 1.1, 0.46, 0.02, 3.45, 0, '#1b1d1f')])
  private bulb = new THREE.SphereGeometry(0.115, 10, 6)
  private paint = lambert()
  private glow = new THREE.MeshBasicNodeMaterial()
  private city: City
  private at = new Map<string, Junction[]>()
  constructor(city: City) {
    this.city = city; this.pole.userData.shared = this.bulb.userData.shared = true
    for (const j of city.graph.junctions) if (j.signal) { const k = tileOf(j.p, city.info.tiles.size); this.at.set(k, [...(this.at.get(k) ?? []), j]) }
  }
  /** The lights of one tile. */
  build(key: string): THREE.Mesh[] {
    const poles: Item[] = [], bulbs: THREE.Matrix4[] = [], g = this.city.graph, heads: { junction: Junction; group: number; first: number; shown: string }[] = []
    for (const j of this.at.get(key) ?? []) for (const a of j.approaches) {
      const e = g.edges[a.edge]
      if (!g.carMay(e, a.dir) && !g.bikeMay(e, a.dir)) continue
      for (const side of e.src.kind === 'path' ? [1] : [1, -1]) {
        const q = e.line.place(a.dir === 1 ? e.line.length - e.trimB + 0.2 : e.trimA - 0.2, a.dir * -side * (e.section.left + 0.7)), z = this.city.ground.height(...q.p)
        poles.push({ p: q.p, m: pose(q.p[0], z, q.p[1], a.heading).clone() })
        heads.push({ junction: j, group: a.group, first: bulbs.length, shown: '' })
        for (let k = 0; k < 3; k++) { const back = 0.17; bulbs.push(pose(q.p[0] - Math.cos(a.heading) * back, z + 3.75 - k * 0.3, q.p[1] - Math.sin(a.heading) * back, a.heading).clone()) }
      }
    }
    if (!heads.length) return []
    const lamps = new THREE.InstancedMesh(this.bulb, this.glow, bulbs.length)
    bulbs.forEach((m, i) => { lamps.setMatrixAt(i, m); lamps.setColorAt(i, new THREE.Color('#222')) }); lamps.computeBoundingSphere()
    this.tiles.set(key, { lamps, heads })
    return [...scatter(this.pole, this.paint, poles, 256, false), lamps]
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

/** Moving vehicles, their brake lights and indicators. */
export class Movers {
  readonly group = new THREE.Group()
  private sets: { mesh: THREE.InstancedMesh; rest?: THREE.InstancedMesh; of: (v: Vehicle) => boolean }[]
  private lights: THREE.InstancedMesh
  private city: City
  private max: number
  constructor(city: City, max = 220) {
    this.city = city; this.max = max
    const paint = lambert(), cars = carShapes(), one = (g: THREE.BufferGeometry) => { const mesh = new THREE.InstancedMesh(g, paint, max); mesh.castShadow = true; mesh.frustumCulled = false; mesh.count = 0; this.group.add(mesh); return mesh }
    const make = (g: THREE.BufferGeometry | (typeof cars)[number], of: (v: Vehicle) => boolean) => {
      const mesh = one('body' in g ? g.body : g); mesh.setColorAt(0, C.set('#fff'))
      return { mesh, rest: 'body' in g ? one(g.rest) : undefined, of }
    }
    this.sets = [make(cars[0], (v) => v.kind === 'car' && v.tint * 10 % 1 < 0.5), make(cars[1], (v) => v.kind === 'car' && v.tint * 10 % 1 >= 0.5), make(cars[2], (v) => v.kind === 'van'), make(busShape(), (v) => v.kind === 'bus'),
      make(cyclist('#c8553d', '#2f6f8f'), (v) => v.kind === 'bike' && v.tint < 0.5), make(cyclist('#e0b84c', '#7a2f3a'), (v) => v.kind === 'bike' && v.tint >= 0.5)]
    this.lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.15, 0.3), new THREE.MeshBasicNodeMaterial(), max * 4)
    this.lights.setColorAt(0, C.set('#f00')); this.lights.frustumCulled = false; this.group.add(this.lights)
  }
  update(traffic: Traffic, alpha: number) {
    const g = this.city.ground, blinkOn = traffic.time % 0.8 < 0.45
    let l = 0
    for (const s of this.sets) s.mesh.count = 0
    for (const v of traffic.vehicles) {
      const set = this.sets.find((s) => s.of(v))!, i = set.mesh.count
      if (i >= this.max) continue
      set.mesh.count++
      const x = v.was[0] + (v.p[0] - v.was[0]) * alpha, y = v.was[1] + (v.p[1] - v.was[1]) * alpha
      let dh = v.heading - v.wasHeading; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI
      const h = v.wasHeading + dh * alpha, z = g.height(x, y), pitch = Math.atan(g.grade(x, y, h, Math.max(2, v.len * 0.6)))
      set.mesh.setMatrixAt(i, pose(x, z, y, h, pitch)); set.rest?.setMatrixAt(i, M)
      set.mesh.setColorAt(i, v.kind === 'bike' || v.kind === 'bus' ? C.set('#ffffff') : colour(v.tint * 7.3 % 1))
      if (v.kind === 'bike') continue
      const lamp = (fore: number, side: number, up: number, c: string) => {
        if (l >= this.max * 4) return
        const cp = Math.cos(pitch), sp = Math.sin(pitch)
        this.lights.setMatrixAt(l, pose(x + Math.cos(h) * fore * cp - Math.sin(h) * side, z + up + fore * sp, y + Math.sin(h) * fore * cp + Math.cos(h) * side, h, pitch)); this.lights.setColorAt(l++, C.set(c))
      }
      const up = v.kind === 'car' ? 0.82 : 1, w = v.width / 2 - 0.2, e = v.len / 2 + 0.06
      if (v.braking) { lamp(-e, w, up, '#ff2a1a'); lamp(-e, -w, up, '#ff2a1a') }
      if (v.blink && blinkOn) { lamp(-e, v.blink * (w + 0.02), up - 0.17, '#ffa21a'); lamp(e, v.blink * (w + 0.02), up - 0.1, '#ffa21a') }
    }
    this.lights.count = l
    for (const { mesh, rest } of this.sets) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; if (rest) { rest.count = mesh.count; rest.instanceMatrix.needsUpdate = true } }
    this.lights.instanceMatrix.needsUpdate = true; this.lights.instanceColor!.needsUpdate = true
  }
}
