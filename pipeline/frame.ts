// What the build needs from each city, and the small tools their files share.
import type { Vec } from '../src/geo/coords.ts'
import { Line } from '../src/geo/polyline.ts'
import type { Edge, LaneGraph } from '../src/world/graph.ts'
import type { Ground } from '../src/world/ground.ts'
import type { Area, Facts, HeightHow, Landmark, PackCity, PackEdge, PackInfo, PackStreets, PackTile, ParkTree, StreetName, Tier, Walk } from '../src/world/pack.ts'
import type { Standing } from '../src/world/standing.ts'
import type { MapBikeways } from './bikeways.ts'
import type { ParkRecord } from './parks.ts'

export type Height = (x: number, y: number) => number
export interface Osm { type: string; id: number; tags?: Record<string, string>; nodes?: number[]; geometry?: { lat: number; lon: number }[]; lat?: number; lon?: number; members?: { role: string; geometry?: { lat: number; lon: number }[] }[] }
export interface Feature { properties: Record<string, string | null>; geometry: { type: string; coordinates: any } }
export type Report = PackInfo['report']
/** The pinned files of one city, and its local metres. */
export interface Frame {
  raw: (name: string) => Buffer
  taken: (name: string) => string
  pt: (lonLat: number[]) => Vec
  toLonLat: (x: number, y: number) => [number, number]
  inArea: (p: Vec, pad?: number) => boolean
  osm: Osm[]
}
export interface Building { ring: Vec[]; holes: Vec[][]; h: number; how?: HeightHow; tiers?: Tier[]; lift?: number; legs?: [Vec, Vec][]; look?: string; facts?: Facts }
/** One city's own records, ready to be fitted to the streets. */
export interface Records {
  surface: Height; far: Height
  /** Heights are stored in centimetres above this many metres. Left out at sea level. */
  base?: number
  /** Streets that run through buildings: a building over one of them is kept, and begins above it. */
  passages?: Line[]
  /** Piers to stand on, and the height of each. */
  piers?: { ring: Vec[]; z: number }[]
  buildings: Building[]; dates: PackCity['dates']
  /** Bikeways the city's own record already draws beside the kerb. */
  kerbside: { line: Line; name: string; /** Both directions are on this one line. */ both?: boolean }[]
  /** Work out from the next pieces of a one-way street which side its bikeway is on, where the map does not say. */
  sides?: true
  /** A street's name without its 'Street' or 'Ave', so that two spellings match. */
  plain: (name: string) => string
  /** Where bikeways come from the map: how to read them from a street's tags. */
  bikeways?: (tags: Record<string, string>) => MapBikeways
  /** Streets tagged `tunnel=yes` are left out everywhere. This leaves out any other kind of tunnel as well, and counts the metres. Tunnels on paths are real underpasses and stay, unless the city asks for `'paths too'`: they would be drawn across the street they pass under. */
  noTunnels?: true | 'paths too'
  /** Mark streets the map says are paved in stone blocks. */
  stone?: true
  /** Mark streets the map says are laid with paving stones. */
  slabs?: true
  /** Say where a street or bikeway goes on through a tunnel that is left out. */
  underpasses?: true
  /** Ways on foot to leave out: footbridges over a street, which would be painted across it. */
  above?: ReadonlySet<number>
  /** Call a path shared with people on foot only where the map says so, by `segregated=no` or by who may walk there, and never join it to one that is not. Otherwise every path but a cycleway counts as shared until the map says it is not. */
  shared?: true
  /** Mark pieces of path the map says cross a road. */
  crosses?: true
  /** One-way ways somebody was recorded driving the other way, with the year. */
  turned?: ReadonlyMap<number, number>
  /** Nodes of the map where a way is cut and stays cut, because what we say of it changes there. */
  cuts?: ReadonlySet<number>
  /** Lanes INFERRED for ways nobody counted. They are drawn and driven on, and stay marked as not known. */
  lanes?: ReadonlyMap<number, number>
  /** `true`: the ground under `SEA` (src/world/ground.ts) is the sea here, by the city's own survey, and somebody looked at the shore. Otherwise the sea inside a mapped shore, in rings, and how high it stands where a source says. */
  sea?: true | { rings: Vec[][]; level?: Exclude<PackInfo['sea'], true>; /** It is a river. */ flow?: PackStreets['flow'] }
  /** Other names, by the map's own name. Those of no street or way on foot here are left out. */
  names?: Record<string, StreetName>
  /** What to say of a way on foot, from its tags: its name, why no bike goes there, unless one may, and whether it is a street or a square. */
  walk?: (tags: Record<string, string>) => Pick<Walk, 'name' | 'bikes' | 'shape'>
  /** Tags whose names a search for places should know, beside the alternative, old, short and English ones. */
  searched?: string[]
  /** Assumed parking stays on the street where a bike path runs, in the drawing only: no car is ever put on the path. Without it the street is narrower and its lanes move, in Baku by a metre, on to 780 m of cycleway. */
  parkBeside?: true
  /** No cars are assumed to park on a main road that is fast, or beside which nothing is built (build.ts). For a city that has suburbs. */
  bareRoads?: true
  /** Shops look onto streets and squares for walking too. */
  strolls?: true
  /** Quarters and squares are places to ride to here. */
  quarters?: true
  /** What a building the map tags as a town hall is called here. Left out: a town hall. */
  halls?: string
  /** Every building on the map well past the riding area, for the view from afar (outskirts.ts). */
  around?: Osm[]
  /** Metres: buildings this tall anywhere in the riding area are kept for the skyline. */
  skyline?: number
  /** Sights to draw from far away. `kept` are the buildings of the pack, in the order of their numbers. */
  landmarks?: (kept: { ring: Vec[] }[], streets: PackStreets) => Landmark[]
  /** Sights beyond the riding area, which are no buildings of the pack. */
  beyond?: Landmark[]
  /** How high the highest point inside an outline is, where a survey can say and `h` is only the middle of its roofs. */
  peak?: (ring: Vec[]) => number | undefined
  /** Where hills are estimated: how sure the grade of each street piece is. */
  grades?: (graph: LaneGraph, land: Height) => PackCity['grades']
  /** Something about a piece of street that must not be lost by joining it to the next. */
  tell?: (edge: PackEdge) => string
  fit: (streets: PackStreets, data: PackCity) => void
  /** Height of a street or path, metres along it. Left out: the ground there. */
  road?: (graph: LaneGraph) => (edge: Edge, s: number) => number | { z: number; mended: boolean }
  /** Heights of bridge decks, once the streets' own heights are settled. */
  decks?: (graph: LaneGraph, land: Height) => PackCity['decks']
  /** Where the records or the survey put them: the build moves them off the road. */
  trees: (graph: LaneGraph, kept: Omit<PackTile['buildings'][number], 'id'>[]) => Pick<PackCity, 'species' | 'treeHeights'> & Pick<PackTile, 'trees'>
  /** Trees in parks from a survey of their own. Left out where `trees` holds them already. */
  parkTrees?: (areas: Area[], standing: { trees: PackTile['trees']; buildings: { ring: Vec[] }[] }, stand: Standing, mapped: ParkRecord[], ground: Ground) => { trees: ParkTree[]; observed: string; left: Record<string, number>; /** How many stand in parks we have read nothing about. */ unread: number; /** How their kinds were chosen, where not by park. */ kinds?: string }
  /** For the report: about the bikeways, about their joins, about the trees. */
  tally: { bikeways: Report; joins: Report; trees: Report; more?: Report }
  sources: PackInfo['sources']; licence: string
  /** Prints what could not be joined. */
  joins: () => void
}
export const cm = (v: number) => Math.round(v * 100) / 100
export const count = <T>(items: T[], key: (t: T) => string) => { const c: Record<string, number> = {}; for (const i of items) c[key(i)] = (c[key(i)] ?? 0) + 1; return c }
/** A street under the ground. One that only goes through a building stands on the ground like any other. */
export const inTunnel = (t: Record<string, string>) => !['', 'no'].includes(t.tunnel ?? '') && (t.tunnel !== 'building_passage' || Number(t.layer) < 0)
export const linesOf = (f: Feature, pt: Frame['pt']): Line[] => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).filter((c: any) => c.length > 1).map((c: number[][]) => new Line(c.map(pt)))
