// Everything that stands on or moves along the street, drawn as instances.
import * as THREE from 'three/webgpu'
import { attribute } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import { light } from '../sim/signals.ts'
import type { Person } from '../sim/people.ts'
import type { Traffic, Vehicle } from '../sim/traffic.ts'
import type { City } from '../world/city.ts'
import type { Dir } from '../world/graph.ts'
import type { Solid } from '../world/solid.ts'
import { area, inside } from '../geo/polyline.ts'
import { box, busShape, carShapes, cyclist, HIP, merge, rod, SHOULDER, treeShapes, walker } from './shapes.ts'

const CARS = ['#f2f2f0', '#e3e4e4', '#34373c', '#43474d', '#8c9196', '#b8bcbf', '#5d6166', '#7a2323', '#27405f', '#3b5a7a', '#38503f', '#c8b88a', '#93351f', '#46494f', '#d9d6cd']
const colour = (t: number) => new THREE.Color(CARS[Math.floor(t * CARS.length) % CARS.length])
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1)
export const pose = (x: number, z: number, y: number, heading: number, pitch = 0, roll = 0, scale = 1) => M.compose(P.set(x, z, -y), Q.setFromEuler(E.set(roll, heading, pitch, 'YZX')), S.setScalar(scale))
const lambert = () => new THREE.MeshLambertNodeMaterial({ vertexColors: true })
/** Paint for things that come and go: each instance has its own `fade`, drawn as a fine scatter of holes, so nothing needs sorting. */
const fading = () => { const m = lambert(); m.opacityNode = attribute('fade', 'float'); m.alphaHash = true; return m }
const fades = (g: THREE.BufferGeometry, max: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('fade', a); return a }
const kerbSide = (n: number, w: number) => (n >= 0 ? n + w : n - w)

/** Instances sorted into squares, so far ones cost nothing. */
function scatter(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, items: { p: Vec; m: THREE.Matrix4; c?: THREE.Color }[], cell: number, shadow = true) {
  const cells = new Map<string, typeof items>()
  for (const i of items) { const k = `${Math.floor(i.p[0] / cell)},${Math.floor(i.p[1] / cell)}`; const l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]) }
  for (const list of cells.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length)
    list.forEach((it, i) => { mesh.setMatrixAt(i, it.m); if (it.c) mesh.setColorAt(i, it.c) })
    mesh.computeBoundingSphere(); mesh.castShadow = shadow; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false
    mesh.userData.at = list.reduce((a, i) => [a[0] + i.p[0] / list.length, a[1] + i.p[1] / list.length], [0, 0]); mesh.userData.r = cell * 0.7
    group.add(mesh)
  }
}

