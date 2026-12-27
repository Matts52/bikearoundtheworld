// Opens the built packs for tests. Tests that need one are skipped, and say so, when it has not been built.
import { existsSync, readFileSync } from 'node:fs'
import { openCity } from '../src/world/city.ts'
const open = (id: string) => {
  const DIR = new URL(`../data/packs/${id}/`, import.meta.url), built = existsSync(new URL('pack.json', DIR))
  const json = (n: string) => JSON.parse(readFileSync(new URL(n, DIR), 'utf8'))
  const bin = (n: string) => { const b = readFileSync(new URL(n, DIR)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
  let city: ReturnType<typeof openCity> | undefined
  return { built, skip: built ? false : `no city pack for ${id}: run npm run data:get and npm run data:build`, load: () => (city ??= openCity(json('pack.json'), json('streets.json'), json('city.json'), bin('ground.bin'), bin('far.bin'))) }
}
export const { built, skip, load } = open('sf-wiggle')
export const saskatoon = open('saskatoon')
