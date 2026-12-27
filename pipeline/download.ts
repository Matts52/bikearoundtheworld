// Downloads the public data for each city into data/raw, once, with a manifest of what was fetched and when.
// Usage: npm run data:get [-- --city saskatoon] [-- --force]. A pack is built only from these pinned files, never from the live services.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fromArrayBuffer, fromUrl } from 'geotiff'
import { closedOn } from './baku.ts'
import { HEIGHTS } from './baku-ground.ts'
import { cutWindow } from './canada.ts'
import { type Area, AREAS, BAKU, chosen, ORIGIN, PILOT, SASKATOON, SURVEY } from './pilot-area.ts'
import { parkBoxes, surveyCanopy, SURVEY as LASER } from './canopy.ts'
import { parksQuery } from './parks.ts'
import { placesQuery } from './places.ts'

const force = process.argv.includes('--force')

async function again<T>(once: () => Promise<T>): Promise<T> {
  let last: unknown
  for (let i = 0; i < 5; i++) try { return await once() } catch (error) { last = error; await new Promise((ok) => setTimeout(ok, 4000 * 2 ** i)) }
  throw last
}
const get = (url: string, init: RequestInit = {}) => again(async () => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(180_000), headers: { 'user-agent': 'city-pack-builder' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return Buffer.from(await r.arrayBuffer())
})
type Save = (name: string, url: string, fetcher: () => Promise<Buffer>) => Promise<void>
/** A city's downloads. `tidy` afterwards drops files an earlier version asked for and nothing reads any more. */
function folder(P: Area): { save: Save; tidy: () => void } {
  const DIR = new URL(`../data/raw/${P.raw}/`, import.meta.url), manifestFile = new URL('manifest.json', DIR), wanted = new Set<string>()
  mkdirSync(DIR, { recursive: true })
  const manifest: Record<string, { url: string; taken: string; bytes: number; sha256: string }> = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {}
  const keep = () => writeFileSync(manifestFile, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 2)) // in one order, whichever download finished first
  return {
    save: async (name, url, fetcher) => {
      wanted.add(name)
      if (!force && manifest[name]?.url === url && existsSync(new URL(name, DIR))) return console.log(`have ${P.raw}/${name}`)
      const data = await fetcher()
      writeFileSync(new URL(name, DIR), data)
      manifest[name] = { url, taken: new Date().toISOString().slice(0, 10), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }
      keep(); console.log(`got  ${P.raw}/${name}  ${(data.length / 1e6).toFixed(2)} MB`)
    },
    tidy: () => { for (const name of Object.keys(manifest)) if (!wanted.has(name)) { delete manifest[name]; rmSync(new URL(name, DIR), { force: true }); console.log(`gone ${P.raw}/${name}`) } keep() },
  }
}

/** Streets, parks and places. `also` asks for more in cities whose own records have less, `sights` for more places. */
async function openStreetMap(P: Area, save: Save, also: string[] = [], natural = 'wood|scrub|grassland', sights: string[] = [], more: Record<string, string> = {}) {
  const area = `(${P.south},${P.west},${P.north},${P.east})`
  const query = `[out:json][timeout:120];(
way[highway]${area};
relation[type~"^restriction"]${area};
way[railway~"^(tram|light_rail)$"]${area};
way[leisure~"^(park|playground|pitch|garden|dog_park)$"]${area};
relation[leisure=park]${area};
way[landuse~"^(grass|cemetery)$"]${area};
way[natural~"^(${natural})$"]${area};
${also.map((q) => `${q}${area};\n`).join('')});out body geom;>;out skel qt;`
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
  await overpass('osm.json', query)
  await overpass('places.json', placesQuery(area, sights))
  await overpass('parks.json', parksQuery(area))
  for (const [name, query] of Object.entries(more)) await overpass(name, query)
}