export function stillThings(city: City, solid: Solid, anisotropy: number): { group: THREE.Group; cull: (p: Vec) => void } {
  const group = new THREE.Group(), near = new THREE.Group(), mid = new THREE.Group(), ground = city.ground, graph = city.graph
  group.add(near, mid)
  // Parked cars.
  const cars = carShapes(), paint = lambert()
  cars.forEach((shape, k) => {
    const list = solid.parked.filter((c) => c.shape === k).map((c) => ({ p: c.p, m: pose(c.p[0], ground.height(...c.p), c.p[1], c.heading, Math.atan(ground.grade(c.p[0], c.p[1], c.heading, 3))).clone(), c: colour(c.tint) }))
    scatter(near, shape.body, paint, list, 130); scatter(near, shape.rest, paint, list.map(({ p, m }) => ({ p, m })), 130)
  })
  // Street trees are the city's records. Park trees are SCATTERED: no source here maps them one by one.
  const trees: [number, number, number, number][] = city.data.trees.slice(), chance = rng(5)
  for (const a of city.streets.areas) {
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
  treeShapes().forEach((shape, k) => scatter(mid, shape, paint, trees.filter((t) => t[3] === k).map((t) => {
    const r = rng(Math.round(t[0] * 100 + t[1])), size = 0.5 + Math.min(1, (t[2] || 5) / 24) * 0.75 + r() * 0.2, c = new THREE.Color().setHSL(0, 0, 0.86 + r() * 0.14)
    return { p: [t[0], t[1]] as Vec, m: pose(t[0], ground.height(t[0], t[1]), t[1], r() * 6.28, 0, 0, size).clone(), c }
  }), 130))
  // Posts beside separated bikeways, stop signs, street names, kerbs.
  const post = merge([rod([0, 0, 0], [0, 0.95, 0], 0.045, '#f3f1ea'), rod([0, 0.62, 0], [0, 0.72, 0], 0.048, '#c9ccd0')]), posts: { p: Vec; m: THREE.Matrix4 }[] = [], poles: typeof posts = [], signs: typeof posts = []
  for (const e of graph.edges) {
    if (e.inner) continue
    for (const s of e.section.strips) if (s.guard === 'posts') for (let way = (e.section.strips.find((b) => b.kind === 'bike' && (Math.abs(b.to - s.from) < 0.05 || Math.abs(b.from - s.to) < 0.05))?.dir || 1) as Dir, d = e.trimA + graph.mixing(e, -1, way); d < e.line.length - e.trimB - graph.mixing(e, 1, way); d += 4) { const q = e.line.place(d, (s.from + s.to) / 2); posts.push({ p: q.p, m: pose(q.p[0], ground.height(...q.p), q.p[1], 0).clone() }) }
    for (const dir of [1, -1] as Dir[]) if (graph.approachOf(e.id, dir)?.control === 'stop') {
      const q = e.line.place(dir === 1 ? e.line.length - e.trimB - 3 : e.trimA + 3, dir === 1 ? -e.section.right - 0.7 : e.section.left + 0.7), h = q.heading + (dir === 1 ? 0 : Math.PI), m = pose(q.p[0], ground.height(...q.p), q.p[1], h).clone()
      poles.push({ p: q.p, m }); signs.push({ p: q.p, m })
    }
  }
  scatter(near, post, paint, posts, 110, false)
  scatter(near, rod([0, 0, 0], [0, 2.75, 0], 0.035, '#9a9da0'), paint, poles, 220, false)
  const face = document.createElement('canvas'); face.width = face.height = 128
  const f = face.getContext('2d')!; f.fillStyle = '#ffffff'; f.fillRect(0, 0, 128, 128); f.fillStyle = '#c0271d'; f.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; f.lineTo(64 + 63 * Math.cos(a), 64 + 63 * Math.sin(a)) } f.fill(); f.fillStyle = '#fff'; f.font = '700 40px sans-serif'; f.textAlign = 'center'; f.fillText('STOP', 64, 78)
  const plate = new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(-Math.PI / 2).translate(-0.05, 2.5, 0), faceMap = new THREE.CanvasTexture(face); faceMap.colorSpace = THREE.SRGBColorSpace
  scatter(near, plate, new THREE.MeshLambertNodeMaterial({ map: faceMap }), signs, 220, false)
  scatter(near, new THREE.CircleGeometry(0.4, 8, Math.PI / 8).rotateY(Math.PI / 2).translate(-0.04, 2.5, 0), new THREE.MeshLambertNodeMaterial({ color: '#8f9396' }), signs, 220, false)
  mid.add(names(city, anisotropy)); mid.add(kerbs(city))
  return { group, cull: (p) => { for (const [g, reach] of [[near, 260], [mid, 620]] as const) for (const m of g.children) if (m.userData.at) m.visible = dist(m.userData.at, p) < reach + m.userData.r } }
}
const near2 = (p: Vec, a: Vec, b: Vec) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t) }

/** White street-name blades at junctions, as in San Francisco. */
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
    const a0 = street[0], e = g.edges[a0.edge], q = e.line.place(a0.dir === 1 ? e.line.length - e.trimB : e.trimA, a0.dir === 1 ? -e.section.right - 0.9 : e.section.left + 0.9), z = city.ground.height(...q.p), done = new Set<string>()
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
  const out = new THREE.Group(); out.add(new THREE.Mesh(geo, new THREE.MeshLambertNodeMaterial({ map })), new THREE.Mesh(merge(poles), lambert()))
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
      rows.forEach(({ pts, h }, r) => pts.forEach((p) => { c.pos.push(p[0], city.ground.height(p[0], p[1]) + h, -p[1]); c.nor.push(0, r === 0 ? 0.35 : 1, 0) }))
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
    const poles: { p: Vec; m: THREE.Matrix4 }[] = [], bulbs: THREE.Matrix4[] = [], g = city.graph
    for (const j of g.junctions) if (j.signal) for (const a of j.approaches) {
      const e = g.edges[a.edge]
      if (!g.carMay(e, a.dir) && !g.bikeMay(e, a.dir)) continue
      for (const side of e.src.kind === 'path' ? [1] : [1, -1]) {
        const q = e.line.place(a.dir === 1 ? e.line.length - e.trimB + 0.2 : e.trimA - 0.2, a.dir * -side * (e.section.left + 0.7)), z = city.ground.height(...q.p)
        poles.push({ p: q.p, m: pose(q.p[0], z, q.p[1], a.heading).clone() })
        this.heads.push({ junction: j.id, group: a.group, first: bulbs.length, shown: '' })
        for (let k = 0; k < 3; k++) { const back = 0.17; bulbs.push(pose(q.p[0] - Math.cos(a.heading) * back, z + 3.75 - k * 0.3, q.p[1] - Math.sin(a.heading) * back, a.heading).clone()) }
      }
    }
    scatter(this.group, merge([rod([0, 0, 0], [0, 3.1, 0], 0.06, '#6f7376'), box(0.24, 0.98, 0.34, 0, 3.45, 0, '#24272a'), box(0.02, 1.1, 0.46, 0.02, 3.45, 0, '#1b1d1f')]), lambert(), poles, 200, false)
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 10, 6), new THREE.MeshBasicNodeMaterial(), Math.max(1, bulbs.length))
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

