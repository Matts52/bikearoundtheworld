import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aboveOf, between, Flight, poseOf } from '../src/app/flight.ts'
import { FROM_TENTH, openOverview, packOverview } from '../src/world/overview.ts'

const home = { eye: [100, 50, 6] as [number, number, number], at: [105, 50, 5] as [number, number, number], fov: 62 }
const flight = () => { const f = new Flight(() => 4, [-2000, -2000, 2000, 2000]); f.resize(1600, 900); return f }
test('a pose and the eye it stands for are the same thing', () => { const back = aboveOf(poseOf(home)); for (let i = 0; i < 3; i++) { assert.ok(Math.abs(back.eye[i] - home.eye[i]) < 1e-9); assert.ok(Math.abs(back.at[i] - home.at[i]) < 1e-9) } })
test('a flight begins and ends exactly at the rider', () => { const low = poseOf(home), high = { ...low, at: [900, 0, 4] as [number, number, number], far: 3000, tilt: 0.7, turn: 2 }; for (const [s, p] of [[0, low], [1, high]] as const) { const q = between(low, high, s); assert.ok(Math.abs(q.far - p.far) < 1e-6 && Math.abs(q.at[0] - p.at[0]) < 1e-6 && Math.abs(q.tilt - p.tilt) < 1e-9) } })
test('what is under the pointer is drawn under the pointer', () => { const f = flight(); f.start([0, 0], 1); const p = f.pick(400, 600)!, q = f.projector()(p)!; assert.ok(Math.hypot(q.x - 400, q.y - 600) < 1, `${q.x}, ${q.y}`) })
test('dragging keeps the ground under the pointer in every frame, over hills and while zooming', () => {
  const f = new Flight((x, y) => 60 + 60 * Math.sin(x / 300) * Math.cos(y / 250), [-4000, -4000, 4000, 4000]); f.resize(1600, 900); f.start([0, 0], 1)
  for (let i = 0; i < 60; i++) f.step(1 / 60, home)
  const p = f.pick(400, 500)!; f.grab(400, 500); let z = f.pose.at[2], bob = 0
  for (let i = 1; i <= 60; i++) { const x = 400 + i * 10, y = 500 + i * 2; f.pull(x, y); if (i === 30) f.zoom(0.8, x, y); f.step(1 / 60, home); const q = f.projector()(p)!; assert.ok(Math.hypot(q.x - x, q.y - y) < 0.5, `frame ${i}: ${q.x}, ${q.y}`); bob = Math.max(bob, Math.abs(f.pose.at[2] - z)); z = f.pose.at[2] }
  assert.ok(bob < 6, `the eye jumps ${bob.toFixed(1)} m in a frame`)
})
test('let go in motion, the ground runs on and comes to rest; after a pause or with calm it stays', () => {
  const run = (rested: boolean, calm: boolean) => { const f = flight(); f.start([0, 0], 1, calm); f.grab(400, 500); for (let i = 1; i <= 20; i++) { f.pull(400 + i * 10, 500); f.step(1 / 60, home) }
    const was = [...f.pose.at], steps: number[] = []; f.letGo(rested); for (let i = 0, a = was; i < 120; i++) { f.step(1 / 60, home); steps.push(Math.hypot(f.pose.at[0] - a[0], f.pose.at[1] - a[1])); a = [...f.pose.at] } return steps }
  const on = run(false, false); assert.ok(on[0] > 5); for (let i = 1; i < on.length; i++) assert.ok(on[i] <= on[i - 1] + 1e-9); assert.equal(on.at(-1), 0)
  for (const s of [run(true, false), run(false, true)]) assert.ok(Math.max(...s) < 1e-6)
})
test('north up turns the shortest way round, and the place in the middle stays', () => {
  const f = flight(); f.start([100, 200], 1); f.swing(Math.PI * 4 - 0.4, 0); for (let i = 0; i < 300; i++) f.step(1 / 60, home)
  const was = f.pose.turn; f.face(Math.PI / 2); for (let i = 0; i < 300; i++) f.step(1 / 60, home)
  assert.ok(Math.abs(Math.sin(f.pose.turn - Math.PI / 2)) < 1e-6 && Math.cos(f.pose.turn - Math.PI / 2) > 0); assert.ok(Math.abs(f.pose.turn - was) <= Math.PI); assert.ok(Math.hypot(f.pose.at[0] - 100, f.pose.at[1] - 200) < 1e-6)
})
test('a hand at the horizon does not throw the city away', () => {
  const f = flight(); f.start([0, 0], 1); f.swing(0, -1); for (let i = 0; i < 120; i++) f.step(1 / 60, home)
  f.grab(800, 5); for (let i = 0; i < 40; i++) { const a = [...f.pose.at]; f.pull(800, 5 + i * 5); f.step(1 / 60, home); assert.ok(Math.hypot(f.pose.at[0] - a[0], f.pose.at[1] - a[1]) < f.pose.far * 0.3) }
})
test('a landing waits until the streets are there', async () => {
  const f = flight(); f.start([0, 0], 0); f.ready = false; f.land(); let down = false; void f.landed().then(() => { down = true })
  for (let i = 0; i < 900; i++) f.step(1 / 60, home); await null; assert.ok(f.up && !down)
  f.ready = true; for (let i = 0; i < 300; i++) f.step(1 / 60, home); await null; await null; assert.ok(!f.up && down)
})
test('a city that reaches past 8 km keeps its far houses where they are, to half a metre, and the others keep their quarters', () => {
  const head = { wide: [0, 0, 1, 1], near: [0, 0, 1, 1], tiles: ['0,0'], sources: {} } as never, file = (far: number) => openOverview(packOverview(head, [{ ring: [[far, -far], [far + 9, -far], [far, 8.3 - far]], foot: 1, top: 5, tile: 0, wall: 0, seed: 1 }], []).buffer as ArrayBuffer)
  const near = file(8000), long = file(13100.3); assert.equal(near.grain, 0.25); assert.equal(long.grain, 0.5)
  assert.ok(Math.abs(long.x[0] * long.grain - 13100.3) <= 0.26 && Math.abs(long.y[0] * long.grain + 13100.3) <= 0.26); assert.throws(() => file(17000), /too far/)
})
test('the overview file gives back what went in, to a quarter of a metre', () => {
  const ring: [number, number][] = [[-6000.1, 5000], [-5990, 5000.3], [-5990, 5010]], head = { wide: [0, 0, 1, 1], near: [0, 0, 1, 1], tiles: ['0,0'], sources: {} } as never
  const o = openOverview(packOverview(head, [{ ring, foot: 4.2, top: 30, tile: -1, wall: 1, seed: 9 }, { ring: ring.map(([x, y]) => [-x, -y]), foot: 480, top: 500, tile: 0, wall: 0, seed: 1 }], [{ p: [10, -20], high: 8, wide: 2 }]).buffer as ArrayBuffer)
  assert.equal(o.count, 2); assert.ok(Math.abs(o.x[0] * o.grain - ring[0][0]) <= 0.13 && Math.abs(o.y[3] * o.grain + ring[0][1]) <= 0.13); assert.equal(o.foot[1] * FROM_TENTH, 480); assert.equal(o.tile[0], -1); assert.equal(o.trees.y[0], -20)
})
