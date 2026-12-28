// People on foot, drawn as instances of a few parts.
import * as THREE from 'three/webgpu'
import { attribute } from 'three/tsl'
import type { Person } from '../sim/people.ts'
import type { City } from '../world/city.ts'
import { type Pavement, pavementOf } from '../world/pavement.ts'
import { pose } from './place.ts'
import { HIP, SHOULDER, walker } from './shapes.ts'

const C = new THREE.Color()
/** Each instance has its own `fade`: people come and go by dissolving. */
const fading = () => { const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true }); m.opacityNode = attribute('fade', 'float'); m.alphaHash = true; return m }
const fades = (g: THREE.BufferGeometry, max: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('fade', a) }
const SKIN = ['#f0cdb0', '#dfae86', '#c68e63', '#9c6a45', '#70482f', '#4d3123'], HAIR = ['#1f1a18', '#3a2a20', '#6b4a2f', '#a98352', '#8d8a86', '#c9c5bd'], SHIRTS = ['#b8443a', '#2f5d8a', '#e0dcd0', '#33373d', '#6f8f5a', '#d09a3c', '#7b5a86', '#4b7f86', '#8c8f94', '#c9786a'], TROUSERS = ['#2b3442', '#4a5568', '#6b6152', '#22252a', '#8a8273']
const from = (list: string[], t: number) => list[Math.floor(t * list.length) % list.length]
/** People on foot. Looks are invented and mean nothing. */
export class Walkers {
  readonly group = new THREE.Group()
  private parts: Record<'top' | 'head' | 'hair' | 'leg' | 'arm', THREE.InstancedMesh>
  private city: City
  private walk: Pavement
  private max: number
  constructor(city: City, max = 260) {
    this.city = city; this.walk = pavementOf(city); this.max = max
    const paint = fading(), shapes = walker(), one = (g: THREE.BufferGeometry, n: number) => { fades(g, n); const m = new THREE.InstancedMesh(g, paint, n); m.castShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set('#fff')); this.group.add(m); return m }
    this.parts = { top: one(shapes.top, max), head: one(shapes.head, max), hair: one(shapes.hair, max), leg: one(shapes.leg, max * 2), arm: one(shapes.arm, max * 2) }
  }
  update(list: readonly Person[], alpha: number) {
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
