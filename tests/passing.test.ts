// Drivers and a rider in their lane: nobody rushes past one who has stopped, and nobody passes too close. Apart from sim.test.ts so that both run at the same time.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { angleDiff } from '../src/geo/polyline.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { load, skip, sample } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)

test('nobody rushes past a rider who has stopped, wherever in the lane they stand', { skip }, () => {
  const g = load().graph, on = g.locate(place(-122.4305, 37.7723), undefined, (e) => e.src.name === 'Haight Street')!, e = on.edge
  for (const left of [0, 0.8, 2]) for (const seed of sample([1], [1, 2])) {
    const t = new Traffic(g, seed, 120, 0), dir = 1, me = { p: e.line.place(on.s, g.rideSide(e, dir) + left).p, heading: e.line.place(on.s).heading, v: 0 }; t.fill(me)
    for (let i = 0; i < 30 * sample(60, 200); i++) {
      t.step(1 / 30, me)
      for (const v of t.vehicles) {
        const dx = me.p[0] - v.p[0], dy = me.p[1] - v.p[1], x = Math.abs(dx * Math.cos(v.heading) + dy * Math.sin(v.heading)), gap = Math.abs(-dx * Math.sin(v.heading) + dy * Math.cos(v.heading)) - v.width / 2 - 0.3
        if (i > 300 && x < v.len / 2 && gap < 0.9) assert.ok(gap > 0 && v.v < 2.6, `${left} m left, seed ${seed}: ${gap.toFixed(2)} m at ${v.v.toFixed(1)} m/s`)
      }
    }
  }
})
test('drivers pass a rider with at least three feet, or wait behind', { skip }, () => {
  const g = load().graph
  let passes = 0, close = 0
  for (const [name, at] of [['Steiner Street', place(-122.4322, 37.7705)], ['Waller Street', place(-122.4329, 37.7711)], ['18th Street', place(-122.4262, 37.7615)], ['Haight Street', place(-122.4305, 37.7723)], ['Page Street', place(-122.4290, 37.7734)]] as [string, Vec][]) for (const seed of sample([1, 2], [1, 2, 3])) {
    const on = g.locate(at, undefined, (e) => e.src.name === name); if (!on) continue
    const e = on.edge, t = new Traffic(g, seed, 120, 0), dir = g.bikeMay(e, 1) ? 1 : -1, len = e.line.length, me = { p: e.line.place(on.s, g.rideSide(e, dir)).p, heading: 0, v: 3 }
    t.fill(me)
    for (let i = 0; i < 30 * sample(70, 150); i++) {
      const s = e.trimA + 4 + ((i * 0.1) % Math.max(4, len - e.trimA - e.trimB - 8)), q = e.line.place(dir === 1 ? s : len - s, g.rideSide(e, dir)); me.p = q.p; me.heading = q.heading + (dir === 1 ? 0 : Math.PI)
      if ((i * 0.1) % Math.max(4, len - e.trimA - e.trimB - 8) < 0.1) { t.vehicles.splice(0, t.vehicles.length, ...t.vehicles.filter((v) => Math.hypot(v.p[0] - me.p[0], v.p[1] - me.p[1]) > 14)) } // the loop back to the start is a jump, not riding
      t.step(1 / 30, me)
      for (const v of t.vehicles) {
        const x = (me.p[0] - v.p[0]) * Math.cos(v.heading) + (me.p[1] - v.p[1]) * Math.sin(v.heading), y = -(me.p[0] - v.p[0]) * Math.sin(v.heading) + (me.p[1] - v.p[1]) * Math.cos(v.heading)
        if (Math.abs(x) < 0.15 && Math.abs(y) < 4 && v.v > 3.5 && Math.abs(angleDiff(v.heading, me.heading)) < 0.5) { passes++; if (Math.abs(y) - v.width / 2 - 0.3 < 0.9) close++ }
      }
    }
  }
  assert.ok(passes >= 3, `only ${passes} passes seen`); assert.equal(close, 0, `${close} of ${passes} passes were too close`)
})
