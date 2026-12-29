// The town past the edge of the riding area: only what the map has, each height with how it is known, and no building twice.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import type { Osm } from '../pipeline/frame.ts'
import { CORNERS, type Outskirts, outskirts, plainRing, toBoxes } from '../pipeline/outskirts.ts'
import type { Vec } from '../src/geo/coords.ts'
import { area } from '../src/geo/polyline.ts'
import type { PackInfo } from '../src/world/pack.ts'
import { openOverview } from '../src/world/overview.ts'

const pt = ([x, y]: number[]): Vec => [x, y], edge = toBoxes([[0, 0, 100, 100]]), all = () => true
const house = (id: number, x: number, y: number, tags: Record<string, string> = {}, size = 10): Osm => ({ type: 'way', id, tags: { building: 'house', ...tags }, geometry: [[0, 0], [size, 0], [size, size], [0, size], [0, 0]].map(([a, b]) => ({ lon: x + a, lat: y + b })) })

test('a height past the edge is the map\'s, or its floors, or inferred from known ones, or marked as not known', () => {
  const inside = Array.from({ length: 6 }, (_, i) => house(100 + i, 5 + i * 15, 50)), pack = inside.map((o) => ({ ring: o.geometry!.slice(0, -1).map((g): Vec => [g.lon, g.lat]), h: 7 }))
  const { buildings, report } = outskirts([...inside, house(1, 200, 0, { height: '21.5' }), house(2, 900, 0, { 'building:levels': '4' }), house(3, 500, 0), house(4, 700, 0, { building: 'yes' }), house(5, 300, 0, { building: 'roof' }), house(6, 400, 0, {}, 3)], pt, pack, edge, all)
  assert.deepEqual(buildings.map((b) => [b.id, b.h, b.how]).sort(), [[1, 21.5, 'mapped'], [2, 13.2, 'floors'], [3, 7, 'inferred'], [4, 7, 'unknown']])
  assert.equal((report as unknown as Record<string, number>)['on the map'], 4)
})
test('what is in the riding area already, or was left out of it, does not come back', () => {
  const pack = [{ ring: [[95, 0], [130, 0], [130, 30], [95, 30]] as Vec[], h: 9 }]
  assert.deepEqual(outskirts([house(1, 50, 50), house(2, 110, 10), house(3, 140, 0)], pt, pack, edge, all).buildings.map((b) => b.id), [3])
})
test('when the corners are used up the small and far go first, in whatever order the map came', () => {
  const list = [house(1, 200, 0), house(2, 3000, 0), house(3, 3000, 200, {}, 80), house(4, 260, 0)], ids = (l: Osm[]) => outskirts(l, pt, [], edge, all, 12).buildings
  assert.deepEqual(ids(list).map((b) => b.id).sort(), [1, 3, 4]); assert.deepEqual(ids(list), ids([...list].reverse()))
})
test('a thinned outline runs counter-clockwise and keeps its size', () => { const r = plainRing([[0, 0], [0, 10], [5, 10.2], [10, 10], [10, 0]], 1); assert.equal(r.length, 4); assert.equal(area(r), 100) })

for (const id of ['saskatoon', 'baku']) test(`${id}: the city from above draws the very buildings that the report counts, within what they may cost`, { skip: !existsSync(new URL(`../data/packs/${id}/outskirts.json`, import.meta.url)) }, () => {
  const read = (name: string) => { const b = readFileSync(new URL(`../data/packs/${id}/${name}`, import.meta.url)); return b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b }
  const { buildings } = JSON.parse(read('outskirts.json').toString()) as Outskirts, info = JSON.parse(read('pack.json').toString()) as PackInfo, said = info.report['buildings beyond the riding area'] as unknown as Record<string, any>, from = edgeOf(info)
  assert.equal(said['drawn from afar'], buildings.length); assert.equal(Object.values(said['heights of those drawn'] as Record<string, number>).reduce((a, b) => a + b, 0), buildings.length)
  assert.ok(buildings.length > 4000 && buildings.reduce((n, b) => n + b.ring.length, 0) <= CORNERS && buildings.reduce((n, b) => n + 3 * b.ring.length - 2, 0) <= 60_000); assert.ok(buildings.every((b) => b.h > 0 && b.how && from(b.ring[0]) >= 0))
  const far = openOverview(new Uint8Array(read('overview.bin')).buffer); assert.equal(far.tile.filter((t) => t < 0).length, buildings.length); assert.ok(far.head.sources.outskirts.licence.startsWith('ODbL'))
  assert.ok(info.skyline && (info.report['tall buildings kept for the skyline'] as unknown as number) > 20)
})
const edgeOf = (info: PackInfo) => toBoxes(info.boxes)
