// What a city pack holds on disk. Written by pipeline/build.ts, read by loadCity in city.ts.
// Streets, records and ground come first and whole, because planning a route needs all of them. Buildings and trees come in square tiles, as the rider nears them.
// streets.json is OpenStreetMap only. city.json and ground.bin hold city records and surveyed heights fitted to those streets, so all three carry the ODbL.
import type { Origin, Vec } from '../geo/coords.ts'
import type { Place } from './places.ts'

export const PACK_VERSION = 8
export type Bikeway = 'path' | 'separated' | 'buffered' | 'lane' | 'shared' | 'none'

export interface GroundGrid { x: number; y: number; step: number; nx: number; ny: number }
export interface PackInfo {
  version: number; id: string; name: string; origin: Origin
  /** The box around the map: west, south, east, north, in local metres. The map is `boxes`, and may be less (area.ts). */
  bounds: [number, number, number, number]
  boxes: [number, number, number, number][]
  /** The part with tall buildings. There, outlines are OpenStreetMap's and heights a laser survey's, and the ground between buildings is ASSUMED to be paved. */
  core?: [number, number, number, number]
  /** skyline.json is there to fetch. */
  skyline?: true
  /** Ground heights: Int16 centimetres above sea level, rows from south to north. One grid for each box, one after the other in the file; where they overlap they agree. */
  ground: GroundGrid[]
  /** Squares of buildings and trees, `size` metres wide. `have` lists the ones with anything in them, as "column,row", in the order of `tiles/column,row.json`. */
  tiles: { size: number; have: string[] }
  far: { x: number; y: number; stepX: number; stepY: number; nx: number; ny: number }
  hash: string
  /** Ground heights are above this many metres instead of sea level. */
  base?: number
  /** Ground under `SEA` is the sea: nobody rides there, and it is drawn as open water. Only where the shore was looked at: a city can have paths that low. */
  sea?: true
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
  /** Both directions of the bikeway run beside this kerb, seen from a to b: from the map tag. Absent means it does not say so. */
  bikeBoth?: 'left' | 'right'
  parkL: boolean | null; parkR: boolean | null
  /** Nobody mapped the parking, but a bike path runs where the cars would stand, so none are drawn. Scores go on taking parking as unknown. */
  tightL?: true; tightR?: true
  /** Free space each side from the centre line to the nearest building, metres, at most 30. */
  roomL: number; roomR: number
  bridge: boolean
  /** Closed to private cars, though buses and taxis run. */
  noCars?: true
  /** Hired cars that a closed street lets in at some hours. Only where the map says so. */
  hail?: true
  /** A path the map also gives to people on foot, with no line between. */
  shared?: true
  /** The map says the surface is earth, gravel or the like. Absent means paved or not said. */
  loose?: true
  /** The lane next to the bikeway's side is only for turning that way at the end of the street, a to b and b to a: turning cars cross or share the bikeway. */
  crossF: boolean; crossB: boolean
}
export type AreaKind = 'park' | 'wood' | 'scrub' | 'garden' | 'dog' | 'grass' | 'cemetery' | 'pitch' | 'playground' | 'rock' | 'shrubs' | 'water' | 'beach' | 'pier'
export interface Area { kind: AreaKind; name: string; ring: Vec[]; /** For a pitch: the game played there. */ sport?: string; surface?: string }
export type Thing = 'bench' | 'table' | 'bin' | 'water' | 'lamp' | 'mast' | 'flagpole' | 'climb' | 'swing' | 'slide' | 'stone' | 'statue' | 'monument'
export type TreeKind = 'broadleaf' | 'blossom' | 'cypress' | 'pine' | 'eucalyptus' | 'oak' | 'palm' | 'bush' | 'boulder'
/** A tree the laser survey saw. Place, height and width are measured from above; the trunk is taken to stand under the top. The kind is ASSUMED from its park. Low tops beside mapped bare rock are taken for boulders. */
export type ParkTree = [x: number, y: number, height: number, radius: number, kind: TreeKind]
/** Benches, tables and other single things in parks. `h` is the way it faces, where the map says so. */
export interface ParkThing { kind: Thing; p: Vec; h?: number }
/** Fences, walls, hedges and cliffs in and around parks. Heights are the map's or, more often, assumed. */
export interface Barrier { kind: 'fence' | 'wall' | 'hedge' | 'cliff'; pts: Vec[]; high: number }
export interface PackStreets {
  nodes: Vec[]; edges: PackEdge[]
  tracks: Vec[][]
  areas: Area[]
  walks: { pts: Vec[]; kind: 'paved' | 'dirt' | 'steps' | 'asphalt' | 'road' | 'unknown' }[]
  places: Place[]
}
export interface PackBike { type: Bikeway; parkingBarrier: boolean; barrier: string; year: number; disputed: boolean; date: string }
/** From the city's open data and joined to streets by edge number. */
export interface PackCity {
  bike: Record<number, { f: PackBike | null; b: PackBike | null }>
  /** Streets with a bikeway record beside them that could not be matched, and streets where the record is a path beside the road. */
  bikeUnsure?: number[]; beside?: number[]
  /** One-way streets with a bikeway where the map does not say which side it is on. It is drawn as on the nearest piece of the same street that has one, or else on the right. */
  sideUnsure?: number[]
  speed: Record<number, { mph: number; assumedDefault: boolean; date: string }>
  signals: Vec[]
  stops: { node: number; edge: number }[]
  /** Yield signs, where the city records them. */
  yields?: { node: number; edge: number }[]
  /** Street ends the city's records say nothing about. A city without this list records only the signs that exist. */
  unsure?: { node: number; edge: number }[]
  /** `unsure` names only places where a record was lost. Elsewhere, no sign on record still means only that. */
  partial?: true
  /** Street ends with a signal that people on foot or on a bike call with a button. The game does not run these. */
  buttons?: { node: number; edge: number }[]
  /** Height of the roadway on bridges, metres above sea level: evenly spaced along the edge, from its first point to its last. The ground stays what lies under them. */
  decks?: Record<number, number[]>
  /** Turns that signs forbid, at some hour at least. */
  bans: { node: number; from: number; to: number; bikes: boolean }[]
  crosswalks: Vec[]
  /** For each kind of park tree, height over radius: where slim ones end and wide ones begin, and the middle of each half. */
  treeShapes: Partial<Record<TreeKind, [number, number, number]>>
  /** The city's own words, `Latin name :: Common name`. Where nobody recorded a species, only the outline, in brackets. The trees are in the tiles. */
  species: string[]
  /** The trees come from a height survey, so their heights are measured and their trunks are not known. */
  treeHeights?: boolean
  /** The middle trunk of each kind of street tree, inches, for those with none on record. */
  trunks?: Record<string, number>
  dates: { parkTrees: string; bikeways: string; speeds: string; stops: string; signals: string; buildings: string }
}
/** A part of a building above its lowest roof: an outline and the height of its own roof, metres above the same ground as `h`. */
export interface Tier { ring: Vec[]; h: number }
/** Everything tall, for seeing it from across the city before its tile is open: the outline, heights above sea level of its foot and its roofs, and the tile it stands on. */
export interface Tall { id: number; tile: string; ring: Vec[]; foot: number; top: number; tiers?: { ring: Vec[]; top: number }[]; look?: string }
/** One square of the city: what stands on it. A building belongs to the square its first corner is in. */
export interface PackTile {
  /** Outline, courtyards, and height of the lowest roof above ground (m). `id` is the same whatever else is loaded. `tiers` stand on that roof, lowest first. `lift`: a street runs under it, and it begins this far up, but for the walls in `legs`. */
  buildings: { id: number; ring: Vec[]; holes?: Vec[][]; h: number; tiers?: Tier[]; lift?: number; legs?: [Vec, Vec][]; /** The map says it is old or a landmark, or gives its colour: then it is stone and not glass. 'stone', or that colour. 'glass' where the map says glass. */ look?: string }[]
  /** Trees, those in parks too in a city without `parkTrees`: x, y, trunk diameter as recorded (inches, 0 unknown), or with `treeHeights` the measured height in metres; then the species by its number in `species`, and metres to the nearest wall when it is close */
  trees: [x: number, y: number, size: number, species: number, wall?: number][]
  /** What stands in the parks. A barrier belongs to the square its middle is in. */
  parkTrees?: ParkTree[]; things?: ParkThing[]; barriers?: Barrier[]
  /** Names on shop fronts, from OpenStreetMap: the place's record, the wall it hangs on, the middle of the board and the way it faces. */
  signs?: { id: string; name: string; wall: string; p: Vec; heading: number; z: number; width: number; height: number }[]
}
export const tileOf = (p: Vec, size: number) => `${Math.floor(p[0] / size)},${Math.floor(p[1] / size)}`

