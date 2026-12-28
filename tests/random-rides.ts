// Whole rides by the pilot between random places, in traffic and among people. Three test files share the seven rides, so they run at the same time.
import assert from 'node:assert/strict'
import { angleDiff, Line } from '../src/geo/polyline.ts'
import { rng } from '../src/geo/random.ts'
import { wayThrough } from '../src/sim/way.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { outOfBox } from '../src/world/solid.ts'
import { load, sample, somewhere } from './load.ts'

/** Rides `from` to `to` of the seven, counting from 1. */
export function randomRides(from: number, to: number) {
  const c = load(), chance = rng(77)
  let rides = 0, passes = 0
  for (let i = 0; rides < to; i++) {
    const p = () => somewhere(chance), r = wayThrough(c, [p(), p()]), length = r ? new Line(r.pts).length : 0
    if (!r || length < 600 || length > sample(1300, 2200)) continue
    if (++rides < from) continue
    const electric = rides % 2 === 0, pilot = new Pilot(c.graph, r.pts), q = pilot.line.place(2), b = newBike(q.p, q.heading), t = new Traffic(c.graph, i + 1, 80, 14, 90); t.fill(b); if (electric) pilot.top = 8.9
    for (let time = 0; !pilot.done; time += 1 / 30) {
      assert.ok(time < length / 1.5 + 300, `ride ${i} stuck after ${Math.round(pilot.s)} of ${Math.round(length)} m`)
      for (let k = 0; k < 2; k++) stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, c.ground, null, electric)
      t.step(1 / 30, b)
      if (b.v > 1) for (const w of t.people.list) assert.ok(!outOfBox(w.p, 0.15, b.p, b.heading, 1.8, 0.5), `ride ${i}: the pilot rode into someone on foot at ${Math.round(pilot.s)} m`)
      for (const v of t.vehicles) {
        const dx = b.p[0] - v.p[0], dy = b.p[1] - v.p[1]
        if (v.kind === 'bike' || Math.abs(dx) > 9 || Math.abs(dy) > 9 || v.v < 1) continue
        assert.ok(!outOfBox(b.p, 0.25, v.p, v.heading, v.len, v.width), `ride ${i}: a ${v.kind} at ${v.v.toFixed(1)} m/s hit the rider at ${Math.round(pilot.s)} m`)
        const x = dx * Math.cos(v.heading) + dy * Math.sin(v.heading), y = Math.abs(-dx * Math.sin(v.heading) + dy * Math.cos(v.heading))
        // Three feet is owed to a rider holding their line. One who steers toward a car must still not be touched, which is checked above.
        if (v.v > 2 && v.v > b.v + 0.5 && y < 4 && Math.abs(x) < v.v / 60 + 0.02 && Math.abs(angleDiff(v.heading, b.heading)) < 0.1) { passes++; assert.ok(y - v.width / 2 - 0.3 > 0.9, `ride ${i}: passed with ${(y - v.width / 2 - 0.3).toFixed(2)} m at ${Math.round(pilot.s)} m`) }
      }
    }
  }
  assert.ok(passes > (from === to ? -1 : sample(-1, 0)), `${passes} passes`) // over several whole rides somebody must come by, or nothing was tested; in one ride, or the short sample, nobody need
}
