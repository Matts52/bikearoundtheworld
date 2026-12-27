// Downloads the public data for each city into data/raw, once, with a manifest of what was fetched and when.
// Usage: npm run data:get [-- --city saskatoon] [-- --force]. A pack is built only from these pinned files, never from the live services.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fromUrl, type GeoTIFFImage } from 'geotiff'
import { toLambert } from './lambert.ts'
import { type Area, AREAS, chosen, PILOT, SASKATOON } from './pilot-area.ts'
import { parkBoxes, surveyCanopy, SURVEY } from './canopy.ts'
import { parksQuery } from './parks.ts'
import { placesQuery } from './places.ts'

const force = process.argv.includes('--force')

async function again<T>(once: () => Promise<T>): Promise<T> {
  let last: unknown
  for (let i = 0; i < 3; i++) try { return await once() } catch (error) { last = error; await new Promise((ok) => setTimeout(ok, 3000 * (i + 1))) }
  throw last
}
const get = (url: string, init: RequestInit = {}) => again(async () => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(180_000), headers: { 'user-agent': 'city-pack-builder' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return Buffer.from(await r.arrayBuffer())
})
type Save = (name: string, url: string, fetcher: () => Promise<Buffer>) => Promise<void>
function folder(P: Area): Save {
  const DIR = new URL(`../data/raw/${P.raw}/`, import.meta.url), manifestFile = new URL('manifest.json', DIR)
  mkdirSync(DIR, { recursive: true })
  const manifest: Record<string, { url: string; taken: string; bytes: number; sha256: string }> = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {}
  return async (name, url, fetcher) => {
    if (!force && manifest[name]?.url === url && existsSync(new URL(name, DIR))) return console.log(`have ${P.raw}/${name}`)
    const data = await fetcher()
    writeFileSync(new URL(name, DIR), data)
    manifest[name] = { url, taken: new Date().toISOString().slice(0, 10), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }
    writeFileSync(manifestFile, JSON.stringify(manifest, null, 2))
    console.log(`got  ${P.raw}/${name}  ${(data.length / 1e6).toFixed(2)} MB`)
  }
}

/** Streets, parks and places. `also` asks for more in cities whose own records have less. */
async function openStreetMap(P: Area, save: Save, also: string[] = []) {
  const area = `(${P.south},${P.west},${P.north},${P.east})`
  const query = `[out:json][timeout:120];(
way[highway]${area};
relation[type~"^restriction"]${area};
way[railway~"^(tram|light_rail)$"]${area};
way[leisure~"^(park|playground|pitch|garden|dog_park)$"]${area};
relation[leisure=park]${area};
way[landuse~"^(grass|cemetery)$"]${area};
way[natural~"^(wood|scrub|grassland)$"]${area};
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
  await overpass('places.json', placesQuery(area))
  await overpass('parks.json', parksQuery(area))
}

async function sanFrancisco(P: Area, save: Save) {
  const box = `${P.north},${P.west},${P.south},${P.east}`
  const soda = (name: string, id: string, params: Record<string, string>) => {
    const url = `https://data.sf.gov/resource/${id}.geojson?${new URLSearchParams({ $limit: '50000', $order: ':id', ...params })}`
    return save(name, url, async () => {
      const data = await get(url)
      const n = JSON.parse(data.toString()).features?.length
      if (!n || n >= 50000) throw new Error(`${name}: suspicious row count ${n}`)
      return data
    })
  }
  const inBox = (column = 'shape') => ({ $where: `within_box(${column},${box})` })

  await soda('buildings.geojson', 'ynuv-fyni', { ...inBox(), $select: 'sf16_bldgid,gnd_min_m,hgt_median_m,hgt_maxcm,shape' })
  // Lines that cross the edge of the area count too: within_box would drop them, and a dropped bikeway looks like none.
  const touching = { $where: `intersects(shape,'POLYGON((${[[P.west, P.south], [P.east, P.south], [P.east, P.north], [P.west, P.north], [P.west, P.south]].map((c) => c.join(' ')).join(',')}))')` }
  await soda('bikeways.geojson', 'ygmz-vaxd', touching)
  await soda('speeds.geojson', '3t7b-gebn', touching)
  await soda('signals.geojson', 'ybh5-27n2', inBox())
  await soda('stops.geojson', '4542-gpa3', inBox())
  await soda('crosswalks.geojson', 'g9zy-srvv', inBox())
  await soda('trees.geojson', 'tkzw-k3nq', {
    $select: 'treeid,species,mapdbh,planttype,point,latitude,longitude',
    $where: `latitude::number between ${P.south} and ${P.north} and longitude::number between ${P.west} and ${P.east}`,
  })
  await openStreetMap(P, save)
  const boxes = parkBoxes(JSON.parse(readFileSync(new URL(`../data/raw/${P.raw}/osm.json`, import.meta.url), 'utf8')).elements), asked = createHash('sha256').update(JSON.stringify([P, boxes])).digest('hex').slice(0, 8)
  await save('canopy.bin.gz', `${SURVEY}/ept.json#${asked}`, () => surveyCanopy(P, boxes, get))

  // USGS 3DEP, resampled by its image service. Degrees, so the game's local metres convert exactly the same way as every other source.
  const dem = (name: string, w: number, s: number, e: number, n: number, size: string) => {
    const url = `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?${new URLSearchParams({
    bbox: `${w},${s},${e},${n}`, bboxSR: '4326', imageSR: '4326', size, format: 'tiff', pixelType: 'F32', interpolation: 'RSP_BilinearInterpolation', f: 'image' })}`
    return save(name, url, () => get(url))
  }
  await dem('ground.tif', P.west - 0.003, P.south - 0.003, P.east + 0.003, P.north + 0.003, '1600,1220')
  await dem('ground-far.tif', P.west - 0.06, P.south - 0.045, P.east + 0.06, P.north + 0.045, '300,240')
}

