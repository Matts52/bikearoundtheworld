// Everything that stands on or moves along the street, drawn as instances.
import * as THREE from 'three/webgpu'
import { smoothstep, uv } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { area, inside } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import { light } from '../sim/signals.ts'
import type { City } from '../world/city.ts'
import type { Dir } from '../world/graph.ts'
import type { Solid } from '../world/solid.ts'
import { air, modelMaterial } from './air.ts'
import { furniture } from './furniture.ts'
import { ParkedCars } from './movers.ts'
import { pose } from './place.ts'
import { type Item, type Part, Pool, Pools } from './pool.ts'
import { bench, bin, box, hydrant, lampPost, merge, rod, treeShapes, utilityPole } from './shapes.ts'

const kerbSide = (n: number, w: number) => (n >= 0 ? n + w : n - w)

export function stillThings(city: City, solid: Solid, anisotropy: number): { group: THREE.Group; pools: Pools; parked: ParkedCars } {
  const group = new THREE.Group(), pools = new Pools(), ground = city.ground, graph = city.graph, paint = modelMaterial(), parked = new ParkedCars(solid.parked, ground), thin = modelMaterial({ least: 0.12 }), leafy = modelMaterial({ leaves: true }), farLeafy = modelMaterial({ leaves: true, far: true })
  const pool = (items: Item[], fine: Part[], o: ConstructorParameters<typeof Pool>[3]) => { if (items.length) pools.add(new Pool(group, items, fine, o)) }
  // Street trees are the city's records. Park trees are SCATTERED: no source here maps them one by one.
  const trees: [number, number, number, number][] = city.data.trees.slice(), chance = rng(5)
  if (!city.settings.allTrees) for (const a of city.streets.areas) {
    if (a.kind !== 'park' && a.kind !== 'wood') continue
    const xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
    if (Math.abs(area(a.ring)) < 900) continue
    const gap = a.kind === 'wood' ? 9 : 17
    for (let i = 0; i < (w * h) / (gap * gap); i++) {
      const p: Vec = [x0 + chance() * w, y0 + chance() * h], size = 10 + chance() * 22, shape = chance() < 0.55 ? 0 : 1
      if (!inside(p, a.ring) || [...graph.around(p, 6)].some((e) => e.line.nearest(p).d < e.section.left + 3)) continue
      if (city.streets.walks.some((l) => l.some((q, i) => i > 0 && near2(p, l[i - 1], q) < 2)) || city.streets.areas.some((o) => (o.kind === 'pitch' || o.kind === 'playground') && inside(p, o.ring))) continue
      trees.push([p[0], p[1], size, shape])
    }
  }
  const kinds = treeShapes(), planted = kinds.map((k) => k.map((): Item[] => []))
  for (const t of trees) {
    const r = rng(Math.round(t[0] * 100 + t[1])), size = 0.5 + Math.min(1, (t[2] || 5) / 24) * 0.75 + r() * 0.2, set = planted[t[3]] ?? planted[0], turn = r() * 6.28, c = new THREE.Color().setHSL(0.09 + r() * 0.12, 0.25, 0.84 + r() * 0.1)
    set[Math.floor(r() * set.length)].push({ p: [t[0], t[1]], m: pose(t[0], ground.height(t[0], t[1]), t[1], turn, 0, 0, size).clone(), c })
  }
  kinds.forEach((set, k) => set.forEach((s, i) => pool(planted[k][i], [{ geometry: s.fine, material: leafy, tinted: true }], { reach: 640, farShadow: false, far: [{ geometry: s.far, material: farLeafy, tinted: true }] })))
  // Posts beside separated bikeways, stop signs, street names, kerbs.
  const at = (e: { id: number }, p: Vec) => ground.on(e.id, p) // on a bridge, its height
  const post = merge([rod([0, 0, 0], [0, 0.95, 0], 0.045, '#f3f1ea'), rod([0, 0.62, 0], [0, 0.72, 0], 0.048, '#c9ccd0')]), posts: Item[] = [], poles: typeof posts = [], signs: typeof posts = [], yields: typeof posts = []
  for (const e of graph.edges) {
    if (e.inner) continue
    for (const s of e.section.strips) if (s.guard === 'posts') for (let way = (e.section.strips.find((b) => b.kind === 'bike' && (Math.abs(b.to - s.from) < 0.05 || Math.abs(b.from - s.to) < 0.05))?.dir || 1) as Dir, d = e.trimA + graph.mixing(e, -1, way); d < e.line.length - e.trimB - graph.mixing(e, 1, way); d += 4) { const q = e.line.place(d, (s.from + s.to) / 2); posts.push({ p: q.p, m: pose(q.p[0], at(e, q.p), q.p[1], 0).clone() }) }
    for (const dir of [1, -1] as Dir[]) if (['stop', 'yield'].includes(graph.approachOf(e.id, dir)?.control ?? '')) {
      const q = e.line.place(dir === 1 ? e.line.length - e.trimB - 3 : e.trimA + 3, dir === 1 ? -e.section.right - 0.7 : e.section.left + 0.7), h = q.heading + (dir === 1 ? 0 : Math.PI), m = pose(q.p[0], at(e, q.p), q.p[1], h).clone()
      poles.push({ p: q.p, m }); (graph.approachOf(e.id, dir)!.control === 'stop' ? signs : yields).push({ p: q.p, m })
    }
  }
  const face = document.createElement('canvas'); face.width = face.height = 128
  const f = face.getContext('2d')!; f.fillStyle = '#ffffff'; f.fillRect(0, 0, 128, 128); f.fillStyle = '#c0271d'; f.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; f.lineTo(64 + 63 * Math.cos(a), 64 + 63 * Math.sin(a)) } f.fill(); f.fillStyle = '#fff'; f.font = '700 40px sans-serif'; f.textAlign = 'center'; f.fillText('STOP', 64, 78)
  const plate = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(-Math.PI / 2).translate(-0.05, 2.5, 0), faceMap = new THREE.CanvasTexture(face); faceMap.colorSpace = THREE.SRGBColorSpace
  const still = { reach: 280, shadow: false }
  pool(posts, [{ geometry: post, material: paint }], still)
  pool(poles, [{ geometry: rod([0, 0, 0], [0, 2.75, 0], 0.035, '#9a9da0'), material: thin }], still)
  pool(signs, [{ geometry: plate, material: new THREE.MeshLambertNodeMaterial({ map: faceMap, emissiveMap: faceMap, emissive: '#ffffff', emissiveIntensity: 0.12 }) }, { geometry: new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(Math.PI / 2).translate(-0.04, 2.5, 0), material: new THREE.MeshLambertNodeMaterial({ color: '#8f9396' }) }], still)
  if (yields.length) { // white with a red edge, point down
    const down = (r: number, x: number) => new THREE.CircleGeometry(r, 3, -Math.PI / 2).rotateY(-Math.PI / 2).translate(x, 2.45, 0), flat = (color: string) => new THREE.MeshLambertNodeMaterial({ color, emissive: color, emissiveIntensity: 0.12, side: THREE.DoubleSide })
    pool(yields, [{ geometry: down(0.5, -0.04), material: flat('#c0271d') }, { geometry: down(0.3, -0.055), material: flat('#ffffff') }], still)
  }
  // Street furniture, invented.
  const extra = furniture(city, (p, z, h) => pose(p[0], z, p[1], h))
  pool(extra.lamps, [{ geometry: lampPost(), material: thin }], { reach: 420, shadow: true })
  pool(extra.poles, [{ geometry: utilityPole(), material: thin }], { reach: 420, shadow: true })
  pool(extra.bins, [{ geometry: bin(), material: thin }], { reach: 160 }); pool(extra.benches, [{ geometry: bench(), material: thin }], { reach: 160 }); pool(extra.hydrants, [{ geometry: hydrant(), material: thin }], { reach: 120 })
  const shine = new THREE.MeshBasicNodeMaterial({ color: '#ffcf8a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })
  shine.opacityNode = smoothstep(0.5, 0, uv().sub(0.5).length()).mul(air.night).mul(0.34)
  // Light on the street under each lamp, laid along the slope.
  const glow = extra.lamps.map(({ p, m }): Item => { const h = new THREE.Euler().setFromRotationMatrix(m, 'YZX').y, q: Vec = [p[0] + Math.cos(h) * 1.9, p[1] + Math.sin(h) * 1.9]; return { p: q, m: pose(q[0], ground.height(q[0], q[1]) + 0.07, q[1], h, Math.atan(ground.grade(q[0], q[1], h, 6)), -Math.atan(ground.grade(q[0], q[1], h + Math.PI / 2, 6))).clone() } })
  pool(glow, [{ geometry: new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), material: shine }], { reach: 200, shadow: false })
  const wires = new THREE.BufferGeometry(); wires.setAttribute('position', new THREE.Float32BufferAttribute(extra.wires, 3))
  group.add(new THREE.LineSegments(wires, new THREE.LineBasicNodeMaterial({ color: '#3a3f44', transparent: true, opacity: 0.55 })), names(city, anisotropy), kerbs(city), parked.group)
  return { group, pools, parked }
}
const near2 = (p: Vec, a: Vec, b: Vec) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t) }

