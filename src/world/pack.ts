// What a city pack holds on disk. Written by pipeline/build.ts, read by loadCity in city.ts.
// streets.json is OpenStreetMap only. city.json and ground.bin hold city records and surveyed heights fitted to those streets, so all three carry the ODbL.
import type { Origin, Vec } from '../geo/coords.ts'
import type { Place } from './places.ts'

export const PACK_VERSION = 4
export type Bikeway = 'path' | 'separated' | 'buffered' | 'lane' | 'shared' | 'none'

export interface PackInfo {
  version: number; id: string; name: string; origin: Origin
  /** West, south, east, north, in local metres. */
  bounds: [number, number, number, number]
  /** Ground heights: Int16 centimetres above sea level, rows from south to north. */
  ground: { x: number; y: number; step: number; nx: number; ny: number }
  far: { x: number; y: number; stepX: number; stepY: number; nx: number; ny: number }
  hash: string
  /** Ground heights are above this many metres instead of sea level. */
  base?: number
  sources: Record<string, { name: string; licence: string; taken: string; url: string }>
  report: Record<string, number | string | Record<string, number>>
}
/** From OpenStreetMap only. */
export interface PackEdge {
  a: number; b: number; way: number; name: string
  kind: 'street' | 'path' | 'busway' | 'freeway'
  cls: string
  pts: Vec[]
  /** Travel lanes in the direction a to b, b to a, and shared in the middle. */
  fwd: number; back: number; mid: number
  /** Lanes for buses only, on top of those. */
  busF: number; busB: number
  lanesKnown: boolean
  oneway: boolean
  /** Riders may go against a one-way street. */
  bikeBack: boolean
  bikeOk: boolean
  /** Which side of a one-way street carries the bikeway: from the map tag. */
  bikeLeft: boolean
  parkL: boolean | null; parkR: boolean | null
  /** Free space each side from the centre line to the nearest building, metres, at most 30. */
  roomL: number; roomR: number
  bridge: boolean
  /** The lane next to the bikeway's side is only for turning that way at the end of the street, a to b and b to a: turning cars cross or share the bikeway. */
  crossF: boolean; crossB: boolean
}
export interface PackStreets {
  nodes: Vec[]; edges: PackEdge[]
  tracks: Vec[][]
  areas: { kind: 'park' | 'wood' | 'pitch' | 'playground' | 'water'; name: string; ring: Vec[] }[]
  walks: Vec[][]
  places: Place[]
}
export interface PackBike { type: Bikeway; parkingBarrier: boolean; barrier: string; year: number; disputed: boolean; date: string }
/** From the city's open data and joined to streets by edge number. */
export interface PackCity {
  bike: Record<number, { f: PackBike | null; b: PackBike | null }>
  speed: Record<number, { mph: number; assumedDefault: boolean; date: string }>
  signals: Vec[]
  stops: { node: number; edge: number }[]
  /** Yield signs, where the city records them. */
  yields?: { node: number; edge: number }[]
  /** Street ends the city's records say nothing about. A city without this list records only the signs that exist. */
  unsure?: { node: number; edge: number }[]
  /** Street ends with a signal that people on foot or on a bike call with a button. The game does not run these. */
  buttons?: { node: number; edge: number }[]
  /** Height of the roadway on bridges, metres above sea level: evenly spaced along the edge, from its first point to its last. The ground stays what lies under them. */
  decks?: Record<number, number[]>
  /** Turns that signs forbid, at some hour at least. */
  bans: { node: number; from: number; to: number; bikes: boolean }[]
  crosswalks: Vec[]
  /** Flat rows: ring points, roof height above ground (m). */
  buildings: { ring: Vec[]; holes?: Vec[][]; h: number }[]
  /** x, y, trunk diameter (inches, 0 unknown; guessed from the height where trees come from a height survey), shape: 0 round, 1 tall, 2 palm, 3 blossom */
  trees: [number, number, number, number][]
  dates: { bikeways: string; speeds: string; stops: string; signals: string; buildings: string }
}
