// The player's bike and body. Wheels turn, legs pedal, the whole thing leans.
import * as THREE from 'three/webgpu'
import type { Bike } from '../sim/bike.ts'
import type { Ground } from '../world/ground.ts'
import { bikeFrame, bikeWheel, box, limb, merge, rod, shoe, torso } from './shapes.ts'

const THIGH = 0.45, SHIN = 0.47, CRANK = 0.17, AXLE: [number, number] = [-0.08, 0.3], HIP: [number, number] = [-0.21, 1.03]
export class Rider {
  readonly group = new THREE.Group()
  private body = new THREE.Group()
  private wheels: THREE.Object3D[]
  private legs: { thigh: THREE.Mesh; shin: THREE.Mesh; foot: THREE.Mesh; z: number; phase: number }[]
  private cranks: THREE.Mesh
  private top: THREE.Mesh
  private roll = 0
  private down = 1
  constructor() {
    const paint = new THREE.MeshLambertNodeMaterial({ vertexColors: true }), add = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, paint); m.castShadow = true; this.body.add(m); return m }
    add(bikeFrame('#1f7a78')); this.top = add(torso('#e8a33d', '#2f5d73'))
    this.wheels = [-0.5, 0.55].map((x) => { const w = add(bikeWheel()); w.position.set(x, 0.34, 0); return w })
    this.cranks = add(merge([rod([0, 0, 0.07], [0, CRANK, 0.07], 0.012, '#7d8186'), rod([0, 0, -0.07], [0, -CRANK, -0.07], 0.012, '#7d8186'), rod([0, 0, -0.08], [0, 0, 0.08], 0.05, '#55585c', 10), box(0.09, 0.02, 0.08, 0, CRANK, 0.12, '#2a2b2d'), box(0.09, 0.02, 0.08, 0, -CRANK, -0.12, '#2a2b2d')]))
    this.cranks.position.set(AXLE[0], AXLE[1], 0)
    this.legs = [1, -1].map((s) => ({ thigh: add(limb(0.068, '#3b4250')), shin: add(limb(0.052, '#3b4250')), foot: add(shoe()), z: s * 0.115, phase: s === 1 ? 0 : Math.PI }))
    this.group.add(this.body)
  }
  update(b: Bike, ground: Ground, dt: number, calm: boolean, firstPerson: boolean) {
    const z = ground.height(b.p[0], b.p[1], b.z)
    this.group.position.set(b.p[0], z, -b.p[1])
    this.group.rotation.set(-b.lean * (calm ? 0.4 : 1), b.heading, Math.atan(b.grade), 'YZX')
    this.roll -= (b.v / 0.34) * dt
    for (const w of this.wheels) w.rotation.z = this.roll
    this.cranks.rotation.z = -b.crank
    const stopped = Math.abs(b.v) < 0.25 ? 1 : 0
    this.down += (stopped - this.down) * Math.min(1, dt * 6)
    this.top.visible = !firstPerson
    for (const l of this.legs) {
      l.thigh.visible = l.shin.visible = l.foot.visible = !firstPerson
      const a = -b.crank + Math.PI / 2 + l.phase
      let fx = AXLE[0] + Math.cos(a) * CRANK, fy = AXLE[1] + Math.sin(a) * CRANK + 0.05, fz = l.z
      if (l.phase === 0) { fx += (0.12 - fx) * this.down; fy += (0.05 - fy) * this.down; fz += (0.3 - fz) * this.down } // one foot on the ground when stopped
      const dx = fx - HIP[0], dy = fy - HIP[1], d = Math.min(THIGH + SHIN - 0.005, Math.hypot(dx, dy)), base = Math.atan2(dy, dx), bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d)), kx = HIP[0] + Math.cos(base + bend) * THIGH, ky = HIP[1] + Math.sin(base + bend) * THIGH
      set(l.thigh, HIP[0], HIP[1], l.z * 0.8, kx, ky, (l.z + fz) / 2); set(l.shin, kx, ky, (l.z + fz) / 2, fx, fy, fz)
      l.foot.position.set(fx, fy - 0.03, fz)
    }
  }
}
const DOWN = new THREE.Vector3(0, -1, 0), D = new THREE.Vector3()
function set(m: THREE.Mesh, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  D.set(bx - ax, by - ay, bz - az); m.position.set(ax, ay, az); m.scale.set(1, D.length(), 1); m.quaternion.setFromUnitVectors(DOWN, D.normalize())
}
