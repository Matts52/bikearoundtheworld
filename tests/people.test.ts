// People on foot, and turning traffic, cyclists and people up and down during a ride.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist } from '../src/geo/polyline.ts'
import { REST } from '../src/sim/bike.ts'
import { AHEAD, NEAR as FOOT_NEAR } from '../src/sim/people.ts'
import { light } from '../src/sim/signals.ts'
import { NEAR, Traffic } from '../src/sim/traffic.ts'
import { outOfBox } from '../src/world/solid.ts'
import { walksOf } from '../src/world/walks.ts'
import { load, skip, tile, sample } from './load.ts'

const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const OCTAVIA = place(-122.4238, 37.7715), VALENCIA = place(-122.42178, 37.7646), DIVISADERO = place(-122.4368, 37.77405)
const START = place(-122.42723, 37.76935)
const box = (was: Record<string, string> = {}) => ({ was, getItem: (k: string) => was[k] ?? null, setItem: (k: string, v: string) => { was[k] = v } }) as unknown as Storage & { was: Record<string, string> }
const open = (store = new Store(box())) => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const g = new Game(load(), store, 1, tile)
  g.view = { settle: async () => {}, raise() {}, raze() {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {} } as unknown as Game['view']
  return g
}
const aside = (p: Vec) => ({ p: [p[0] + 9, p[1] + 9] as Vec, heading: 0, v: 0 })

