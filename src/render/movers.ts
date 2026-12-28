// Vehicles and other cyclists, moving or parked. Near ones are full models with turning wheels; far ones are the same shapes with fewer triangles.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist } from '../geo/polyline.ts'
import type { Traffic, Vehicle } from '../sim/traffic.ts'
import type { City } from '../world/city.ts'
import type { Ground } from '../world/ground.ts'
import type { Parked } from '../world/solid.ts'
import type { Level } from './presets.ts'
import { air, NOWHERE, outOfView } from './air.ts'
import { BONES, Cyclists, farCyclist, type Outfit } from './cyclists.ts'
import { finish } from './finish.ts'
import { pose } from './place.ts'
import { BASE } from './rider.ts'
import { type Model, modelFor, vehicleModels } from './vehicles.ts'

const PAINTS = ['#f2f2f0', '#e3e4e4', '#34373c', '#43474d', '#8c9196', '#b8bcbf', '#5d6166', '#7a2323', '#27405f', '#3b5a7a', '#38503f', '#c8b88a', '#93351f', '#46494f', '#d9d6cd'].map((c) => new THREE.Color(c)), WHITE = new THREE.Color('#fff')
const paintOf = (t: number) => PAINTS[Math.floor(t * PAINTS.length) % PAINTS.length]
let made: Model[] | null = null
const models = () => (made ??= vehicleModels())
let filled: THREE.Box3[] | null = null
/** Metres: vans and buses are higher than this, cars are not. */
const TALL = 2
/** The box each model fills, a little wider for the mirrors. */
const boxes = () => (filled ??= models().map((m) => { const box = new THREE.Box3(); for (const g of [m.body, m.whole]) { g.computeBoundingBox(); box.union(g.boundingBox!) } return box.expandByScalar(0.06) }))
/** Whether a vehicle that stands at `m` fills the view: the camera is inside it, or just over the roof of a tall one. The lens is not a point: it cuts away what is right before it. */
const holds = (m: THREE.Matrix4, box: THREE.Box3, camera: THREE.Vector3) => {
  if (Math.hypot(m.elements[12] - camera.x, m.elements[14] - camera.z) >= 7) return false
  const p = AT.copy(camera).applyMatrix4(WHEEL.copy(m).invert())
  // The camera rides 0.3 m over the roof of a van that waits close behind, a little more uphill, and the roof covers half the picture. A car's roof is too low for that: it stays, and tells that someone is there.
  if (box.max.y > TALL && p.y > box.max.y) p.y = Math.max(box.max.y, p.y - 0.35)
  return box.distanceToPoint(p) <= 0.25
}
/** Full models within this many metres of the rider. */
const CLOSE = 60, CLOSE_PARKED = 42, CLOSE_BIKE = 55
/** The low picture keeps full models only right beside the rider. */
const nearest = (l: Level) => Math.max(20, l.fine)

/** A list of the same thing, filled again each frame. */
export class Batch {
  readonly mesh: THREE.InstancedMesh
  private n = 0
  constructor(group: THREE.Group, g: THREE.BufferGeometry, material: THREE.Material, max: number, shadow: boolean) {
    this.mesh = new THREE.InstancedMesh(g, material, max); this.mesh.setColorAt(0, WHITE); this.mesh.castShadow = shadow; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; group.add(this.mesh)
  }
  get size() { return this.n }
  begin() { this.n = 0 }
  /** Moves one that is there already. */
  set(i: number, m: THREE.Matrix4) { if (i < this.n) { this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true } }
  add(m: THREE.Matrix4, c: THREE.Color = WHITE) { if (this.n >= this.mesh.instanceMatrix.count) return; this.mesh.setMatrixAt(this.n, m); this.mesh.setColorAt(this.n++, c) }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true } }
}

