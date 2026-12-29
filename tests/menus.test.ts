// What the menus rest on: finding places by name, and changing traffic during a ride.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { type Amount, Store } from '../src/app/save.ts'
import { dist } from '../src/geo/polyline.ts'
import { plain } from '../src/world/places.ts'
import { REST } from '../src/sim/bike.ts'
import { load, skip, tile, sample } from './load.ts'

const box = (was: Record<string, string> = {}) => ({ getItem: (k: string) => was[k] ?? null, setItem: (k: string, v: string) => { was[k] = v } }) as unknown as Storage
const open = (store = new Store(box()), seed = 1) => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const g = new Game(load(), store, seed, tile)
  g.view = { settle: async () => {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {}, raise() {}, raze() {}, draw() {} } as unknown as Game['view']
  return g
}

test('typing finds crossings in either order, places, and names with accents, and says nothing when there is nothing', { skip }, () => {
  const g = open(), s = g.search, first = (t: string) => s.find(t)[0]?.name
  assert.equal(first('haight and scott'), 'Haight Street and Scott Street'); assert.equal(first('scott st & haight st'), 'Scott Street and Haight Street'); assert.deepEqual(s.find('scott haight')[0].p, s.find('haight scott')[0].p)
  assert.equal(first('Alamo'), 'Alamo Square', 'not the car rentals downtown'); assert.ok(s.find('alamo').some((n) => n.name === 'Alamo')); assert.match(first('jose sarria'), /^José Sarria/); assert.equal(first('duboce park'), 'Duboce Park'); assert.equal(first('salesforce tower'), 'Salesforce Tower'); assert.equal(first('oracle park'), 'Oracle Park'); assert.equal(first('city hall'), 'San Francisco City Hall'); assert.equal(first('ferry building'), 'Ferry Building'); assert.equal(first('transamerica'), 'Transamerica Pyramid')
  assert.deepEqual(s.find('nowhere at all'), []); assert.deepEqual(s.find('and'), [])
  const all = s.find(''); for (const p of load().streets.places.filter((p) => p.find && p.door)) assert.ok(all.some((n) => plain(n.name) === plain(p.name)), `${p.name} can be picked without typing`)
  assert.equal(first('the grind cafe'), 'The Grind Cafe'); assert.equal(first('panhandle'), 'Panhandle')
  for (const n of all) assert.ok(g.snap(n.p), `${n.name} can be reached`)
})
test('a found crossing lies on both of its streets, and a clicked one gets the same name', { skip }, () => {
  const g = open(), graph = g.city.graph
  const crossings = [...new Set(graph.edges.map((e) => e.src.name).filter(Boolean))].filter((_, i) => i % sample(12, 1) === 0).flatMap((n) => g.search.find(n)).filter((x) => /^Crossing/.test(x.detail)); assert.ok(crossings.length > sample(30, 400))
  for (const n of crossings) for (const street of n.name.split(' and ')) assert.ok([...graph.around(n.p, 30)].some((e) => e.src.name === street && e.line.nearest(n.p).d < 30), `${n.name} is by ${street}`)
  assert.match(g.search.label(g.search.find('haight scott')[0].p), /Haight Street|Scott Street/)
})
test('traffic changes during a ride, also while paused: the far ones go at once, the near ones fade, new ones come out of sight', { skip }, async () => {
  const ride = async () => {
    const g = open(), near = () => g.traffic.vehicles.filter((v) => !v.going).map((v) => ({ id: v.id, d: dist(v.p, g.bike.p) })), go = (s: number) => { for (let i = 0; i < 60 * s; i++) g.step(REST) }
    const set = (l: Amount) => { for (const k of ['cars', 'bikes', 'people'] as const) g.setLife(k, l); return near().length }
    await g.begin(g.local([-122.42723, 37.76935]), 'x'); go(5)
    const full = near(); assert.ok(full.length > 60)
    assert.ok(set('light') <= 43); const kept = new Set(near().map((v) => v.id)), nearest = full.sort((a, b) => a.d - b.d)[0]
    assert.ok(kept.has(nearest.id), 'the nearest stay when there is less')
    set('heavy'); for (const v of near()) assert.ok(kept.has(v.id) || v.d > 125, `one appeared ${v.d.toFixed(0)} m away`)
    assert.ok(g.traffic.people.list.filter((w) => !w.going).length > 100)
    go(6); assert.equal(set('off'), 0)
    // Paused: no steps, only fading. Whoever is left is close, and on the way out.
    assert.ok(g.traffic.vehicles.every((v) => v.going && dist(v.p, g.bike.p) <= 130)); g.traffic.fade(1, g.bike); assert.ok(g.traffic.vehicles.every((v) => v.fade < 0.5))
    g.traffic.fade(1, g.bike); assert.equal(g.traffic.vehicles.length + g.traffic.people.list.length, 0)
    go(1)
    set('normal'); go(5); assert.ok(near().length > 40)
    return [g.traffic.vehicles.map((v) => [v.id, v.p]), g.traffic.people.list.map((w) => [w.id, w.p])]
  }
  assert.deepEqual(await ride(), await ride())
})
