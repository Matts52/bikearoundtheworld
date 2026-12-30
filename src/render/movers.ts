// Vehicles and other cyclists, moving or parked. Near ones are full models with turning wheels; far ones are the same shapes with fewer triangles.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist } from '../geo/polyline.ts'
import type { Traffic, Vehicle } from '../sim/traffic.ts'
import type { City } from '../world/city.ts'
import type { Ground } from '../world/ground.ts'
import type { Parked } from '../world/solid.ts'
import type { Level } from './presets.ts'
import { air, NOWHERE } from './air.ts'
import { BONES, Cyclists, farCyclist, type Outfit } from './cyclists.ts'
import { finish } from './finish.ts'
import { pose } from './place.ts'
import { BASE } from './rider.ts'
import { fleet, Herd, modelFor, models, openVehicles, type Paint, paintOf, shade, vehicleMaterial } from './vehicles.ts'

const WHITE = new THREE.Color('#fff')
/** Metres: vans and buses are higher than this, cars are not. */
const TALL = 1.95
/** Whether a vehicle that stands at `m` fills the view: the camera is inside it, or just over the roof of a tall one. The lens is not a point: it cuts away what is right before it. */
const holds = (m: THREE.Matrix4, box: THREE.Box3, camera: THREE.Vector3) => {
  if (Math.hypot(m.elements[12] - camera.x, m.elements[14] - camera.z) >= 7) return false
  const p = AT.copy(camera).applyMatrix4(WHEEL.copy(m).invert())
  // The camera rides 0.3 m over the roof of a van that waits close behind, a little more uphill, and the roof covers half the picture. A car's roof is too low for that: it stays, and tells that someone is there.
  if (box.max.y > TALL && p.y > box.max.y) p.y = Math.max(box.max.y, p.y - 0.35)
  return box.distanceToPoint(p) <= 0.31
}
/** Full models within this many metres of the rider; then simpler ones; then the simplest. Parked cars end where the haze and the next row have hidden them. */
const CLOSE = 38, MIDDLE = 120, CLOSE_PARKED = 26, MIDDLE_PARKED = 80, LAST_PARKED = 420, CLOSE_BIKE = 55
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

/** One model in all the ways it is drawn. */
class Kind {
  readonly near: Herd; readonly glass: Herd; readonly wheel: Herd | null; readonly mid: Herd; readonly far: Herd
  readonly all: Herd[]
  constructor(group: THREE.Group, k: number, moving: boolean, room: { near: number; mid: number; far: number }) {
    const m = models()[k], close = vehicleMaterial('close', moving), plain = vehicleMaterial('plain', moving)
    this.near = new Herd(group, moving ? m.near : m.whole, close, room.near, true); this.glass = new Herd(group, m.glass, vehicleMaterial('glass', moving), room.near, false); this.wheel = moving ? new Herd(group, m.wheel, plain, room.near * 4, true) : null
    this.mid = new Herd(group, m.mid, plain, room.mid, true); this.far = new Herd(group, m.far, plain, room.far, false)
    this.all = [this.near, this.glass, this.mid, this.far, ...(this.wheel ? [this.wheel] : [])]
  }
}
const clear = (group: THREE.Group, kinds: Kind[], blots: Herd | null) => { for (const h of [...kinds.flatMap((k) => k.all), ...(blots ? [blots] : [])]) group.remove(h.mesh) }
/** How far the dark under a car reaches past it, metres. */
const SPILL = 0.35
/** Lays the dark under a car of this model. */
function blot(herd: Herd, m: THREE.Matrix4, box: THREE.Box3, there = 1, came: THREE.Vector3 | null = null) {
  const x = Math.max(box.max.x, -box.min.x) + SPILL, y = Math.min(box.max.z, -box.min.z) + SPILL - 0.05
  UNDER[0] = x; UNDER[1] = y; herd.add(STRETCHED.copy(m).multiply(LOCAL.makeScale(2 * x, 1, 2 * y).setPosition(0, 0.02, 0)), UNDER as unknown as Paint, 0, 0, 0, there, came)
}
const UNDER: [number, number, number, number, number] = [1, 1, 0, 0, 0], STRETCHED = new THREE.Matrix4()