/** White street-name blades at junctions, as in San Francisco. Other cities have others; theirs are not drawn yet. */
function names(city: City, anisotropy: number): THREE.Object3D {
  const g = city.graph, all = [...new Set(g.edges.map((e) => e.src.name).filter(Boolean))].sort(), cols = 8, rows = 64, W = 2048, H = 2048, c = document.createElement('canvas')
  c.width = W; c.height = H
  const x = c.getContext('2d')!; x.fillStyle = '#f6f5f0'; x.fillRect(0, 0, W, H); x.fillStyle = '#17181a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 21px sans-serif'
  const short = (n: string) => n.toUpperCase().replace(/ STREET$/, ' ST').replace(/ AVENUE/, ' AVE').replace(/ BOULEVARD$/, ' BLVD').replace(/ TERRACE$/, ' TER').replace(/ PLACE$/, ' PL').replace(/ ALLEY$/, ' AL')
  all.slice(0, cols * rows).forEach((n, i) => x.fillText(short(n), (i % cols) * 256 + 128, Math.floor(i / cols) * 32 + 17, 246))
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], poles: THREE.BufferGeometry[] = []
  for (const j of g.junctions) {
    const street = j.approaches.filter((a) => g.edges[a.edge].src.kind === 'street' && g.edges[a.edge].src.name)
    if (new Set(street.map((a) => g.edges[a.edge].src.name)).size < 2) continue
    const a0 = street[0], e = g.edges[a0.edge], q = e.line.place(a0.dir === 1 ? e.line.length - e.trimB : e.trimA, a0.dir === 1 ? -e.section.right - 0.9 : e.section.left + 0.9), z = city.ground.on(e.id, q.p), done = new Set<string>()
    poles.push(rod([q.p[0], z, -q.p[1]], [q.p[0], z + 3.7, -q.p[1]], 0.04, '#8f9396', 5))
    for (const a of street) {
      const name = g.edges[a.edge].src.name, i = all.indexOf(name)
      if (done.has(name) || i >= cols * rows) continue
      const lift = z + 3.15 + done.size * 0.27, u0 = (i % cols) / cols, v1 = 1 - Math.floor(i / cols) / rows, dx = Math.cos(a.heading) * 0.75, dy = Math.sin(a.heading) * 0.75
      done.add(name)
      for (const f of [1, -1]) { // both faces read the right way round
        const nx = dy * f, ny = -dx * f, P4 = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, t]) => [q.p[0] + dx * s * f + nx * 0.02, lift + t * 0.24, -(q.p[1] + dy * s * f + ny * 0.02), u0 + (s + 1) / 2 / cols, v1 - (1 - t) / rows])
        for (const k of [0, 1, 2, 0, 2, 3]) { const p = P4[k]; pos.push(p[0], p[1], p[2]); uv.push(p[3], p[4]); nor.push(nx, 0.3, -ny) }
      }
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy
  const out = new THREE.Group(); out.add(new THREE.Mesh(geo, new THREE.MeshLambertNodeMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.12 })), new THREE.Mesh(merge(poles), modelMaterial({ least: 0.12 })))
  return out
}
/** Raised kerb stones along every block; they stop at the corners, where the ramps are. */
function kerbs(city: City): THREE.Object3D {
  const out = new THREE.Group(), chunks = new Map<string, { pos: number[]; nor: number[]; ids: number[] }>()
  for (const e of city.graph.edges) {
    if (e.src.kind !== 'street' || e.inner || e.src.cls === 'service' || e.line.length - e.trimA - e.trimB < 6) continue
    const mid = e.line.place(e.line.length / 2).p, key = `${Math.floor(mid[0] / 250)},${Math.floor(mid[1] / 250)}`, c = chunks.get(key) ?? { pos: [], nor: [], ids: [] }
    chunks.set(key, c)
    for (const side of [e.section.left, -e.section.right]) {
      const s0 = e.trimA + 1, s1 = e.line.length - e.trimB - 1, rows = [[0, -0.02], [0, 0.13], [0.16, 0.13], [0.7, 0.01]].map(([o, h]) => ({ pts: e.line.offset(kerbSide(side, o), s0, s1, 5), h })), start = c.pos.length / 3, n = rows[0].pts.length
      rows.forEach(({ pts, h }, r) => pts.forEach((p) => { c.pos.push(p[0], city.ground.on(e.id, p) + h, -p[1]); c.nor.push(0, r === 0 ? 0.35 : 1, 0) }))
      for (let r = 0; r < 3; r++) for (let i = 0; i < n - 1; i++) { const a = start + r * n + i, b = a + 1, d = a + n, f = d + 1; c.ids.push(...(side > 0 ? [a, b, f, a, f, d] : [a, f, b, a, d, f])) }
    }
  }
  const material = new THREE.MeshLambertNodeMaterial({ color: '#c6c1b6', side: THREE.DoubleSide })
  for (const c of chunks.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3)); g.setIndex(c.ids); g.computeBoundingSphere()
    const m = new THREE.Mesh(g, material); m.receiveShadow = true; out.add(m)
  }
  return out
}

