// Downloads the public data for the pilot area into data/raw/sf, once, with a manifest of what was fetched and when.
// Usage: npm run data:get [-- --force]. A pack is built only from these pinned files, never from the live services.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { SURVEY as LASER, parkBoxes, surveyCanopy } from './canopy.ts'
import { parksQuery } from './parks.ts'
import { ORIGIN, PILOT as P, SURVEY } from './pilot-area.ts'
import { placesQuery } from './places.ts'

const DIR = new URL('../data/raw/sf/', import.meta.url)
const force = process.argv.includes('--force')
mkdirSync(DIR, { recursive: true })
const manifestFile = new URL('manifest.json', DIR)
const manifest: Record<string, { url: string; taken: string; bytes: number; sha256: string }> =
  existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {}

const get = async (url: string, init: RequestInit = {}) => {
  let last: unknown
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(url, { ...init, signal: AbortSignal.timeout(180_000), headers: { 'user-agent': 'city-pack-builder' } })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return Buffer.from(await r.arrayBuffer())
    } catch (error) { last = error; await new Promise((ok) => setTimeout(ok, 4000 * 2 ** i)) }
  }
  throw last
}
const save = async (name: string, url: string, fetcher: () => Promise<Buffer>) => {
  if (!force && manifest[name]?.url === url && existsSync(new URL(name, DIR))) return console.log(`have ${name}`)
  const data = await fetcher()
  writeFileSync(new URL(name, DIR), data)
  manifest[name] = { url, taken: new Date().toISOString().slice(0, 10), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2))
  console.log(`got  ${name}  ${(data.length / 1e6).toFixed(2)} MB`)
}

const box = `${P.north},${P.west},${P.south},${P.east}`
/** One query, in pages: the service gives at most 50,000 rows at a time. */
const PAGE = 50_000
const soda = (name: string, id: string, params: Record<string, string>) => {
  const url = `https://data.sf.gov/resource/${id}.geojson?${new URLSearchParams({ $limit: String(PAGE), $order: ':id', ...params })}`
  return save(name, url, async () => {
    const all: unknown[] = []
    for (let from = 0; ; from += PAGE) {
      const page = JSON.parse((await get(from ? `${url}&$offset=${from}` : url)).toString()).features
      if (!Array.isArray(page)) throw new Error(`${name}: no rows in the answer`)
      all.push(...page)
      if (page.length < PAGE) break
    }
    if (!all.length) throw new Error(`${name}: nothing found`)
    return Buffer.from(JSON.stringify({ type: 'FeatureCollection', features: all }))
  })
}
const inBox = (column = 'shape') => ({ $where: `within_box(${column},${box})` })

// Lines that cross the edge of the area count too: within_box would drop them, and a dropped bikeway looks like none.
const touching = { $where: `intersects(shape,'POLYGON((${[[P.west, P.south], [P.east, P.south], [P.east, P.north], [P.west, P.north], [P.west, P.south]].map((c) => c.join(' ')).join(',')}))')` }
/** Runs downloads a few at a time: faster than one by one, and still polite. */
const together = async (jobs: (() => Promise<void>)[], n = 3) => { const next = jobs.values(); await Promise.all(Array.from({ length: n }, async () => { for (const job of next) await job() })) }
const cityRecords = [
  () => soda('buildings.geojson', 'ynuv-fyni', { ...inBox(), $select: 'sf16_bldgid,gnd_min_m,hgt_median_m,hgt_maxcm,shape' }),
  () => soda('bikeways.geojson', 'ygmz-vaxd', touching),
  () => soda('speeds.geojson', '3t7b-gebn', touching),
  () => soda('signals.geojson', 'ybh5-27n2', inBox()),
  () => soda('stops.geojson', '4542-gpa3', inBox()),
  () => soda('crosswalks.geojson', 'g9zy-srvv', inBox()),
  () => soda('trees.geojson', 'tkzw-k3nq', {
    $select: 'treeid,species,mapdbh,planttype,point,latitude,longitude',
    $where: `latitude::number between ${P.south} and ${P.north} and longitude::number between ${P.west} and ${P.east}`,
  }),
]

