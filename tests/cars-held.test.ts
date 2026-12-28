// Bikeways that cross a street at lights and have no light of their own: one goes while the cars one crosses are held. And drivers, about somebody who pushes a bike.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, Line } from '../src/geo/polyline.ts'
import { Router } from '../src/route/router.ts'
import { newBike, stepBike } from '../src/sim/bike.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { light } from '../src/sim/signals.ts'
import { type Rider, SIZE, SLOW, Traffic, type Vehicle } from '../src/sim/traffic.ts'
import { CITIES } from '../src/world/cities.ts'
import { type Dir, LaneGraph, type Rules } from '../src/world/graph.ts'
import { exits, type Mouth, mouthsOf, noLight } from '../src/world/mouths.ts'
import type { PackCity, PackEdge, PackStreets } from '../src/world/pack.ts'
import { pack } from './load.ts'

const baku = pack('baku'), STEP = 1 / 30, HALF_BIKE = SIZE.bike[0] / 2, AWAY: Rider = { p: [900, 900], heading: 0, v: 0 }
type Way = { name: string; line: Line; over: Mouth[] }
let known: Way[] | undefined
/** Every way out of a bikeway that comes to lights, as a route goes: from 25 m before to 25 m after. */
const ways = (): Way[] => {
  if (known) return known
  const city = baku.load(), g = city.graph, r = new Router(city), may = (e: PackEdge | any, d: Dir) => g.bikeMay(e, d), out: Way[] = []
  const far = (e: any, dir: Dir, ahead: boolean): Vec => { // 25 m on, or into the straightest street after a short one
    const L = e.line.length, at = (x: any, d: Dir, s: number) => x.line.place(d === 1 ? s : x.line.length - s).p
    if (L > 32) return ahead ? at(e, dir, 25) : at(e, dir, L - 25)
    const n = exits(g, e, ahead ? dir : (-dir as Dir), (o, d) => (ahead ? may(o, d) : may(o, -d as Dir)), true).filter((x) => x.edge.line.length > 20).sort((x, y) => Math.abs(x.turn) - Math.abs(y.turn))[0]
    return n ? at(n.edge, n.dir, 15) : ahead ? at(e, dir, L - 1) : at(e, dir, 1)
  }
  for (const j of mouthsOf(g).at) for (const a of j.approaches) {
    const e = g.edges[a.edge]
    if (!noLight(g, a) || !g.bikeMay(e, a.dir)) continue
    for (const q of exits(g, e, a.dir, may, true)) {
      const x = r.find([far(e, a.dir, false), far(q.edge, q.dir, true)], 'shortest')
      if (!x || !x.runs.some((y) => y.edge === e.id && y.dir === a.dir) || !x.runs.some((y) => y.edge === q.edge.id && y.dir === q.dir)) continue
      const line = new Line(x.pts); out.push({ name: `${j.id}: ${e.id} to ${q.edge.id}`, line, over: mouthsOf(g).on(line) })
    }
  }
  return (known = out)
}