/** Traffic lights: a pole each side of the road at every signalled approach. Red is always at the top. */
export class Signals {
  readonly group = new THREE.Group()
  private lamps: THREE.InstancedMesh
  private heads: { junction: number; group: number; first: number; shown: string }[] = []
  private city: City
  constructor(city: City) {
    this.city = city
    const poles: Item[] = [], bulbs: THREE.Matrix4[] = [], g = city.graph
    for (const j of g.junctions) if (j.signal) for (const a of j.approaches) {
      const e = g.edges[a.edge]
      if (!g.carMay(e, a.dir) && !g.bikeMay(e, a.dir)) continue
      for (const side of e.src.kind === 'path' ? [1] : [1, -1]) {
        const q = e.line.place(a.dir === 1 ? e.line.length - e.trimB + 0.2 : e.trimA - 0.2, a.dir * -side * (e.section.left + 0.7)), z = city.ground.on(e.id, q.p)
        poles.push({ p: q.p, m: pose(q.p[0], z, q.p[1], a.heading).clone() })
        this.heads.push({ junction: j.id, group: a.group, first: bulbs.length, shown: '' })
        for (let k = 0; k < 3; k++) { const back = 0.17; bulbs.push(pose(q.p[0] - Math.cos(a.heading) * back, z + 3.75 - k * 0.3, q.p[1] - Math.sin(a.heading) * back, a.heading).clone()) }
      }
    }
    const hood = (y: number) => [box(0.17, 0.02, 0.25, -0.2, y + 0.135, 0, '#1b1d1f'), box(0.13, 0.16, 0.02, -0.18, y + 0.05, 0.125, '#1b1d1f'), box(0.13, 0.16, 0.02, -0.18, y + 0.05, -0.125, '#1b1d1f')]
    const stand = new THREE.InstancedMesh(merge([rod([0, 0, 0], [0, 0.35, 0], 0.13, '#5f666a', 8, 0.09), rod([0, 0, 0], [0, 3.1, 0], 0.06, '#6f7376', 8), box(0.24, 0.98, 0.34, 0, 3.45, 0, '#24272a'), box(0.02, 1.14, 0.5, 0.02, 3.45, 0, '#1b1d1f'), ...[3.75, 3.45, 3.15].flatMap(hood)]), modelMaterial({ least: 0.3 }), Math.max(1, poles.length))
    poles.forEach((p, i) => stand.setMatrixAt(i, p.m)); stand.frustumCulled = false; this.group.add(stand)
    // Lamps shine through fog: a rider must be able to see a light as far off as on a clear day.
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 10, 6), new THREE.MeshBasicNodeMaterial({ fog: false }), Math.max(1, bulbs.length))
    bulbs.forEach((m, i) => { this.lamps.setMatrixAt(i, m); this.lamps.setColorAt(i, new THREE.Color('#222')) })
    this.lamps.frustumCulled = false
    this.group.add(this.lamps)
  }
  update(t: number) {
    let changed = false
    for (const h of this.heads) {
      const l = light(this.city.graph.junctions[h.junction], h.group, t).light
      if (l === h.shown) continue
      h.shown = l; changed = true
      ;(['red', 'yellow', 'green'] as const).forEach((c, k) => this.lamps.setColorAt(h.first + k, C.set(c === l ? { red: '#ff3b2a', yellow: '#ffc21f', green: '#2ee58a' }[c] : { red: '#3a1512', yellow: '#3a2c10', green: '#10301f' }[c])))
    }
    if (changed) this.lamps.instanceColor!.needsUpdate = true
  }
}
const C = new THREE.Color()
