// Places: from map records to search, signs, finds and routes.
import { wayThrough } from '../src/sim/way.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { kindOf, type PlaceRecord, readPlaces } from '../pipeline/places.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { dist } from '../src/geo/polyline.ts'
import { rng } from '../src/geo/random.ts'
import { wallKey } from '../src/world/fronts.ts'
import { findPlaces, foundIds, type Place } from '../src/world/places.ts'
import { load, skip, tile, sample } from './load.ts'

const records: PlaceRecord[] = JSON.parse(readFileSync(new URL('fixtures/places.json', import.meta.url), 'utf8')).elements
const { toLocal } = projection({ lon: -122.433, lat: 37.769 }), pt = (c: number[]): Vec => toLocal(c[0], c[1])
const cafe = records.find((r) => r.id === 4030622426)!, read = (list: PlaceRecord[]) => readPlaces(list, pt, () => true)

test('real records become places with a kind, a date and a number of their own', () => {
  const { places } = read(records), by = (id: string) => places.find((p) => p.id === id)!
  assert.deepEqual([by('n4030622426').name, by('n4030622426').kind, by('n4030622426').what, by('n4030622426').find], ['Duboce Park Cafe', 'food', 'cafe', undefined])
  assert.equal(places.filter((p) => p.name === 'Blue Bottle Coffee').length, 2, 'two branches stay two places')
  assert.ok(by('w24562854').find && by('w24562854').why, 'a park with a story is worth finding'); assert.ok(by('w1206216224').find)
  assert.equal(by('w1206216224').kind, 'culture'); assert.ok(places.some((p) => p.name === 'Drinking water' && !p.find))
  for (const p of places) { assert.match(p.date, /^20\d\d-\d\d-\d\d$/, p.name); assert.ok(p.p.every(Number.isFinite)) }
})
test('broken, closed, private and repeated records are left out and counted', () => {
  const lost: PlaceRecord = { ...cafe, id: 1, lat: undefined, lon: undefined }, shut: PlaceRecord = { ...cafe, id: 2, tags: { name: 'Gone', shop: 'vacant' } }, twin: PlaceRecord = { ...cafe, id: 9_000_000_000, lat: cafe.lat! + 0.0001 }, bare: PlaceRecord = { type: 'node', id: 4 }
  const { places, left } = read([cafe, lost, shut, twin, bare])
  assert.deepEqual(places.map((p) => p.id), ['n4030622426']); assert.equal(left['no position'], 1); assert.equal(left['the same place twice'], 1); assert.equal(left['not a place to ride to'], 2)
  assert.equal(kindOf({ amenity: 'bicycle_parking', access: 'private' }), null); assert.equal(kindOf({ amenity: 'cafe', historic: 'yes' })!.kind, 'food')
})
const place = (id: string, name: string, more: Partial<Place> = {}): Place => ({ id, name, kind: 'food', what: 'cafe', p: [0, 0], door: [0, 0], street: 'Haight Street', date: '2026-01-01', ...more })
test('typing finds places by name, accents and marks aside, then by what they are, nearest first', () => {
  const list = [place('n1', 'Café Zoë'), place('n2', 'The Zoo', { what: 'bar', p: [5, 0] }), place('n3', "Patricia's Green", { kind: 'park', what: 'park' }), place('n4', 'Beans', { p: [100, 0] }), place('n5', 'Beans', { p: [10, 0] })], ids = (q: string) => findPlaces(list, q, [0, 0]).map((p) => p.id)
  assert.deepEqual(ids('cafe zoe'), ['n1']); assert.deepEqual(ids('patricias'), ['n3']); assert.deepEqual(ids('beans'), ['n5', 'n4']); assert.deepEqual(ids('cafe'), ['n1', 'n5', 'n4']); assert.deepEqual(ids('bar haight'), ['n2']); assert.deepEqual(ids('  '), []); assert.deepEqual(ids('qqq'), [])
})
test('finds saved by name are kept, and two places of one name are told apart from then on', () => {
  const list = [place('w1', 'Duboce Park', { find: true }), place('n2', 'Duboce Park')]
  assert.deepEqual(foundIds(['Duboce Park', 'Somewhere else'], list), ['w1', 'Somewhere else']); assert.deepEqual(foundIds(foundIds(['Duboce Park'], list), list), ['w1'])
})
test('finding stays a chosen list, and every place says when it was recorded', { skip }, () => {
  const { places } = load().streets, finds = places.filter((p) => p.find)
  assert.ok(places.length > 4000, `${places.length}`); assert.ok(finds.length > 100 && finds.length < places.length / 15, `${finds.length}`); assert.equal(new Set(places.map((p) => p.id)).size, places.length)
  for (const p of finds) assert.ok(!['food', 'shop', 'service'].includes(p.kind) || p.why, p.name)
  for (const p of places) assert.match(p.date, /^20\d\d-\d\d-\d\d$/, p.name)
  for (const name of ['Painted Ladies', 'Castro Theatre', 'Old Mission Dolores', 'Buena Vista Park']) assert.ok(finds.some((p) => p.name === name && p.why), name)
})
test('a rider can get to places chosen by name, and away again, parks too', { skip }, () => {
  const c = load(), from = projection(c.info.origin).toLocal(-122.42723, 37.76935), chance = rng(4), open = c.streets.places.filter((p) => p.door)
  assert.ok(open.length / c.streets.places.length > 0.95)
  // The finds and the edges of the map are where this went wrong before.
  const edge = open.slice().sort((a, b) => b.p[0] - a.p[0]).slice(0, 15), some = Array.from({ length: 25 }, () => open[Math.floor(chance() * open.length)])
  for (const p of new Set([...open.filter((x) => x.find), ...edge, ...some].filter((_, i) => i % sample(8, 1) === 0))) { assert.ok(wayThrough(c, [from, p.door!]), `to ${p.name}`); assert.ok(wayThrough(c, [p.door!, from]), `from ${p.name}`) }
})
test('shop names hang on a street wall near the shop and never cover each other', { skip }, () => {
  const c = load(), byId = new Map(c.streets.places.map((p) => [p.id, p])), tiles = c.info.tiles.have.map(tile), signs = tiles.flatMap((t) => { const own = new Set(t.buildings.flatMap((b) => b.ring.map((_, i) => wallKey(b.id, i)))); return (t.signs ?? []).map((s) => { assert.ok(own.has(s.wall), `${s.name}: its wall is in another tile`); return { ...s, place: byId.get(s.id)! } }) }), walls = new Map<string, typeof signs>()
  assert.ok(signs.length > 2000, `${signs.length}`)
  for (const s of signs) { assert.ok(dist(s.p, s.place.p) < 45, `${s.place.name} is ${dist(s.p, s.place.p).toFixed(0)} m from its sign`); assert.ok(s.width > 1 && s.height > 0.3); walls.set(s.wall, [...(walls.get(s.wall) ?? []), s]) }
  for (const list of walls.values()) for (const a of list) for (const b of list) if (a !== b) assert.ok(dist(a.p, b.p) > (a.width + b.width) / 2 - 0.01, `${a.place.name} over ${b.place.name}`)
})
