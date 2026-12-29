// The player's bike and body: turns what the bike is doing into a posture, and shows it from outside and from the saddle.
import * as THREE from 'three/webgpu'
import { uniform } from 'three/tsl'
import { angleDiff, clamp } from '../geo/polyline.ts'
import type { Bike } from '../sim/bike.ts'
import { dry } from './snow.ts'
import { Body, type Crew, Crowd, crewMaterial, during, jacketOf, liveRows, LOOK, openOwn } from './crew.ts'
import { CONSOLE, FRONT, GLASS, REAR, TILT } from './cycle.ts'
import { ASIDE, BONES, Cyclists, type Outfit, people, STRIDE, touch } from './cyclists.ts'
import { finish } from './finish.ts'
import { sit } from './seat.ts'
import type { Pose } from './view.ts'
import { arrived } from './stock.ts'

const YOU: Outfit = { frame: '#1f5a5e', shirt: LOOK.jacket, shorts: '#2c3442', legs: '#2c3442', skin: '#c08e6b', helmet: '#ece3cf', hair: '#3a2a20', pack: null, motor: true }
/** Between the wheels, metres: how sharply the bars must turn for a bend. */
export const BASE = FRONT[0] - REAR[0]
/** As far as the bars turn, radians: enough for the tightest bend the bike can ride. */
export const BARS = 0.72
/** Where the picture is taken from with the bars in view: metres ahead of the bike's middle, metres up, and radians it looks down. */
export const EYE = { ahead: -0.4, up: 1.53, down: 0.2, /** Degrees from top to bottom that show the bars and the street. */ fov: 72 }
/** The same place in the world: `p` and `heading` are the bike's, `z` the height of its wheels. */
export const eyeOf = (p: readonly [number, number], heading: number, z: number, out: THREE.Vector3) => out.set(p[0] + Math.cos(heading) * EYE.ahead, z + EYE.up, -(p[1] + Math.sin(heading) * EYE.ahead))
/** Nothing done with the bike but riding it. */
export const STILL: Pose = { hop: 0, wheelie: 0, skid: 0, stand: 0, hands: 0, steer: 0 }
export interface Dress { /** Which of the people who can be the rider, by number. */ who: number; gloves: boolean; frame: string }
const FRAMES = ['#1f5a5e', '#7a3b1e', '#2a4a63', '#6d1f22', '#d8d4c8', '#2f4a3a']
/** Who rides, and on what bike. The same number gives the same ones. The marigold jacket and the cream helmet (FRQ-57) stay: they are how you know the rider. */
export const dressOf = (ride: number): Dress => ({ who: ride, gloves: ride % 2 === 0, frame: FRAMES[(ride * 5) % FRAMES.length] })

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), T = new THREE.Matrix4()
/** Tips the bike about the ground under one wheel. */
const about = (x: number, a: number) => T.makeRotationZ(a).setPosition(x - x * Math.cos(a), -x * Math.sin(a), 0)
const NOW = { a: 0, b: 0, t: 0 }

