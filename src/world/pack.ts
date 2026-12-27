// What a city pack holds on disk. Written by pipeline/build.ts, read by loadCity in city.ts.
// streets.json is OpenStreetMap only. city.json and ground.bin hold city and USGS data fitted to those streets, so all three carry the ODbL.
import type { Origin, Vec } from '../geo/coords.ts'
import type { Place } from './places.ts'

export const PACK_VERSION = 5
export type Bikeway = 'path' | 'separated' | 'buffered' | 'lane' | 'shared' | 'none'

export interface PackInfo {
  version: number; id: string; name: string; origin: Origin
  /** West, south, east, north, in local metres. */
  bounds: [number, number, number, number]
  /** Ground heights: Int16 centimetres above sea level, rows from south to north. */
  ground: { x: number; y: number; step: number; nx: number; ny: number }
  far: { x: number; y: number; stepX: number; stepY: number; nx: number; ny: number }
  hash: string
  sources: Record<string, { name: string; licence: string; taken: string; url: string }>
  report: Record<string, number | string | Record<string, number | Record<string, number>>>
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
  areas: { kind: 'park' | 'wood' | 'pitch' | 'playground'; name: string; ring: Vec[] }[]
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
  /** Turns that signs forbid, at some hour at least. */
  bans: { node: number; from: number; to: number; bikes: boolean }[]
  crosswalks: Vec[]
  /** Flat rows: ring points, roof height above ground (m). */
  buildings: { ring: Vec[]; holes?: Vec[][]; h: number }[]
  /** x, y, trunk diameter as recorded (inches, 0 unknown), species by its number in `species` */
  trees: [number, number, number, number][]
  /** The city's own words, `Latin name :: Common name`. */
  species: string[]
  dates: { bikeways: string; speeds: string; stops: string; signals: string; buildings: string }
}