/** Ground heights are kept as the difference from what the three neighbours before them suggest: smooth land becomes small numbers, which compress well. Nothing is lost. */
export function packHeights(z: Int16Array, nx: number): Int16Array {
  const out = new Int16Array(z.length)
  for (let k = 0; k < z.length; k++) { const i = k % nx, west = i ? z[k - 1] : 0, south = k >= nx ? z[k - nx] : 0, corner = i && k >= nx ? z[k - nx - 1] : 0; out[k] = z[k] - (west + south - corner) }
  return out
}
export function unpackHeights(d: Int16Array, nx: number): Int16Array {
  const z = new Int16Array(d.length)
  for (let k = 0; k < d.length; k++) { const i = k % nx, west = i ? z[k - 1] : 0, south = k >= nx ? z[k - nx] : 0, corner = i && k >= nx ? z[k - nx - 1] : 0; z[k] = d[k] + west + south - corner }
  return z
}
/** All grids of a pack, one after the other. */
export const packGrids = (grids: { z: Int16Array; nx: number }[]): Int16Array => { const parts = grids.map((g) => packHeights(g.z, g.nx)), out = new Int16Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out }
export const unpackGrids = (d: Int16Array, grids: GroundGrid[]): Int16Array[] => { let at = 0; return grids.map((g) => unpackHeights(d.subarray(at, (at += g.nx * g.ny)), g.nx)) }
