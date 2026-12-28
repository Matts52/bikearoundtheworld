import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import * as THREE from 'three/webgpu'
import { air, NOWHERE } from '../src/render/air.ts'
import { ASIDE, BONES, PART_COUNTS, pose, STRIDE } from '../src/render/cyclists.ts'
import { BARS } from '../src/render/rider.ts'
import { angleDiff } from '../src/geo/polyline.ts'
import { Movers, outfitOf, ParkedCars } from '../src/render/movers.ts'
import { type Herd, KIND, type Model, modelFor, NAMES, readModels, standIns } from '../src/render/vehicles.ts'
import { SIZE, type Traffic, type Vehicle } from '../src/sim/traffic.ts'
import type { City } from '../src/world/city.ts'
import type { Ground } from '../src/world/ground.ts'
import { PARKED_SIZE } from '../src/world/solid.ts'

// The plain shapes always; the real ones where the pipeline has made them (npm run stock -- --only vehicles).
const FILE = new URL('../data/packs/stock/vehicles/models.bin', import.meta.url), models = standIns(), real = existsSync(FILE) ? readModels(new Uint8Array(readFileSync(FILE)).buffer) : [], sets: [string, Model[]][] = [['plain', models], ...(real.length ? [['real', real] as [string, Model[]]] : [])]
/** Corners of one kind of lamp. */
const lamps = (g: THREE.BufferGeometry, ...kinds: number[]) => { const w = g.attributes.what, p = g.attributes.position, out: THREE.Vector3[] = []; for (const i of g.index!.array) if (kinds.includes(w.getY(i))) out.push(new THREE.Vector3().fromBufferAttribute(p, i)); return out }
const triangles = (g: THREE.BufferGeometry) => g.index!.count / 3

