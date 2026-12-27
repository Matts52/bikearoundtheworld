import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { BONES, PART_NAMES, pose } from '../src/render/cyclists.ts'
import { outfitOf } from '../src/render/movers.ts'
import { modelFor, vehicleModels } from '../src/render/vehicles.ts'
import { SIZE } from '../src/sim/traffic.ts'
import { PARKED_SIZE } from '../src/world/solid.ts'

const models = vehicleModels(), triangles = (g: THREE.BufferGeometry) => g.index!.count / 3
const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute)

test('FRQ-7: what you see fits the box you can hit, except mirrors', () => {
  const kinds: [string, number, readonly [number, number][]][] = [['saloon', 0, [SIZE.car, PARKED_SIZE[0]]], ['hatchback', 1, [SIZE.car, PARKED_SIZE[0]]], ['estate', 2, [SIZE.car, PARKED_SIZE[1]]], ['van', 3, [SIZE.van, PARKED_SIZE[2]]], ['bus', 4, [SIZE.bus]]]
  for (const [name, k, sizes] of kinds) {
    const m = models[k], len = Math.min(...sizes.map((s) => s[0])), width = Math.min(...sizes.map((s) => s[1])), far = box(m.farBody).union(box(m.farRest)), near = box(m.body).union(box(m.whole)), lamps = box(m.brake).union(box(m.left)).union(box(m.right))
    for (const [what, b] of [['far', far], ['near', near], ['lamps', lamps]] as const) {
      assert.ok(b.max.x <= len / 2 + 0.03 && b.min.x >= -len / 2 - 0.03, `${name} ${what}: ${b.min.x} to ${b.max.x}, box ${len / 2}`)
      assert.ok(b.max.z <= width / 2 + (what === 'near' ? 0.12 : 0.03), `${name} ${what}: ${b.max.z} wide, box ${width / 2}`)
      if (what !== 'lamps') assert.ok(b.max.x - b.min.x > len - 0.5, `${name} ${what}: too short`)
    }
    for (const g of Object.values(m)) if (g instanceof THREE.BufferGeometry) for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) assert.ok((a.array as Float32Array).every(Number.isFinite), `${name}: a broken corner`)
    assert.ok(Math.abs(near.min.y) < 0.01, `${name}: wheels at ${near.min.y}`)
    assert.ok(triangles(m.farBody) + triangles(m.farRest) < 1500, `${name} far: ${triangles(m.farBody) + triangles(m.farRest)}`)
    assert.ok(triangles(m.body) + triangles(m.whole) < 14000, `${name} near: ${triangles(m.body) + triangles(m.whole)}`)
  }
})
test('FRQ-7: indicators are on the side they point to', () => {
  for (const m of models) { assert.ok(box(m.left).max.z < 0); assert.ok(box(m.right).min.z > 0) }
})
test('FRQ-7: bones keep their length and hands and feet stay put through a whole pedal turn', () => {
  const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 0.002, `${what}: ${a}, not ${b}`)
  for (const steer of [-0.6, 0, 0.6]) for (let i = 0; i < 48; i++) {
    const crank = (i / 48) * Math.PI * 2, b = pose({ crank, roll: 0, steer, down: 0, look: 0 })
    for (const k of [0, 1]) {
      near(b.hips[k].distanceTo(b.knees[k]), BONES.thigh, 'thigh'); near(b.knees[k].distanceTo(b.ankles[k]), BONES.shin, 'shin'); near(b.shoulders[k].distanceTo(b.elbows[k]), BONES.arm, 'arm'); near(b.elbows[k].distanceTo(b.wrists[k]), BONES.forearm, 'forearm')
      assert.ok(Math.abs(b.ankles[k].distanceTo(b.pedals[k]) - Math.hypot(0.115, 0.109)) < 0.005, 'foot off the pedal'); assert.ok(b.wrists[k].distanceTo(b.grips[k]) < 0.075, `hand off the bars by ${b.wrists[k].distanceTo(b.grips[k])}`)
      assert.ok(b.knees[k].x > (b.hips[k].x + b.ankles[k].x) / 2, 'the knee bends backwards')
    }
  }
})
test('FRQ-7: at a stop the right foot is on the ground and the hands still hold the bars', () => {
  const b = pose({ crank: 1, roll: 0, steer: 0, down: 1, look: 0 })
  assert.ok(Math.abs(b.ankles[0].y - 0.105) < 0.02, `${b.ankles[0].y}`); assert.ok(b.ankles[0].z > 0.2); for (const k of [0, 1]) assert.ok(b.wrists[k].distanceTo(b.grips[k]) < 0.075)
})
test('FRQ-7: every part is posed as often as it is drawn, and people look the same each time', () => {
  const seen = new Set<string>(); pose({ crank: 0, roll: 0, steer: 0, down: 0, look: 0 }, (p) => seen.add(p)); assert.deepEqual([...seen].sort(), [...PART_NAMES].sort())
  assert.deepEqual(outfitOf({ id: 7, tint: 0.3 }), outfitOf({ id: 7, tint: 0.3 })); assert.ok(new Set(Array.from({ length: 20 }, (_, id) => JSON.stringify(outfitOf({ id, tint: 0.5 })))).size > 15)
  assert.deepEqual([modelFor(1, 0.5), modelFor(2, 0.5), modelFor('bus', 0.5)], [2, 3, 4])
})
