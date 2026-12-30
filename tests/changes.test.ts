// The second look at a city's map: what it counts, what it tells, and that it asks the question the pinned file was made from.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { changes, inside } from '../pipeline/changes.ts'
import type { Osm } from '../pipeline/frame.ts'
import { BAKU_ALSO, mark, streetsQuery } from '../pipeline/map-query.ts'
import { BAKU, type Box, DOWNTOWN, NEW_YORK, SASKATOON, WEST } from '../pipeline/pilot-area.ts'

const box: Box = { south: 0, west: 0, north: 0.01, east: 0.01 }, way = (id: number, tags: Record<string, string>, pts = [[0.001, 0.001], [0.002, 0.001]]): Osm => ({ type: 'way', id, tags, geometry: pts.map(([lon, lat]) => ({ lon, lat })) }), node = (id: number, tags: Record<string, string>): Osm => ({ type: 'node', id, tags, lat: 0.001, lon: 0.001 })
test('a way is measured inside the box only', () => {
  const m = inside(way(1, {}), box); assert.ok(Math.abs(m - 111.2) < 0.2, `${m}`)
  assert.ok(Math.abs(inside(way(1, {}, [[-0.001, 0.001], [0.001, 0.001]]), box) - m) < 0.1); assert.equal(inside(way(1, {}, [[-0.002, 0.001], [-0.001, 0.001]]), box), 0); assert.equal(inside(way(1, {}, [[0.02, 0.02], [0.02, 0.03]]), box), 0)
})
test('what a rider would notice is told, the rest is counted', () => {
  const was = [way(1, { highway: 'primary', name: 'A', lanes: '3' }), way(2, { highway: 'residential', name: 'B' }), way(3, { highway: 'cycleway' }), node(4, { highway: 'traffic_signals' }), way(5, { building: 'yes' }), way(6, { highway: 'residential', surface: 'asphalt' })]
  const now = [way(1, { highway: 'primary', name: 'A', lanes: '2', 'cycleway:right': 'lane' }), way(2, { highway: 'pedestrian', name: 'B' }), node(4, { highway: 'traffic_signals' }), node(7, { highway: 'stop' }), way(5, { building: 'office' }), way(6, { highway: 'residential', surface: 'concrete' })]
  const { table, lines, other } = changes(was, now, box), row = (what: string) => table.find((r) => r.what === what)
  assert.deepEqual(lines, ['new: node 7 (stop)', 'changed: way 1 A (primary, 111 m): cycleway:right not said -> lane, lanes 3 -> 2', 'changed: way 2 B (pedestrian, 111 m): highway residential -> pedestrian', 'gone: way 3 (cycleway, 111 m)']); assert.equal(other, 2)
  assert.equal(row('Bikeway, on a street: lane')!.was, 0); assert.ok(row('Bikeway, on a street: lane')!.now > 0.11); assert.equal(row('Bikeway, a cycleway of its own')!.now, 0); assert.ok(row('Street closed to cars')!.now > 0.11); assert.deepEqual([row('Number of traffic signals')!.now, row('Number of stop signs')!.was, row('Number of stop signs')!.now], [1, 0, 1])
})
test('a street cut in two keeps its length', () => {
  const { table, lines } = changes([way(1, { highway: 'primary' }, [[0.001, 0.001], [0.003, 0.001]])], [way(1, { highway: 'primary' }), way(2, { highway: 'primary' }, [[0.002, 0.001], [0.003, 0.001]])], box), street = table.find((r) => r.what === 'Street')!
  assert.ok(Math.abs(street.was - street.now) < 1e-9); assert.deepEqual(lines, ['changed: way 1 (primary, 111 m): 111 m shorter', 'new: way 2 (primary, 111 m)'])
})
test('a street the download holds twice, once without its tags, is still compared', () => {
  const bare: Osm = { type: 'way', id: 1, nodes: [1, 2] }, was = [way(1, { highway: 'primary', name: 'A' }), bare], now = [way(1, { highway: 'primary', name: 'B' }), bare]
  assert.deepEqual(changes(was, now, box).lines, ['changed: way 1 B (primary, 111 m): name A -> B'])
})
const pinned = (raw: string, name = 'osm.json') => { const f = new URL(`../data/raw/${raw}/manifest.json`, import.meta.url); return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8'))[name]?.url as string | undefined)?.split('#')[1] : undefined }
test('the pinned maps were asked for with these questions', { skip: pinned('baku') ? false : 'no raw files: run npm run data:get' }, () => {
  assert.equal(mark(streetsQuery(BAKU, BAKU_ALSO)), pinned('baku'))
  const wet = ['relation[natural~"^(water|beach)$"]'], shown = 'wood|scrub|grassland|water|beach|sand', others: [string, string, string | undefined][] = [['west', mark(streetsQuery(WEST, wet, shown)), pinned('sf')], ['downtown', mark(streetsQuery(DOWNTOWN, wet, shown)), pinned('sf', 'osm-downtown.json')], ...SASKATOON.boxes.map((box, i): [string, string, string | undefined] => [`saskatoon${SASKATOON.parts[i]}`, mark(streetsQuery(box, ['way[building]', 'relation[building]', 'way[natural=water]', 'relation[natural=water]', 'node[highway=crossing]', 'node[highway=stop]', 'node[highway=give_way]'])), pinned('saskatoon', `osm${SASKATOON.parts[i]}.json`)]), ['new york', mark(streetsQuery(NEW_YORK, ['way[natural=water]', 'relation[natural=water]', 'node[highway=traffic_signals]', 'node[highway=crossing]', 'node[highway=stop]'])), pinned('new-york')]]
  for (const [city, asked, had] of others) if (had) assert.equal(asked, had, city)
})
test('the pinned map does not differ from itself', { skip: pinned('baku') ? false : 'no raw files: run npm run data:get' }, () => {
  const map: Osm[] = JSON.parse(readFileSync(new URL('../data/raw/baku/osm.json', import.meta.url), 'utf8')).elements, { table, lines, other } = changes(map, structuredClone(map), BAKU)
  assert.deepEqual([lines, other], [[], 0]); assert.ok(table.every((r) => r.was === r.now)); assert.ok(table.find((r) => r.what === 'Number of traffic signals')!.now > 50 && table.find((r) => r.what === 'Bikeway, a cycleway of its own')!.now > 5)
})