/** Moving vehicles, their brake lights and indicators. */
export class Movers {
  readonly group = new THREE.Group()
  private sets: { mesh: THREE.InstancedMesh; rest?: THREE.InstancedMesh; of: (v: Vehicle) => boolean }[]
  private lights: THREE.InstancedMesh
  private city: City
  private max: number
  constructor(city: City, max = 220) {
    this.city = city; this.max = max
    const paint = fading(), cars = carShapes(), one = (g: THREE.BufferGeometry) => { fades(g, max); const mesh = new THREE.InstancedMesh(g, paint, max); mesh.castShadow = true; mesh.frustumCulled = false; mesh.count = 0; this.group.add(mesh); return mesh }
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
      for (const m of [set.mesh, set.rest]) (m?.geometry.attributes.fade as THREE.InstancedBufferAttribute | undefined)?.setX(i, v.fade)
      set.mesh.setColorAt(i, v.kind === 'bike' || v.kind === 'bus' ? C.set('#ffffff') : colour(v.tint * 7.3 % 1))
      if (v.kind === 'bike' || v.fade < 0.5) continue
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
    for (const { mesh, rest } of this.sets) for (const m of [mesh, rest]) if (m) m.geometry.attributes.fade.needsUpdate = true
    for (const { mesh, rest } of this.sets) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; if (rest) { rest.count = mesh.count; rest.instanceMatrix.needsUpdate = true } }
    this.lights.instanceMatrix.needsUpdate = true; this.lights.instanceColor!.needsUpdate = true
  }
}

const SKIN = ['#f0cdb0', '#dfae86', '#c68e63', '#9c6a45', '#70482f', '#4d3123'], HAIR = ['#1f1a18', '#3a2a20', '#6b4a2f', '#a98352', '#8d8a86', '#c9c5bd'], SHIRTS = ['#b8443a', '#2f5d8a', '#e0dcd0', '#33373d', '#6f8f5a', '#d09a3c', '#7b5a86', '#4b7f86', '#8c8f94', '#c9786a'], TROUSERS = ['#2b3442', '#4a5568', '#6b6152', '#22252a', '#8a8273']
const from = (list: string[], t: number) => list[Math.floor(t * list.length) % list.length]
/** People on foot. Looks are invented and mean nothing. */
export class Walkers {
  readonly group = new THREE.Group()
  private parts: Record<'top' | 'head' | 'hair' | 'leg' | 'arm', THREE.InstancedMesh>
  private city: City
  private max: number
  constructor(city: City, max = 260) {
    this.city = city; this.max = max
    const paint = fading(), shapes = walker(), one = (g: THREE.BufferGeometry, n: number) => { fades(g, n); const m = new THREE.InstancedMesh(g, paint, n); m.castShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set('#fff')); this.group.add(m); return m }
    this.parts = { top: one(shapes.top, max), head: one(shapes.head, max), hair: one(shapes.hair, max), leg: one(shapes.leg, max * 2), arm: one(shapes.arm, max * 2) }
  }
  update(list: readonly Person[], alpha: number) {
    const g = this.city.ground, p = this.parts, n = Math.min(list.length, this.max)
    for (let i = 0; i < n; i++) {
      const w = list[i], x = w.was[0] + (w.p[0] - w.was[0]) * alpha, y = w.was[1] + (w.p[1] - w.was[1]) * alpha
      let dh = w.heading - w.wasHeading; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI
      const h = w.wasHeading + dh * alpha, step = (w.walked / (0.75 * w.tall)) * Math.PI, bob = Math.abs(Math.cos(step)) * 0.025, z = g.height(x, y) + bob, k = w.tall, swing = Math.sin(step) * 0.42 * Math.min(1, w.v * 1.5), at = (m: THREE.InstancedMesh, j: number, c: string) => { m.setMatrixAt(j, M); m.setColorAt(j, C.set(c)); (m.geometry.attributes.fade as THREE.InstancedBufferAttribute).setX(j, w.fade) }
      const shirt = from(SHIRTS, w.tint), cos = Math.cos(h), sin = Math.sin(h)
      pose(x, z, y, h, 0, 0, k); at(p.top, i, shirt); at(p.head, i, from(SKIN, w.tint * 7.3 % 1)); at(p.hair, i, from(HAIR, w.tint * 13.7 % 1))
      for (const s of [0, 1]) {
        const side = s ? 1 : -1
        pose(x - sin * 0.09 * side * k, z + HIP * k, y + cos * 0.09 * side * k, h, swing * side, 0, k); at(p.leg, i * 2 + s, from(TROUSERS, w.tint * 5.1 % 1))
        pose(x - sin * 0.23 * side * k, z + SHOULDER * k, y + cos * 0.23 * side * k, h, -swing * side * 0.8, 0, k); at(p.arm, i * 2 + s, shirt)
      }
    }
    for (const [k, m] of Object.entries(p)) { m.count = k === 'leg' || k === 'arm' ? n * 2 : n; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; m.geometry.attributes.fade.needsUpdate = true }
  }
}