/** The same, for those on their way out: they dissolve. Shares the shape, and keeps how much is left of each beside it. */
class Leaving extends Batch {
  private left: THREE.InstancedBufferAttribute
  constructor(group: THREE.Group, g: THREE.BufferGeometry, max: number) {
    const own = new THREE.BufferGeometry(), left = new THREE.InstancedBufferAttribute(new Float32Array(max), 1)
    for (const [k, a] of Object.entries(g.attributes)) own.setAttribute(k, a)
    own.setIndex(g.index); own.setAttribute('fade', left.setUsage(THREE.DynamicDrawUsage)); own.boundingSphere = g.boundingSphere
    super(group, own, finish('leaving'), max, true); this.left = left
  }
  put(m: THREE.Matrix4, c: THREE.Color, fade: number) { const i = this.size; if (i < this.left.count) { this.left.setX(i, fade); this.left.needsUpdate = true } this.add(m, c) }
}

interface Cell { at: Vec; meshes: THREE.InstancedMesh[]; cars: { p: Vec; m: THREE.Matrix4; model: number; tint: THREE.Color; slots: [THREE.InstancedMesh, number][]; near: boolean }[] }
/** Parked cars, tile by tile and in squares, so far ones cost nothing. Those beside the rider are swapped for full models. */
export class ParkedCars {
  /** The full models. The simple ones belong to their tiles. */
  readonly group = new THREE.Group()
  private tiles = new Map<string, Cell[]>()
  private near: { body: Batch; whole: Batch }[]
  /** The full models there are now, and the one the camera is inside. */
  private full: { car: Cell['cars'][number]; i: number }[] = []
  private inside: { car: Cell['cars'][number]; i: number } | null = null
  private was: Vec = [Infinity, Infinity]
  private level: Level | null = null
  private ground: Ground
  constructor(ground: Ground) {
    this.ground = ground; this.near = models().map((m) => ({ body: new Batch(this.group, m.body, finish('parked'), 90, true), whole: new Batch(this.group, m.whole, finish('parked'), 90, true) }))
    for (const m of models()) m.farBody.userData.shared = m.farRest.userData.shared = true
  }
  /** Makes the simple models of one tile, a square at a time. */
  *build(parked: readonly Parked[]): Generator<void, Cell[]> {
    const size = 128, cells = new Map<string, Parked[]>(), all = models(), ground = this.ground, out: Cell[] = []
    for (const c of parked) { const k = `${Math.floor(c.p[0] / size)},${Math.floor(c.p[1] / size)}`, l = cells.get(k); if (l) l.push(c); else cells.set(k, [c]) }
    for (const list of cells.values()) {
      const at: Vec = [list.reduce((a, c) => a + c.p[0], 0) / list.length, list.reduce((a, c) => a + c.p[1], 0) / list.length], cell: Cell = { at, meshes: [], cars: [] }
      for (let k = 0; k < all.length; k++) {
        const some = list.filter((c) => modelFor(c.shape, c.tint) === k)
        if (!some.length) continue
        const [body, rest] = [all[k].farBody, all[k].farRest].map((g) => { const m = new THREE.InstancedMesh(g, finish('parked'), some.length); m.castShadow = true; m.matrixAutoUpdate = false; m.userData.at = at; m.userData.r = size * 0.7; cell.meshes.push(m); return m })
        some.forEach((c, i) => {
          const m = pose(c.p[0], ground.height(...c.p), c.p[1], c.heading, Math.atan(ground.grade(c.p[0], c.p[1], c.heading, 3))).clone(), tint = paintOf(c.tint)
          body.setMatrixAt(i, m); body.setColorAt(i, tint); rest.setMatrixAt(i, m); cell.cars.push({ p: c.p, m, model: k, tint, slots: [[body, i], [rest, i]], near: false })
        })
        body.computeBoundingSphere(); rest.computeBoundingSphere(); yield
      }
      out.push(cell)
    }
    return out
  }
  add(key: string, cells: Cell[]) { this.tiles.set(key, cells); this.was = [Infinity, Infinity] }
  drop(key: string) { if (this.tiles.delete(key)) this.was = [Infinity, Infinity] }
  update(p: Vec, level: Level) {
    if (dist(p, this.was) < 4 && level === this.level) return
    this.was = [p[0], p[1]]; this.level = level
    const close = Math.min(CLOSE_PARKED, nearest(level))
    for (const n of this.near) { n.body.begin(); n.whole.begin() }
    this.full.length = 0; this.inside = null
    for (const cells of this.tiles.values()) for (const cell of cells) {
      const d = dist(cell.at, p), changed = new Set<THREE.InstancedMesh>()
      if (d > CLOSE_PARKED + 160 && !cell.cars.some((c) => c.near)) continue
      for (const c of cell.cars) {
        const near = dist(c.p, p) < close
        if (near !== c.near) { c.near = near; for (const [mesh, i] of c.slots) { mesh.setMatrixAt(i, near ? GONE : c.m); changed.add(mesh) } }
        if (near) { this.full.push({ car: c, i: this.near[c.model].body.size }); this.near[c.model].body.add(c.m, c.tint); this.near[c.model].whole.add(c.m) }
      }
      for (const mesh of changed) mesh.instanceMatrix.needsUpdate = true
    }
    for (const n of this.near) { n.body.end(); n.whole.end() }
  }
  /** Takes the car that holds the camera away for as long as it does: from in there nothing else can be seen. */
  lookFrom(camera: THREE.Vector3) {
    let now: typeof this.inside = null
    for (const f of this.full) if (holds(f.car.m, boxes()[f.car.model], camera)) { now = f; break }
    if (now === this.inside) return
    for (const [f, m] of [[this.inside, this.inside?.car.m], [now, GONE]] as const) if (f && m) { const { body, whole } = this.near[f.car.model]; body.set(f.i, m); whole.set(f.i, m) }
    this.inside = now
  }
}
const GONE = new THREE.Matrix4().makeScale(0, 0, 0)

