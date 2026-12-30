// What a city pack holds on disk. Written by pipeline/build.ts, read by loadCity in city.ts.
// streets.json, city.json and ground.bin are written compressed (gzip), whatever the server does: a reader looks at the first two bytes, as game.ts and tests/load.ts do.
// Streets, records and ground come first and whole, because planning a route needs all of them. Buildings and trees come in square tiles, as the rider nears them.
// streets.json is OpenStreetMap only. city.json and ground.bin hold city records and surveyed heights fitted to those streets, so all three carry the ODbL.
import type { Origin, Vec } from '../geo/coords.ts'
import type { Place } from './places.ts'

export const PACK_VERSION = 10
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
  /** Where the sea is. `true`: ground under `SEA` is the sea, nobody rides there, and it is drawn as open water: only where the shore was looked at, because a city can have paths that low. Otherwise the shore is mapped, in `PackStreets.sea`,
   * and this is how high the water stands, metres above the zero of the ground, with where that was read and when it was measured. Left out where nobody can say. */
  sea?: true | { level: number; source: string; date: string }
  /** `notice`: words the licence asks for, to be shown and passed on as they stand. */
  sources: Record<string, { name: string; licence: string; taken: string; url: string; notice?: string }>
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
  /** Nobody mapped the parking, but it is a main road that is fast, or that nothing is built near on this side, so no cars are drawn there. */
  bareL?: true; bareR?: true
  /** Free space each side from the centre line to the nearest building, metres, at most 30. */
  roomL: number; roomR: number
  bridge: boolean
  /** Closed to private cars, though buses and taxis run. */
  noCars?: true
  /** Hired cars that a closed street lets in at some hours. Only where the map says so. */
  hail?: true
  /** The map says the surface is earth, gravel or the like. Absent means paved or not said. */
  loose?: true
  /** The map says the surface is stone blocks: sett or cobbles, not paving stones. Absent means something else or not said. */
  stone?: true
  /** The map says the street is laid with paving stones. Absent: something else, or not said. */
  slabs?: true
  /** Metres from kerb to kerb that a one-way street can have before it lies on the other half of the road, whose cars come the other way. INFERRED from how far apart the map draws the two, not measured. Absent: nothing to run into. */
  fits?: number
  /** A bikeway of its own, a line on the map, runs beside this street for at least half its length: on which hand of the points from a to b. It says nothing of its kind. Absent: none is drawn there. */
  bikewayOn?: 'left' | 'right' | 'both'
  /** A path the map also gives to people on foot, with no line between. Absent: it gives them a side of their own, or does not say. */
  shared?: true
  /** A piece of path that crosses a road (cycleway=crossing). Absent: the map does not say. */
  crosses?: true
  /** One-way by the map, but a recorded drive of this year seems to have gone the other way: the street may have been turned round, or the positions may be off. */
  turned?: number
  /** Part of a roundabout (junction=roundabout or circular). Absent: the map does not say. */
  roundabout?: true
  /** Half or more of it lies inside the outline of a walled old town. Absent: outside, or the city has none. */
  walled?: true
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
/** A way on foot, drawn and never ridden. */
export interface Walk {
  pts: Vec[]; kind: 'paved' | 'dirt' | 'steps' | 'asphalt' | 'road' | 'unknown'
  name?: string
  /** Why no bike goes here: the map says no, or the map does not say. Absent in packs that do not keep the reason. */
  bikes?: 'no' | 'unsaid'
  /** A street for walking, or the outline of a square. Absent: a path, steps, or a road the game leaves out. */
  shape?: 'street' | 'square'
}
/** Other names of a street, only as the map has them: the English one, and old or Russian ones to search by, parted by semicolons. */
export interface StreetName { en?: string; alt?: string }
/** The middle of a river, downstream, and how high the water stands at each of its points, metres above the zero of the ground: as the survey saw it on its day. It never rises on the way, and between two points close together it falls over a weir.
 * `how`: read from the fine survey, or from the coarse one around it. */