/** A window of one of Canada's height models, as whole centimetres: one line of JSON saying where it lies, then the rows from north to south, zipped. 0 is no data. */
async function heights(url: string, w: number, s: number, e: number, n: number, metresPerPixel: number, most = 0.02): Promise<Buffer> {
  const tiff = await fromUrl(url), full = await tiff.getImage(0), [W, , E, N] = full.getBoundingBox()
  let image: GeoTIFFImage = full
  for (let i = 1; i < await tiff.getImageCount(); i++) { const smaller = await tiff.getImage(i); if ((E - W) / smaller.getWidth() < metresPerPixel * 1.01) image = smaller }
  const step = (E - W) / image.getWidth(), corners = [[w, s], [w, n], [e, s], [e, n]].map(([lon, lat]) => toLambert(lon, lat)), xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1])
  // The edges of a box of longitude and latitude bulge a little in this projection, hence the margin.
  const x0 = Math.floor((Math.min(...xs) - 40 - W) / step), x1 = Math.ceil((Math.max(...xs) + 40 - W) / step), y0 = Math.floor((N - Math.max(...ys) - 40) / step), y1 = Math.ceil((N - Math.min(...ys) + 40) / step)
  if (x0 < 0 || y0 < 0 || x1 > image.getWidth() || y1 > image.getHeight()) throw new Error(`this area reaches past ${url}`)
  // A strip at a time: the whole window at once opens more connections than the server accepts.
  const nx = x1 - x0, ny = y1 - y0, cm = new Uint16Array(nx * ny)
  for (let y = 0; y < ny; y += 512) {
    const rows = (await again(() => image.readRasters({ interleave: true, window: [x0, y0 + y, x1, Math.min(y1, y0 + y + 512)] }))) as unknown as Float32Array
    rows.forEach((v, i) => { cm[y * nx + i] = v > 0 && v < 655 ? Math.round(v * 100) : 0 })
  }
  const gaps = cm.filter((v) => !v).length / cm.length
  if (gaps > most) throw new Error(`${(gaps * 100).toFixed(1)}% of the window of ${url} has no height`)
  const head = JSON.stringify({ x: W + x0 * step, y: N - y0 * step, step, nx, ny })
  return gzipSync(Buffer.concat([Buffer.from(`${head}\n`), Buffer.from(cm.buffer)]))
}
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
  await Promise.all((['dtm', 'dsm'] as const).map((kind) => save(`${kind}.gz`, `${LIDAR}-${kind}.tif`, () => heights(`${LIDAR}-${kind}.tif`, P.west - 0.004, P.south - 0.0025, P.east + 0.004, P.north + 0.0025, 1))))
  await save('dsm-2019.gz', ROOFS, () => heights(ROOFS, P.west - 0.004, P.south - 0.0025, P.east + 0.004, P.north + 0.0025, 1, 0.6))
  await save('dtm-far.gz', FAR, () => heights(FAR, P.west - 0.067, P.south - 0.041, P.east + 0.067, P.north + 0.041, 30))
}

const CITIES: Record<string, (P: Area, save: Save) => Promise<void>> = { [PILOT.id]: sanFrancisco, [SASKATOON.id]: saskatoon }
for (const P of chosen(AREAS)) await CITIES[P.id](P, folder(P))
