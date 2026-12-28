// What the build needs from each city, and the small tools their files share.
import type { Vec } from '../src/geo/coords.ts'
import { Line } from '../src/geo/polyline.ts'
import type { Edge, LaneGraph } from '../src/world/graph.ts'
import type { Ground } from '../src/world/ground.ts'
import type { Area, PackCity, PackEdge, PackInfo, PackStreets, PackTile, ParkTree, Tier } from '../src/world/pack.ts'
import type { Standing } from '../src/world/standing.ts'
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
export interface Building { ring: Vec[]; holes: Vec[][]; h: number; tiers?: Tier[]; lift?: number; legs?: [Vec, Vec][]; look?: string }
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
  parkTrees?: (areas: Area[], standing: { trees: PackTile['trees']; buildings: { ring: Vec[] }[] }, stand: Standing, mapped: ParkRecord[], ground: Ground) => { trees: ParkTree[]; observed: string; left: Record<string, number>; /** How many stand in parks we have read nothing about. */ unread: number }
  /** For the report: about the bikeways, about their joins, about the trees. */
  tally: { bikeways: Report; joins: Report; trees: Report }
  sources: PackInfo['sources']; licence: string
  /** Prints what could not be joined. */
  joins: () => void
}
export const cm = (v: number) => Math.round(v * 100) / 100
export const count = <T>(items: T[], key: (t: T) => string) => { const c: Record<string, number> = {}; for (const i of items) c[key(i)] = (c[key(i)] ?? 0) + 1; return c }
export const linesOf = (f: Feature, pt: Frame['pt']): Line[] => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).filter((c: any) => c.length > 1).map((c: number[][]) => new Line(c.map(pt)))