test('sidewalks lie beside the road, and a crossing joins both sides of every street at a junction', { skip }, () => {
  const g = load().graph, w = walksOf(g)
  let inRoad = 0, all = 0
  for (const e of g.edges) for (const way of w.along(e.id)) for (let s = 0; s < way.line.length; s += 4) {
    const p = way.line.place(s).p; all++
    if ([...g.around(p, 0)].some((e) => { const h = e.line.nearest(p); return e.src.kind === 'street' && h.d < e.section.left - 0.1 })) inRoad++
  }
  assert.ok(all > 20000); assert.equal(inRoad, 0, `${inRoad} of ${all} places on sidewalks are in a road`)
  for (const j of g.junctions) if (j.approaches.length > 2) for (const a of j.approaches) if (g.edges[a.edge].src.kind === 'street') assert.ok(w.crossings.has(`${a.edge}:${a.dir}`))
})
test('people wait for the light, drivers let them cross, and the same seed gives the same people', { skip }, () => {
  for (const at of [OCTAVIA, VALENCIA, DIVISADERO]) {
    const t = new Traffic(load().graph, 3, 80, 14, 90), me = aside(at), was = new Set<number>(); t.fill(me)
    let crossed = 0, against = 0, onSignals = 0, fast = 0
    for (let i = 0; i < 30 * sample(75, 150); i++) {
      t.step(1 / 30, me)
      for (const w of t.people.list) {
        const x = w.way.cross
        if (x && !was.has(w.id)) { crossed++; if (x.signal) { onSignals++; if (light(x.junction, x.group, t.time).light !== 'red') against++ } }
        if (x) was.add(w.id); else was.delete(w.id)
        if (x) for (const v of t.vehicles) if (v.v > 2 && dist(v.p, w.p) < 8 && outOfBox(w.p, 0.1, v.p, v.heading, v.len, v.width)) fast++
      }
    }
    assert.ok(crossed > sample(25, 60), `${crossed} crossings`); assert.ok(against <= Math.max(3, onSignals * 0.08), `${against} of ${onSignals} against the light`)
    assert.ok(fast < 6, `${fast} steps with a moving vehicle touching someone who was crossing`)
  }
  const run = () => { const t = new Traffic(load().graph, 5, 40, 8, 60), me = aside(VALENCIA); t.fill(me); for (let i = 0; i < 1200; i++) { if (i === 400) t.people.want = 20; if (i === 700) t.cars = 80; t.step(1 / 30, me) } return JSON.stringify([t.vehicles.map((v) => [v.id, v.p, v.v]), t.people.list.map((w) => [w.id, w.p, w.v])]) }
  assert.equal(run(), run(), 'levels changed at the same moments give the same streets')
})
test('turned up or down, nothing appears near the rider and nothing near them goes without fading', { skip }, () => {
  const t = new Traffic(load().graph, 2, 80, 14, 90), me = aside(OCTAVIA), turns: [number, number, number][] = [[35, 8, 35], [0, 0, 0], [140, 22, 160], [0, 14, 0], [80, 0, 90]]
  t.fill(me)
  for (const [cars, bikes, people] of turns) {
    t.cars = cars; t.bikes = bikes; t.people.want = people
    for (let i = 0; i < 30 * sample(20, 40); i++) {
      const v0 = new Map(t.vehicles.map((v) => [v.id, v.fade])), w0 = new Map(t.people.list.map((w) => [w.id, { fade: w.fade, d: dist(w.p, me.p) }])), d0 = new Map(t.vehicles.map((v) => [v.id, dist(v.p, me.p)]))
      t.step(1 / 30, me)
      const v1 = new Set(t.vehicles.map((v) => v.id)), w1 = new Set(t.people.list.map((w) => w.id))
      for (const v of t.vehicles) if (!v0.has(v.id)) assert.ok(dist(v.p, me.p) > NEAR - 2, `a ${v.kind} appeared ${dist(v.p, me.p).toFixed(0)} m away`)
      for (const w of t.people.list) if (!w0.has(w.id)) assert.ok(dist(w.p, me.p) > FOOT_NEAR - 1 && w.fade < 0.1, 'someone on foot appeared close by')
      for (const [id, fade] of v0) if (!v1.has(id)) assert.ok(d0.get(id)! > NEAR - 2 || fade < 0.05, `a vehicle ${d0.get(id)!.toFixed(0)} m away vanished`)
      for (const [id, x] of w0) if (!w1.has(id)) assert.ok(x.d > AHEAD - 1 || x.fade < 0.05, `someone ${x.d.toFixed(0)} m away vanished`)
    }
    const wheels = t.vehicles.filter((v) => v.kind === 'bike').length
    if (!cars) assert.equal(t.vehicles.length - wheels, 0)
    if (!people) assert.equal(t.people.list.length, 0)
    if (cars) assert.ok(t.vehicles.length - wheels > cars * 0.6, `${t.vehicles.length - wheels} of ${cars}`)
    if (people) assert.ok(t.people.list.length > people * 0.6, `${t.people.list.length} of ${people}`)
  }
})
test('each kind can be turned down during a ride, and that survives a reload', { skip }, async () => {
  const shared = box(), g = open(new Store(shared))
  await g.begin(START, 'x')
  assert.ok(g.traffic.vehicles.length > 60 && g.traffic.people.list.length > 60)
  for (let i = 0; i < 60 * 8; i++) g.step({ ...REST, pedal: 0.3 })
  g.setLife('cars', 'off'); g.setLife('people', 'light'); g.step(REST); g.step(REST)
  assert.equal(g.traffic.cars, 0); const { cars, people } = new Store(shared).data.settings; assert.deepEqual([cars, people], ['off', 'light'])
})
test('an old save keeps its choice: none turns everything off', () => {
  const read = (settings: object) => { const s = new Store(box({ 'bike-game': JSON.stringify({ version: 1, settings }) })).data.settings; return [s.cars, s.bikes, s.people] }
  assert.deepEqual(read({ traffic: 'none' }), ['off', 'off', 'off']); assert.deepEqual(read({ traffic: 'heavy' }), ['heavy', 'heavy', 'normal'])
  assert.deepEqual(read({ traffic: 'none', cars: 'light', bikes: 'light', people: 'light' }), ['light', 'light', 'light']); assert.deepEqual(read({}), ['normal', 'normal', 'normal'])
})
