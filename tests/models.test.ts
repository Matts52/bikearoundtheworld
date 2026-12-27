import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { BONES, PART_COUNTS, pose } from '../src/render/cyclists.ts'
import { BARS } from '../src/render/rider.ts'
import { angleDiff } from '../src/geo/polyline.ts'
import { Movers, outfitOf } from '../src/render/movers.ts'
import { STUFF } from '../src/render/finish.ts'
import { modelFor, vehicleModels } from '../src/render/vehicles.ts'
import { SIZE, type Traffic, type Vehicle } from '../src/sim/traffic.ts'
import type { City } from '../src/world/city.ts'
import { PARKED_SIZE } from '../src/world/solid.ts'

const models = vehicleModels(), triangles = (g: THREE.BufferGeometry) => g.index!.count / 3
const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute)

test('FRQ-7: what you see fits the box you can hit, except mirrors', () => {
  const kinds: [string, number, readonly [number, number][]][] = [['saloon', 0, [SIZE.car, PARKED_SIZE[0]]], ['hatchback', 1, [SIZE.car, PARKED_SIZE[0]]], ['estate', 2, [SIZE.car, PARKED_SIZE[1]]], ['van', 3, [SIZE.van, PARKED_SIZE[2]]], ['bus', 4, [SIZE.bus]]]
  for (const [name, k, sizes] of kinds) {
    const m = models[k], len = Math.min(...sizes.map((s) => s[0])), width = Math.min(...sizes.map((s) => s[1])), far = box(m.farBody).union(box(m.farRest)), near = box(m.body).union(box(m.whole)), lamps = box(m.brake).union(box(m.left)).union(box(m.right))
    for (const [what, b] of [['far', far], ['near', near], ['lamps', lamps]] as const) {
      assert.ok(b.max.x <= len / 2 + 0.03 && b.min.x >= -len / 2 - 0.03, `${name} ${what}: ${b.min.x} to ${b.max.x}, box ${len / 2}`)
      assert.ok(b.max.z <= width / 2 + (what === 'near' ? 0.05 : 0.03) && b.min.z >= -width / 2 - (what === 'near' ? 0.05 : 0.03), `${name} ${what}: ${b.min.z} to ${b.max.z}, box ${width / 2}`)
      if (what !== 'lamps') assert.ok(b.max.x - b.min.x > len - 0.5, `${name} ${what}: too short`)
    }
    for (const g of Object.values(m)) if (g instanceof THREE.BufferGeometry) for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) assert.ok((a.array as Float32Array).every(Number.isFinite), `${name}: a broken corner`)
    assert.ok(Math.abs(near.min.y) < 0.01, `${name}: wheels at ${near.min.y}`)
    assert.ok(triangles(m.farBody) + triangles(m.farRest) < (name === 'bus' ? 2000 : 1500), `${name} far: ${triangles(m.farBody) + triangles(m.farRest)}`)
    assert.ok(triangles(m.body) + triangles(m.whole) < 14000, `${name} near: ${triangles(m.body) + triangles(m.whole)}`)
  }
})
/** Lit area seen from straight ahead or behind, square metres, at one end of the car. */
const facing = (g: THREE.BufferGeometry, end: 1 | -1, reach: number) => {
  const p = g.attributes.position, id = g.index!; let sum = 0
  for (let i = 0; i < id.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => id.getX(i + k)); if (end * p.getX(a) > reach) sum += Math.abs((p.getY(b) - p.getY(a)) * (p.getZ(c) - p.getZ(a)) - (p.getY(c) - p.getY(a)) * (p.getZ(b) - p.getZ(a))) / 2 }
  return sum
}
test('FRQ-7: lit lamps are at least as large as the plain blocks they replaced', () => {
  models.forEach((m, k) => {
    const reach = box(m.body).max.x - 0.6
    for (const lamp of [m.left, m.right]) for (const end of [1, -1] as const) assert.ok(facing(lamp, end, reach) >= 0.045, `model ${k}, end ${end}: ${facing(lamp, end, reach)}`)
    assert.ok(facing(m.brake, -1, 0) >= 0.09, `model ${k} brakes: ${facing(m.brake, -1, 0)}`)
  })
})
test('FRQ-7: wheels of every size turn smoothly, and stand still when the game does', () => {
  const flat = { ground: { height: () => 0, grade: () => 0 } } as unknown as City
  for (const kind of ['car', 'van', 'bus'] as const) {
    const movers = new Movers(flat, 4), v = { id: 1, kind, tint: 0.3, len: SIZE[kind][0], width: SIZE[kind][1], p: [0, 0], was: [0, 0], heading: 0, wasHeading: 0, v: 6, braking: false, blink: 0 } as unknown as Vehicle, traffic = { time: 0, vehicles: [v] } as unknown as Traffic
    const angle = () => { const w = movers.group.children.find((c) => (c as THREE.InstancedMesh).count === 4) as THREE.InstancedMesh, m = new THREE.Matrix4(); w.getMatrixAt(0, m); return Math.atan2(m.elements[1], m.elements[0]) }
    movers.update(traffic, 0, [0, 0], 1 / 60); let was = angle(), first = 0
    for (let i = 0; i < 120; i++) { v.p = [v.p[0] + 0.1, 0]; v.was = v.p; movers.update(traffic, 0, [0, 0], 1 / 60); const now = angle(), step = angleDiff(now, was); if (!i) first = step; assert.ok(step < 0 && Math.abs(step - first) < 1e-3, `${kind} frame ${i}: ${step}, not ${first}`); was = now }
    v.p = v.was = [v.p[0] - 0.05, 0]; movers.update(traffic, 0, [0, 0], 0); assert.ok(Math.abs(angleDiff(angle(), was)) < 1e-6, `${kind}: turned while paused`)
  }
})
test('FRQ-7: indicators are on the side they point to', () => {
  for (const m of models) { assert.ok(box(m.left).max.z < 0); assert.ok(box(m.right).min.z > 0) }
})
test('FRQ-7: bones keep their length and hands and feet stay put through a whole pedal turn', () => {
  const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 0.002, `${what}: ${a}, not ${b}`)
  for (const steer of [-BARS, 0, BARS]) for (let i = 0; i < 48; i++) {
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
  const seen: Record<string, number> = {}; pose({ crank: 0, roll: 0, steer: 0, down: 0, look: 0 }, (p) => { seen[p] = (seen[p] ?? 0) + 1 }); assert.deepEqual(seen, PART_COUNTS)
  assert.deepEqual(outfitOf({ id: 7, tint: 0.3 }), outfitOf({ id: 7, tint: 0.3 })); assert.ok(new Set(Array.from({ length: 20 }, (_, id) => JSON.stringify(outfitOf({ id, tint: 0.5 })))).size > 15)
  assert.deepEqual([modelFor(1, 0.5), modelFor(2, 0.5), modelFor('bus', 0.5)], [2, 3, 4])
})
test('FRQ-5: at dusk head and tail lamps light up, and no car seems to signal', () => {
  models.forEach((m, k) => {
    for (const g of [m.rest, m.farRest]) {
      const f = g.attributes.finish, c = g.attributes.color, p = g.attributes.position, ends = new Set<number>()
      for (let i = 0; i < f.count; i++) if (Math.abs(f.getX(i) - STUFF.lamp[0]) < 0.004) {
        const red = c.getY(i) < 0.06, white = Math.min(c.getX(i), c.getY(i), c.getZ(i)) > 0.7
        assert.ok(red || white, `model ${k}: an amber lamp would glow`); assert.equal(red, p.getX(i) < 0, `model ${k}: white in front, red behind`); ends.add(Math.sign(p.getX(i)))
      }
      assert.equal(ends.size, 2, `model ${k}: lamps at both ends`)
    }
  })
})