test('in Baku no way over a street from a bikeway at lights goes over cars that are never held together', { skip: baku.skip }, () => {
  const all = ways(), over = all.filter((w) => w.over.length)
  assert.ok(all.length > 90 && over.length > 70, `${over.length} of ${all.length} ways cross cars`)
  assert.deepEqual(over.filter((w) => w.over.some((m) => m.groups.length > 1)).map((w) => w.name), [])
})
test('the rule says "held" only while every car lane that is crossed has red, and somebody slow gets over in that time', { skip: baku.skip }, () => {
  const { graph: g, ground } = baku.load(), t = new Traffic(g, 1, 0, 0, 0, ground); let widest = 0, waits = 0
  for (const w of ways()) for (const m of w.over.filter((x) => x.groups.length === 1)) {
    const wide = m.to - m.from + 2 * HALF_BIKE, s = m.from - HALF_BIKE - 0.5, q = w.line.place(Math.max(0, s)), me: Rider = { p: q.p, heading: q.heading, v: 0 }; let most = 0, pushing = 0
    widest = Math.max(widest, wide)
    for (let k = 0; k < 100; k++) {
      t.time = k; const c = t.crossings(me, w.line, Math.max(0, s)).find((x) => x.id === m.id && Math.abs(x.to - 0.5) < 1.5), slow = t.crossings({ ...me, walking: true }, w.line, Math.max(0, s)).find((x) => x.id === m.id && Math.abs(x.to - 0.5) < 1.5)
      if (!c || !slow) continue
      assert.equal(c.held, m.arms.every((a) => light(m.junction, a.group, k).light === 'red') && c.left > 0, w.name)
      if (!c.held) waits++
      if (c.held && c.left >= c.need) { most = Math.max(most, c.left - c.need); for (let on = 0; on < c.need; on += 0.5) for (const a of m.arms) assert.equal(light(m.junction, a.group, k + on).light, 'red', `${w.name}, ${on} s after setting off`) }
      if (slow.held && slow.left >= slow.need) pushing++
    }
    if (s > 0) { assert.ok(most > 5, `${w.name}: at ${SLOW.ride} m/s only ${most.toFixed(1)} s to spare`); assert.ok(pushing > 0, `${w.name}: nobody who pushes the bike gets over ${wide.toFixed(1)} m`) }
  }
  assert.ok(widest > 10 && waits > 100)
})
test('the rider that rides by itself, on every fifth of those ways, is never on the road while its cars have green', { skip: baku.skip }, () => {
  const { graph: g, ground } = baku.load(); let crossed = 0
  for (const [n, w] of ways().filter((x) => x.over.length && x.over[0].from > 4 && x.over.every((m) => m.groups.length < 2)).entries()) {
    if (n % 5) continue
    const pilot = new Pilot(g, w.line.pts), q = pilot.line.place(0.5), b = newBike(q.p, q.heading), t = new Traffic(g, 3 + n, 60, 12, 0, ground); t.fill(b); for (let i = 0; i < 600; i++) t.step(STEP, b)
    for (let i = 0; i < 60 * 200 && !pilot.done; i++) {
      stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, ground, 'road', 175, null); if (i % 2) t.step(STEP, b)
      const m = w.over.find((x) => pilot.s + HALF_BIKE > x.from + 0.6 && pilot.s - HALF_BIKE < x.to - 0.6)
      if (m) { crossed++; for (const a of m.arms) assert.equal(light(m.junction, a.group, t.time).light, 'red', `${w.name} at ${t.time.toFixed(1)} s, ${pilot.s.toFixed(1)} m`) }
    }
    assert.ok(pilot.done, `${w.name}: got to ${pilot.s.toFixed(0)} m of ${pilot.line.length.toFixed(0)}`)
  }
  assert.ok(crossed > 1000)
})
test('others on bikes keep to the same rule, and cars stay behind their line until the rider is off the road', { skip: baku.skip }, () => {
  const { graph: g, ground } = baku.load(), w = ways().find((x) => x.over.length === 1 && x.over[0].groups.length === 1 && x.over[0].lanes >= 3 && x.over[0].from > 6)!, m = w.over[0], t = new Traffic(g, 5, 90, 40, 0, ground), mid = w.line.place((m.from + m.to) / 2)
  t.fill({ ...AWAY, p: mid.p }); for (let i = 0; i < 900; i++) t.step(STEP, { p: w.line.place(0).p, heading: 0, v: 0 })
  let green = 0
  for (let i = 0; i < 30 * 200; i++) {
    t.step(STEP, { p: w.line.place(0).p, heading: 0, v: 0 })
    for (const v of t.vehicles) if (v.kind === 'bike' && !v.leg.run && v.leg.approach && noLight(g, v.leg.approach)) for (const x of (t as any).over((t as any).legs.get(v.leg.key.split('>')[0]), v.leg).list as Mouth[]) {
      const at = Math.min(12, (t as any).legs.get(v.leg.key.split('>')[0]).line.length) + v.s
      if (at + v.len / 2 > x.from + 0.6 && at - v.len / 2 < x.to - 0.6 && v.v > 0.3) { green++; assert.ok(x.arms.every((a) => light(x.junction, a.group, t.time).light === 'red'), `bike ${v.id} on ${v.leg.key} at ${t.time.toFixed(1)} s`) }
    }
  }
  // Now a rider who sets off far too late, in the last seconds, and is slow: the cars get green, and still wait.
  const from = m.from - HALF_BIKE - 1; let s = from, waited = 0, i = 0
  const until = () => light(m.junction, m.groups[0], t.time)
  while (!(until().light === 'red' && until().left < 3) && i++ < 3000) t.step(STEP, { ...w.line.place(from), v: 0 })
  while (s < m.to + HALF_BIKE && i++ < 9000) {
    s += 1 * STEP; const q = w.line.place(s); t.step(STEP, { p: q.p, heading: q.heading, v: 1 })
    if (s < m.from + 1) continue
    if (until().light === 'green') waited++
    for (const v of t.vehicles) if (v.kind !== 'bike') { const x = (q.p[0] - v.p[0]) * Math.cos(v.heading) + (q.p[1] - v.p[1]) * Math.sin(v.heading), y = -(q.p[0] - v.p[0]) * Math.sin(v.heading) + (q.p[1] - v.p[1]) * Math.cos(v.heading); assert.ok(Math.max(Math.abs(x) - v.len / 2, Math.abs(y) - v.width / 2) > 0.3, `${v.kind} ${v.leg.key} drives at the rider at ${s.toFixed(1)} m`) }
  }
  assert.ok(waited > 30, `the cars had green for ${(waited * STEP).toFixed(1)} s while the rider was still on the road`)
})
// Pushing over from a street: Neftçilər prospekti at 49.83825, 40.36697, six lanes that share the rider's green. And two roads one after the other in different phases.
const fromStreet = () => {
  const city = baku.load(), g = city.graph, M = mouthsOf(g), out: { name: string; line: Line; over: Mouth[] }[] = []
  for (const j of M.lit) for (const a of j.approaches) {
    const e = g.edges[a.edge]; if (e.src.kind !== 'street' || !g.carMay(e, a.dir) || g.lanes(e, a.dir).length < 2) continue
    const L = e.line.length, end = a.dir === 1 ? L - e.trimB : e.trimA; if (L < 30) continue
    const q = e.line.place(end, g.rideSide(e, a.dir)), h = q.heading + (a.dir === 1 ? 0 : Math.PI), at = (x: number, y: number): Vec => [q.p[0] + Math.cos(h) * x - Math.sin(h) * y, q.p[1] + Math.sin(h) * x + Math.cos(h) * y]
    const line = new Line([at(-20, -2), at(1, -2), at(1, 24)]), over = M.cut(line, j, 0).map((m) => ({ ...m, foot: true }))
    if (over.length && over[0].from > 20 && over[0].groups.length === 1 && over[0].groups[0] === a.group) out.push({ name: `${j.id}: ${e.src.name} ${a.edge}`, line, over })
  }
  return out
}
test('who pushes over their own street at lights is told of its cars, and never by the green they share', { skip: baku.skip }, () => {
  const { graph: g, ground } = baku.load(), all = fromStreet(); let go = 0, green = 0
  assert.ok(all.length > 20, `${all.length} places`)
  for (const w of all.slice(0, 40)) {
    const t = new Traffic(g, 1, 0, 0, 0, ground), m = w.over[0]
    for (const back of [6, 0.3, -2]) { // on the way there, at the edge, on the road
      const s = m.from - HALF_BIKE - back, q = w.line.place(s), me: Rider = { p: q.p, heading: q.heading, v: 0, walking: true }
      for (let k = 0; k < 100; k += 1) {
        t.time = k; t.step(STEP, me)
        for (const c of [t.crossing({ ...me, walking: back < 6 }, w.line, s, w.over), t.crossing(me, w.line, s)]) {
          assert.ok(c, `${w.name}: nothing said ${back} m before the road at ${k} s`)
          const red = m.arms.every((a) => light(m.junction, a.group, t.time).light === 'red')
          assert.equal(c.green, !red, w.name); assert.ok(!c.held || red, w.name); if (c.green) green++
          if (back === 0.3 && c.held && c.left >= c.need) { go++; assert.ok(c.need > (m.to - m.from) / SLOW.walk, w.name); for (let on = 0; on < c.need; on += 0.5) assert.ok(m.arms.every((a) => light(m.junction, a.group, t.time + on).light === 'red'), `${w.name}, ${on} s after setting off`) }
        }
      }
    }
  }
  assert.ok(go > 50 && green > 1000, `${go} times to go, ${green} times green`)
})
test('the rider that rides by itself pushes over from a street only while its cars are held', { skip: baku.skip }, () => {
  const { graph: g, ground } = baku.load(); let on = 0, done = 0
  for (const [n, w] of fromStreet().filter((x) => x.over.length === 1).slice(0, 8).entries()) {
    const m = w.over[0], pilot = new Pilot(g, w.line.pts), q = pilot.line.place(0.5), b = newBike(q.p, q.heading), t = new Traffic(g, 3 + n, 0, 0, 0, ground); pilot.crosses = w.over; pilot.pushes = [{ from: 18, to: pilot.line.length }]
    for (let i = 0; i < 60 * 150 && !pilot.done; i++) { stepBike(b, pilot.input(b, t, 1 / 60), 1 / 60, ground, 'road', 175, null); if (i % 2) t.step(STEP, b); if (pilot.s + HALF_BIKE > m.from + 0.6 && pilot.s - HALF_BIKE < m.to - 0.6) { on++; for (const a of m.arms) assert.equal(light(m.junction, a.group, t.time).light, 'red', `${w.name} at ${t.time.toFixed(1)} s, ${pilot.s.toFixed(1)} m`) } }
    if (pilot.done) done++; else assert.ok(!ground || pilot.s > 15, `${w.name}: got to ${pilot.s.toFixed(0)} m`)
  }
  assert.ok(done >= 7 && on > 500, `${done} got over`)
})
test('a second road in another phase is known before the rider sets off over the first', { skip: baku.skip }, () => {
  const { graph: g, ground } = baku.load(), two = ways().filter((w) => w.over.some((m, i) => i > 0 && m.junction === w.over[i - 1].junction && m.from - w.over[i - 1].to < 12 && !m.groups.some((x) => w.over[i - 1].groups.includes(x)))); let told = 0
  assert.ok(two.length >= 10, `${two.length} places`)
  for (const w of two) {
    const i = w.over.findIndex((m, k) => k > 0 && m.junction === w.over[k - 1].junction && m.from - w.over[k - 1].to < 12 && !m.groups.some((x) => w.over[k - 1].groups.includes(x))), a = w.over[i - 1], b = w.over[i], t = new Traffic(g, 1, 0, 0, 0, ground)
    for (const s of [a.from - HALF_BIKE - 0.5, a.from + 2]) if (s > 0) for (let k = 0; k < 100; k++) {
      t.time = k; const q = w.line.place(s), c = t.crossings({ p: q.p, heading: q.heading, v: s < a.from ? 0 : 1.2 }, w.line, s).find((x) => x.id === a.id); if (!c) continue
      const over = c.need + (b.to - a.to) / SLOW.ride, red = (at: number) => b.arms.every((x) => light(b.junction, x.group, k + at).light === 'red'), both = red(0) && red(over - 0.1)
      if (!both) { assert.ok(c.next, `${w.name} at ${k} s: nothing said of ${b.street}`); assert.equal(c.next.street, b.street); assert.ok(Math.abs(c.next.room - (b.from - a.to)) < 0.01 && Math.abs(c.next.to - (b.from - HALF_BIKE - s)) < 1.5); told++ }
      else if (red(-2) && red(over + 0.5)) assert.equal(c.next, null, `${w.name} at ${k} s`)
    }
  }
  assert.ok(told > 500, `${told} times told`)
})
test('only a city with the setting has such crossings', () => {
  for (const c of CITIES) assert.equal(!!c.crossHeld, c.id === 'baku', c.id)
  for (const id of ['sf-wiggle', 'saskatoon', 'new-york']) { const p = pack(id); if (p.skip) continue; const g = p.load().graph; assert.equal(mouthsOf(g).at.length, 0); assert.equal(new Traffic(g, 1, 0, 0).crossing({ p: [0, 0], heading: 0, v: 1, walking: true }), null) }
})