export interface Flow { line: Vec[]; z: number[]; how: ('surveyed' | 'coarse')[]; /** As the map names the river. */ name?: string }
export interface PackStreets {
  nodes: Vec[]; edges: PackEdge[]
  /** By the `name` of the street. A street without an entry has one name. */
  names?: Record<string, StreetName>
  /** The sea, from the map's coastline: closed rings that reach past the far land. A ring inside a ring is an island. Absent where no source draws the shore. */
  sea?: Vec[][]
  /** That water is a river, and this is its course: `sea` then holds the river's edge. */
  flow?: Flow
  tracks: Vec[][]
  areas: Area[]
  walks: Walk[]
  /** Sights drawn from far away, before their tile loads. */
  landmarks?: Landmark[]
  /** Streets and bikeways that go on under the ground and are left out here. `ends`: where a street or path that is kept meets them, one or two places. */
  underpasses?: { name: string; kind: 'street' | 'path'; ends: Vec[] }[]
  places: Place[]
  /** Neighbourhoods and well-known places to fly to, as names over the city. `rank` 1 is seen from highest. `look`: the way to face on landing, radians, 0 east. */
  spots?: { name: string; p: Vec; rank: 1 | 2 | 3; look?: number }[]
}
/** `disputed`: the records contradict each other. With `unsaid` nothing contradicts: the map draws a path beside the cars and does not say what parts the two. `carfree`: painted on a street the map closes to cars, so there is nobody to part it from. */
export interface PackBike { type: Bikeway; parkingBarrier: boolean; barrier: string; year: number; disputed: boolean; unsaid?: true; carfree?: true; beside?: BesideRoad[]; date: string }
/** A street along a cycleway whose kind is disputed, service ways included. `cls`: the map's highway value. `mph`: its limit on the map. `lanes`: lanes for cars one way, in the busier direction, as counted on the map. Null: the map has none, and nothing is assumed here. `along`: a one-way street whose cars run the way the points of the piece run (1) or against them (-1). Absent: both ways. */
export interface BesideRoad { cls: string; mph: number | null; lanes: number | null; along?: 1 | -1 }
/** A way the map shows between a street and a bikeway beside it, for one place on each. It may be gone either way, on foot: none of it says that a bike can be ridden up there. Two entries with one `street` are a crossing with a bikeway at each end.
 * `street`, `bikeway`: the nodes where that way leaves the one and comes to the other. `by`: a driveway for cars, or a way on foot. `reaches`: that way meets the bikeway; false: it stops up to 3 m short.
 * `crossing`: a mapped crossing on that way, over the street at `street`, or only over that driveway or path. `kerb`: what the map says of a kerb at some point of it, a raised one before the others; absent: nothing is said. */