/** Runs downloads a few at a time: faster than one by one, and still polite. */
const together = async (jobs: (() => Promise<void>)[], n = 3) => { const next = jobs.values(); await Promise.all(Array.from({ length: n }, async () => { for (const job of next) await job() })) }
async function sanFrancisco(P: Area, save: Save) {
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

  /** The laser survey of the parks. Asks the street map where they are, so it comes after it. */
  const canopy = () => {
    const { id: _, raw: __, ...where } = P, boxes = parkBoxes(JSON.parse(readFileSync(new URL(`../data/raw/${P.raw}/osm.json`, import.meta.url), 'utf8')).elements), asked = createHash('sha256').update(JSON.stringify([where, ORIGIN, boxes])).digest('hex').slice(0, 8)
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
  await Promise.all([together(cityRecords), openStreetMap(P, save, ['relation[natural~"^(water|beach)$"]'], 'wood|scrub|grassland|water|beach|sand'), together(heights, 2)])
  await canopy()
}

/** A window of a height model that a server gives out in parts (pipeline/canada.ts). */
const heights = async (url: string, box: [number, number, number, number], size: number, source: Parameters<typeof cutWindow>[4]) => cutWindow(await fromUrl(url), url, box, size, source, again)
/** Canada's height models all mark a gap with this, read from the files on 2026-12-27. */
const CANADA = { mark: -32767, plane: 'lambert' } as const
/** Flown in 2021. The 2019 survey of the city itself stops short of Broadway's south-east side. */
const LIDAR = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/SK-SouthSaskatchewanRiverValley_UTM13_part1_2021-1m'
/** Flown in 2019, for roofs only: the 2021 surface leaves out whatever stands more than 38 m above the ground, which is every tower downtown. Stops short of the south-east. */
const ROOFS = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/SK-Saskatoon_2019-1m-dsm.tif'
/** The national 30 m model, for the land beyond: the river valley survey does not reach that far. */
const FAR = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/mrdem-30/mrdem-30-dtm.tif'

async function saskatoon(P: Area, save: Save) {
  // The one street record the city lists in its open data catalogue. Its server also answers for stop signs, trees, buildings and the cycling
  // guide, but the city has not published those as open data, so they are not used (docs/adr/0002-data-and-licences.md).
  const roads = 'https://gisext.saskatoon.ca/arcgis/rest/services/OD/Transportation/MapServer/0/query', ask = {
    where: 'ROAD_STATUS=1', geometry: `${P.west},${P.south},${P.east},${P.north}`, geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', orderByFields: 'OBJECTID', f: 'geojson',
    outFields: 'OBJECTID,ROAD_ID,ROAD_TYPE,ONLINE_STREET_NAME,FROM_CONTROL,TO_CONTROL,SPEED_LIMIT,SPEED_ZONE_TYPE,TRAFFIC_DIRECTION',
  }
  await save('roads.geojson', `${roads}?${new URLSearchParams(ask)}`, async () => {
    const features: unknown[] = []
    for (;;) {
      const page = JSON.parse((await get(`${roads}?${new URLSearchParams({ ...ask, resultOffset: String(features.length), resultRecordCount: '1000' })}`)).toString())
      if (!page.features) throw new Error(`roads.geojson: ${JSON.stringify(page.error ?? 'no rows')}`)
      features.push(...page.features)
      if (page.features.length < 1000) break
    }
    if (features.length < 500) throw new Error(`roads.geojson: suspicious row count ${features.length}`)
    return Buffer.from(JSON.stringify({ type: 'FeatureCollection', features }))
  })
  // When the city last changed the listed dataset. The rows carry no dates of their own.
  const item = 'https://www.arcgis.com/sharing/rest/content/items/57aa82f49fff4755b90c8305b5aecfae?f=json'
  await save('roads-item.json', item, () => get(item))
  await openStreetMap(P, save, ['way[building]', 'relation[building]', 'way[natural=water]', 'relation[natural=water]', 'node[highway=crossing]', 'node[highway=stop]', 'node[highway=give_way]'])
  const near: [number, number, number, number] = [P.west - 0.004, P.south - 0.0025, P.east + 0.004, P.north + 0.0025]
  await Promise.all((['dtm', 'dsm'] as const).map((kind) => save(`${kind}.gz`, `${LIDAR}-${kind}.tif`, () => heights(`${LIDAR}-${kind}.tif`, near, 1, CANADA))))
  await save('dsm-2019.gz', ROOFS, () => heights(ROOFS, near, 1, { ...CANADA, most: 0.6 }))
  await save('dtm-far.gz', FAR, () => heights(FAR, [P.west - 0.067, P.south - 0.041, P.east + 0.067, P.north + 0.041], 30, CANADA))
}

/** Baku: the map for nearly everything, and heights measured from orbit (docs/adr/0004-cities-without-official-records.md). */
async function baku(P: Area, write: Save) {
  const save: Save = (name, url, fetcher) => write(name, url, () => {
    const why = closedOn(new Date().toISOString().slice(0, 10))
    if (why && !force) { console.error(`${name} was not downloaded. ${why} To take it all the same: npm run data:get -- --city baku --force`); process.exit(1) }
    return fetcher()
  })
  // The shore and its piers, far enough out to close it beyond the land that can be seen.
  const wide = `(${[P.south - 0.06, P.west - 0.08, P.north + 0.06, P.east + 0.08].map((v) => v.toFixed(4)).join(',')})`, coast = `[out:json][timeout:120];(way[natural=coastline]${wide};way[man_made=pier]${wide};);out body geom;`
  await openStreetMap(P, save, ['way[building]', 'relation[building]', 'way["building:part"]', 'way[natural=water]', /* The Caspian is one of these too: its shore is the coastline. */ 'relation[natural=water]["gns:dsg"!="SEA"]', 'way[natural=tree_row]', 'way[railway=funicular]', 'nwr[place~"^(neighbourhood|square)$"]', 'nwr[barrier=city_wall]', 'nwr[historic~"^(castle|citywalls|city_gate)$"]', 'node[highway~"^(crossing|stop|give_way|traffic_signals)$"]'], undefined, ['nwr[name][place~"^(neighbourhood|quarter|square)$"]'], { 'coast.json': coast })
  const far: [number, number, number, number] = [P.west - 0.062, P.south - 0.047, P.east + 0.062, P.north + 0.047]
  // The whole file once, to be sure that it is the one the fit was tried on. We keep our window of it.
  await save(HEIGHTS.file, `${HEIGHTS.url}#${HEIGHTS.sha256.slice(0, 8)}`, async () => {
    const whole = await get(HEIGHTS.url), sha256 = createHash('sha256').update(whole).digest('hex')
    if (sha256 !== HEIGHTS.sha256) throw new Error(`${HEIGHTS.url} is no longer the file the ground was tried on: its sha256 is ${sha256}, not ${HEIGHTS.sha256}`)
    return cutWindow(await fromArrayBuffer(new Uint8Array(whole).buffer), HEIGHTS.url, far, 1 / 3600, { mark: HEIGHTS.mark, plane: 'degrees' })
  })
}

const CITIES: Record<string, (P: Area, save: Save) => Promise<void>> = { [PILOT.id]: sanFrancisco, [SASKATOON.id]: saskatoon, [BAKU.id]: baku }
for (const P of chosen(AREAS)) { const { save, tidy } = folder(P); await CITIES[P.id](P, save); tidy() }