// ---------- Off the bike
const none: PackCity = { bike: {}, speed: {}, signals: [], stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }
const rules: Rules = { units: 'km/h', speed: 60 / 1.609344, facts: { ...CITIES[0].facts, signs: { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' } }, crossHeld: true }
/** An avenue from west to east and a side street across it. */
const cross = () => { const nodes: Vec[] = [[0, 0], [-200, 0], [200, 0], [0, -200], [0, 200]]; return new LaneGraph({ nodes, tracks: [], areas: [], walks: [], places: [], edges: [1, 2, 3, 4].map((a) => ({ a, b: 0, way: 1, name: `S${a}`, kind: 'street', cls: a < 3 ? 'primary' : 'residential', pts: [nodes[a], nodes[0]], fwd: 1, back: 1, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: false, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: false, parkR: false, roomL: 20, roomR: 20, bridge: false, crossF: false, crossB: false })) } as PackStreets, none, rules) }
const send = (t: Traffic, edge: number, out: number, to: number, v: number): Vehicle => {
  const T = t as any, run = { edge: T.graph.edges[edge], dir: 1 as Dir }, turn = T.exitsOf(run, 'car').find((x: any) => x.edge.id === out), leg = T.lane(run, false, 0), [len, width] = SIZE.car, s = leg.stopAt - to - len / 2, q = leg.line.place(s)
  T.spawn = () => {}; const c = { id: 1, kind: 'car', len, width, leg, s, v, a: 0, lat: 0, latGoal: 0, next: T.link(leg, T.lane(turn, false, 0), turn), cleared: false, waited: 0, arrived: 0, blink: 0, braking: false, bold: 1, stuck: 0, held: 0, creep: -9, fade: 1, going: false, p: q.p, heading: q.heading, was: q.p, wasHeading: q.heading, tint: 0.5, passing: false, byRider: false }
  t.vehicles.push(c as any); return c as any
}
const near = (v: Vehicle, p: Vec) => { const dx = p[0] - v.p[0], dy = p[1] - v.p[1]; return Math.max(Math.abs(dx * Math.cos(v.heading) + dy * Math.sin(v.heading)) - v.len / 2, Math.abs(-dx * Math.sin(v.heading) + dy * Math.cos(v.heading)) - v.width / 2) }

test('a driver waits for somebody who pushes a bike over the street, and does not creep past them', () => {
  const t = new Traffic(cross(), 1, 1, 0), car = send(t, 0, 1, 115, 12); let least = 99, y = -7, past = 0
  for (let i = 0; i < 30 * 70; i++) {
    const stops = y > -2 && i < 30 * 40; if (!stops && y < 9) y += 1.2 * STEP // stands in the lane for half a minute
    t.step(STEP, { p: [-60, y], heading: Math.PI / 2, v: stops || y >= 9 ? 0 : 1.2, walking: true }); least = Math.min(least, near(car, [-60, y])); if (car.p[0] > -56 && !past) past = i * STEP
  }
  assert.ok(least > 1, `came within ${least.toFixed(2)} m`); assert.ok(past > 40, `drove by at ${past.toFixed(1)} s`)
})
test('a turning driver waits for somebody who pushes a bike over the street they turn into', () => {
  for (const [out, name] of [[1, 'right'], [0, 'left']] as const) {
    const t = new Traffic(cross(), 1, 1, 0), car = send(t, 2, out, 12, 5), x = out === 1 ? 9 : -9; let least = 99, y = 7, gone = 0
    for (let i = 0; i < 30 * 40; i++) { if (y > -8) y -= 1.2 * STEP; t.step(STEP, { p: [x, y], heading: -Math.PI / 2, v: y > -8 ? 1.2 : 0, walking: true }); least = Math.min(least, near(car, [x, y])); if (Math.abs(car.p[0]) > 14 && !gone) gone = i * STEP }
    assert.ok(least > 0.8, `${name}: came within ${least.toFixed(2)} m`); assert.ok(gone > 5, `${name}: through at ${gone.toFixed(1)} s`)
    assert.ok(Math.abs(angleDiff(car.heading, out === 1 ? 0 : Math.PI)) < 0.2, name)
  }
})
