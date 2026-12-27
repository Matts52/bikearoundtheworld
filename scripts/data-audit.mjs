// Counts what public data really holds for each pilot area, so claims about coverage can be re-checked.
// Usage: npm run data:audit [-- --city saskatoon] [--write]   (--write saves docs/research/data/<city>-pilot-audit.json, and <city>-downtown-pilot-audit.json for a second box)
// Runs with --use-bundled-ca: some Node builds read a system certificate file that lacks the root data.sf.gov uses.
// Any source that cannot be reached is reported as unavailable and the command exits 1; it is never counted as zero.
import { writeFile } from 'node:fs/promises'
import { chosen, AREAS, NEW_YORK, PART, PILOT, SASKATOON } from '../pipeline/pilot-area.ts'
import { toNewYorkFeet } from '../pipeline/lambert.ts'

const TIMEOUT = 20_000
/** The box being counted. A city of several boxes is counted box by box: the box round them all would count streets that are not in the game. */
let B = PILOT.boxes[0]
const within = () => `${B.north},${B.west},${B.south},${B.east}`
const fetchOnce = async (url, options = {}) => {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT), headers: { 'user-agent': 'city-data-audit', ...options.headers } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
// One retry: the USGS point service sometimes answers with an empty body.
const fetchOk = (url, options) => fetchOnce(url, options).catch(() => fetchOnce(url, options))
const soda = (id, params) => fetchOk(`https://data.sf.gov/resource/${id}.json?${new URLSearchParams(params)}`)
const count = (id, column = 'shape', extra = '') => async () =>
  Number((await soda(id, { $select: 'count(*) as n', $where: `within_box(${column},${within()})${extra}` }))[0].n)
const groups = (id, field) => async () => Object.fromEntries(
  (await soda(id, { $select: `${field} as k,count(*) as n`, $where: `within_box(shape,${within()})`, $group: field, $order: 'n desc' })).map((r) => [r.k ?? 'blank', Number(r.n)]))

