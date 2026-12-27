// Opens the built pack for tests. Tests that need it are skipped, and say so, when it has not been built.
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { openCity } from '../src/world/city.ts'
import type { PackTile } from '../src/world/pack.ts'
const DIR = new URL('../data/packs/sf-wiggle/', import.meta.url)
export const built = existsSync(new URL('pack.json', DIR))
export const skip = built ? false : 'no city pack: run npm run data:get and npm run data:build'
const json = (n: string) => JSON.parse(readFileSync(new URL(n, DIR), 'utf8'))
const bin = (n: string) => { let b = readFileSync(new URL(n, DIR)); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
let city: ReturnType<typeof openCity> | undefined
export const load = () => (city ??= openCity(json('pack.json'), json('streets.json'), json('city.json'), bin('ground.bin'), bin('far.bin')))
/** What stands on one tile, as the game would fetch it. */
export const tile = (key: string): PackTile => json(`tiles/${key}.json`)
/** Everything that stands in the city, from all its tiles. */
export function everything() {
  const all = load().info.tiles.have.map(tile)
  return { buildings: all.flatMap((t) => t.buildings), parkTrees: all.flatMap((t) => t.parkTrees ?? []), things: all.flatMap((t) => t.things ?? []), barriers: all.flatMap((t) => t.barriers ?? []) }
}
