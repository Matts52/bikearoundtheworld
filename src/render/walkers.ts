// People on foot. Real figures once they have arrived (crew.ts); until then, and without them, plain ones made of a few parts.
import * as THREE from 'three/webgpu'
import { attribute } from 'three/tsl'
import type { Person } from '../sim/people.ts'
import type { City } from '../world/city.ts'
import { type Pavement, pavementOf } from '../world/pavement.ts'
import { Crowd, during, type MoveName } from './crew.ts'
import { people } from './cyclists.ts'
import { pose } from './place.ts'
import { HIP, SHOULDER, walker } from './shapes.ts'
import { dry } from './snow.ts'

const C = new THREE.Color()
/** Each instance has its own `fade`: people come and go by dissolving. */
const fading = () => { const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true }); m.opacityNode = attribute('fade', 'float'); m.alphaHash = true; return dry(m) }
const fades = (g: THREE.BufferGeometry, max: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('fade', a) }
const SKIN = ['#f0cdb0', '#dfae86', '#c68e63', '#9c6a45', '#70482f', '#4d3123'], HAIR = ['#1f1a18', '#3a2a20', '#6b4a2f', '#a98352', '#8d8a86', '#c9c5bd'], SHIRTS = ['#b8443a', '#2f5d8a', '#e0dcd0', '#33373d', '#6f8f5a', '#d09a3c', '#7b5a86', '#4b7f86', '#8c8f94', '#c9786a'], TROUSERS = ['#2b3442', '#4a5568', '#6b6152', '#22252a', '#8a8273']
const from = (list: string[], t: number) => list[Math.floor(t * list.length) % list.length]
/** A number from 0 to 1 that is always the same for one person and one question. */
const roll = (id: number, k: number) => { const x = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
/** Seconds from a walk to a stand. */
const SETTLE = 0.35
/** People this far behind the camera cast no shadow into the picture, metres. */
const BEHIND = 22

interface Gait { still: number; seen: number }
/** People on foot. Looks are invented and mean nothing. */
export class Walkers {
  readonly group = new THREE.Group()
  private parts: Record<'top' | 'head' | 'hair' | 'leg' | 'arm', THREE.InstancedMesh>
  private plain = new THREE.Group()
  private crowd: Crowd | null = null
  private gaits = new Map<number, Gait>()
  private frame = 0
  private was = 0
  private city: City
  private walk: Pavement
  private max: number
  constructor(city: City, max = 260) {
    this.city = city; this.walk = pavementOf(city); this.max = max
    const paint = fading(), shapes = walker(), one = (g: THREE.BufferGeometry, n: number) => { fades(g, n); const m = new THREE.InstancedMesh(g, paint, n); m.castShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set('#fff')); this.plain.add(m); return m }
    this.parts = { top: one(shapes.top, max), head: one(shapes.head, max), hair: one(shapes.hair, max), leg: one(shapes.leg, max * 2), arm: one(shapes.arm, max * 2) }; this.group.add(this.plain); people()
  }
  /** `time` is the world's own, in seconds, so people hold still while the game is paused. */
  update(list: readonly Person[], alpha: number, time = 0, camera?: THREE.Camera) {
    const crew = people()
    if (!crew) { this.simple(list, alpha); return }
    if (!this.crowd) { this.crowd = new Crowd(crew); this.group.add(this.crowd.group); this.plain.visible = false }
    const g = this.city.ground, n = Math.min(list.length, this.max), dt = Math.min(0.1, Math.max(0, time - this.was)), eye = camera?.position; this.was = time; this.frame++
    if (camera) camera.getWorldDirection(AHEAD); else AHEAD.set(0, 0, 0)
    this.crowd.begin()
    for (let i = 0; i < n; i++) {
      const w = list[i], x = w.was[0] + (w.p[0] - w.was[0]) * alpha, y = w.was[1] + (w.p[1] - w.was[1]) * alpha
      let gait = this.gaits.get(w.id); if (!gait) this.gaits.set(w.id, (gait = { still: w.v > 0.1 ? 0 : 1, seen: 0 })); gait.seen = this.frame
      gait.still = Math.min(1, Math.max(0, gait.still + (w.v > 0.1 ? -dt : dt) / SETTLE))
      if (eye && (x - eye.x) * AHEAD.x + (-y - eye.z) * AHEAD.z < -BEHIND) continue
      let dh = w.heading - w.wasHeading; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI
      const h = w.wasHeading + dh * alpha, z = g.height(x, y, w.z) + this.walk.lift(x, y, w.z), who = Math.floor(roll(w.id, 1) * crew.figures.length), f = crew.figures[who], scale = 0.96 + 0.08 * roll(w.id, 2)
      // Feet stay where they touch the ground: the walk goes on by the way covered, not by the clock.
      const go = f.moves[w.pace < 1.15 ? 'stroll' : 'walk']; during(go, ((w.walked / (go.stride * scale)) + w.tint * 7) * go.seconds, NOW)
      if (gait.still > 0) {
        const habit = roll(w.id, 3), rest = f.moves[(habit < 0.3 ? 'phone' : habit < 0.6 ? 'wait' : 'stand') as MoveName], step = NOW.t < 0.5 ? NOW.a : NOW.b; during(rest, time + roll(w.id, 4) * 60, NOW)
        if (gait.still < 1) { NOW.b = NOW.a; NOW.a = step; NOW.t = gait.still * gait.still * (3 - 2 * gait.still) }
      }
      this.crowd.add(who, x, z, -y, TURN.setFromAxisAngle(UP, h), scale, NOW.a, NOW.b, NOW.t, w.fade, w.tint)
    }
    this.crowd.end()
    if (this.frame % 240 === 0) for (const [id, k] of this.gaits) if (this.frame - k.seen > 240) this.gaits.delete(id)
  }
  private simple(list: readonly Person[], alpha: number) {
    const g = this.city.ground, p = this.parts, n = Math.min(list.length, this.max)
    for (let i = 0; i < n; i++) {
      const w = list[i], x = w.was[0] + (w.p[0] - w.was[0]) * alpha, y = w.was[1] + (w.p[1] - w.was[1]) * alpha
      let dh = w.heading - w.wasHeading; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI
      let now: THREE.Matrix4
      const h = w.wasHeading + dh * alpha, step = (w.walked / (0.75 * w.tall)) * Math.PI, bob = Math.abs(Math.cos(step)) * 0.025, z = g.height(x, y, w.z) + this.walk.lift(x, y, w.z) + bob, k = w.tall, swing = Math.sin(step) * 0.42 * Math.min(1, w.v * 1.5), at = (m: THREE.InstancedMesh, j: number, c: string) => { m.setMatrixAt(j, now); m.setColorAt(j, C.set(c)); (m.geometry.attributes.fade as THREE.InstancedBufferAttribute).setX(j, w.fade) }
      const shirt = from(SHIRTS, w.tint), cos = Math.cos(h), sin = Math.sin(h)
      now = pose(x, z, y, h, 0, 0, k); at(p.top, i, shirt); at(p.head, i, from(SKIN, w.tint * 7.3 % 1)); at(p.hair, i, from(HAIR, w.tint * 13.7 % 1))
      for (const s of [0, 1]) {
        const side = s ? 1 : -1
        now = pose(x - sin * 0.09 * side * k, z + HIP * k, y + cos * 0.09 * side * k, h, swing * side, 0, k); at(p.leg, i * 2 + s, from(TROUSERS, w.tint * 5.1 % 1))
        now = pose(x - sin * 0.23 * side * k, z + SHOULDER * k, y + cos * 0.23 * side * k, h, -swing * side * 0.8, 0, k); at(p.arm, i * 2 + s, shirt)
      }
    }
    for (const [k, m] of Object.entries(p)) { m.count = k === 'leg' || k === 'arm' ? n * 2 : n; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; m.geometry.attributes.fade.needsUpdate = true }
  }
}
const AHEAD = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), TURN = new THREE.Quaternion(), NOW = { a: 0, b: 0, t: 0 }