const ROADS = `way[highway~"^(primary|secondary|tertiary|residential|unclassified)$"]`
const OSM = {
  buildings: 'way[building]',
  'buildings with height': 'way[building][height]',
  roads: ROADS,
  'roads with lanes': `${ROADS}[lanes]`,
  'roads with maxspeed': `${ROADS}[maxspeed]`,
  'roads with any cycleway tag': `${ROADS}[~"^cycleway"~"."]`,
  'roads with width': `${ROADS}[width]`,
  'separate cycleways': 'way[highway=cycleway]',
  'traffic signal nodes': 'node[highway=traffic_signals]',
  trees: 'node[natural=tree]',
}
/** What matters where the city publishes less: signs, floors and bridges. */
const MORE = {
  'buildings with floors': 'way[building]["building:levels"]',
  'stop sign nodes': 'node[highway=stop]',
  'yield sign nodes': 'node[highway=give_way]',
  'marked or signalled crossings': 'node[highway=crossing][crossing!=unmarked]',
  'roads and paths on bridges': 'way[highway][bridge]',
  'roads with parking tags': `${ROADS}[~"^parking:"~"."]`,
}
const osm = (OSM_ASKED = OSM) => async () => {
  const P = B
  const area = `(${P.south},${P.west},${P.north},${P.east})`
  const data = `[out:json][timeout:20];${Object.values(OSM_ASKED).map((q) => `${q}${area};out count;`).join('')}`
  let last
  for (const host of ['https://overpass-api.de', 'https://overpass.private.coffee']) {
    try {
      const { elements, remark } = await fetchOk(`${host}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data }) })
      if (remark || elements.length !== Object.keys(OSM_ASKED).length) throw new Error(remark ?? 'incomplete answer')
      return Object.fromEntries(Object.keys(OSM_ASKED).map((k, i) => [k, Number(elements[i].tags.total)]))
    } catch (error) { last = error }
  }
  throw last
}
async function elevation() {
  const P = B
  const at = (lo, hi, i) => lo + ((hi - lo) * i) / 2
  const points = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [at(P.west, P.east, x), at(P.south, P.north, y)]))
  const samples = await Promise.all(points.map(([x, y]) => fetchOk(`https://epqs.nationalmap.gov/v1/json?x=${x}&y=${y}&units=Meters`)))
  const metres = samples.map((s) => Number(s.value))
  if (metres.some((m) => !Number.isFinite(m))) throw new Error('a sample had no elevation')
  return { samples: metres.length, 'source resolution (m)': Math.max(...samples.map((s) => s.resolution)), 'lowest sample (m)': Math.round(Math.min(...metres)), 'highest sample (m)': Math.round(Math.max(...metres)) }
}

const S = SASKATOON, ROADS_OF_SASKATOON = 'https://gisext.saskatoon.ca/arcgis/rest/services/OD/Transportation/MapServer/0/query'
/** Pieces of the city's road network, by the value of a field. */
const pieces = (field) => async () => {
  const { features, error } = await fetchOk(`${ROADS_OF_SASKATOON}?${new URLSearchParams({ where: '1=1', geometry: `${S.west},${S.south},${S.east},${S.north}`, geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', groupByFieldsForStatistics: field, outStatistics: JSON.stringify([{ statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'n' }]), f: 'json' })}`)
  if (error || !features) throw new Error(error?.message ?? 'no answer')
  return Object.fromEntries(features.map(({ attributes: a }) => [a[field] ?? 'blank', a.n ?? a.N]))
}
const file = (path) => async () => {
  const r = await fetch(`https://canelevation-dem.s3.ca-central-1.amazonaws.com/${path}`, { method: 'HEAD', signal: AbortSignal.timeout(TIMEOUT) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return { MB: Math.round(Number(r.headers.get('content-length')) / 1e6), 'last changed': new Date(r.headers.get('last-modified')).toISOString().slice(0, 10) }
}
const SASKATOON_SOURCES = {
  'City road network: speed limit': pieces('SPEED_LIMIT'),
  'City road network: speed zone type': pieces('SPEED_ZONE_TYPE'),
  'City road network: control at the start (15 yield, 20 stop, 25 signal, 30 button signal, 10 none, 0 unknown)': pieces('FROM_CONTROL'),
  'City road network: control at the end': pieces('TO_CONTROL'),
  'City road network: direction': pieces('TRAFFIC_DIRECTION'),
  'OpenStreetMap (Overpass)': osm({ ...OSM, ...MORE }),
  'Lidar bare ground, 2021 (NRCan)': file('hrdem-lidar/SK-SouthSaskatchewanRiverValley_UTM13_part1_2021-1m-dtm.tif'),
  'Lidar surface, 2021 (NRCan)': file('hrdem-lidar/SK-SouthSaskatchewanRiverValley_UTM13_part1_2021-1m-dsm.tif'),
}
const SF_SOURCES = {
  'DataSF buildings (ynuv-fyni)': count('ynuv-fyni'),
  'DataSF buildings with median height': count('ynuv-fyni', 'shape', ' and hgt_median_m is not null'),
  'DataSF bikeway segments by class (ygmz-vaxd)': groups('ygmz-vaxd', 'facility_t'),
  'DataSF speed limit segments (3t7b-gebn)': groups('3t7b-gebn', 'speedlimit'),
  'DataSF traffic signals (ybh5-27n2)': count('ybh5-27n2'),
  'DataSF bicycle green-wave signals (a5zr-cehj)': count('a5zr-cehj'),
  'DataSF stop signs (4542-gpa3)': count('4542-gpa3'),
  'DataSF sidewalk width segments (4g86-grxu)': count('4g86-grxu'),
  'DataSF curbs and islands (emxt-b6yg)': count('emxt-b6yg', 'the_geom'),
  'DataSF continental crosswalks (g9zy-srvv)': count('g9zy-srvv'),
  'DataSF street trees (tkzw-k3nq)': async () => Number((await soda('tkzw-k3nq', { $select: 'count(*) as n', $where: `latitude::number between ${B.south} and ${B.north} and longitude::number between ${B.west} and ${B.east}` }))[0].n),
  'DataSF injury crashes with a bicyclist since 2021 (ubvf-ztfx)': count('ubvf-ztfx', 'point', " and accident_year>='2021' and (party1_type='Bicyclist' or party2_type='Bicyclist')"),
  'OpenStreetMap (Overpass)': osm(),
  'USGS elevation, 3x3 grid (EPQS)': elevation,
}
const N = NEW_YORK, nyc = (id, params) => fetchOk(`https://data.cityofnewyork.us/resource/${id}.json?${new URLSearchParams(params)}`)
const inBox = (column) => `within_box(${column},${N.north},${N.west},${N.south},${N.east})`
const nyCount = (id, column, extra = '') => async () => Number((await nyc(id, { $select: 'count(*) as n', $where: inBox(column) + extra }))[0].n)
const nyGroups = (id, field, column = 'the_geom', extra = '') => async () => Object.fromEntries((await nyc(id, { $select: `${field} as k,count(*) as n`, $where: inBox(column) + extra, $group: field, $order: 'n desc' })).map((r) => [r.k ?? 'blank', Number(r.n)]))
/** The box in the survey's own feet, a little too large: its corners are not square to ours. */
const feet = () => { const c = [[N.west, N.south], [N.east, N.south], [N.west, N.north], [N.east, N.north]].map((p) => toNewYorkFeet(...p)), at = (k, f) => Math.round(f(...c.map((p) => p[k]))); return `sign_x_coord::number between ${at(0, Math.min)} and ${at(0, Math.max)} and sign_y_coord::number between ${at(1, Math.min)} and ${at(1, Math.max)}` }
const NEW_YORK_SOURCES = {
  'NYC buildings (5zhs-2jue)': nyCount('5zhs-2jue', 'the_geom'),
  'NYC buildings with a height': nyCount('5zhs-2jue', 'the_geom', ' and height_roof > 0'),
  'NYC bikeways in use, by class (mzxg-pwib)': nyGroups('mzxg-pwib', 'facilitycl', 'the_geom', " and status='Current'"),
  'NYC speed limits (5mad-ntua)': nyGroups('5mad-ntua', 'postvz_sl'),
  'NYC speed limits, signed or not': nyGroups('5mad-ntua', 'postvz_sg'),
  'NYC stop signs standing (qt6m-xctn)': async () => Number((await nyc('qt6m-xctn', { $select: 'count(*) as n', $where: `sign_code in ('R1-1','R1-1A','R1-1X') and record_type='Current' and ${feet()}` }))[0].n),
  'NYC trees standing (hn5i-inap)': nyCount('hn5i-inap', 'location', " and tpstructure='Full'"),
  'OpenStreetMap (Overpass)': osm(N, { ...OSM, ...MORE }),
}
const SOURCES = { [PILOT.id]: SF_SOURCES, [SASKATOON.id]: SASKATOON_SOURCES, [N.id]: NEW_YORK_SOURCES }
for (const P of chosen(AREAS)) for (const [i, one] of P.boxes.entries()) {
  B = one
  const entries = await Promise.all(Object.entries(SOURCES[P.id]).map(async ([name, run]) => {
    try { return [name, await run()] } catch (error) { return [name, { unavailable: error.message }] }
  }))
  const report = { area: { id: P.id, raw: P.raw, name: P.name, ...one }, taken: new Date().toISOString().slice(0, 10), results: Object.fromEntries(entries) }
  console.log(JSON.stringify(report, null, 2))
  const failed = entries.filter(([, v]) => v?.unavailable)
  if (failed.length) {
    console.error(`\n${failed.length} source(s) unavailable for ${P.name}; nothing written: ${failed.map(([n]) => n).join(', ')}`)
    process.exitCode = 1
  } else if (process.argv.includes('--write')) await writeFile(new URL(`../docs/research/data/${P.raw}${i ? PART : ''}-pilot-audit.json`, import.meta.url), JSON.stringify(report, null, 2) + '\n')
}
