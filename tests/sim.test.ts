import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { type Input, newBike, REST, stepBike, TURN } from '../src/sim/bike.ts'
import { light, TIMING } from '../src/sim/signals.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { steadySpeed } from '../src/world/effort.ts'
import type { Ground } from '../src/world/ground.ts'
import type { Junction } from '../src/world/graph.ts'
import { outOfBox } from '../src/world/solid.ts'
import { load, skip, sample } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const slope = (g: number) => ({ height: (x: number) => x * g, grade: (_x: number, _y: number, h: number) => g * Math.cos(h) }) as unknown as Ground
const ride = (seconds: number, input: Partial<Input>, g = 0, start = newBike([0, 0], 0)) => { for (let i = 0; i < seconds * 60; i++) stepBike(start, { ...REST, ...input }, 1 / 60, slope(g), null, false); return start }

test('W-5: the bike settles at the speed the power gives, on the flat and downhill', () => {
  assert.ok(Math.abs(ride(90, { pedal: 1 }).v - steadySpeed(175, 0, 30)) < 0.1)
  const up = ride(120, { pedal: 1 }, 0.02); assert.ok(Math.abs(up.v / steadySpeed(175, 0.02, 30) - 1) < 0.05, `${up.v}`)
})
test('the electric bike cruises at 20 mph, reaches 25 with a push, and helps most uphill', () => {
  const go = (seconds: number, stand: boolean, g: number) => { const b = newBike([0, 0], 0); for (let i = 0; i < seconds * 60; i++) stepBike(b, { ...REST, pedal: 1, stand }, 1 / 60, slope(g), null, true); return b }
  const mph = (b: { v: number }) => b.v * 2.237
  assert.ok(Math.abs(mph(go(40, false, 0)) - 20) < 0.7, `${mph(go(40, false, 0))}`); assert.ok(Math.abs(mph(go(30, true, 0)) - 25) < 0.8, `${mph(go(30, true, 0))}`)
  assert.ok(go(4, false, 0).v > 1.25 * ride(4, { pedal: 1 }).v); assert.ok(go(40, false, 0.1).v > 1.8 * ride(40, { pedal: 1 }, 0.1).v)
  assert.ok(Math.abs(go(40, false, 0.05).v - steadySpeed(175, 0.05, 30, undefined, true)) < 0.1)
})
test('brakes stop within a believable distance and a held brake then pushes slowly backwards', () => {
  const b = ride(40, { pedal: 1 }), x = b.p[0], v = b.v; for (let i = 0; i < 300 && b.v > 0; i++) stepBike(b, { ...REST, brake: 0.4 }, 1 / 60, slope(0), null, false)
  const d = b.p[0] - x; assert.ok(d > (v * v) / 12 && d < (v * v) / 2, `${d.toFixed(1)} m from ${v.toFixed(1)} m/s`)
  const still = ride(10, {}, 0.12); assert.ok(Math.abs(still.p[0]) < 0.01, 'left alone on a hill it stays')
  const back = ride(4, { brake: 1 }); assert.ok(back.v < -0.5 && back.v > -2 && back.p[0] < -1, `${back.v}`)
})
test('the bike turns round in a narrow street when slow, and widens its bend with speed', () => {
  const held = (v: number) => { const b = newBike([0, 0], 0); for (let i = 0; i < 120; i++) { b.v = v; stepBike(b, { ...REST, steer: 1 }, 1 / 60, slope(0), null, false) } return b }
  let last = 0
  for (const v of [0.8, 1.5, 2.4, 4, 6.8, 11]) {
    const b = held(v), r = v / b.yaw; assert.ok(r > last - 0.01, `${r} m at ${v} m/s`); last = r
    assert.ok(b.lean < Math.atan(TURN.grip / 9.81) + 0.01, `leans ${b.lean} at ${v} m/s`)
  }
  assert.ok(Math.abs(1.5 / held(1.5).yaw - 1.2) < 0.05)
  // Pedalling all the way round from a slow roll, starting from straight.
  const b = newBike([0, 0], 0); b.v = 1.5; let wide = 0
  for (let i = 0; i < 600 && b.heading >= 0; i++) { stepBike(b, { ...REST, pedal: 1, steer: 1 }, 1 / 60, slope(0), null, false); wide = Math.max(wide, b.p[1]) }
  assert.ok(b.heading < 0 && wide < 3.5, `${wide} m wide`)
})
test('tricks: a hop leaves the ground and lands, a wheelie holds and never tips, a stoppie, a skid and no hands', () => {
  const b = ride(8, { pedal: 1 }); let high = 0, air = 0
  for (let i = 0; i < 90; i++) { ride(1 / 60, { pedal: 1, hop: true }, 0, b); high = Math.max(high, b.pose.hop); if (b.pose.hop > 0) air++ }
  assert.ok(high > 0.3 && high < 0.8, `${high} m`); assert.ok(air > 20 && air < 60, 'held down, it is one hop'); assert.equal(b.pose.hop, 0)
  ride(5, { pedal: 1, wheelie: true }, 0, b); assert.ok(b.pose.wheelie > 0.4 && b.pose.wheelie < 0.9)
  ride(0.3, { wheelie: true, brake: 1 }, 0, b); assert.ok(b.pose.wheelie < 0.4); ride(3, { pedal: 1 }, 0, b); assert.ok(Math.abs(b.pose.wheelie) < 0.01)
  b.v = 6; ride(0.4, { wheelie: true, brake: 0.5 }, 0, b); assert.ok(b.pose.wheelie < -0.1, `back wheel up: ${b.pose.wheelie}`)
  ride(3, { pedal: 1 }, 0, b); const was = b.heading, v = b.v; ride(0.6, { skid: true, steer: 1 }, 0, b); assert.ok(b.pose.skid > 0.3 && b.v < v && b.heading !== was)
  ride(1, { pedal: 1, hands: true }, 0, b); assert.ok(b.pose.hands > 0.9); const still = ride(3, { wheelie: true }); assert.ok(Math.abs(still.p[0]) < 0.01 && Math.abs(still.pose.wheelie) < 0.01, 'a track stand')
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
    for (let i = 0; i < 30 * sample(60, 180); i++) {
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
    for (let i = 0; i < 30 * sample(110, 240); i++) {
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