export class Rider {
  private one = new Cyclists(1, finish(), true)
  readonly group = this.one.group
  private down = 1
  private steer = 0
  private roll = 0
  private ridden = 0
  private off = 0
  private go = 0
  private walked = 0
  private real: { crew: Crew; crowd: Crowd; body: Body; rows: THREE.DataTexture; figure: number; eyes: { value: number }; gloves: { value: number }; own: { colour: THREE.Texture; slope: THREE.Texture } } | null = null
  private dressing = false
  private worn = false
  private ride = 0
  private last = 0
  private dress: Dress = dressOf(0)
  private outfit: Outfit = { ...YOU, frame: this.dress.frame }
  private display = new Display()
  constructor() { this.group.add(this.display.mesh) }
  /** 0 on the bike, 1 on foot beside it, and in between for a moment. */
  get beside() { return this.off * this.off * (3 - 2 * this.off) }
  /** Changes clothes and the colour of the bike. Whoever rides now stays in the saddle until the next has come. */
  wear(d: Dress) { this.dress = d; this.outfit = { ...YOU, frame: d.frame }; this.worn = false }
  /** Sends for the figure and its sharp pictures once the people are here. Until then the plain body rides. */
  private prepare() {
    const crew = people(true); if (!crew || this.worn || this.dressing) return
    const figure = crew.riders[this.dress.who % crew.riders.length], dress = this.dress; this.dressing = true
    openOwn(crew, figure).then((own) => {
      this.dressing = false; if (dress !== this.dress) { own.colour.dispose(); own.slope.dispose(); return }
      const old = this.real, rows = liveRows(crew, 1), eyes = uniform(0), gloves = uniform(dress.gloves ? 1 : 0), crowd = new Crowd(crew, [1], crewMaterial(crew, rows, { ...own, eyes, gloves, jacket: jacketOf(crew, crew.figures[figure]) }))
      if (old) { this.group.remove(old.crowd.group); old.crowd.dispose(); old.rows.dispose(); old.own.colour.dispose(); old.own.slope.dispose() }
      this.group.add(crowd.group); this.worn = true; this.real = { crew, crowd, body: new Body(crew.names.length), rows, figure, eyes, gloves, own }; arrived()
    }, (e) => { this.worn = true; console.warn('No rider', e) })
  }
  update(b: Bike, z: number, dt: number, calm: boolean, firstPerson: boolean, motor: boolean, pose: Pose = STILL, units: 'mph' | 'km/h' = 'mph') {
    const ease = (k: number) => 1 - Math.exp(-dt * k), still = Math.abs(b.v) < 0.25 ? 1 : 0
    this.down += clamp((pose.stand > 0.5 || pose.hop > 0.02 ? 0 : still) - this.down, -dt * 3.5, dt * 3.5)
    // Off the bike and back on it takes 0.4 s, or no time with motion turned down. The steps follow the ground covered, so feet do not slide.
    const foot = b.walking ? 1 : 0, far = Math.sign(b.v) * Math.max(0, b.odometer - this.ridden); this.off = calm ? foot : clamp(this.off + (foot ? dt : -dt) / 0.4, 0, 1)
    this.go += clamp((Math.abs(b.v) > 0.05 ? 1 : 0) - this.go, -dt * 4, dt * 4); this.walked += far
    this.steer += (clamp(pose.steer || Math.atan((BASE * b.yaw) / Math.max(0.5, Math.abs(b.v))), -BARS, BARS) - this.steer) * ease(12)
    // Wheels turn by the distance covered, so they stand still when the game does.
    this.roll = angleDiff(this.roll + far / BONES.wheel, 0); this.ridden = b.odometer
    // At a stop the bike tips towards the foot that is down.
    const lean = -b.lean * (calm ? 0.4 : 1) * (1 - this.beside) + 0.07 * this.down * (1 - this.beside), step = ((this.walked % STRIDE) + STRIDE) % STRIDE
    M.compose(P.set(b.p[0], z + pose.hop, -b.p[1]), Q.setFromEuler(E.set(lean, b.heading, Math.atan(b.grade), 'YZX')), ONE)
    if (pose.wheelie) M.multiply(about(pose.wheelie > 0 ? REAR[0] : FRONT[0], pose.wheelie))
    // In a skid the back wheel comes round and the front one stays on its line.
    if (pose.skid) M.multiply(T.makeRotationY(pose.skid).setPosition(FRONT[0] - FRONT[0] * Math.cos(pose.skid), 0, FRONT[0] * Math.sin(pose.skid)))
    if (b.odometer < this.last - 60) this.wear(dressOf(++this.ride)) // the way starts again from nothing: another ride, other clothes
    this.last = b.odometer; this.prepare(); this.outfit.motor = motor
    const look = clamp(this.steer * 1.4 + b.yaw * 0.25, -0.6, 0.6), r = this.real
    this.one.begin()
    this.one.add(M, { crank: b.crank, roll: this.roll, steer: this.steer, down: this.down, look, beside: this.beside, step: step / STRIDE, go: this.go }, this.outfit, firstPerson, r !== null)
    if (r) {
      const f = r.crew.figures[r.figure], on = this.beside >= 0.5
      if (on) { const m = f.moves.walk; if (this.go > 0.5) during(m, (this.walked / m.stride) * m.seconds, NOW); else NOW.a = f.moves.stand.at; r.crew.read(f, NOW.a, r.body) }
      sit(r.crew, f, { crank: b.crank, down: this.down, look, steer: this.steer, stand: pose.stand, hands: pose.hands, beside: on ? 1 : 0, aside: ASIDE, eyes: firstPerson }, touch(this.steer, SEAT), r.body)
      r.crew.write(f, r.body, r.rows.image.data as unknown as Float32Array, 0, false); r.rows.needsUpdate = true; r.eyes.value = firstPerson ? 1 : 0
      M.decompose(P, Q, SCALE); r.crowd.begin(); r.crowd.add(r.figure, P.x, P.y, P.z, Q, 1, 0, 0, 0); r.crowd.end()
      if (!firstPerson) { const h = r.crew.index.get('Head')!; this.one.wear(T.compose(r.body.at[h], r.body.turn[h], ONE).premultiply(M), this.outfit) }
    }
    this.one.end(); this.display.show(b.v, units, M, this.steer)
  }
}
const SEAT = touch(0), SCALE = new THREE.Vector3()

