// Opens the built packs for tests. Tests that need one are skipped, and say so, when it has not been built.
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { openCity } from '../src/world/city.ts'
import { onMap } from '../src/world/area.ts'
import type { Vec } from '../src/geo/coords.ts'
import type { PackTile } from '../src/world/pack.ts'
import { pavementOf } from '../src/world/pavement.ts'
/** `npm test` tries a sample, chosen to hold each hard place once; `npm run test:all` tries everything, and takes minutes. For a test that repeats one thing over many places, seeds or minutes. */
export const sample = <T>(few: T, all: T): T => (process.env.TEST_ALL ? all : few)
const walks = new Set<string>()
/** A file of a pack, unpacked if it is compressed. */
export const plain = (b: Buffer) => (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b)
const open = (id: string) => {
  const DIR = new URL(`../data/packs/${id}/`, import.meta.url), built = existsSync(new URL('pack.json', DIR))
  const json = (n: string) => JSON.parse(plain(readFileSync(new URL(n, DIR))).toString())
  const bin = (n: string) => { const b = plain(readFileSync(new URL(n, DIR))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
  let city: ReturnType<typeof openCity> | undefined
  const load = () => (city ??= openCity(json('pack.json'), json('streets.json'), json('city.json'), bin('ground.bin'), bin('far.bin')))
  /** What stands on one tile, as the game would fetch it. */
  const tile = (key: string): PackTile => json(`tiles/${key}.json`)
  /** Everything that stands in the city, from all its tiles. */
  const everything = () => {
    const all = load().info.tiles.have.map(tile)
    return { buildings: all.flatMap((t) => t.buildings), trees: all.flatMap((t) => t.trees), parkTrees: all.flatMap((t) => t.parkTrees ?? []), things: all.flatMap((t) => t.things ?? []), barriers: all.flatMap((t) => t.barriers ?? []) }
  }
  /** The sidewalks with every wall in the city known. */
  const paved = () => { const c = load(), walk = pavementOf(c); if (!walks.has(id)) { walks.add(id); for (const k of c.info.tiles.have) walk.open(k, tile(k)) } return walk }
  return { built, skip: built ? false as const : `no city pack for ${id}: run npm run data:get and npm run data:build`, load, tile, everything, paved }
}
export const { built, skip, load, tile, everything, paved } = open('sf-wiggle')
export const saskatoon = open('saskatoon'), newYork = open('new-york')
/** Any city, by its id. */
export const pack = open
/** A place anywhere on the map, whose outline need not be one rectangle. */
export const somewhere = (chance: () => number): Vec => { const { info } = load(), [w, s, e, n] = info.bounds; for (;;) { const p: Vec = [w + chance() * (e - w), s + chance() * (n - s)]; if (onMap(info, p)) return p } }