const pick = <T>(list: readonly T[], t: number) => list[Math.floor(t * list.length) % list.length]
/** Clothes, skin and bike of another cyclist: made up from their number, and the same every time. */
export function outfitOf(v: Pick<Vehicle, 'id' | 'tint'>): Outfit {
  const roll = (k: number) => { const x = Math.sin(v.id * 12.9898 + v.tint * 78.233 + k * 37.719) * 43758.5453; return x - Math.floor(x) }
  const skin = pick(['#f0c8a8', '#d9a57f', '#b97f58', '#8a5a3c', '#5f3d2a'], roll(1)), shorts = pick(['#2b3038', '#3d4658', '#5a5348', '#1f2226', '#6b6f73'], roll(2))
  return {
    frame: pick(['#2f6f8f', '#7a2f3a', '#1f2124', '#c9ccce', '#3f6b45', '#c77b2a', '#5b4a86'], roll(3)), shirt: pick(['#c8553d', '#e0b84c', '#4f7d9c', '#e6e4dc', '#54755a', '#31363d', '#b9718c', '#8fa7b8'], roll(4)),
    shorts, legs: roll(5) < 0.45 ? skin : shorts, skin, helmet: pick(['#f1efe9', '#22262a', '#b83a2e', '#3c6fa0', '#d7d94a'], roll(6)), hair: pick(['#1d1713', '#3a2a20', '#6a4a30', '#a58a5c', '#8b8b8b'], roll(7)),
    pack: roll(8) < 0.5 ? pick(['#30343a', '#6b3a34', '#445a3c', '#2c4a66'], roll(9)) : null, motor: roll(10) < 0.35,
  }
}