const area = `(${P.south},${P.west},${P.north},${P.east})`
const query = `[out:json][timeout:120];(
way[highway]${area};
relation[type~"^restriction"]${area};
way[railway~"^(tram|light_rail)$"]${area};
way[leisure~"^(park|playground|pitch|garden|dog_park)$"]${area};
relation[leisure=park]${area};
way[landuse~"^(grass|cemetery)$"]${area};
way[natural~"^(wood|scrub|grassland|water|beach|sand)$"]${area};
relation[natural~"^(water|beach)$"]${area};
);out body geom;>;out skel qt;`
const overpass = (name: string, query: string) => {
  const asked = createHash('sha256').update(query).digest('hex').slice(0, 8) // a changed question is a new download
  return save(name, `https://overpass-api.de/api/interpreter#${asked}`, async () => {
    let last: unknown
    for (const host of ['https://overpass-api.de', 'https://overpass.private.coffee']) {
      try {
        const data = await get(`${host}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data: query }) })
        const json = JSON.parse(data.toString())
        if (json.remark || !json.elements?.length) throw new Error(json.remark ?? 'empty')
        return data
      } catch (error) { last = error }
    }
    throw last
  })
}
const streetMap = () => overpass('osm.json', query), namedPlaces = () => overpass('places.json', placesQuery(area)), inParks = () => overpass('parks.json', parksQuery(area))
/** The laser survey of the parks. Asks the street map where they are, so it comes after it. */
const canopy = () => {
  const boxes = parkBoxes(JSON.parse(readFileSync(new URL('osm.json', DIR), 'utf8')).elements), asked = createHash('sha256').update(JSON.stringify([P, ORIGIN, boxes])).digest('hex').slice(0, 8)
  return save('canopy.bin.gz', `${LASER}/ept.json#${asked}`, () => surveyCanopy(P, boxes, get))
}

// USGS 3DEP, resampled by its image service. Degrees, so the game's local metres convert exactly the same way as every other source.
const dem = (name: string, w: number, s: number, e: number, n: number, size: string) => {
  const url = `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?${new URLSearchParams({
    bbox: `${w},${s},${e},${n}`, bboxSR: '4326', imageSR: '4326', size, format: 'tiff', pixelType: 'F32', interpolation: 'RSP_BilinearInterpolation', f: 'image' })}`
  return save(name, url, () => get(url))
}
/** Pixels for about 2 m on the ground. */
const size = (lon: number, lat: number) => `${Math.round((lon * 88_000) / 2)},${Math.round((lat * 111_000) / 2)}`
const heights = [
  ...SURVEY.map((t) => () => dem(t.name, t.west, t.south, t.east, t.north, size(t.east - t.west, t.north - t.south))),
  () => dem('ground-far.tif', P.west - 0.06, P.south - 0.045, P.east + 0.06, P.north + 0.045, '460,260'),
]
await Promise.all([together(cityRecords), streetMap().then(namedPlaces).then(inParks), together(heights, 2)])
await canopy()
// Files an earlier version of this script asked for, and nothing reads any more.
const wanted = new Set(['osm.json', 'places.json', 'parks.json', 'canopy.bin.gz', 'ground-far.tif', ...SURVEY.map((t) => t.name), ...['buildings', 'bikeways', 'speeds', 'signals', 'stops', 'crosswalks', 'trees'].map((n) => `${n}.geojson`)])
for (const name of Object.keys(manifest)) if (!wanted.has(name)) { delete manifest[name]; rmSync(new URL(name, DIR), { force: true }); console.log(`gone ${name}`) }
// Written in one order, whichever download finished first.
writeFileSync(manifestFile, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 2))
