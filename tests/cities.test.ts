// Several cities, one game: settings, records that are missing, and what was saved before there was a second city.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { madeIn, Store } from '../src/app/save.ts'
import { toGpx } from '../src/route/gpx.ts'
import { crossingStress, streetStress } from '../src/route/stress.ts'
import { CITIES, HOME, posted } from '../src/world/cities.ts'
import type { Dir } from '../src/world/graph.ts'
import * as home from './load.ts'
import { newYork, pack, saskatoon } from './load.ts'

const box = (was: Record<string, string> = {}) => ({ was, getItem: (k: string) => was[k] ?? null, setItem: (k: string, v: string) => { was[k] = v } }) as unknown as Storage & { was: Record<string, string> }
const packs: Record<string, typeof newYork> = { [HOME]: home, saskatoon, 'new-york': newYork, baku: pack('baku') }
const open = (store: Store, city = home.load()) => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const g = new Game(city, store, 1, packs[city.info.id].tile); Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { raise() {}, raze() {}, settle: async () => {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {} } as unknown as Game['view']
  return g
}
const KEY = 'bike-game', both = home.skip || saskatoon.skip

test('every city has a ride of its own that can be planned', async (t) => {
  for (const c of CITIES) { const own = packs[c.id]; await t.test(c.name, { skip: own.skip }, () => { const g = open(new Store(box()), own.load()); assert.equal(g.id, c.id); assert.ok(g.plan(c.ride.stops.map((p) => g.local(p)), 'calm')!.length > 500); assert.ok(g.router.snap(g.local(c.wander.at))) }) }
})
test('signs read as they do on the street', () => { assert.equal(posted(25, 'mph'), '25 mph'); assert.equal(posted(50 / 1.609344, 'km/h'), '50 km/h'); assert.equal(posted(30 / 1.609344, 'km/h'), '30 km/h') })
test('each city starts in its own units, and a choice in one leaves the other', () => {
  const s = new Store(box()); assert.equal(s.units(HOME), 'mph'); assert.equal(s.units('saskatoon'), 'km/h')
  s.setUnits('saskatoon', 'mph'); assert.equal(s.units('saskatoon'), 'mph'); s.setUnits(HOME, 'km/h'); assert.equal(s.units('saskatoon'), 'mph'); assert.equal(s.units(HOME), 'km/h')
})
test('what was saved before there was a second city opens under San Francisco', { skip: both }, async () => {
  // As version 1 wrote it, with no mention of a city.
  const old = { version: 1, settings: { units: 'mph' }, routes: [{ id: 'r', name: 'Home', mode: 'calm', stops: [[-122.42723, 37.76935], [-122.4425, 37.773]], made: '2026-01-01T00:00:00Z' }], pins: [{ at: [-122.4331, 37.7693], kind: 'liked', street: 'x', made: '2026-01-01T00:00:00Z' }], rides: [{ id: '1', name: 'The Wiggle', made: '2026-01-01T00:00:00Z', metres: 900, climb: 3, seconds: 200, byLevel: [900, 0, 0, 0], path: [[-122.42723, 37.76935], [-122.428, 37.7694]], notes: [], done: true }], ridden: [], found: ['Duboce Park'], rodeBefore: true, gone: [] }
  const disk = box({ [KEY]: JSON.stringify(old) }), store = new Store(disk), sf = open(store), sk = open(store, saskatoon.load())
  assert.equal(store.data.city, HOME)
  for (const k of ['routes', 'pins', 'rides'] as const) { assert.equal(store.data[k].length, 1, k); assert.ok(madeIn(store.data[k][0], HOME)); assert.ok(!madeIn(store.data[k][0], 'saskatoon')) }
  assert.equal(sf.explored().places, 1); assert.equal(sk.explored().places, 0)
  assert.ok(sf.plan(store.data.routes[0].stops.map((p) => sf.local(p)), 'calm'), 'the saved route can still be planned')
  assert.ok(store.data.found.every((f) => /^[nwr]\d+$/.test(f)), 'the old name became a record number')
  // Playing one city leaves the finds of the other alone, and an old name is never taken for a place of the second city.
  store.data.found.push(sk.places.find((p) => p.name === 'Victoria Park')!.id, 'Rotary Park')
  const sk2 = open(store, saskatoon.load()); assert.equal(sk2.explored().places, 1); assert.equal(open(store).explored().places, 1); assert.equal(store.data.found.length, 3)
  await sk.begin(sk.local(sk.city.settings.wander.at), 'Wander'); sk.ride!.metres = 500; sk.finish(false)
  store.write(); const again = new Store(disk)
  assert.equal(again.data.rides.length, 2); assert.equal(again.data.routes.length, 1); assert.equal(again.data.rides.filter((r) => madeIn(r, 'saskatoon')).length, 1)
  assert.equal(store.data.rides.filter((r) => madeIn(r, HOME)).length, 1)
})
test('places in Saskatoon can be searched for, ridden to and left, and none is reached from the bridge above it', { skip: saskatoon.skip }, () => {
  const c = saskatoon.load(), g = open(new Store(box()), c), from = g.local(c.settings.ride.stops[0]), open_ = c.streets.places.filter((p) => p.door)
  assert.ok(open_.length > 700 && open_.length / c.streets.places.length > 0.9, `${open_.length} of ${c.streets.places.length}`); assert.ok(g.places.length > 30 && g.places.length < 80, `${g.places.length}`)
  for (const p of open_) assert.ok(!c.ground.decks.has(g.router.snap(p.door!)!.edge.id), `${p.name} is reached from a bridge`)
  for (const p of open_.filter((p, i) => p.find || i % 12 === 0)) { assert.ok(g.router.find([from, p.door!], 'shortest'), `to ${p.name}`); assert.ok(g.router.find([p.door!, from], 'shortest'), `from ${p.name}`) }
  assert.equal(g.search.find(c.settings.crossing, from)[0].name, 'Broadway Avenue and Main Street'); assert.equal(g.search.find('bessborough gardens', from)[0].name, 'Bessborough Gardens')
})
test('a missing sign record is said, never taken for no sign', { skip: saskatoon.skip }, () => {
  const { graph } = saskatoon.load()
  let unsure = 0, yields = 0
  for (const j of graph.junctions) for (const a of j.approaches) {
    if (a.control === 'yield') yields++
    if (!a.unsure) continue
    unsure++; assert.equal(a.control, 'none')
  }
  assert.ok(unsure > 20 && yields > 100, `${unsure} unsure, ${yields} yields`)
  const said = graph.edges.flatMap((e) => ([1, -1] as Dir[]).filter((d) => graph.approachOf(e.id, d)?.unsure && e.src.kind === 'street').map((d) => crossingStress(graph, e, d))).filter((x) => x !== null)
  assert.ok(said.length > 0); assert.ok(said.some((x) => /records do/.test(x.reason)), said[0].reason)
  for (const x of said) if (/records do/.test(x.reason)) assert.ok(x.atLeast && x.unknown.includes('who must stop'), x.reason)
})
test('a street whose limit nobody recorded says so', { skip: saskatoon.skip }, () => {
  const { graph } = saskatoon.load(), e = graph.edges.find((x) => x.src.kind === 'street' && !x.speed && x.src.bikeOk && x.src.cls === 'residential')
  assert.equal(graph.rules.units, 'km/h'); assert.ok(Math.abs(graph.rules.speed * 1.609344 - 50) < 0.1)
  if (e) assert.match(streetStress(graph, e, 1).reason, /50 km\/h \(assumed\)/)
})
test('a route file names the sources of its own city, and its heights are those of the bridge', { skip: saskatoon.skip }, () => {
  const g = open(new Store(box()), saskatoon.load()), r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, x = toGpx(g.city, r, 'Over the river')
  assert.match(x, /Saskatoon/); assert.doesNotMatch(x, /DataSF|USGS/)
  const z = [...x.matchAll(/<ele>([\d.]+)/g)].map((m) => +m[1]); assert.ok(Math.min(...z) > 473.5 && Math.max(...z) < 510)
})
test('19th Street goes under the freeway, not over it, and the towers downtown are tall', { skip: saskatoon.skip }, () => {
  const c = saskatoon.load(), g = open(new Store(box()), c), p = g.local([-106.66937, 52.12453]), s = g.router.snap(p)!
  assert.equal(s.edge.src.name, '19th Street East'); assert.ok(c.ground.height(...s.p) < 483, `${c.ground.height(...s.p)} m`); assert.ok(c.ground.height(...s.p, Infinity) > 486, 'the freeway passes above')
  assert.ok(saskatoon.everything().buildings.filter((b) => b.h > 40).length >= 8)
})
