// Opens the built pack for tests. Tests that need it are skipped, and say so, when it has not been built.
import { existsSync, readFileSync } from 'node:fs'
import { openCity } from '../src/world/city.ts'
const DIR = new URL('../data/packs/sf-wiggle/', import.meta.url)
export const built = existsSync(new URL('pack.json', DIR))
export const skip = built ? false : 'no city pack: run npm run data:get and npm run data:build'
const json = (n: string) => JSON.parse(readFileSync(new URL(n, DIR), 'utf8'))
const bin = (n: string) => { const b = readFileSync(new URL(n, DIR)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
let city: ReturnType<typeof openCity> | undefined
export const load = () => (city ??= openCity(json('pack.json'), json('streets.json'), json('city.json'), bin('ground.bin'), bin('far.bin')))
