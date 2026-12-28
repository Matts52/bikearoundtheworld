// A few real blocks of Baku for tests, and made-up heights of the same shape. Source, date and licence are the "note" in each file of tests/fixtures.
import { readFileSync } from 'node:fs'
import type { Osm } from '../pipeline/frame.ts'

/** A record of the map. `madeUp` says why it is here when no such record is in OpenStreetMap. */
export type BakuRecord = Osm & { timestamp?: string; madeUp?: string }
const read = (name: string) => JSON.parse(readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8'))
const map: { note: string; elements: BakuRecord[]; broken: BakuRecord } = read('baku.json')
const land: { note: string; west: number; north: number; step: number; nx: number; ny: number; land: string[] } & Record<Source, { mark: number | null; says: string; rows: number[][] }> = read('baku-heights.json')

/** Which record stands for which case. Ids below 0 are made up. */
export const CASES = {
  // BUG-7, its three rows, and a lane against the cars alone
  twoWayTrackRight: 926192527, twoWayLaneLeft: 177431273, twoWayLaneRight: 355308949, contraflowAlone: -1,
  // More of BUG-7: a lane each way on a one-way street; a lane on the left with no word on direction; the same for a track on a two-way street; a track drawn a second time as a path of its own
  laneEachWay: 414508318, laneLeftWithCars: 25403253, trackLeftTwoWayStreet: 133220839, trackDrawnTwice: 1279671257, trackDrawnTwicePath: 1445985048,
  // A shoulder is no bikeway: alone, with bikes both ways, and beside a real track
  shoulder: 25402370, shoulderBothWays: 25405510, shoulderAndTrack: 414508319,
  // BUG-6. The second tunnel has only footpaths above it. The last goes through a building, at street level
  tunnel: 163857443, aboveTunnel: 447933203, tunnelUnderSquare: 781131844, throughBuilding: 319502475,
  // FRQ-15
  steps: 380448737, pedestrian: 25403734, underpass: 626012948, oldCityLane: 165508016,
  // FRQ-13
  limit: 176766307, noLimit: 319502474,
  // BUG-4, BUG-5, FRQ-14
  nameWithEnglish: 926192527, nameWithoutEnglish: 165588737, nameNizami: 25403253, name28May: 182645386, nameQizQalasi: 299418016, nameBaki: 222091561,
  // FRQ-16
  buildingHeight: 167232888, buildingFloors: 222090622, buildingUnknown: 222090623,
  // BUG-3. Made up, and fits the made-up heights
  shore: -2,
} as const
/** The point where each kind of junction lies. A point with nothing on it has no record of its own. */
export const JUNCTIONS = { unmapped: 277360287, signal: 277363169, stop: 277358940 } as const

// Copies, because pipeline/build.ts turns some ways round in place.
/** Every good record, the made-up ones included. */
export const bakuOsm = (): BakuRecord[] => structuredClone(map.elements)
/** A street with a corner that has no place. Not in `bakuOsm()`: add it where the test wants it. */
export const bakuBroken = (): BakuRecord => structuredClone(map.broken)
export const bakuCase = (name: keyof typeof CASES): BakuRecord => structuredClone(map.elements.find((e) => e.type === 'way' && e.id === CASES[name])!)
/** A junction: the streets that meet there, and what the map says at it and on those streets, crossings included. */
export const bakuJunction = (name: keyof typeof JUNCTIONS) => {
  const node = JUNCTIONS[name], all = bakuOsm(), ways = all.filter((e) => e.nodes?.includes(node) && e.tags?.highway), on = new Set(ways.flatMap((w) => w.nodes!)), g = ways[0].geometry![ways[0].nodes!.indexOf(node)]
  return { node, lonLat: [g.lon, g.lat] as [number, number], ways, mapped: all.filter((e) => e.type === 'node' && on.has(e.id)) }
}

export type Source = 'srtm' | 'aw3d30' | 'cop30'
/** Made-up heights from the sea up a hill, as each source would write them. */
export const bakuHeights = (source: Source) => {
  const { mark, rows } = land[source], { west, north, step, nx, ny } = land
  return {
    west, north, step, nx, ny,
    /** What this source writes where it has no height. Null: it has no such mark. */
    mark,
    /** As the file holds it, the mark included. Rows from north to south. */
    raw: rows.flat(),
    /** Metres, or null where the source has none. */
    cell: (i: number, j: number): number | null => (rows[j][i] === mark ? null : rows[j][i]),
    /** Is it land? The same for every source, whatever the height. */
    land: (i: number, j: number) => land.land[j][i] === '#',
    /** The middle of a cell. */
    lonLat: (i: number, j: number): [number, number] => [west + (i + 0.5) * step, north - (j + 0.5) * step],
  }
}
export const notes = { map: map.note, heights: land.note }
