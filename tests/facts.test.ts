// What records say of buildings, and that nothing is said where they say nothing.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fits, fromMap, giveNewYork, useOfClass, useOfLot, wallsOf, within } from '../pipeline/facts.ts'
import { inside } from '../src/geo/polyline.ts'
import type { Vec } from '../src/geo/coords.ts'
import type { Facts } from '../src/world/pack.ts'
import { pack } from './load.ts'

const square = (x: number, y: number, a: number): Vec[] => [[x, y], [x + a, y], [x + a, y + a], [x, y + a]]

test('words for walls: what one sees, and nothing where the record says only what holds a building up', () => {
  for (const [said, is] of [['Flemish-Bond Red Brick', 'brick'], ['Iron-Spot Brick', 'brick'], ['Cast Iron', 'iron'], ['cast_iron', 'iron'], ['Brownstone Veneer', 'brownstone'], ['Limestone', 'stone'], ['Terra Cotta', 'stone'], ['Garnite panel', 'stone'], ['Cement Stucco', 'plaster'], ['wood;stucco', 'plaster'], ['Wood Frame', 'wood'], ['concrete and glass', 'concrete'], ['aluminum and glass', 'glass'], ['Masonry', undefined], ['Steel Frame', undefined], ['Not determined', undefined], ['0', undefined], ['', undefined]] as const) assert.equal(wallsOf(said), is, said)
})
test('a vacant lot and a parking stall say nothing of a building', () => {
  assert.equal(useOfLot('V1', '11'), undefined); assert.equal(useOfLot(undefined, '4'), undefined); assert.equal(useOfClass('VR'), undefined); assert.equal(useOfClass('PZ'), undefined); assert.equal(useOfClass(), undefined)
  assert.equal(useOfLot('C4', '02'), 'walkup'); assert.equal(useOfLot('C7', '04'), 'mixed'); assert.equal(useOfLot('R4', '3'), 'elevator'); assert.equal(useOfClass('OA5'), 'mixed'); assert.equal(useOfClass('O'), 'office')
})
test('each fact comes from its own source, a shed takes nothing from the house, and floors that cannot be right are left out', () => {
  const lot = { bbl: '1000010001.00000000', bldgclass: 'C4', landuse: '2', numfloors: '5.0000000' }, tally: Record<string, number> = {}
  const outline = (ring: Vec[], h: number, bin: string) => ({ ring, holes: [], h, bin, garage: false }), records = {
    footprints: [{ bin: '1', mappluto_bbl: '1000010001', construction_year: '1899' }, { bin: '2', mappluto_bbl: '1000010001' }, { bin: '3', mappluto_bbl: '1000010001', construction_year: '1920' }, { bin: '1000000', mappluto_bbl: '1000010001', construction_year: '1700' }],
    lots: [lot], historic: [{ bin: '1', mat_prim: 'Not determined' }],
  }
  const map = fromMap([{ type: 'way', id: 1, tags: { building: 'yes', 'building:material': 'brick', 'building:colour': 'red', 'building:levels': '9', start_date: '1950' }, geometry: [...square(0, 0, 20), [0, 0]].map(([lon, lat]) => ({ lon, lat })) }], (p) => p as Vec)
  const [house, shed, low, nameless] = giveNewYork([outline(square(0, 0, 20), 16, '1'), outline(square(30, 0, 5), 3, '2'), outline(square(60, 0, 20), 5, '3'), outline(square(90, 0, 20), 16, '1000000')], records, map, tally).map((b) => b.facts)
  // The map's year, floors and walls are not used: other sources speak for those, and this building is on the landmarks list, which does not know its walls.
  assert.deepEqual(house, { year: 1899, floors: 5, use: 'walkup', colour: '#9c3b2e', from: 'footprints lots streets' })
  assert.equal(shed, undefined); assert.equal(low?.floors, undefined); assert.equal(low?.year, 1920); assert.equal(nameless, undefined); assert.equal(tally['floors that do not fit the height, left out'], 1)
})
test('the point that stands for a bent outline is inside it', () => {
  const bent: Vec[] = [[0, 0], [30, 0], [30, 4], [4, 4], [4, 30], [0, 30]]; assert.ok(inside(within(bent), bent))
})
// How many buildings must have each fact, in parts of a hundred: a little less than when this was written.
const LEAST: Record<string, Partial<Record<keyof Facts, number>>> = { 'new-york': { year: 95, floors: 88, use: 95, walls: 25 }, 'sf-wiggle': { year: 90, floors: 78, use: 92 }, saskatoon: { use: 70 }, baku: { floors: 50 } }
for (const [id, least] of Object.entries(LEAST)) {
  const { load, everything, skip } = pack(id)
  test(`${id}: what records say of its buildings, and who says it`, { skip }, () => {
    const { info } = load(), { buildings } = everything()
    for (const [k, share] of Object.entries(least)) { const n = buildings.filter((b) => b.facts?.[k as keyof Facts] !== undefined).length; assert.ok(n / buildings.length > share / 100, `${k}: ${n} of ${buildings.length}`) }
    for (const { facts, h, tiers } of buildings) if (facts) {
      for (const from of facts.from!.split(' ')) assert.ok(info.sources[from], `${from} is a source with a name, a licence and a date`)
      assert.ok(Object.keys(facts).length > 1, 'no source without a fact'); if (facts.floors) assert.ok(fits(facts.floors, Math.max(h, ...(tiers ?? []).map((t) => t.h))))
      if (facts.year) assert.ok(facts.year >= 1600 && facts.year <= 2026); for (const c of [facts.colour, facts.roof]) if (c) assert.match(c, /^#[0-9a-f]{6}$/)
    }
  })
}
