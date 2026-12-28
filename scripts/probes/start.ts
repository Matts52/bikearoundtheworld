// Times the parts of start-up that need no browser: reading the pack, connecting the lanes, the router, search, sidewalks, and a few routes.
// Node only, so the times show which part is large, not what a browser takes. Usage: node --expose-gc scripts/probes/start.ts [city id]
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { projection } from '../../src/geo/coords.ts'
import { Router } from '../../src/route/router.ts'
import { Search } from '../../src/route/search.ts'
import { cityOf } from '../../src/world/cities.ts'
import { openCity } from '../../src/world/city.ts'
import { LaneGraph } from '../../src/world/graph.ts'
import { unpackGrids } from '../../src/world/pack.ts'
import { pavementOf } from '../../src/world/pavement.ts'
import { Solid } from '../../src/world/solid.ts'

const id = process.argv[2] ?? 'sf-wiggle', DIR = new URL(`../../data/packs/${id}/`, import.meta.url)
const time = <T>(name: string, f: () => T): T => { const a = performance.now(), r = f(); console.log(name.padEnd(40), (performance.now() - a).toFixed(1).padStart(8), 'ms'); return r }
const heap = (what: string) => { (globalThis as { gc?: () => void }).gc?.(); console.log(what.padEnd(40), (process.memoryUsage().heapUsed / 1e6).toFixed(0).padStart(8), 'MB of script memory') }
const text = (n: string) => { const b = readFileSync(new URL(n, DIR)); return (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString() }
const streetsText = text('streets.json'), cityText = text('city.json'), info = JSON.parse(text('pack.json'))
const streets = time('JSON.parse streets.json', () => JSON.parse(streetsText)), data = time('JSON.parse city.json', () => JSON.parse(cityText))
const packed = readFileSync(new URL('ground.bin', DIR)), raw = time('gunzip ground.bin', () => gunzipSync(packed)), ground = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer
const farFile = readFileSync(new URL('far.bin', DIR)), far = farFile.buffer.slice(farFile.byteOffset, farFile.byteOffset + farFile.byteLength) as ArrayBuffer
time('unpackGrids', () => unpackGrids(new Int16Array(ground), info.ground))
time('new LaneGraph, first time', () => new LaneGraph(streets, data, cityOf(info.id)))
const city = time('openCity (lanes, ground, bridges)', () => openCity(info, streets, data, ground, far))
heap('after openCity')
console.log(`streets ${streets.edges.length}, junctions ${city.graph.junctions.length}, areas ${streets.areas.length}, walks ${streets.walks.length}, places ${streets.places.length}, tiles ${info.tiles.have.length}, ground ${info.ground.map((g: { nx: number; ny: number }) => `${g.nx} by ${g.ny}`).join(' and ')}`)
const router = time('new Router', () => new Router(city))
time('new Solid', () => new Solid(city.graph, info.tiles.size, undefined, city.ground, streets.areas))
time('new Search', () => new Search(city, router))
time('pavementOf, first call', () => pavementOf(city))
heap('after router, search and sidewalks')
if (id === 'sf-wiggle') {
  const geo = projection(info.origin), place = (lon: number, lat: number) => geo.toLocal(lon, lat)
  for (const [name, a, b] of [['2 km, the Wiggle', place(-122.42723, 37.76935), place(-122.4425, 37.773)], ['8 km, Mission to the ocean', place(-122.42178, 37.7646), place(-122.5085, 37.7655)]] as const)
    for (const mode of ['calm', 'direct', 'shortest'] as const) for (const turn of ['first', 'again']) time(`route ${name}, ${mode}, ${turn}`, () => router.find([a, b], mode))
}
