// One ride over a river, end to end, in traffic. Each is tested in a file of its own, so they run side by side.
import assert from 'node:assert/strict'
import { projection } from '../src/geo/coords.ts'
import { Line } from '../src/geo/polyline.ts'
import { wayThrough } from '../src/sim/way.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { outOfBox, Solid } from '../src/world/solid.ts'
import { type newYork, sample } from './load.ts'

export function crossing(city: typeof newYork, stops: [number, number][], electric: boolean, /** Lower than this, metres, is down in the river. */ dry: number) {
  const c = city.load(), { toLocal } = projection(c.info.origin), all = wayThrough(c, stops.map((p) => toLocal(...p)))!, high = all.pts.map((p, i) => (c.ground.height(...p, Infinity) - c.ground.height(...p) > 1 ? i : -1)).filter((i) => i >= 0)
  const ends: [number, number] = sample([Math.max(0, high[0] - 40), high.at(-1)! + 40], [0, all.pts.length])
  // A sample is the bridge itself, from a little before it to a little after.
  const line = new Line(all.pts.slice(...ends)), pts = line.pts, n = Math.ceil(line.length / 4), z = c.ground.follow(Array.from({ length: n + 1 }, (_, i) => line.place((line.length * i) / n).p), ends[0] ? undefined : all.z0)
  const pilot = new Pilot(c.graph, pts, (e, p, s) => c.ground.level(e, p, z[Math.min(n, Math.round((s / line.length) * n))])), q = line.place(2), b = newBike(q.p, q.heading, z[0]), t = new Traffic(c.graph, 3, ...sample<[number, number, number]>([30, 6, 30], [80, 14, 90]), c.ground), solid = new Solid(c.graph, c.info.tiles.size, undefined, c.ground, c.streets.areas); for (const k of c.info.tiles.have) { const [i, j] = k.split(',').map(Number), w = c.info.tiles.size; if (pts.some((p) => Math.abs(p[0] - (i + 0.5) * w) < w && Math.abs(p[1] - (j + 0.5) * w) < w)) solid.open(k, city.tile(k)) } t.fill(b); if (electric || sample(true, false)) pilot.top = 8.9
  let over = 0, hits = 0, wet = 0
  for (let k = 0; !pilot.done; k++) {
    assert.ok(k / 60 < line.length / 1.5 + 200, `stuck after ${Math.round(pilot.s)} of ${Math.round(line.length)} m`)
    stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, c.ground, null, electric)
    if (solid.push(b.p, 0.32, b.z)) hits++
    if (k % 2) t.step(1 / 30, b)
    if (b.z - c.ground.height(...b.p) > 4) over++
    if (b.z < dry) wet++
    if (b.v > 0.5 && t.vehicles.some((v) => Math.abs((v.z ?? b.z) - b.z) < 2 && outOfBox(b.p, 0.25, v.p, v.heading, v.len, v.width))) hits++
  }
  assert.ok(over > 60 * 20, `only ${over / 60} s high above the river`)
  assert.equal(wet, 0, 'never down in the river'); assert.ok(hits < 12, `${hits / 60} s against something`)
}