/** The small screen on the bars. It shows how fast the bike really goes, and draws itself again only when the number changes. */
class Display {
  readonly mesh: THREE.Mesh
  private page: CanvasRenderingContext2D | null = null
  private picture: THREE.CanvasTexture | null = null
  private said = ''
  private place = new THREE.Matrix4()
  constructor() {
    const m = dry(new THREE.MeshStandardNodeMaterial({ color: '#050607', roughness: 0.12, metalness: 0 })), g = new THREE.PlaneGeometry(GLASS[1] * 2, GLASS[0] * 2)
    // It lies on the console and is read from behind the bars: right is to the right, up is ahead.
    g.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 0.0131, 0).rotateZ(TILT).translate(...CONSOLE)
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas'); c.width = 256; c.height = 168; this.page = c.getContext('2d'); this.picture = new THREE.CanvasTexture(c); this.picture.colorSpace = THREE.SRGBColorSpace; this.picture.anisotropy = 8
      m.emissiveMap = this.picture; m.emissive.set('#ffffff'); m.emissiveIntensity = 0.95
    }
    this.mesh = new THREE.Mesh(g, m); this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false
  }
  show(v: number, units: 'mph' | 'km/h', bike: THREE.Matrix4, steer: number) {
    const s = touch(steer, SEAT); this.place.makeRotationFromQuaternion(s.bars).setPosition(s.steered(P.set(0, 0, 0))); this.mesh.matrix.multiplyMatrices(bike, this.place); this.mesh.matrixWorldNeedsUpdate = true
    const n = String(Math.round(Math.abs(v) * (units === 'mph' ? 2.23694 : 3.6))), said = n + units, g = this.page; if (!g || said === this.said) return
    this.said = said; g.fillStyle = '#04070a'; g.fillRect(0, 0, 256, 168); g.fillStyle = '#eaf4fa'; g.textAlign = 'right'; g.font = '700 118px "Helvetica Neue", Arial, sans-serif'; g.fillText(n, 168, 116); g.textAlign = 'left'; g.font = '600 32px "Helvetica Neue", Arial, sans-serif'; g.fillText(units, 178, 114)
    // A battery that is always nearly full: the game does not count its charge.
    g.strokeStyle = '#eaf4fa'; g.lineWidth = 3; g.strokeRect(184, 22, 48, 22); g.fillRect(232, 28, 5, 10); g.fillRect(188, 26, 32, 14); for (let i = 0; i < 12; i++) { g.fillStyle = i < Number(n) / (units === 'mph' ? 2 : 3.2) ? '#eaf4fa' : '#2b3840'; g.fillRect(20 + i * 18, 138, 13, 9) }
    this.picture!.needsUpdate = true
  }
}
