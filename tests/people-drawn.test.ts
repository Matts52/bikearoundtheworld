import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { type Move, during } from '../src/render/crew.ts'
import { GRIP } from '../src/render/cycle.ts'
import { nearArm } from '../src/render/seat.ts'
import { BARS, dressOf, EYE, eyeOf, Rider, STILL } from '../src/render/rider.ts'
import { newBike } from '../src/sim/bike.ts'

test('FRQ-41: a walk runs round and a wait runs forward and back, without a jump', () => {
  for (const round of [true, false]) {
    const m: Move = { at: 100, frames: 12, seconds: 2, round, stride: 1 }, at = (t: number) => { const n = during(m, t, { a: 0, b: 0, t: 0 }); assert.ok(n.a >= 100 && n.a < 112 && n.b >= 100 && n.b < 112 && n.t >= 0 && n.t <= 1, JSON.stringify(n)); return n }
    let was = at(0); for (let i = 1; i < 900; i++) { const n = at(i / 100), jump = Math.abs(n.a - was.a); assert.ok(jump <= 1 || (round && jump === 11), `${was.a} to ${n.a}`); was = n }
  }
})
test('FRQ-44: hop, wheelie and skid move the bike as they say, about the wheel that stays', () => {
  const frame = (pose: Partial<typeof STILL>) => { const b = newBike([0, 0], 0, 0), r = new Rider(); b.v = 5; r.update(b, 0, 1, false, false, false, { ...STILL, ...pose }); const m = new THREE.Matrix4(), part = r.group.children.find((c) => (c as THREE.InstancedMesh).count === 1) as THREE.InstancedMesh; part.getMatrixAt(0, m); return (x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(m) }
  const still = frame({}), hop = frame({ hop: 0.4 }), up = frame({ wheelie: 0.5 }), nose = frame({ wheelie: -0.3 }), skid = frame({ skid: 0.4 })
  assert.ok(Math.abs(hop(0, 0).y - still(0, 0).y - 0.4) < 1e-6)
  assert.ok(Math.abs(up(-0.52, 0).y) < 1e-6 && up(0.56, 0).y > 0.4); assert.ok(Math.abs(nose(0.56, 0).y) < 1e-6 && nose(-0.52, 0).y > 0.25)
  assert.ok(skid(0.56, 0).distanceTo(still(0.56, 0)) < 1e-6 && skid(-0.52, 0).distanceTo(still(-0.52, 0)) > 0.3)
})
test('FRQ-44: the eye is behind the bars and above them, whichever way the bike points; clothes repeat for the same ride', () => {
  assert.ok(EYE.ahead < GRIP[0] && EYE.up > GRIP[1] && BARS > 0); const e = eyeOf([10, 20], Math.PI / 2, 3, new THREE.Vector3()); assert.ok(Math.abs(e.x - 10) < 1e-6 && Math.abs(e.y - 3 - EYE.up) < 1e-6 && Math.abs(-e.z - 20 - EYE.ahead) < 1e-6)
  assert.deepEqual(dressOf(3), dressOf(3)); assert.notDeepEqual(dressOf(3), dressOf(4))
})
test('over the bars no end of an arm is in the picture, up to 102 degrees tall and 21:9', () => {
  const eye = new THREE.PerspectiveCamera(102, 21 / 9, 0.08, 100), elbow = new THREE.Vector3(), end = new THREE.Vector3(); eye.position.set(EYE.ahead, EYE.up, 0); eye.lookAt(EYE.ahead + 1, EYE.up - Math.tan(EYE.down), 0); eye.updateMatrixWorld()
  for (const w of [1, -1]) { nearArm(new THREE.Vector3(0.15, 1.13, w * 0.3), w, 0.25, elbow, end); assert.ok(end.applyMatrix4(eye.matrixWorldInverse).z > 0.2, 'the shoulder is before the eye'); assert.ok(elbow.y < 1.02) }
})