export interface Onto { street: number; bikeway: number; by: 'driveway' | 'foot'; reaches: boolean; crossing?: 'street' | 'driveway' | 'path'; kerb?: 'lowered' | 'flush' | 'raised' }
/** From the city's open data and joined to streets by edge number. */
export interface PackCity {
  bike: Record<number, { f: PackBike | null; b: PackBike | null }>
  /** Streets with a bikeway record beside them that could not be matched, and streets where the record is a path beside the road. */
  bikeUnsure?: number[]; beside?: number[]
  /** Streets whose bikeway the map shows without saying which way it runs: whom it serves is INFERRED, in both directions. */
  bikeInferred?: number[]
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
  /** Where hills are estimated: how far the true grade of a street piece may lie from the ground's, either way, as rise over run. A piece that is not listed has no grade anybody knows. Absent where the ground was surveyed. */
  grades?: Record<number, number>
  /** Mapped ways from a street onto a bikeway beside it, where nothing that may be ridden joins the two. Absent: this city's pack does not say. */
  onto?: Onto[]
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
/** How a building's height is known: a height on the map, its floors times an assumed storey, taken from its neighbours or the like, or not at all. */
export type HeightHow = 'mapped' | 'floors' | 'inferred' | 'unknown'
/** `building` is the same number as in the tiles: the tile keeps it for walls and doors, and whoever draws the landmark skips it there. A wall is a line, not closed unless its ends meet. */
export interface Landmark { id: string; name: string; kind: 'tower' | 'building' | 'wall' | 'gate'; pts: Vec[]; h: number; /** Left out where it is known as the city's other heights are. */ how?: HeightHow; building?: number
  /** Its highest roof, where `h` is only the lowest. */ top?: number; /** The middle of its upper parts, where a survey saw any. */ hub?: Vec; /** More buildings of the pack that are part of it. */ also?: { building: number; pts: Vec[] }[] }
/** A part of a building above its lowest roof: an outline and the height of its own roof, metres above the same ground as `h`. */
export interface Tier { ring: Vec[]; h: number }
/** Everything tall, for seeing it from across the city before its tile is open: the outline, heights above sea level of its foot and its roofs, and the tile it stands on. */
export interface Tall { id: number; tile: string; ring: Vec[]; foot: number; top: number; tiers?: { ring: Vec[]; top: number }[]; look?: string }
/** What records say of a building, each absent where nobody says. The look of a front is chosen from these and is otherwise INVENTED. `from`: the source, by its name in `PackInfo.sources`. */
export interface Facts { year?: number; floors?: number; /** What it is for. */ use?: 'house' | 'walkup' | 'elevator' | 'mixed' | 'office' | 'shop' | 'factory' | 'garage' | 'civic' | 'church' | 'school' | 'hotel' | 'other'; /** What its walls are made of, on the map or on record. */ walls?: 'brick' | 'brownstone' | 'stone' | 'concrete' | 'glass' | 'wood' | 'plaster' | 'metal' | 'iron'; /** Colour of the walls and of the roof, as #rrggbb. */ colour?: string; roof?: string; roofShape?: 'flat' | 'gabled' | 'hipped' | 'mansard'; from?: string }
/** One square of the city: what stands on it. A building belongs to the square its first corner is in. */
export interface PackTile {
  /** Outline, courtyards, and height of the lowest roof above ground (m). `id` is the same whatever else is loaded. Without `how`, all heights come from the source the city's settings name. `tiers` stand on that roof, lowest first. `lift`: a street runs under it, and it begins this far up, but for the walls in `legs`. */
  buildings: { id: number; ring: Vec[]; holes?: Vec[][]; h: number; /** Height of its ground floor where it has a shop, metres: INFERRED from its floors and height, or usual for the city (fronts.ts). The signs of its shops hang by this. Absent: no shop is known there. */ shop?: number; facts?: Facts; how?: HeightHow; tiers?: Tier[]; lift?: number; legs?: [Vec, Vec][]; /** The map says it is old or a landmark, or gives its colour: then it is stone and not glass. 'stone', or that colour. 'glass' where the map says glass. */ look?: string }[]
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
  // Millions of heights at every start: the first row and column by themselves, so that the rest asks nothing.
  for (let k = 0; k < nx && k < d.length; k++) z[k] = d[k] + (k ? z[k - 1] : 0)
  for (let row = nx; row < d.length; row += nx) {
    z[row] = d[row] + z[row - nx]
    for (let k = row + 1; k < row + nx; k++) z[k] = d[k] + z[k - 1] + z[k - nx] - z[k - nx - 1]
  }
  return z
}
/** Compressors work on bytes. Differences are small and of either sign, so the sign goes to the lowest bit, and all low bytes come before all high ones: a fifth less to download. Nothing is lost. */
function splitBytes(d: Int16Array): Int16Array {
  const out = new Uint8Array(d.length * 2)
  for (let k = 0; k < d.length; k++) { const u = (d[k] << 1) ^ (d[k] >> 15); out[k] = u & 255; out[d.length + k] = (u >> 8) & 255 }
  return new Int16Array(out.buffer)
}
function joinBytes(d: Int16Array): Int16Array {
  const from = new Uint8Array(d.buffer, d.byteOffset, d.length * 2), out = new Int16Array(d.length)
  for (let k = 0; k < d.length; k++) { const u = from[k] | (from[d.length + k] << 8); out[k] = (u >>> 1) ^ -(u & 1) }
  return out
}
/** All grids of a pack, one after the other. */
export const packGrids = (grids: { z: Int16Array; nx: number }[]): Int16Array => { const parts = grids.map((g) => packHeights(g.z, g.nx)), out = new Int16Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return splitBytes(out) }
export const unpackGrids = (d: Int16Array, grids: GroundGrid[]): Int16Array[] => { let at = 0; const all = joinBytes(d); return grids.map((g) => unpackHeights(all.subarray(at, (at += g.nx * g.ny)), g.nx)) }
