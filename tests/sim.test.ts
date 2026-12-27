import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { angleDiff } from '../src/geo/polyline.ts'
import { type Input, newBike, REST, stepBike, TURN } from '../src/sim/bike.ts'
import { light, TIMING } from '../src/sim/signals.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { steadySpeed } from '../src/world/effort.ts'
import type { Ground } from '../src/world/ground.ts'
import type { Junction } from '../src/world/graph.ts'
import { outOfBox } from '../src/world/solid.ts'
import { load, skip } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const slope = (g: number) => ({ height: (x: number) => x * g, grade: (_x: number, _y: number, h: number) => g * Math.cos(h) }) as unknown as Ground
const ride = (seconds: number, input: Partial<Input>, g = 0, start = newBike([0, 0], 0)) => { for (let i = 0; i < seconds * 60; i++) stepBike(start, { ...REST, ...input }, 1 / 60, slope(g), 'road', 175, null); return start }

test('W-5: the bike settles at the speed the power gives, on the flat and downhill', () => {
  assert.ok(Math.abs(ride(90, { pedal: 1 }).v - steadySpeed(175, 0, 30)) < 0.1)
  const up = ride(120, { pedal: 1 }, 0.02); assert.ok(Math.abs(up.v / steadySpeed(175, 0.02, 30) - 1) < 0.05, `${up.v}`)
})
test('the electric bike cruises at 20 mph, reaches 25 with a push, and helps most uphill', () => {
  const go = (seconds: number, push: boolean, g: number) => { const b = newBike([0, 0], 0); for (let i = 0; i < seconds * 60; i++) stepBike(b, { ...REST, pedal: 1, push }, 1 / 60, slope(g), 'road', 175, null, true); return b }
  const mph = (b: { v: number }) => b.v * 2.237
  assert.ok(Math.abs(mph(go(40, false, 0)) - 20) < 0.7, `${mph(go(40, false, 0))}`); assert.ok(Math.abs(mph(go(30, true, 0)) - 25) < 0.8, `${mph(go(30, true, 0))}`)
  assert.ok(go(4, false, 0).v > 1.25 * ride(4, { pedal: 1 }).v); assert.ok(go(40, false, 0.1).v > 1.8 * ride(40, { pedal: 1 }, 0.1).v)
  assert.ok(Math.abs(go(40, false, 0.05).v - steadySpeed(175, 0.05, 30, undefined, true)) < 0.1)
})
test('hills tire, rest recovers, and an empty rider still gets up', () => {
  const b = ride(90, { pedal: 1, push: true }, 0.08); assert.ok(b.legs < 0.1, `legs ${b.legs}`); assert.ok(b.v > 0.7)
  const before = b.legs; ride(60, {}, 0, b); assert.ok(b.legs > before + 0.2)
})
test('brakes stop within a believable distance and the bike never rolls back', () => {
  const b = ride(40, { pedal: 1 }), x = b.p[0], v = b.v; for (let i = 0; i < 300 && b.v > 0; i++) stepBike(b, { ...REST, brake: 0.4 }, 1 / 60, slope(0), 'road', 175, null)
  const d = b.p[0] - x; assert.ok(d > (v * v) / 12 && d < (v * v) / 2, `${d.toFixed(1)} m from ${v.toFixed(1)} m/s`)
  const still = ride(10, {}, 0.12); assert.ok(Math.abs(still.p[0]) < 0.01)
})
test('the bike turns round in a narrow street when slow, and widens its bend with speed', () => {
  const held = (v: number) => { const b = newBike([0, 0], 0); for (let i = 0; i < 120; i++) { b.v = v; stepBike(b, { ...REST, steer: 1 }, 1 / 60, slope(0), 'road', 175, null) } return b }
  let last = 0
  for (const v of [0.8, 1.5, 2.4, 4, 6.8, 11]) {
    const b = held(v), r = v / b.yaw; assert.ok(r > last - 0.01, `${r} m at ${v} m/s`); last = r
    assert.ok(b.lean < Math.atan(TURN.grip / 9.81) + 0.01, `leans ${b.lean} at ${v} m/s`)
  }
  assert.ok(Math.abs(1.5 / held(1.5).yaw - 1.2) < 0.05)
  // Pedalling all the way round from a slow roll, starting from straight.
  const b = newBike([0, 0], 0); b.v = 1.5; let wide = 0
  for (let i = 0; i < 600 && b.heading >= 0; i++) { stepBike(b, { ...REST, pedal: 1, steer: 1 }, 1 / 60, slope(0), 'road', 175, null); wide = Math.max(wide, b.p[1]) }
  assert.ok(b.heading < 0 && wide < 3.5, `${wide} m wide`)
})
test('signals never give green to two groups at once, and always clear between', () => {
  for (const groups of [2, 3]) for (let t = 0; t < 200; t += 0.25) {
    const lit = Array.from({ length: groups }, (_, g) => light({ id: 5, groups } as Junction, g, t)).filter((l) => l.light !== 'red')
    assert.ok(lit.length <= 1)
  }
  assert.ok(TIMING.yellow >= 3)
})
const world = (seed: number, at: Vec, seconds: number, cars = 90) => { const t = new Traffic(load().graph, seed, cars, 12), me = { p: at, heading: 0, v: 0 }; t.fill(me); for (let i = 0; i < seconds * 30; i++) t.step(1 / 30, me); return t }
test('the same seed gives the same traffic; another seed does not', { skip }, () => {
  const sum = (t: Traffic) => JSON.stringify(t.vehicles.map((v) => [v.id, v.p, v.v]))
  assert.equal(sum(world(3, [0, 0], 60)), sum(world(3, [0, 0], 60))); assert.notEqual(sum(world(3, [0, 0], 20)), sum(world(4, [0, 0], 20)))
})
test('traffic keeps moving, stays apart and waits at red', { skip }, () => {
  const g = load().graph
  for (const at of [[0, 0], place(-122.4238, 37.7715), place(-122.4217, 37.7638), place(-122.4365, 37.7735)] as Vec[]) {
    const t = new Traffic(g, 11, 90, 12), me = { p: at, heading: 0, v: 0 }; t.fill(me)
    let touch = 0, pairs = 0, ran = 0, moving = 0, all = 0
    const was = new Map<number, boolean>()
    for (let i = 0; i < 30 * 180; i++) {
      t.step(1 / 30, me)
      for (const v of t.vehicles) { // crossing the line from the lane into the junction on red
        const lane = v.leg.run !== null
        if (was.get(v.id) && !lane && v.leg.approach?.control === 'signal' && light(g.junctions[v.leg.approach.junction], v.leg.approach.group, t.time).light === 'red' && light(g.junctions[v.leg.approach.junction], v.leg.approach.group, t.time - 4).light === 'red') ran++
        was.set(v.id, lane)
      }
      if (i % 30) continue
      for (const v of t.vehicles) { all++; if (v.v > 0.3) moving++ }
      for (let a = 0; a < t.vehicles.length; a++) for (let b = a + 1; b < t.vehicles.length; b++) { const A = t.vehicles[a], B = t.vehicles[b]; if (Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1]) > 9) continue; pairs++; if (outOfBox(A.p, Math.min(A.width, B.width) / 2 - 0.2, B.p, B.heading, B.len, B.width)) touch++ }
    }
    assert.ok(moving / all > 0.5, `only ${Math.round((100 * moving) / all)}% moving at ${at}`)
    assert.ok(touch / Math.max(1, pairs) < 0.02, `${touch} of ${pairs} close pairs touch at ${at}`)
    assert.equal(ran, 0, `${ran} ran a red light at ${at}`)
  }
})
test('cars pull away from a red light at a normal pace', { skip }, () => {
  const g = load().graph, away: number[] = []
  for (const at of [place(-122.4238, 37.7715), place(-122.4365, 37.7735)] as Vec[]) {
    const t = new Traffic(g, 5, 90, 12), me = { p: at, heading: 0, v: 0 }, wait = new Map<number, number>(), go = new Map<number, number>(); t.fill(me)
    for (let i = 0; i < 30 * 240; i++) {
      t.step(1 / 30, me)
      for (const v of t.vehicles) {
        if (v.kind === 'bike') continue
        if (v.v < 0.1) { wait.set(v.id, (wait.get(v.id) ?? 0) + 1); go.delete(v.id); continue }
        if ((wait.get(v.id) ?? 0) > 30 * 15 && v.leg.approach?.control === 'signal') go.set(v.id, t.time)
        wait.delete(v.id)
        if (go.has(v.id) && t.time - go.get(v.id)! >= 5) { away.push(v.v); go.delete(v.id) }
      }
    }
  }
  away.sort((a, b) => a - b); assert.ok(away.length > 15, `${away.length} starts`); assert.ok(away[away.length >> 1] > 3.5, `median ${away[away.length >> 1].toFixed(1)} m/s five seconds after moving off`)
})
test('nobody rushes past a rider who has stopped, wherever in the lane they stand', { skip }, () => {
  const g = load().graph, on = g.locate(place(-122.4305, 37.7723), undefined, (e) => e.src.name === 'Haight Street')!, e = on.edge
  for (const left of [0, 0.8, 2]) for (const seed of [1, 2]) {
    const t = new Traffic(g, seed, 120, 0), dir = 1, me = { p: e.line.place(on.s, g.rideSide(e, dir) + left).p, heading: e.line.place(on.s).heading, v: 0 }; t.fill(me)
    for (let i = 0; i < 30 * 200; i++) {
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
  for (const [name, at] of [['Steiner Street', place(-122.4322, 37.7705)], ['Waller Street', place(-122.4329, 37.7711)], ['18th Street', place(-122.4262, 37.7615)], ['Haight Street', place(-122.4305, 37.7723)], ['Page Street', place(-122.4290, 37.7734)]] as [string, Vec][]) for (const seed of [1, 2, 3]) {
    const on = g.locate(at, undefined, (e) => e.src.name === name); if (!on) continue
    const e = on.edge, t = new Traffic(g, seed, 120, 0), dir = g.bikeMay(e, 1) ? 1 : -1, len = e.line.length, me = { p: e.line.place(on.s, g.rideSide(e, dir)).p, heading: 0, v: 3 }
    t.fill(me)
    for (let i = 0; i < 30 * 150; i++) {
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
