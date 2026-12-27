// Counts what public data really holds for the pilot area, so claims about coverage can be re-checked.
// Usage: npm run data:audit [-- --write]   (--write saves docs/research/data/sf-pilot-audit.json)
// Runs with --use-bundled-ca: some Node builds read a system certificate file that lacks the root data.sf.gov uses.
// Any source that cannot be reached is reported as unavailable and the command exits 1; it is never counted as zero.
import { writeFile } from 'node:fs/promises'
import { PILOT as P } from '../pipeline/pilot-area.ts'

const TIMEOUT = 20_000
const box = `${P.north},${P.west},${P.south},${P.east}`
const fetchOnce = async (url, options = {}) => {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT), headers: { 'user-agent': 'city-data-audit', ...options.headers } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
// One retry: the USGS point service sometimes answers with an empty body.
const fetchOk = (url, options) => fetchOnce(url, options).catch(() => fetchOnce(url, options))
const soda = (id, params) => fetchOk(`https://data.sf.gov/resource/${id}.json?${new URLSearchParams(params)}`)
const count = (id, column = 'shape', extra = '') => async () =>
  Number((await soda(id, { $select: 'count(*) as n', $where: `within_box(${column},${box})${extra}` }))[0].n)
const groups = (id, field) => async () => Object.fromEntries(
  (await soda(id, { $select: `${field} as k,count(*) as n`, $where: `within_box(shape,${box})`, $group: field, $order: 'n desc' })).map((r) => [r.k ?? 'blank', Number(r.n)]))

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
async function osm() {
  const area = `(${P.south},${P.west},${P.north},${P.east})`
  const data = `[out:json][timeout:20];${Object.values(OSM).map((q) => `${q}${area};out count;`).join('')}`
  let last
  for (const host of ['https://overpass-api.de', 'https://overpass.private.coffee']) {
    try {
      const { elements, remark } = await fetchOk(`${host}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data }) })
      if (remark || elements.length !== Object.keys(OSM).length) throw new Error(remark ?? 'incomplete answer')
      return Object.fromEntries(Object.keys(OSM).map((k, i) => [k, Number(elements[i].tags.total)]))
    } catch (error) { last = error }
  }
  throw last
}
async function elevation() {
  const at = (lo, hi, i) => lo + ((hi - lo) * i) / 2
  const points = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [at(P.west, P.east, x), at(P.south, P.north, y)]))
  const samples = await Promise.all(points.map(([x, y]) => fetchOk(`https://epqs.nationalmap.gov/v1/json?x=${x}&y=${y}&units=Meters`)))
  const metres = samples.map((s) => Number(s.value))
  if (metres.some((m) => !Number.isFinite(m))) throw new Error('a sample had no elevation')
  return { samples: metres.length, 'source resolution (m)': Math.max(...samples.map((s) => s.resolution)), 'lowest sample (m)': Math.round(Math.min(...metres)), 'highest sample (m)': Math.round(Math.max(...metres)) }
}

const SOURCES = {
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
  'DataSF street trees (tkzw-k3nq)': async () => Number((await soda('tkzw-k3nq', { $select: 'count(*) as n', $where: `latitude::number between ${P.south} and ${P.north} and longitude::number between ${P.west} and ${P.east}` }))[0].n),
  'DataSF injury crashes with a bicyclist since 2021 (ubvf-ztfx)': count('ubvf-ztfx', 'point', " and accident_year>='2021' and (party1_type='Bicyclist' or party2_type='Bicyclist')"),
  'OpenStreetMap (Overpass)': osm,
  'USGS elevation, 3x3 grid (EPQS)': elevation,
}
const entries = await Promise.all(Object.entries(SOURCES).map(async ([name, run]) => {
  try { return [name, await run()] } catch (error) { return [name, { unavailable: error.message }] }
}))
const report = { area: P, taken: new Date().toISOString().slice(0, 10), results: Object.fromEntries(entries) }
console.log(JSON.stringify(report, null, 2))
const failed = entries.filter(([, v]) => v?.unavailable)
if (failed.length) {
  console.error(`\n${failed.length} source(s) unavailable; nothing written: ${failed.map(([n]) => n).join(', ')}`)
  process.exitCode = 1
} else if (process.argv.includes('--write')) await writeFile(new URL('../docs/research/data/sf-pilot-audit.json', import.meta.url), JSON.stringify(report, null, 2) + '\n')
