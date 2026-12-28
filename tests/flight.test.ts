import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aboveOf, between, Flight, poseOf } from '../src/app/flight.ts'
import { FROM_FINE, FROM_TENTH, openOverview, packOverview } from '../src/world/overview.ts'

const home = { eye: [100, 50, 6] as [number, number, number], at: [105, 50, 5] as [number, number, number], fov: 62 }
const flight = () => { const f = new Flight(() => 4, [-2000, -2000, 2000, 2000]); f.resize(1600, 900); return f }
test('a pose and the eye it stands for are the same thing', () => { const back = aboveOf(poseOf(home)); for (let i = 0; i < 3; i++) { assert.ok(Math.abs(back.eye[i] - home.eye[i]) < 1e-9); assert.ok(Math.abs(back.at[i] - home.at[i]) < 1e-9) } })
test('a flight begins and ends exactly at the rider', () => { const low = poseOf(home), high = { ...low, at: [900, 0, 4] as [number, number, number], far: 3000, tilt: 0.7, turn: 2 }; for (const [s, p] of [[0, low], [1, high]] as const) { const q = between(low, high, s); assert.ok(Math.abs(q.far - p.far) < 1e-6 && Math.abs(q.at[0] - p.at[0]) < 1e-6 && Math.abs(q.tilt - p.tilt) < 1e-9) } })
test('what is under the pointer is drawn under the pointer', () => { const f = flight(); f.start([0, 0], 1); const p = f.pick(400, 600)!, q = f.projector()(p)!; assert.ok(Math.hypot(q.x - 400, q.y - 600) < 1, `${q.x}, ${q.y}`) })
test('a landing waits until the streets are there', async () => {
  const f = flight(); f.start([0, 0], 0); f.ready = false; f.land(); let down = false; void f.landed().then(() => { down = true })
  for (let i = 0; i < 900; i++) f.step(1 / 60, home); await null; assert.ok(f.up && !down)
  f.ready = true; for (let i = 0; i < 300; i++) f.step(1 / 60, home); await null; await null; assert.ok(!f.up && down)
})
test('the overview file gives back what went in, to a quarter of a metre', () => {
  const ring: [number, number][] = [[-6000.1, 5000], [-5990, 5000.3], [-5990, 5010]], head = { wide: [0, 0, 1, 1], near: [0, 0, 1, 1], tiles: ['0,0'], sources: {} } as never
  const o = openOverview(packOverview(head, [{ ring, foot: 4.2, top: 30, tile: -1, wall: 1, seed: 9 }, { ring: ring.map(([x, y]) => [-x, -y]), foot: 480, top: 500, tile: 0, wall: 0, seed: 1 }], [{ p: [10, -20], high: 8, wide: 2 }]).buffer as ArrayBuffer)
  assert.equal(o.count, 2); assert.ok(Math.abs(o.x[0] * FROM_FINE - ring[0][0]) <= 0.13 && Math.abs(o.y[3] * FROM_FINE + ring[0][1]) <= 0.13); assert.equal(o.foot[1] * FROM_TENTH, 480); assert.equal(o.tile[0], -1); assert.equal(o.trees.y[0], -20)
})
