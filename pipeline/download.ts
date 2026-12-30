// Downloads the public data for each city into data/raw, once, with a manifest of what was fetched and when.
// Usage: npm run data:get [-- --city saskatoon] [-- --force]. A pack is built only from these pinned files, never from the live services.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fromArrayBuffer, fromUrl } from 'geotiff'
import { closedOn } from './baku.ts'
import { HEIGHTS } from './baku-ground.ts'
import { cutWindow } from './canada.ts'
import { toNewYorkFeet } from './lambert.ts'
import { type Area, AREAS, BAKU, type Box, chosen, DOWNTOWN, NEW_YORK, NEW_YORK_SURVEY, ORIGIN, PART, PILOT, RIVER, SASKATOON, SOUTHEAST, STONEBRIDGE, SURVEY, WEST } from './pilot-area.ts'
import { type Box as Corners, parkBoxes, ROOFS as DEEP_ENOUGH, surveyCanopy, SURVEY as LASER } from './canopy.ts'
import { aroundQuery, BAKU_ALSO, mark, streetsQuery } from './map-query.ts'
import { BAKU_FROM_ORBIT, greenUrl, readPicture } from './green.ts'
import { onBridge } from './new-york.ts'
import { FACADES } from './facts.ts'
import { parksQuery } from './parks.ts'
import { placesQuery } from './places.ts'
import { BEYOND } from './sights.ts'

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