interface Car { x: number; y: number; m: THREE.Matrix4; model: number; paint: Paint }
/** Parked cars of all open tiles, in one list for each model and distance. The lists are written again when the rider has moved a few metres or looks another way, and cost nothing in between. */
export class ParkedCars {
  readonly group = new THREE.Group()
  private tiles = new Map<string, Car[]>()
  private kinds: Kind[] = []
  private blots: Herd | null = null
  /** The full models there are now, and the one the camera is inside. */
  private full: Car[] = []
  private slot: number[] = []
  private inside = -1
  private stale = true
  private p: Vec = [0, 0]
  private was: Vec = [Infinity, Infinity]
  private way: Vec = [0, 0]
  private look: Vec = [0, 0]
  private level: Level | null = null
  private turn = -1
  private ground: Ground
  private city: string
  constructor(ground: Ground, city = '') { this.ground = ground; this.city = city; openVehicles() }
  /** Works out where the cars of one tile stand, some at a time. */
  *build(parked: readonly Parked[]): Generator<void, Car[]> {
    const out: Car[] = [], ground = this.ground
    for (const c of parked) {
      const model = modelFor(c.shape, c.tint, this.city)
      out.push({ x: c.p[0], y: c.p[1], m: pose(c.p[0], ground.height(...c.p), c.p[1], c.heading, Math.atan(ground.grade(c.p[0], c.p[1], c.heading, 3))).clone(), model, paint: paintOf(model, c.tint, this.city) })
      if (out.length % 40 === 0) yield
    }
    return out
  }
  add(key: string, cars: Car[]) { this.tiles.set(key, cars); this.stale = true }
  drop(key: string) { if (this.tiles.delete(key)) this.stale = true }
  update(p: Vec, level: Level) { this.p[0] = p[0]; this.p[1] = p[1]; if (level !== this.level) { this.level = level; this.stale = true } }
  /** Draws what can be seen from the camera's place, and takes the car that holds the camera away for as long as it does: from in there nothing else can be seen. `way` is where the camera looks, if cars behind it may be left out. */
  lookFrom(camera: THREE.Vector3, way?: THREE.Vector3) {
    const l = way ? Math.hypot(way.x, way.z) : 0
    if (way && l > 0.5) { this.way[0] = way.x / l; this.way[1] = -way.z / l } else this.way[0] = this.way[1] = 0
    const turned = this.way[0] * this.look[0] + this.way[1] * this.look[1] < 0.985 && (this.way[0] !== this.look[0] || this.way[1] !== this.look[1])
    if (this.stale || turned || this.turn !== fleet.turn || dist(this.p, this.was) >= 4) this.fill()
    let now = -1
    for (let i = 0; i < this.full.length; i++) if (holds(this.full[i].m, models()[this.full[i].model].box, camera)) { now = i; break }
    if (now === this.inside) return
    for (const i of [this.inside, now]) if (i >= 0) { const k = this.kinds[this.full[i].model]; k.near.show(this.slot[i], i !== now); k.glass.show(this.slot[i], i !== now) }
    this.inside = now
  }
  private fill() {
    if (this.turn !== fleet.turn) { clear(this.group, this.kinds, this.blots); this.kinds = models().map((_, k) => new Kind(this.group, k, false, { near: 60, mid: 220, far: 900 })); this.blots = new Herd(this.group, shade.shape, shade.material(), 700, false); this.turn = fleet.turn }
    const { p, way, level } = this, reach = level?.reach ?? 1, close = Math.min(CLOSE_PARKED, level ? nearest(level) : Infinity), middle = MIDDLE_PARKED * reach, last = LAST_PARKED * reach
    this.was[0] = p[0]; this.was[1] = p[1]; this.look[0] = way[0]; this.look[1] = way[1]; this.stale = false; this.full.length = this.slot.length = 0; this.inside = -1
    for (const k of this.kinds) for (const h of k.all) h.begin()
    this.blots!.begin()
    for (const cars of this.tiles.values()) for (const c of cars) {
      const x = c.x - p[0], y = c.y - p[1], d = Math.sqrt(x * x + y * y)
      if (d > last || (d > 45 && (way[0] || way[1]) && x * way[0] + y * way[1] < d * 0.32)) continue // 71 degrees to each side: the widest view and the next few turns of the head
      const k = this.kinds[c.model]
      if (d < close) { this.full.push(c); this.slot.push(k.near.size); k.near.add(c.m, c.paint); k.glass.add(c.m, c.paint) } else (d < middle ? k.mid : k.far).add(c.m, c.paint)
      if (d < 110) blot(this.blots!, c.m, models()[c.model].box)
    }
    for (const k of this.kinds) for (const h of k.all) h.end()
    this.blots!.end()
  }
}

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
interface Motion { x: number; y: number; h: number; /** Metres rolled: wheels differ in size, so each works out its own angle. */ rolled: number; crank: number; bend: number; dive: number; down: number; seen: number; outfit: Outfit | null; /** Which body, and its paint: chosen once. */ model: number; paint: Paint | null; /** Where it was drawn last. */ at: THREE.Vector3; fresh: boolean }
export class Movers {
  readonly group = new THREE.Group()
  private kinds: Kind[] = []
  private blots: Herd | null = null
  private turn = -1
  private max: number
  readonly people: Cyclists
  private distant: { shirt: Batch; rest: Batch }
  private leaving: { shirt: Leaving; rest: Leaving }
  private of: Traffic | null = null
  private moves = new Map<number, Motion>()
  private city: City
  private frame = 0
  /** The vehicles round the rider, and the box each model fills. */
  private round = Array.from({ length: 24 }, () => ({ m: new THREE.Matrix4(), box: new THREE.Box3() }))
  private n = 0
  constructor(city: City, max = 220) {
    this.city = city
    this.max = max; openVehicles(); this.stock()
    const d = farCyclist(); this.distant = { shirt: new Batch(this.group, d.shirt, finish('moving'), 40, true), rest: new Batch(this.group, d.rest, finish('moving'), 40, true) }
    this.leaving = { shirt: new Leaving(this.group, d.shirt, 40), rest: new Leaving(this.group, d.rest, 40) }
    this.people = new Cyclists(40, finish('moving')); this.group.add(this.people.group)
  }
  /** Lists for the models there are now. Made again once, when the real ones arrive. */
  private stock() {
    clear(this.group, this.kinds, this.blots); this.turn = fleet.turn
    this.kinds = models().map((_, k) => new Kind(this.group, k, true, { near: Math.min(this.max, 60), mid: this.max, far: this.max })); this.blots = new Herd(this.group, shade.shape, shade.material(), this.max, false)
  }
  /** `calm`, for reduced motion, keeps bodies level. */
  update(traffic: Traffic, alpha: number, eye: Vec, dt: number, level: Level | null = null, calm = false) {
    const g = this.city.ground, blinkOn = traffic.time % 0.8 < 0.45, most = level ? nearest(level) : Infinity, close = Math.min(CLOSE, most), closeBike = Math.min(CLOSE_BIKE, most), id = this.city.settings?.id ?? ''
    this.frame++; this.n = 0
    if (traffic !== this.of) { this.of = traffic; this.moves.clear() } // a new ride counts its vehicles from one again
    if (this.turn !== fleet.turn) this.stock()
    for (const k of this.kinds) for (const h of k.all) h.begin()
    this.blots!.begin(); this.leaving.shirt.begin(); this.leaving.rest.begin()
    this.people.begin(); this.distant.shirt.begin(); this.distant.rest.begin()
    for (const v of traffic.vehicles) {
      const x = v.was[0] + (v.p[0] - v.was[0]) * alpha, y = v.was[1] + (v.p[1] - v.was[1]) * alpha, h = v.wasHeading + angleDiff(v.heading, v.wasHeading) * alpha
      const z = g.height(x, y, v.z), pitch = Math.atan(g.grade(x, y, h, Math.max(2, v.len * 0.6), v.z)), move = this.follow(v, x, y, h, dt), away = Math.hypot(x - eye[0], y - eye[1])
      if (v.kind === 'bike') {
        const look = (move.outfit ??= outfitOf(v))
        if (v.going) { const m = pose(x, z, y, h, pitch), l = this.leaving; l.shirt.put(m, SHIRT.set(look.shirt), v.fade); l.rest.put(m, WHITE, v.fade); continue }
        if (away > closeBike) { const m = pose(x, z, y, h, pitch); this.distant.shirt.add(m, SHIRT.set(look.shirt)); this.distant.rest.add(m); continue }
        const lean = clamp(Math.atan(v.v * v.v * move.bend / 9.81), -0.4, 0.4), steer = clamp(Math.atan(BASE * move.bend), -0.6, 0.6)
        this.people.add(pose(x, z, y, h, pitch, -lean + 0.07 * move.down), { crank: move.crank, roll: (move.rolled / BONES.wheel) % (Math.PI * 2), steer, down: move.down, look: clamp(steer * 1.6, -0.6, 0.6) }, look)
        continue
      }
      const k = (move.model = move.model < 0 ? modelFor(v.kind === 'bus' ? 'bus' : v.kind === 'van' ? 2 : (v.tint * 10) % 1 < 0.5 ? 0 : 1, v.tint, id, true) : move.model), paint = (move.paint ??= paintOf(k, v.tint, id)), kind = this.kinds[k], model = models()[k], there = v.going ? v.fade : 1, near = away < close
      const brake = v.braking ? 1 : 0, blink = v.blink && blinkOn ? (v.blink === 1 ? -1 : 1) : 0
      // How far it has come since it was drawn last. Turning is left out: over one frame it is too little to see.
      CAME.set(x - move.at.x, z - move.at.y, -y - move.at.z); if (move.fresh || CAME.lengthSq() > 9) CAME.set(0, 0, 0); move.fresh = false; move.at.set(x, z, -y)
      if (near) {
        const road = ROAD.copy(pose(x, z, y, h, pitch)), steer = clamp(Math.atan((model.axles[1] - model.axles[0]) * move.bend), -0.6, 0.6), spin = (move.rolled / model.r) % (Math.PI * 2)
        for (let i = 0; i < 2; i++) for (let w = 1; w > -2; w -= 2) kind.wheel!.add(WHEEL.copy(road).multiply(LOCAL.compose(AT.set(model.axles[i], model.r, w * model.track), TURN.setFromEuler(ANGLES.set(0, (i ? steer : 0) + (w < 0 ? Math.PI : 0), -w * spin, 'YZX')), UNIT)), paint, 0, 0, 0, there, CAME)
      }
      if (away < MIDDLE) blot(this.blots!, pose(x, z, y, h, pitch), model.box, there, CAME)
      // The body sits on springs: it leans out of bends and dips when braking. The wheels stay on the road.
      const m = pose(x, z, y, h, pitch - (calm ? 0 : move.dive), calm ? 0 : clamp(v.v * v.v * move.bend * 0.006, -0.03, 0.03))
      if (near) { kind.near.add(m, paint, brake, blink, 1, there, CAME); kind.glass.add(m, paint, brake, blink, 1, there, CAME) } else (away < MIDDLE ? kind.mid : kind.far).add(m, paint, brake, blink, 1, there, CAME)
      if (away < 16 && this.n < this.round.length) { const r = this.round[this.n++]; r.m.copy(m); r.box = model.box }
    }
    for (const k of this.kinds) for (const h of k.all) h.end()
    this.blots!.end(); this.leaving.shirt.end(); this.leaving.rest.end()
    this.people.end(); this.distant.shirt.end(); this.distant.rest.end()
    if (this.frame % 120 === 0) for (const [id, m] of this.moves) if (this.frame - m.seen > 120) this.moves.delete(id)
  }
  /** Leaves the vehicle that holds the camera out of the picture, but not its shadow. A van that waits close behind the rider reaches past the camera. Call it when the camera has its place. */
  lookFrom(camera: THREE.Vector3) {
    air.inside.value.copy(NOWHERE)
    for (let i = 0; i < this.n; i++) {
      const { m, box } = this.round[i]; if (!holds(m, box, camera)) continue
      box.getCenter(AT); box.getSize(SIZE).multiplyScalar(0.5).addScalar(0.06)
      air.inside.value.copy(LOCAL.compose(AT, TURN.identity(), SIZE).premultiply(m).invert()); return
    }
  }
  /** Works out how far something has rolled and how sharply it is turning from where it was drawn last. */
  private follow(v: Vehicle, x: number, y: number, h: number, dt: number): Motion {
    let m = this.moves.get(v.id)
    if (!m) this.moves.set(v.id, (m = { x, y, h, rolled: 0, crank: v.tint * 6.28, bend: 0, dive: 0, down: v.v < 0.25 ? 1 : 0, seen: 0, outfit: null, model: -1, paint: null, at: new THREE.Vector3(), fresh: true }))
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
const CAME = new THREE.Vector3(), SHIRT = new THREE.Color(), ROAD = new THREE.Matrix4(), WHEEL = new THREE.Matrix4(), LOCAL = new THREE.Matrix4(), AT = new THREE.Vector3(), TURN = new THREE.Quaternion(), ANGLES = new THREE.Euler(), UNIT = new THREE.Vector3(1, 1, 1), SIZE = new THREE.Vector3()