test('FRQ-40: what you see fits the box you can hit, except mirrors', () => {
  const boxOf = (n: string) => (n === 'bus' ? [SIZE.bus] : n === 'van' || n === 'truck' ? [SIZE.van, PARKED_SIZE[2]] : ['suv', 'minivan', 'pickup'].includes(n) ? [SIZE.car, PARKED_SIZE[1]] : [SIZE.car, PARKED_SIZE[0]])
  for (const [set, list] of sets) list.forEach((m, k) => {
    assert.equal(m.name, NAMES[k]); const what = `${set} ${m.name}`, sizes = boxOf(m.name), len = Math.min(...sizes.map((s) => s[0])), width = Math.min(...sizes.map((s) => s[1])), b = m.box, low = new THREE.Box3()
    assert.ok(b.max.x <= len / 2 + 0.03 && b.min.x >= -len / 2 - 0.03, `${what}: ${b.min.x} to ${b.max.x}, box ${len / 2}`); assert.ok(b.max.x - b.min.x > len - 0.6, `${what}: too short`)
    assert.ok(b.max.z <= width / 2 + 0.1 && b.min.z >= -width / 2 - 0.1, `${what}: mirrors to ${b.max.z}, box ${width / 2}`)
    const p = m.whole.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.6) low.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i))
    assert.ok(low.max.z <= width / 2 + 0.03 && low.min.z >= -width / 2 - 0.03, `${what}: body to ${low.max.z}, box ${width / 2}`); assert.ok(Math.abs(b.min.y) < 0.02, `${what}: wheels at ${b.min.y}`)
    for (const g of [m.near, m.glass, m.whole, m.mid, m.far, m.wheel]) for (const a of Object.values(g.attributes)) assert.ok((a.array as Float32Array).every(Number.isFinite), `${what}: a broken corner`)
    assert.ok(triangles(m.whole) + triangles(m.glass) < 12000, `${what} near: ${triangles(m.whole)}`); if (set === 'real') { assert.ok(triangles(m.mid) < 2800, `${what} mid: ${triangles(m.mid)}`); assert.ok(triangles(m.far) < 560, `${what} far: ${triangles(m.far)}`) }
  })
})
test('FRQ-40: lamps are at the right ends and on both sides, near and far', () => {
  for (const [set, list] of sets) for (const m of list) for (const [level, g] of [['near', m.near], ['mid', m.mid], ['far', m.far]] as const) {
    const what = `${set} ${m.name} ${level}`, red = lamps(g, KIND.tail), white = lamps(g, KIND.head)
    assert.ok(red.length && white.length, `${what}: ${red.length} red, ${white.length} white`); assert.ok(red.every((p) => p.x < 0.1), `${what}: red in front`); assert.ok(white.every((p) => p.x > -0.1), `${what}: white behind`)
    for (const way of [1, -1]) for (const end of [1, -1]) assert.ok(lamps(g, KIND.head, KIND.tail, KIND.amber).some((p) => p.x * end > 0 && p.z * way > 0.3), `${what}: nothing to signal with at end ${end}, side ${way}`)
  }
})
test('FRQ-40: cabs are New York\'s only, and the same shade is always the same car', () => {
  const some = (city: string, moving: boolean) => Array.from({ length: 4000 }, (_, i) => NAMES[modelFor(0, i / 4000, city, moving)])
  for (const city of ['sf-wiggle', 'saskatoon', 'baku']) assert.ok(!some(city, true).includes('taxi'), city)
  const share = some('new-york', true).filter((n) => n === 'taxi').length / 4000; assert.ok(share > 0.3 && share < 0.5, `${share}`); assert.deepEqual(some('baku', true), some('baku', true))
})
/** Every list of vehicles something draws. */
const herds = (o: unknown) => (o as { kinds: { all: Herd[] }[] }).kinds.flatMap((k) => k.all)
test('FRQ-7: wheels of every size turn smoothly, and stand still when the game does', () => {
  const flat = { ground: { height: () => 0, grade: () => 0 } } as unknown as City
  for (const kind of ['car', 'van', 'bus'] as const) {
    const movers = new Movers(flat, 4), v = { id: 1, kind, tint: 0.3, len: SIZE[kind][0], width: SIZE[kind][1], p: [0, 0], was: [0, 0], heading: 0, wasHeading: 0, v: 6, braking: false, blink: 0 } as unknown as Vehicle, traffic = { time: 0, vehicles: [v] } as unknown as Traffic
    const angle = () => { const w = herds(movers).find((h) => h.size === 4)!.look(0); return Math.atan2(w.row1[0], w.row0[0]) }
    movers.update(traffic, 0, [0, 0], 1 / 60); let was = angle(), first = 0
    for (let i = 0; i < 120; i++) { v.p = [v.p[0] + 0.1, 0]; v.was = v.p; movers.update(traffic, 0, [0, 0], 1 / 60); const now = angle(), step = angleDiff(now, was); if (!i) first = step; assert.ok(step < 0 && Math.abs(step - first) < 1e-3, `${kind} frame ${i}: ${step}, not ${first}`); was = now }
    v.p = v.was = [v.p[0] - 0.05, 0]; movers.update(traffic, 0, [0, 0], 0); assert.ok(Math.abs(angleDiff(angle(), was)) < 1e-6, `${kind}: turned while paused`)
  }
})
test('a moving car says how far it came since the last frame, and one that has just appeared or stands still says nothing', () => {
  const flat = { ground: { height: () => 0, grade: () => 0 } } as unknown as City, movers = new Movers(flat, 4), v = { id: 9, kind: 'car', tint: 0.3, p: [0, 0], was: [0, 0], heading: 0, wasHeading: 0, v: 6, braking: false, blink: 0, len: 4.6, width: 1.8 } as unknown as Vehicle
  const traffic = { time: 0, vehicles: [v] } as unknown as Traffic, came = () => { movers.update(traffic, 1, [0, 0], 1 / 60); return [...herds(movers).find((h) => h.size === 1)!.look(0).came].map((x) => +x.toFixed(3) + 0) }
  assert.deepEqual(came(), [0, 0, 0]); v.p = v.was = [0.1, 0.2]; assert.deepEqual(came(), [0.1, 0, -0.2]); assert.deepEqual(came(), [0, 0, 0])
})
test('FRQ-7: braking and signalling reach the picture, each on its own side', () => {
  const flat = { ground: { height: () => 0, grade: () => 0 } } as unknown as City, movers = new Movers(flat, 4)
  for (const [blink, side] of [[1, -1], [2, 1], [0, 0]]) {
    const v = { id: 5, kind: 'car', tint: 0.3, p: [0, 0], was: [0, 0], heading: 0, wasHeading: 0, v: 0, braking: true, blink, len: 4.6, width: 1.8 } as unknown as Vehicle; movers.update({ time: 0, vehicles: [v] } as unknown as Traffic, 0, [0, 0], 1 / 60)
    const c = herds(movers).find((h) => h.size === 1)!.look(0); assert.equal(c.brake, 1); assert.equal(c.blink, side) // z runs to the right
  }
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
  assert.equal(NAMES[modelFor('bus', 0.5)], 'bus')
})
test('on foot beside the bike: bones keep their length, hands hold the bars, and a foot on the ground neither slides nor sinks', () => {
  const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}, not ${b}`), n = 60
  for (const go of [0, 0.5, 1]) for (const steer of [-BARS / 2, 0, BARS / 2]) for (let i = 0; i < n; i++) {
    const at = (step: number) => pose({ crank: 0.7, roll: 0, steer, down: 1, look: 0, beside: 1, step, go }), b = at(i / n), next = at((i + 1) / n)
    for (const k of [0, 1]) {
      near(b.hips[k].distanceTo(b.knees[k]), BONES.thigh, 0.002, 'thigh'); near(b.knees[k].distanceTo(b.ankles[k]), BONES.shin, 0.002, 'shin'); near(b.shoulders[k].distanceTo(b.elbows[k]), BONES.arm, 0.002, 'arm'); near(b.elbows[k].distanceTo(b.wrists[k]), BONES.forearm, 0.002, 'forearm')
      assert.ok(b.wrists[k].distanceTo(b.grips[k]) < 0.1, 'hand off the bars'); assert.ok(b.ankles[k].y > 0.09, `foot in the ground: ${b.ankles[k].y}`); assert.ok(b.knees[k].x > (b.hips[k].x + b.ankles[k].x) / 2 - 0.001, 'the knee bends backwards')
      near(b.ankles[k].z, -ASIDE + (k ? -0.09 : 0.09), 0.02, 'foot under the bike')
      // Flat on the ground it goes back by as much as the bike goes on.
      const t = (i / n + (k ? 0.5 : 0)) % 1; if (go === 1 && t > 0.12 && t < 0.36) near(b.ankles[k].x - next.ankles[k].x, STRIDE / n, 0.002, 'a foot that slides')
      if (go === 1 && t > 0.2 && t < 0.4) assert.ok(b.hips[k].distanceTo(b.ankles[k]) > 0.8, `a crouch: ${b.hips[k].distanceTo(b.ankles[k])}`)
    }
  }
  const crank = { crank: 0.7, roll: 0, steer: 0.1, down: 0.4, look: 0 }; assert.deepEqual(pose(crank), pose({ ...crank, beside: 0, step: 0.4, go: 1 }))
})
test('a vehicle the camera is inside is left out of the picture, whole, and no other is', () => {
  const flat = { ground: { height: () => 0, grade: () => 0 } } as unknown as City, IN = (m: THREE.Vector3) => { const p = m.applyMatrix4(air.inside.value); return Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1 }
  const v = (id: number, kind: 'car' | 'van' | 'bus', x: number, y: number, heading: number) => ({ id, kind, tint: 0.3, len: SIZE[kind][0], width: SIZE[kind][1], p: [x, y], was: [x, y], heading, wasHeading: heading, v: 0, braking: true, blink: 0 }) as unknown as Vehicle
  for (const kind of ['van', 'bus', 'car'] as const) for (const heading of [0, 0.7, -2]) {
    const movers = new Movers(flat, 30), far = SIZE[kind][0] / 2 + 1, own = v(1, kind, -Math.cos(heading) * far, -Math.sin(heading) * far, heading), beside = v(2, 'car', own.p[0] - Math.sin(heading) * 3, own.p[1] + Math.cos(heading) * 3, heading), queue = Array.from({ length: 18 }, (_, i) => v(3 + i, 'car', 15 * Math.cos(i), 15 * Math.sin(i), i))
    const traffic = { time: 0, vehicles: [...queue, beside, own] } as unknown as Traffic, height = kind === 'car' ? 1.2 : 1.9, eye = new THREE.Vector3(own.p[0], height, -own.p[1])
    movers.update(traffic, 1, [0, 0], 1 / 60); movers.lookFrom(eye)
    const m = models[modelFor(kind === 'bus' ? 'bus' : kind === 'van' ? 2 : (0.3 * 10) % 1 < 0.5 ? 0 : 1, 0.3, '', true)], b = m.box, put = (o: Vehicle, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.heading).add(new THREE.Vector3(o.p[0], 0, -o.p[1]))
    for (const x of [b.min.x, 0, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) assert.ok(IN(put(own, x, y, z)), `${kind}: a corner of it stays`)
    for (const x of [-2, 0, 2]) assert.ok(!IN(put(beside, x, 0.8, 0)), `${kind}: the car beside it goes too`)
    // Over the roof. A van or bus there still fills the view; a car, whose roof is far below, is seen. Beside the rider's lane all are.
    const over = (up: number, side = 0) => { movers.lookFrom(new THREE.Vector3(own.p[0] - Math.sin(heading) * side, b.max.y + up, -(own.p[1] + Math.cos(heading) * side))); return IN(put(own, 0, 1, 0)) }
    assert.equal(over(0.2), true); assert.equal(over(0.35), kind !== 'car'); assert.equal(over(0.55), kind !== 'car'); assert.equal(over(0.8), false); assert.equal(over(0.35, b.max.z + 0.5), false)
    movers.lookFrom(new THREE.Vector3(eye.x, 9, eye.z)); assert.deepEqual(air.inside.value.elements, NOWHERE.elements); assert.ok(!IN(put(own, 0, 1, 0)))
  }
})
test('a parked car that holds the camera goes, and is back when the camera has left it', () => {
  const cars = new ParkedCars({ height: () => 0, grade: () => 0 } as unknown as Ground), list = [0, 7, 14].map((x) => ({ p: [x, 0] as [number, number], heading: 0, len: PARKED_SIZE[2][0], width: PARKED_SIZE[2][1], tint: 0.5, shape: 2 as const })), work = cars.build(list); let s = work.next(); while (!s.done) s = work.next()
  cars.add('0,0', s.value); cars.update([10, 0], { fine: 60, reach: 1 } as never)
  // Which of the three can be seen, by the full bodies and by their glass.
  const seen = () => { const near = herds(cars).filter((h) => h.size); return [0, 7, 14].map((x) => near.map((h) => Array.from({ length: h.size }, (_, i) => h.look(i)).find((c) => Math.abs(c.x - x) < 0.01)!.there)) }, look = (x: number, y: number, z: number) => { cars.lookFrom(new THREE.Vector3(x, y, z)); return seen() }
  assert.deepEqual(look(10.5, 1.9, 0), [[1, 1], [1, 1], [1, 1]]); assert.deepEqual(look(7.5, 1.9, 0.2), [[1, 1], [0, 0], [1, 1]])
  assert.deepEqual(look(14, 1.9, 0), [[1, 1], [1, 1], [0, 0]]); assert.deepEqual(look(10.5, 1.9, 0), [[1, 1], [1, 1], [1, 1]])
})