/** One question to the map. A second server is asked where the first does not answer whole. */
const overpass = (save: Save) => (name: string, query: string) =>
  save(name, `https://overpass-api.de/api/interpreter#${mark(query)}`, async () => {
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
/** Streets, parks and places. `also` asks for more in cities whose own records have less, `more` for files of their own, `sights` for more places. `part` marks the files of a second box. A question in `more` that names its own box keeps it. */
async function openStreetMap(P: Box, save: Save, also: string[] = [], natural = 'wood|scrub|grassland', part = '', more: Record<string, string[]> = {}, sights: string[] = []) {
  const area = `(${P.south},${P.west},${P.north},${P.east})`, ask = overpass(save)
  await ask(`osm${part}.json`, streetsQuery(P, also, natural))
  await ask(`places${part}.json`, placesQuery(area, sights))
  await ask(`parks${part}.json`, parksQuery(area))
  for (const [name, wanted] of Object.entries(more)) await ask(`${name}${part}.json`, `[out:json][timeout:120];(${wanted.map((q) => `${q}${q.endsWith(')') ? '' : area};`).join('')});out body geom;`)
}

/** Runs downloads a few at a time: faster than one by one, and still polite. */
const together = async (jobs: (() => Promise<void>)[], n = 3) => { const next = jobs.values(); await Promise.all(Array.from({ length: n }, async () => { for (const job of next) await job() })) }
/** One query, in pages: the service gives at most 50,000 rows at a time. */
const PAGE = 50_000
const socrata = (host: string, save: Save, as: 'geojson' | 'json' = 'geojson') => (name: string, id: string, params: Record<string, string>) => {
  const url = `https://${host}/resource/${id}.${as}?${new URLSearchParams({ $limit: String(PAGE), $order: ':id', ...params })}`
  return save(name, url, async () => {
    const all: unknown[] = []
    for (let from = 0; ; from += PAGE) {
      const answer = JSON.parse((await get(from ? `${url}&$offset=${from}` : url)).toString()), page = as === 'json' ? answer : answer.features
      if (!Array.isArray(page)) throw new Error(`${name}: no rows in the answer`)
      all.push(...page)
      if (page.length < PAGE) break
    }
    if (!all.length) throw new Error(`${name}: nothing found`)
    return Buffer.from(JSON.stringify(as === 'json' ? all : { type: 'FeatureCollection', features: all }))
  })
}
// USGS 3DEP, resampled by its image service. Degrees, so the game's local metres convert exactly the same way as every other source.
const usgs = (save: Save) => (name: string, w: number, s: number, e: number, n: number, size: string) => {
  const url = `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?${new URLSearchParams({
    bbox: `${w},${s},${e},${n}`, bboxSR: '4326', imageSR: '4326', size, format: 'tiff', pixelType: 'F32', interpolation: 'RSP_BilinearInterpolation', f: 'image' })}`
  return save(name, url, async () => { const b = await get(url); if (b.readUInt16LE(0) !== 0x4949 && b.readUInt16BE(0) !== 0x4d4d) throw new Error(`${name}: not a picture`); return b })
}
/** Pixels for about 2 m on the ground. */
const size = (lon: number, lat: number) => `${Math.round((lon * 88_000) / 2)},${Math.round((lat * 111_000) / 2)}`
/** A question about everything that touches the area. Lines that cross its edge count too: within_box would drop them, and a dropped bikeway looks like none. */
const touching = (P: Box, column: string) => `intersects(${column},'POLYGON((${[[P.west, P.south], [P.east, P.south], [P.east, P.north], [P.west, P.north], [P.west, P.south]].map((c) => c.join(' ')).join(',')}))')`

/** The year of the assessor's roll, pinned: what a field means may change from one year to the next. */
const ROLL = 2025
async function sanFrancisco(P: Area, save: Save) {
  const soda = socrata('data.sf.gov', save), rows = socrata('data.sf.gov', save, 'json'), dem = usgs(save)
  const records = (P: Box, part: string) => {
    const inBox = { $where: `within_box(shape,${P.north},${P.west},${P.south},${P.east})` }
    const near = { $where: touching(P, 'shape') }
    return [
      // Downtown the city's building records, which are of 2010, are not used (docs/adr/0002-data-and-licences.md).
      ...(part ? [] : [() => soda('buildings.geojson', 'ynuv-fyni', { ...inBox, $select: 'sf16_bldgid,gnd_min_m,hgt_median_m,hgt_maxcm,shape' })]),
      // What the assessor says of each parcel, one year of the roll. Owners and values are never asked for. Flats have rows of their own, all at the point of the parcel they share.
      () => rows(`roll${part}.json`, 'wv5m-vpq2', { $select: 'property_class_code,year_property_built,number_of_stories,the_geom', $where: `closed_roll_year=${ROLL} and within_box(the_geom,${P.north},${P.west},${P.south},${P.east})` }),
      () => soda(`parcels${part}.geojson`, 'acdm-wktn', { $select: 'blklot,shape', $where: `active=true and blklot=mapblklot and ${near.$where}` }),
      () => soda(`bikeways${part}.geojson`, 'ygmz-vaxd', near),
      () => soda(`speeds${part}.geojson`, '3t7b-gebn', near),
      () => soda(`signals${part}.geojson`, 'ybh5-27n2', inBox),
      () => soda(`stops${part}.geojson`, '4542-gpa3', inBox),
      () => soda(`crosswalks${part}.geojson`, 'g9zy-srvv', inBox),
      () => soda(`trees${part}.geojson`, 'tkzw-k3nq', {
        $select: 'treeid,species,mapdbh,planttype,point,latitude,longitude',
        $where: `latitude::number between ${P.south} and ${P.north} and longitude::number between ${P.west} and ${P.east}`,
      }),
    ]
  }

  /** The laser survey of the parks. Asks the street map where they are, so it comes after it. */
  const canopy = (where: Box, part: string) => {
    const boxes = parkBoxes(JSON.parse(readFileSync(new URL(`../data/raw/${P.raw}/osm${part}.json`, import.meta.url), 'utf8')).elements), asked = createHash('sha256').update(JSON.stringify([where, ORIGIN, boxes])).digest('hex').slice(0, 8)
    return save(`canopy${part}.bin.gz`, `${LASER}/ept.json#${asked}`, () => surveyCanopy(where, boxes, get))
  }
  /** The same survey over the whole of downtown, less finely: roofs, piers, bridges and freeways. */
  const roofs = () => {
    const pad = 0.0015, asked = createHash('sha256').update(JSON.stringify([DOWNTOWN, ORIGIN, pad, DEEP_ENOUGH])).digest('hex').slice(0, 8)
    return save(`roofs${PART}.bin.gz`, `${LASER}/ept.json#${asked}`, () => surveyCanopy(DOWNTOWN, [[DOWNTOWN.west - pad, DOWNTOWN.south - pad, DOWNTOWN.east + pad, DOWNTOWN.north + pad]], get, { survey: LASER, origin: ORIGIN, depth: DEEP_ENOUGH }))
  }

  const heights = [
    ...SURVEY.map((t) => () => dem(t.name, t.west, t.south, t.east, t.north, size(t.east - t.west, t.north - t.south))),
    () => dem('ground-far.tif', P.west - 0.06, P.south - 0.045, P.east + 0.06, P.north + 0.045, '500,340'),
  ]
  const wet = ['relation[natural~"^(water|beach)$"]'], shown = 'wood|scrub|grassland|water|beach|sand', signs = { signs: ['node[highway=stop]'] }
  const tall = () => rows('tall.json', '5kya-mfst', { $select: 'polygon,name,facade_material,date', $where: 'polygon is not null' })
  await Promise.all([
    together([...records(WEST, ''), ...records(DOWNTOWN, PART), tall]), together(heights, 2),
    // One after the other: the map's servers let one address ask one thing at a time.
    openStreetMap(WEST, save, wet, shown, '', { ...signs, facades: FACADES }).then(() => openStreetMap(DOWNTOWN, save, wet, shown, PART, { ...signs, buildings: ['way[building]', 'relation[building]'], shore: ['way[natural=coastline]', 'way[man_made=pier]', 'relation[man_made=pier]'] })),
  ])
  await canopy(WEST, ''); await Promise.all([canopy(DOWNTOWN, PART), roofs()])
}

/** A window of a height model that a server gives out in parts (pipeline/canada.ts). */
const heights = async (url: string, box: [number, number, number, number], size: number, source: Parameters<typeof cutWindow>[4]) => cutWindow(await fromUrl(url), url, box, size, source, again)
/** Canada's height models all mark a gap with this, read from the files on 2026-12-27. */
const CANADA = { mark: -32767, plane: 'lambert' } as const
/** Flown in 2021. The 2019 survey of the city itself stops short of Broadway's south-east side. */
const LIDAR = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/SK-SouthSaskatchewanRiverValley_UTM13_part1_2021-1m'
/** Flown in 2019, for roofs only: the 2021 surface leaves out whatever stands more than 38 m above the ground, which is every tower downtown. Stops short of the south-east. */
const ROOFS = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/SK-Saskatoon_2019-1m-dsm.tif'
/** Flown in 2022 for maps of floods, east of about longitude -106.64: the southeast, where neither of the others looked. Ground and roofs. */
const EAST = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/NRCAN-FHIMP_PICAI_SK_MultipleAreas_UTM13_2022-1m'
/** The national 30 m model, for the land beyond: the river valley survey does not reach that far. */
const FAR = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/mrdem-30/mrdem-30-dtm.tif'

async function saskatoon(P: Area, save: Save) {
  // The one street record the city lists in its open data catalogue. Its server also answers for stop signs, trees, buildings and the cycling
  // guide, but the city has not published those as open data, so they are not used (docs/adr/0002-data-and-licences.md).
  const roads = 'https://gisext.saskatoon.ca/arcgis/rest/services/OD/Transportation/MapServer/0/query'
  for (const [i, box] of P.boxes.entries()) {
    const name = `roads${P.parts[i]}.geojson`, ask = {
      where: 'ROAD_STATUS=1', geometry: `${box.west},${box.south},${box.east},${box.north}`, geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', orderByFields: 'OBJECTID', f: 'geojson',
      outFields: 'OBJECTID,ROAD_ID,ROAD_TYPE,ONLINE_STREET_NAME,FROM_CONTROL,TO_CONTROL,SPEED_LIMIT,SPEED_ZONE_TYPE,TRAFFIC_DIRECTION',
    }
    await save(name, `${roads}?${new URLSearchParams(ask)}`, async () => {
      const features: unknown[] = []
      for (;;) {
        const page = JSON.parse((await get(`${roads}?${new URLSearchParams({ ...ask, resultOffset: String(features.length), resultRecordCount: '1000' })}`)).toString())
        if (!page.features) throw new Error(`${name}: ${JSON.stringify(page.error ?? 'no rows')}`)
        features.push(...page.features)
        if (page.features.length < 1000) break
      }
      if (features.length < 300) throw new Error(`${name}: suspicious row count ${features.length}`)
      return Buffer.from(JSON.stringify({ type: 'FeatureCollection', features }))
    })
  }
  // When the city last changed the listed dataset. The rows carry no dates of their own.
  const item = 'https://www.arcgis.com/sharing/rest/content/items/57aa82f49fff4755b90c8305b5aecfae?f=json'
  await save('roads-item.json', item, () => get(item))
  for (const [i, box] of P.boxes.entries()) await openStreetMap(box, save, ['way[building]', 'relation[building]', 'way[natural=water]', 'relation[natural=water]', 'node[highway=crossing]', 'node[highway=stop]', 'node[highway=give_way]'], undefined, P.parts[i])
  await overpass(save)('around.json', aroundQuery(P))
  const beside = ({ west, south, east, north }: Box): [number, number, number, number] => [west - 0.004, south - 0.0025, east + 0.004, north + 0.0025], near = beside(RIVER), rest = [SOUTHEAST, STONEBRIDGE]
  const all = beside({ south: Math.min(...rest.map((b) => b.south)), west: Math.min(...rest.map((b) => b.west)), north: Math.max(...rest.map((b) => b.north)), east: Math.max(...rest.map((b) => b.east)) })
  // The two surveys overlap between about -106.65 and -106.63. Each is taken where it looked; its window's other cells are gaps.
  const west: typeof all = [all[0], all[1], -106.62, all[3]]
  await Promise.all((['dtm', 'dsm'] as const).flatMap((kind) => [
    save(`${kind}.gz`, `${LIDAR}-${kind}.tif`, () => heights(`${LIDAR}-${kind}.tif`, near, 1, CANADA)),
    save(`${kind}-south.gz`, `${LIDAR}-${kind}.tif#${west}`, () => heights(`${LIDAR}-${kind}.tif`, west, 1, { ...CANADA, most: 0.7 })),
    save(`${kind}-east.gz`, `${EAST}-${kind}.tif#${all}`, () => heights(`${EAST}-${kind}.tif`, all, 1, { ...CANADA, most: 0.3 })),
  ]))
  await save('dsm-2019.gz', ROOFS, () => heights(ROOFS, near, 1, { ...CANADA, most: 0.6 }))
  // Its window grew with the area. The name of the first one stays, for the address says which it is.
  await save('dtm-far.gz', `${FAR}#${[P.west, P.south, P.east, P.north]}`, () => heights(FAR, [P.west - 0.067, P.south - 0.041, P.east + 0.067, P.north + 0.041], 30, CANADA))
}

/** Baku: the map for nearly everything, and heights measured from orbit (docs/adr/0004-cities-without-official-records.md). */
async function baku(P: Area, write: Save) {
  const save: Save = (name, url, fetcher) => write(name, url, () => {
    const why = closedOn(new Date().toISOString().slice(0, 10))
    if (why && !force) { console.error(`${name} was not downloaded. ${why} To take it all the same: npm run data:get -- --city baku --force`); process.exit(1) }
    return fetcher()
  })
  // The shore and its piers, far enough out to close it beyond the land that can be seen.
  const wide = `(${[P.south - 0.06, P.west - 0.08, P.north + 0.06, P.east + 0.08].map((v) => v.toFixed(4)).join(',')})`
  await openStreetMap(P, save, BAKU_ALSO, undefined, '', { coast: [`way[natural=coastline]${wide}`, `way[man_made=pier]${wide}`] }, ['nwr[name][place~"^(neighbourhood|quarter|square)$"]'])
  await overpass(save)('around.json', aroundQuery(P))
  const far: [number, number, number, number] = [P.west - 0.062, P.south - 0.047, P.east + 0.062, P.north + 0.047]
  // The whole file once, to be sure that it is the one the fit was tried on. We keep our window of it.
  await save(HEIGHTS.file, `${HEIGHTS.url}#${HEIGHTS.sha256.slice(0, 8)}`, async () => {
    const whole = await get(HEIGHTS.url), sha256 = createHash('sha256').update(whole).digest('hex')
    if (sha256 !== HEIGHTS.sha256) throw new Error(`${HEIGHTS.url} is no longer the file the ground was tried on: its sha256 is ${sha256}, not ${HEIGHTS.sha256}`)
    return cutWindow(await fromArrayBuffer(new Uint8Array(whole).buffer), HEIGHTS.url, far, 1 / 3600, { mark: HEIGHTS.mark, plane: 'degrees' })
  })
  // What grows, from orbit, a little past the edge of the riding area.
  const box = { west: P.west - 0.002, south: P.south - 0.002, east: P.east + 0.002, north: P.north + 0.002 }, { url } = greenUrl(BAKU_FROM_ORBIT, box)
  await save('green.bin.gz', url, async () => readPicture(await get(url), box, BAKU_FROM_ORBIT))
}

/** Flown in 2014. The only open survey of the city that keeps its bridges. */
const NEW_YORK_LASER = 'https://usgs-lidar-public.s3.amazonaws.com/NY_NewYorkCity'
async function newYork(P: Area, save: Save) {
  const host = 'data.cityofnewyork.us', shapes = socrata(host, save), rows = socrata(host, save, 'json'), dem = usgs(save), near = touching(P, 'the_geom')
  const corners = [[P.west, P.south], [P.west, P.north], [P.east, P.south], [P.east, P.north]].map(([lon, lat]) => toNewYorkFeet(lon, lat)), xs = corners.map((c) => Math.round(c[0])), ys = corners.map((c) => Math.round(c[1]))
  await Promise.all([
    together([
      () => shapes('buildings.geojson', '5zhs-2jue', { $select: 'bin,feature_code,last_status_type,height_roof,the_geom', $where: near }),
      // What the city says of each building and its lot. Owners and values are never asked for. The outlines above stay as they were asked for, and these are joined to them by building number.
      () => rows('footprints.json', '5zhs-2jue', { $select: 'bin,mappluto_bbl,construction_year', $where: near }),
      // Sights beyond the riding area, which are seen from it.
      () => rows('sights.json', '5zhs-2jue', { $select: 'bin,height_roof,the_geom', $where: BEYOND.map((s) => `intersects(the_geom,'POINT(${s.at.join(' ')})')`).join(' or ') }),
      () => rows('lots.json', '64uk-42ks', { $select: 'bbl,bldgclass,landuse,numfloors,version', $where: `latitude between ${P.south - 0.003} and ${P.north + 0.003} and longitude between ${P.west - 0.004} and ${P.east + 0.004}` }),
      () => rows('historic.json', 'gpmc-yuvp', { $select: 'bin,mat_prim', $where: near }),
      () => shapes('bikeways.geojson', 'mzxg-pwib', { $where: `status='Current' and ${near}` }),
      () => shapes('speeds.geojson', '5mad-ntua', { $where: near }),
      () => rows('stops.json', 'qt6m-xctn', {
        $select: 'order_number,on_street,from_street,sign_location,facing_direction,order_completed_on_date,sign_x_coord,sign_y_coord',
        $where: `sign_code in('R1-1','R1-1A','R1-1X') and record_type='Current' and sign_x_coord::number between ${Math.min(...xs)} and ${Math.max(...xs)} and sign_y_coord::number between ${Math.min(...ys)} and ${Math.max(...ys)}`,
      }),
      () => rows('trees.json', 'hn5i-inap', { $select: 'objectid,dbh,genusspecies,tpstructure,tpcondition,location,updateddate', $where: `within_box(location,${P.north},${P.west},${P.south},${P.east}) and tpstructure='Full'` }),
      // The rows of these two carry no date of their own.
      ...['mzxg-pwib', '5mad-ntua'].map((id) => () => save(`${id}.about.json`, `https://${host}/api/views/${id}.json`, () => get(`https://${host}/api/views/${id}.json`))),
    ]),
    openStreetMap(P, save, ['way[natural=water]', 'relation[natural=water]', 'node[highway=traffic_signals]', 'node[highway=crossing]', 'node[highway=stop]'], undefined, '', { facades: FACADES }),
    together([...NEW_YORK_SURVEY.map((t) => () => dem(t.name, t.west, t.south, t.east, t.north, size(t.east - t.west, t.north - t.south))), () => dem('ground-far.tif', P.west - 0.06, P.south - 0.045, P.east + 0.06, P.north + 0.045, '260,250')], 2),
  ])
  // The laser survey along the bridges, so it comes after the map that says where they are.
  const boxes: Corners[] = [], pad = 0.00016
  for (const o of JSON.parse(readFileSync(new URL(`../data/raw/${P.raw}/osm.json`, import.meta.url), 'utf8')).elements) {
    if (o.type !== 'way' || !o.tags?.highway || !onBridge(o.tags) || !o.geometry) continue
    o.geometry.slice(1).forEach((b: { lon: number; lat: number }, i: number) => {
      const a = o.geometry[i], n = Math.max(1, Math.ceil(Math.hypot((b.lon - a.lon) * 84_000, (b.lat - a.lat) * 111_000) / 40)), at = (k: number) => [a.lon + ((b.lon - a.lon) * k) / n, a.lat + ((b.lat - a.lat) * k) / n]
      for (let k = 0; k < n; k++) { const [p, q] = [at(k), at(k + 1)]; boxes.push([Math.min(p[0], q[0]) - pad, Math.min(p[1], q[1]) - pad, Math.max(p[0], q[0]) + pad, Math.max(p[1], q[1]) + pad]) }
    })
  }
  const depth = 9, origin = { lon: (P.west + P.east) / 2, lat: (P.south + P.north) / 2 }, asked = createHash('sha256').update(JSON.stringify([origin, depth, boxes])).digest('hex').slice(0, 8)
  await save('bridges.bin.gz', `${NEW_YORK_LASER}/ept.json#${asked}`, () => surveyCanopy(P, boxes, get, { survey: NEW_YORK_LASER, origin, depth }))
}

const CITIES: Record<string, (P: Area, save: Save) => Promise<void>> = { [PILOT.id]: sanFrancisco, [SASKATOON.id]: saskatoon, [NEW_YORK.id]: newYork, [BAKU.id]: baku }
for (const P of chosen(AREAS)) { const { save, tidy } = folder(P); await CITIES[P.id](P, save); tidy() }
