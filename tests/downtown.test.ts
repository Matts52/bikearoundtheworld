// Downtown and the Embarcadero: cycle 3's acceptance criteria, against the built city.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist, inside } from '../src/geo/polyline.ts'
import { Router } from '../src/route/router.ts'
import { streetStress } from '../src/route/stress.ts'
import { Pilot } from '../src/sim/pilot.ts'
import { REST } from '../src/sim/bike.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { onMap } from '../src/world/area.ts'
import { everything, load, skip, tile } from './load.ts'

const RAW = new URL('../data/raw/sf/buildings-downtown.json', import.meta.url)
const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const open = async () => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const box = { getItem: () => null, setItem() {} } as unknown as Storage, g = new Game(load(), new Store(box), 1, tile)
  Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { settle: async () => {}, raise() {}, raze() {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {} } as unknown as Game['view']
  return g
}

test('T-1: one ride goes from Ocean Beach to the Ferry Building, and nothing off the map can be ridden', { skip }, () => {
  const c = load(), r = new Router(c)
  assert.equal(c.info.boxes.length, 2)
  for (const mode of ['calm', 'direct', 'shortest'] as const) {
    const way = r.find([place(-122.5095, 37.7695), place(-122.3937, 37.7955)], mode)
    assert.ok(way, mode); assert.ok(way.length > 10_500 && way.length < 17_000, `${mode}: ${way.length.toFixed(0)} m`)
    for (const p of way.pts) assert.ok(onMap(c.info, p), `${mode} leaves the map at ${p.map(Math.round)}`)
  }
  // The Marina and Bernal Heights lie inside the box around the map and off the map.
  for (const [lon, lat] of [[-122.4365, 37.8005], [-122.41, 37.742]] as const) assert.ok(!onMap(c.info, place(lon, lat)), `${lon}, ${lat}`)
  for (const e of c.graph.edges) if (e.src.bikeOk) assert.ok(e.src.pts.some((p) => onMap(c.info, p, -60)), `${e.src.name} lies off the map`)
})
test('T-2: the ten tallest buildings are as tall as their published heights', { skip: skip || (!existsSync(RAW) && 'no map download') }, () => {
  const { toLocal } = projection(load().info.origin), all = everything().buildings
  type Way = { type: string; id: number; tags?: Record<string, string>; geometry?: { lon: number; lat: number }[] }
  // The survey is of 2023. A building of which it saw less than half was still going up, so it is no test of the height.
  const known = (JSON.parse(readFileSync(RAW, 'utf8')).elements as Way[]).filter((o) => o.type === 'way' && o.geometry && !o.tags?.['bridge:support'] && o.tags?.building !== 'construction' && parseFloat(o.tags?.height ?? '') > 100)
    .map((o) => { const ring = o.geometry!.map((g) => toLocal(g.lon, g.lat)), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); return { o, said: parseFloat(o.tags!.height), mid: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] as Vec } }).sort((a, b) => b.said - a.said).slice(0, 10)
  assert.equal(known.length, 10)
  const off = known.map(({ o, said, mid }) => { const b = all.filter((x) => inside(mid, x.ring)).sort((p, q) => q.h - p.h)[0], roofs = b ? [b.h, ...(b.tiers ?? []).map((t) => t.h)].sort((p, q) => q - p).slice(0, 2) : [0]
    // The published height is of the roof for some and of the mast for others, so the nearer of the top two parts is compared.
    const tall = roofs.reduce((p, q) => (Math.abs(q - said) < Math.abs(p - said) ? q : p)); return { id: o.id, name: o.tags!.name ?? '', said, tall } }).filter((x) => Math.abs(x.tall - x.said) > Math.max(5, x.said * 0.05))
  // 488 Folsom Street: the survey puts its highest roof at 176 m above the street, the map says 188. The survey is our source for heights, so it stays.
  assert.deepEqual(off.filter((x) => x.id !== 693629257), []); assert.ok(off.every((x) => Math.abs(x.tall - x.said) < x.said * 0.08))
})
test('T-3: the bay is level, no ground lies under it, and no rider can get into it', { skip }, async () => {
  const c = load(), { ground } = c, g = await open()
  let wet = 0
  for (const a of c.streets.areas) if (a.kind === 'water') for (const p of a.ring) if (onMap(c.info, p)) { wet++; assert.ok(ground.height(...p) > -0.01, `below the sea at ${p.map(Math.round)}`) }
  assert.ok(wet > 100, `${wet} points of shore`)
  // Along the shore from Mission Bay to Aquatic Park, each heading out over the water.
  const spots: [string, number, number, number][] = [['Mission Bay', -122.3865, 37.7702, 0], ['the ballpark', -122.3878, 37.7793, 0], ['Pier 40', -122.3879, 37.7823, 0], ['Rincon Park', -122.3888, 37.7912, 0], ['Pier 14', -122.3917, 37.7936, 0.3], ['the Ferry Building', -122.3937, 37.7951, 0.5], ['Pier 7', -122.3968, 37.7989, 0.8], ['Pier 23', -122.4025, 37.8035, 0.8], ['Pier 39', -122.4085, 37.8086, 1.4], ['Aquatic Park', -122.4225, 37.8065, 1.57]]
  for (const [name, lon, lat, heading] of spots) {
    const from = place(lon, lat); assert.ok(g.router.snap(from), name)
    await g.begin(from, 'Wander')
    let out = 0
    // Pushed at the water for half a minute: steered back to the same heading all the time.
    for (let i = 0; i < 1800; i++) { g.bike.heading = heading; g.bike.v = Math.max(g.bike.v, 5); g.step({ ...REST, pedal: 1 }); if (ground.sea(g.bike.p[0], g.bike.p[1], g.bike.z)) out++; assert.ok(ground.height(g.bike.p[0], g.bike.p[1], g.bike.z) > 0.5, `${name}: in the bay`) }
    assert.ok(out < 60, `${name}: ${out} steps over water`)
  }
})
test('T-4: on Market Street east of 10th there are buses and bikes, and no private cars', { skip }, () => {
  const { graph: g } = load(), market = g.edges.filter((e) => e.src.noCars && e.src.name === 'Market Street')
  assert.ok(market.reduce((s, e) => s + e.line.length, 0) > 2000)
  for (const e of market) for (const d of [1, -1] as const) { assert.ok(!g.privateMay(e, d)); if (g.bikeMay(e, d) && !['separated', 'path'].includes(g.bike(e, d)?.type ?? '')) assert.match(streetStress(g, e, d).reason, /closed to private cars/) }
  const at = place(-122.4032, 37.7879), b = { p: at, heading: 0.8, v: 0, z: load().ground.height(...at) }, t = new Traffic(g, 5, 90, 14, 0, load().ground)
  t.fill(b as never)
  let cars = 0, seen = 0
  for (let i = 0; i < 30 * 60; i++) { t.step(1 / 30, b as never); if (i % 30) continue; for (const v of t.vehicles) if (v.kind !== 'bike' && market.some((e) => dist(e.line.nearest(v.p).p, v.p) < 3 && Math.abs(Math.sin(e.line.nearest(v.p).heading - v.heading)) < 0.2)) { seen++; if (v.kind !== 'bus') cars++ } }
  assert.equal(cars, 0, `${cars} of ${seen} sightings`); assert.ok(seen > 0, 'some buses')
})
test('T-5: tunnels are off the surface, and the build names them', { skip }, () => {
  const c = load(), left = JSON.stringify(c.info.report)
  for (const name of ['Broadway', 'Stockton']) assert.match(left, new RegExp(`${name}[^"]*`), name)
  // Over the hill between the mouths of the Broadway tunnel, nothing wide called Broadway runs through the blocks.
  for (const e of c.graph.edges) if (e.src.name === 'Broadway' && e.src.cls === 'primary') { const q = e.line.nearest(place(-122.4153, 37.7971)); assert.ok(q.d > 100, `way ${e.src.way} is ${q.d.toFixed(0)} m away`) }
})
test('T-6: bridges meet their streets without a step, and no bike gets on to a freeway', { skip }, () => {
  const c = load(), { graph: g, ground } = c, bad: string[] = []
  for (const e of g.edges) if (e.src.bridge && e.src.bikeOk && ground.decks.has(e.id)) for (const n of [e.a, e.b]) for (const id of g.at[n]) { const o = g.edges[id]; if (id === e.id || o.src.kind === 'freeway') continue; const step = Math.abs(ground.on(e.id, g.nodes[n]) - ground.on(id, g.nodes[n])); if (step > 0.4) bad.push(`${e.src.name || e.src.kind} to ${o.src.name || o.src.kind}: ${step.toFixed(2)} m`) }
  assert.deepEqual(bad, [])
  assert.ok(ground.decks.size > 100, `${ground.decks.size} decks`)
  for (const e of g.edges) if (e.src.kind === 'freeway') assert.ok(!g.bikeMay(e, 1) && !g.bikeMay(e, -1), e.src.name)
})
test('T-8: the Embarcadero ride is planned, stays by the bay, and the pilot can ride it to its end', { skip }, async () => {
  const g = await open(), ride = g.city.settings.more!.embarcadero, r = g.suggest(ride)!
  assert.ok(r); assert.equal(g.suggest(ride), r); assert.ok(r.length > 4000 && r.length < 6000, `${r.length.toFixed(0)} m`); assert.ok(r.climb < 25, `${r.climb.toFixed(0)} m of climb`)
  assert.equal(r.byLevel[3] + r.byLevel[4], 0, `busy streets: ${r.byLevel}`)
  await g.begin(r, ride.name); const pilot = new Pilot(g.city.graph, r.pts)
  for (let i = 0; i < 60 * 60 * 25 && g.state === 'riding'; i++) g.step(pilot.input(g.bike, g.traffic, 1 / 60))
  assert.equal(g.state, 'arrived', `stopped after ${Math.round(g.ride!.metres)} of ${Math.round(r.length)} m`); assert.equal(g.ride!.done, true)
})