/** What the picture remembers about something that moves: the simulation has no wheels to turn. */
interface Motion { x: number; y: number; h: number; /** Metres rolled: wheels differ in size, so each works out its own angle. */ rolled: number; crank: number; bend: number; dive: number; down: number; seen: number; outfit: Outfit | null }
export class Movers {
  readonly group = new THREE.Group()
  private sets: Record<'body' | 'rest' | 'wheel' | 'farBody' | 'farRest' | 'brake' | 'left' | 'right', Batch>[]
  private people: Cyclists
  private distant: { shirt: Batch; rest: Batch }
  private leaving: { body: Leaving; rest: Leaving }[]
  private of: Traffic | null = null
  private moves = new Map<number, Motion>()
  private city: City
  private frame = 0
  /** The vehicles round the rider, and the box each model fills. */
  private round = Array.from({ length: 24 }, () => ({ m: new THREE.Matrix4(), box: new THREE.Box3() }))
  private n = 0
  constructor(city: City, max = 220) {
    this.city = city
    const lit = (c: string) => { const m = new THREE.MeshBasicNodeMaterial({ color: c, side: THREE.DoubleSide }); m.maskNode = outOfView(); return m }, red = lit('#ff2a1a'), amber = lit('#ffa21a')
    this.sets = models().map((m) => { const one = (g: THREE.BufferGeometry, material: THREE.Material = finish('moving'), shadow = true, n = max) => new Batch(this.group, g, material, n, shadow); return { body: one(m.body), rest: one(m.rest), wheel: one(m.wheel, finish('moving'), true, max * 4), farBody: one(m.farBody), farRest: one(m.farRest), brake: one(m.brake, red, false), left: one(m.left, amber, false), right: one(m.right, amber, false) } })
    const d = farCyclist(); this.distant = { shirt: new Batch(this.group, d.shirt, finish('moving'), 40, true), rest: new Batch(this.group, d.rest, finish('moving'), 40, true) }
    this.leaving = [...models().map((m) => ({ body: m.body, rest: m.whole })), { body: d.shirt, rest: d.rest }].map((m) => ({ body: new Leaving(this.group, m.body, max), rest: new Leaving(this.group, m.rest, max) })) // cyclists last
    this.people = new Cyclists(40, finish('moving')); this.group.add(this.people.group)
  }
  /** `calm`, for reduced motion, keeps bodies level. */
  update(traffic: Traffic, alpha: number, eye: Vec, dt: number, level: Level | null = null, calm = false) {
    const g = this.city.ground, blinkOn = traffic.time % 0.8 < 0.45, most = level ? nearest(level) : Infinity, close = Math.min(CLOSE, most), closeBike = Math.min(CLOSE_BIKE, most)
    this.frame++; this.n = 0
    if (traffic !== this.of) { this.of = traffic; this.moves.clear() } // a new ride counts its vehicles from one again
    for (const s of this.sets) for (const b of Object.values(s)) b.begin()
    for (const l of this.leaving) { l.body.begin(); l.rest.begin() }
    this.people.begin(); this.distant.shirt.begin(); this.distant.rest.begin()
    for (const v of traffic.vehicles) {
      const x = v.was[0] + (v.p[0] - v.was[0]) * alpha, y = v.was[1] + (v.p[1] - v.was[1]) * alpha, h = v.wasHeading + angleDiff(v.heading, v.wasHeading) * alpha
      const z = g.height(x, y, v.z), pitch = Math.atan(g.grade(x, y, h, Math.max(2, v.len * 0.6), v.z)), move = this.follow(v, x, y, h, dt), away = Math.hypot(x - eye[0], y - eye[1])
      if (v.kind === 'bike') {
        const look = (move.outfit ??= outfitOf(v))
        if (v.going) { const m = pose(x, z, y, h, pitch), l = this.leaving[this.leaving.length - 1]; l.body.put(m, SHIRT.set(look.shirt), v.fade); l.rest.put(m, WHITE, v.fade); continue }
        if (away > closeBike) { const m = pose(x, z, y, h, pitch); this.distant.shirt.add(m, SHIRT.set(look.shirt)); this.distant.rest.add(m); continue }
        const lean = clamp(Math.atan(v.v * v.v * move.bend / 9.81), -0.4, 0.4), steer = clamp(Math.atan(BASE * move.bend), -0.6, 0.6)
        this.people.add(pose(x, z, y, h, pitch, -lean + 0.07 * move.down), { crank: move.crank, roll: (move.rolled / BONES.wheel) % (Math.PI * 2), steer, down: move.down, look: clamp(steer * 1.6, -0.6, 0.6) }, look)
        continue
      }
      const k = modelFor(v.kind === 'bus' ? 'bus' : v.kind === 'van' ? 2 : (v.tint * 10) % 1 < 0.5 ? 0 : 1, v.tint), set = this.sets[k], model = models()[k], tint = v.kind === 'bus' ? WHITE : paintOf((v.tint * 7.3) % 1)
      if (v.going) { const m = pose(x, z, y, h, pitch); this.leaving[k].body.put(m, tint, v.fade); this.leaving[k].rest.put(m, WHITE, v.fade); continue }
      if (away < close) {
        const road = ROAD.copy(pose(x, z, y, h, pitch)), steer = clamp(Math.atan((model.axles[1] - model.axles[0]) * move.bend), -0.6, 0.6)
        model.axles.forEach((ax, i) => { for (const w of [1, -1]) set.wheel.add(WHEEL.copy(road).multiply(LOCAL.compose(AT.set(ax, model.r, w * model.track), TURN.setFromEuler(ANGLES.set(0, (i ? steer : 0) + (w < 0 ? Math.PI : 0), -w * ((move.rolled / model.r) % (Math.PI * 2)), 'YZX')), UNIT))) })
      }
      // The body sits on springs: it leans out of bends and dips when braking. The wheels stay on the road.
      const m = pose(x, z, y, h, pitch - (calm ? 0 : move.dive), calm ? 0 : clamp(v.v * v.v * move.bend * 0.006, -0.03, 0.03))
      if (away < close) { set.body.add(m, tint); set.rest.add(m) } else { set.farBody.add(m, tint); set.farRest.add(m) }
      if (away < 16 && this.n < this.round.length) { const r = this.round[this.n++]; r.m.copy(m); r.box = boxes()[k] }
      if (v.braking) set.brake.add(m)
      if (v.blink && blinkOn) (v.blink === 1 ? set.left : set.right).add(m)
    }
    for (const s of this.sets) for (const b of Object.values(s)) b.end()
    for (const l of this.leaving) { l.body.end(); l.rest.end() }
    this.people.end(); this.distant.shirt.end(); this.distant.rest.end()
    if (this.frame % 120 === 0) for (const [id, m] of this.moves) if (this.frame - m.seen > 120) this.moves.delete(id)
  }
  /** Leaves the vehicle that holds the camera out of the picture, but not its shadow. A van that waits close behind the rider reaches past the camera. Call it when the camera has its place. */
  lookFrom(camera: THREE.Vector3) {
    air.inside.value.copy(NOWHERE)
    for (let i = 0; i < this.n; i++) {
      const { m, box } = this.round[i]; if (!holds(m, box, camera)) continue
      box.getCenter(AT); box.getSize(SIZE).multiplyScalar(0.5)
      air.inside.value.copy(LOCAL.compose(AT, TURN.identity(), SIZE).premultiply(m).invert()); return
    }
  }
  /** Works out how far something has rolled and how sharply it is turning from where it was drawn last. */
  private follow(v: Vehicle, x: number, y: number, h: number, dt: number): Motion {
    let m = this.moves.get(v.id)
    if (!m) this.moves.set(v.id, (m = { x, y, h, rolled: 0, crank: v.tint * 6.28, bend: 0, dive: 0, down: v.v < 0.25 ? 1 : 0, seen: 0, outfit: null }))
    m.seen = this.frame
    if (dt === 0) return m // paused: the last part-step may be taken back, and wheels must not turn for it
    const d = Math.hypot(x - m.x, y - m.y)
    if (d > 0.0005 && d < 3) { // further than that and it was moved, not driven
      m.rolled += d
      if (!v.braking && v.v > 0.3) m.crank = (m.crank + (d / v.v) * clamp(v.v * 1.5, 2.5, 8.5)) % (Math.PI * 2)
      m.bend += (clamp(angleDiff(h, m.h) / Math.max(d, 0.02), -0.35, 0.35) - m.bend) * (1 - Math.exp(-d * 1.5))
      m.dive += ((v.braking && v.v > 0.8 ? 0.014 : 0) - m.dive) * (1 - Math.exp(-dt * 6))
    }
    m.down += clamp((v.v < 0.25 ? 1 : 0) - m.down, -dt * 3.5, dt * 3.5)
    m.x = x; m.y = y; m.h = h
    return m
  }
}
const SHIRT = new THREE.Color(), ROAD = new THREE.Matrix4(), WHEEL = new THREE.Matrix4(), LOCAL = new THREE.Matrix4(), AT = new THREE.Vector3(), TURN = new THREE.Quaternion(), ANGLES = new THREE.Euler(), UNIT = new THREE.Vector3(1, 1, 1), SIZE = new THREE.Vector3()
