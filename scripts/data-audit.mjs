// Counts what public data really holds for each pilot area, so claims about coverage can be re-checked.
// Usage: npm run data:audit [-- --city saskatoon] [--write]   (--write saves docs/research/data/<city>-pilot-audit.json, and <city>-downtown-pilot-audit.json for a second box)
// Runs with --use-bundled-ca: some Node builds read a system certificate file that lacks the root data.sf.gov uses.
// Two of Baku's sources answer so slowly that a full count takes about half an hour, nearly all of it for photos on Wikimedia Commons. What was saved for the same area is kept, with the day it was counted; `-- --fresh` counts again.
// Any source that cannot be reached is reported as unavailable and the command exits 1; it is never counted as zero.
import { existsSync, readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { fromUrl } from 'geotiff'
import { chosen, AREAS, BAKU, NEW_YORK, PILOT, SASKATOON } from '../pipeline/pilot-area.ts'
import { toNewYorkFeet } from '../pipeline/lambert.ts'
import { projection } from '../src/geo/coords.ts'

const TIMEOUT = 20_000
const saved = (P, part = '') => new URL(`../docs/research/data/${P.raw}${part}-pilot-audit.json`, import.meta.url)
/** The box being counted. A city of several boxes is counted box by box: the box round them all would count streets that are not in the game. */
let B = PILOT.boxes[0]
const corners = () => `${B.north},${B.west},${B.south},${B.east}`
const fetchOnce = async (url, { timeout = TIMEOUT, ...options } = {}) => {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'city-data-audit', ...options.headers } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
// One retry: the USGS point service sometimes answers with an empty body.
const fetchOk = (url, options) => fetchOnce(url, options).catch(() => fetchOnce(url, options))
const soda = (id, params) => fetchOk(`https://data.sf.gov/resource/${id}.json?${new URLSearchParams(params)}`)
const count = (id, column = 'shape', extra = '') => async () =>
  Number((await soda(id, { $select: 'count(*) as n', $where: `within_box(${column},${corners()})${extra}` }))[0].n)
const groups = (id, field) => async () => Object.fromEntries(
  (await soda(id, { $select: `${field} as k,count(*) as n`, $where: `within_box(shape,${corners()})`, $group: field, $order: 'n desc' })).map((r) => [r.k ?? 'blank', Number(r.n)]))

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
/** Asks Overpass, then its mirror if the first does not give a whole answer. */
const overpass = async (data, whole, timeout) => {
  let last
  for (const host of ['https://overpass-api.de', 'https://overpass.private.coffee']) {
    try {
      const { elements, remark } = await fetchOk(`${host}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data }), timeout })
      if (remark || !whole(elements)) throw new Error(remark ?? 'incomplete answer')
      return elements
    } catch (error) { last = error }
  }
  throw last
}
const osm = (OSM_ASKED = OSM) => async () => {
  const P = B, area = `(${P.south},${P.west},${P.north},${P.east})`
  const elements = await overpass(`[out:json][timeout:20];${Object.values(OSM_ASKED).map((q) => `${q}${area};out count;`).join('')}`, (e) => e.length === Object.keys(OSM_ASKED).length)
  return Object.fromEntries(Object.keys(OSM_ASKED).map((k, i) => [k, Number(elements[i].tags.total)]))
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

const ROADS_OF_SASKATOON = 'https://gisext.saskatoon.ca/arcgis/rest/services/OD/Transportation/MapServer/0/query'
/** Pieces of the city's road network, by the value of a field. */
const pieces = (field) => async () => {
  const { features, error } = await fetchOk(`${ROADS_OF_SASKATOON}?${new URLSearchParams({ where: '1=1', geometry: `${B.west},${B.south},${B.east},${B.north}`, geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', groupByFieldsForStatistics: field, outStatistics: JSON.stringify([{ statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'n' }]), f: 'json' })}`)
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
  'Lidar bare ground, 2022 (NRCan)': file('hrdem-lidar/NRCAN-FHIMP_PICAI_SK_MultipleAreas_UTM13_2022-1m-dtm.tif'),
  'Lidar surface, 2022 (NRCan)': file('hrdem-lidar/NRCAN-FHIMP_PICAI_SK_MultipleAreas_UTM13_2022-1m-dsm.tif'),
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
  'OpenStreetMap (Overpass)': osm({ ...OSM, ...MORE }),
}
// ---------- Baku. No official record is used here, so the map itself is counted closely, by length, from one download of the area.
/** The rule in pipeline/build.ts for what the game keeps, copied without its tunnels and its short gaps in a bus street. Change both together. */
const STREET = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'])
const kindOf = (t) => {
  const h = t.highway
  if (h === 'motorway' || h === 'motorway_link') return 'freeway'
  if (t.area === 'yes' || t.access === 'private' || t.access === 'no') return null
  if (h === 'busway') return 'busway'
  if ((STREET.has(h) || (h === 'service' && t.name && !t.service && t.bicycle !== 'no')) && [t.motor_vehicle, t.vehicle].includes('no') && ![t.bus, t.psv, t.taxi].some((v) => v === 'yes' || v === 'designated')) return 'path'
  if (STREET.has(h)) return 'street'
  if (h === 'service') return t.service === 'alley' || (t.name && !t.service) ? 'street' : null
  if (h === 'cycleway') return 'path'
  if (['path', 'pedestrian', 'footway'].includes(h) && ['yes', 'designated'].includes(t.bicycle)) return 'path'
  return null
}
/** The same few jobs at a time, for services that should not be asked everything at once. */
const inTurn = async (all, job, n = 3) => { const out = [], next = all.entries(); await Promise.all(Array.from({ length: n }, async () => { for (const [i, one] of next) out[i] = await job(one) })); return out }
const tally = (list) => Object.fromEntries(Object.entries(list.reduce((n, k) => { n[k] = (n[k] ?? 0) + 1; return n }, {})).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })))
const round = (v, digits = 1) => Number(v.toFixed(digits))
const measure = (P) => projection({ lon: (P.west + P.east) / 2, lat: (P.south + P.north) / 2 })
const within = (P) => ({ lon, lat }) => lon >= P.west && lon <= P.east && lat >= P.south && lat <= P.north
let map // the area's map, asked for once
const mapOf = (P) => (map ??= overpass(`[out:json][timeout:60][bbox:${P.south},${P.west},${P.north},${P.east}];(way[highway];way[building];relation[building];way[natural~"^(tree_row|coastline)$"];way[railway=funicular];node[highway~"^(traffic_signals|stop|give_way|crossing)$"];node[natural=tree];node[barrier~"^(gate|lift_gate|bollard)$"];node[ele];relation[type~"^restriction"];);out body geom;`, (e) => e.length > 1000, 60_000))
/** The pieces of a way that lie in the area, cut at its edge, each with the points of the map at its ends (none where it was cut). */
const piecesOf = (P) => {
  const { toLocal } = measure(P), [w, s] = toLocal(P.west, P.south), [e, n] = toLocal(P.east, P.north)
  return (way) => way.geometry.slice(1).flatMap((g, i) => {
    const a = toLocal(way.geometry[i].lon, way.geometry[i].lat), b = toLocal(g.lon, g.lat), d = [b[0] - a[0], b[1] - a[1]]
    let from = 0, to = 1
    for (const [k, lo, hi] of [[0, w, e], [1, s, n]]) {
      if (!d[k]) { if (a[k] < lo || a[k] > hi) return []; continue }
      const t = [(lo - a[k]) / d[k], (hi - a[k]) / d[k]].sort((x, y) => x - y)
      from = Math.max(from, t[0]); to = Math.min(to, t[1])
    }
    if (from >= to) return []
    const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t]
    return [{ a: at(from), b: at(to), m: Math.hypot(...d) * (to - from), ends: [from === 0 ? way.nodes[i] : null, to === 1 ? way.nodes[i + 1] : null] }]
  })
}
async function streetMap(P) {
  const all = await mapOf(P), inside = within(P), cut = piecesOf(P), { toLocal } = measure(P)
  const ways = all.filter((o) => o.type === 'way' && o.tags?.highway).map((o) => { const pieces = cut(o); return { t: o.tags, id: o.id, nodes: o.nodes, pieces, m: pieces.reduce((n, p) => n + p.m, 0), kind: kindOf(o.tags) } }).filter((o) => o.m > 0)
  const km = (list) => round(list.reduce((n, o) => n + o.m, 0) / 1000), sum = (list) => ({ ways: list.length, km: km(list) })
  const kmBy = (list, key) => { const by = {}; for (const o of list) (by[key(o.t)] ??= []).push(o); return Object.fromEntries(Object.entries(by).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([k, v]) => [k, km(v)])) }
  const streets = ways.filter((o) => o.kind === 'street'), out = ways.filter((o) => !o.kind), side = (t) => ['cycleway', 'cycleway:both', 'cycleway:left', 'cycleway:right'].map((k) => t[k]), real = (v) => v === 'lane' || v === 'track'
  const oneway = (t) => ['yes', '1', 'true', '-1'].includes(t.oneway) || t.junction === 'roundabout', roads = streets.filter((o) => oneway(o.t))
  // Junctions: points of the map where three or more street arms meet. A way that passes through brings two.
  const arms = new Map(), at = new Map()
  for (const o of streets) for (const p of o.pieces) p.ends.forEach((id, i) => { if (id) { arms.set(id, (arms.get(id) ?? 0) + 1); at.set(id, i ? p.b : p.a) } })
  const nodes = all.filter((o) => o.type === 'node' && inside(o)), of = (key, value) => nodes.filter((o) => o.tags?.[key] === value), near = (list) => { const spots = list.map((o) => toLocal(o.lon, o.lat)); return (p) => spots.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= 30) }
  const signals = of('highway', 'traffic_signals'), stops = of('highway', 'stop'), yields = of('highway', 'give_way'), crossings = of('highway', 'crossing'), lights = crossings.filter((o) => o.tags.crossing === 'traffic_signals' || o.tags['crossing:signals'] === 'yes'), bySignal = near(signals), bySign = near([...stops, ...yields])
  const junctions = [...arms].filter(([, n]) => n >= 3).map(([id]) => at.get(id)), left = junctions.filter((p) => !bySignal(p))
  // Joined up: what hangs together by shared points of the map.
  const root = new Map(), find = (x) => { while (root.get(x) !== x) x = root.get(x); return x }, kept = ways.filter((o) => o.kind)
  for (const o of kept) for (const { ends } of o.pieces) { for (const id of ends) if (id && !root.has(id)) root.set(id, id); if (ends[0] && ends[1]) root.set(find(ends[0]), find(ends[1])) }
  const parts = new Map()
  for (const o of kept) for (const { ends, m } of o.pieces) { const end = ends[0] ?? ends[1], r = end ? find(end) : ends; parts.set(r, (parts.get(r) ?? 0) + m) }
  const byName = new Map()
  for (const { t } of streets) if (t.name) byName.set(t.name, { ...byName.get(t.name), ...t })
  const names = [...byName], ending = (w) => names.filter(([n]) => n.toLocaleLowerCase('az').endsWith(w)).length
  const steps = ways.filter((o) => o.t.highway === 'steps'), walking = ways.filter((o) => o.t.highway === 'pedestrian'), silent = (list) => list.filter((o) => !o.t.bicycle), gates = nodes.filter((o) => o.tags?.barrier), onStreet = new Set(streets.flatMap((o) => o.nodes))
  return {
    'every way with a highway tag': sum(ways), 'kept as streets': sum(streets), 'kept as paths': { ...sum(ways.filter((o) => o.kind === 'path')), 'km by kind': kmBy(ways.filter((o) => o.kind === 'path'), (t) => t.highway) },
    'left out': { ...sum(out), 'km by kind': kmBy(out, (t) => t.highway) },
    'streets, km by class': kmBy(streets, (t) => t.highway),
    'speed limit, km by value': kmBy(streets, (t) => t.maxspeed ?? 'unknown'),
    'speed limit on residential streets, km by value': kmBy(streets.filter((o) => o.t.highway === 'residential'), (t) => t.maxspeed ?? 'unknown'),
    'lane count': sum(streets.filter((o) => o.t.lanes)), 'one-way': sum(roads),
    'bus lane': sum(streets.filter(({ t }) => ['bus', 'psv'].some((k) => Number(t[`lanes:${k}`]) > 0 || ['', ':forward', ':backward'].some((d) => t[`${k}:lanes${d}`]?.includes('designated'))) || t.busway === 'lane')),
    'parking tag': sum(streets.filter((o) => Object.keys(o.t).some((k) => k.startsWith('parking:')))), 'sidewalk tag': sum(streets.filter((o) => Object.keys(o.t).some((k) => k.startsWith('sidewalk')))),
    'sidewalks drawn apart': sum(ways.filter((o) => o.t.footway === 'sidewalk')), 'paved in stone': sum(streets.filter((o) => ['sett', 'cobblestone', 'unhewn_cobblestone'].includes(o.t.surface))),
    'any access tag': sum(streets.filter(({ t }) => t.access || t.motor_vehicle || t.vehicle || t['motor_vehicle:conditional'])), 'in a tunnel': sum(streets.filter((o) => o.t.tunnel === 'yes')), 'through a building': sum(streets.filter((o) => o.t.tunnel === 'building_passage')), 'on a bridge': sum(streets.filter((o) => o.t.bridge && o.t.bridge !== 'no')),
    'turn bans': all.filter((o) => o.type === 'relation' && o.tags.type.startsWith('restriction')).length,
    'joined up': { parts: parts.size, 'km in the largest': round(Math.max(...parts.values()) / 1000), 'km in all': round([...parts.values()].reduce((a, b) => a + b) / 1000) },
    bikeways: {
      'cycleways apart from streets': sum(ways.filter((o) => o.t.highway === 'cycleway')), 'of them shared with people on foot': sum(ways.filter((o) => o.t.highway === 'cycleway' && ['yes', 'designated'].includes(o.t.foot))),
      'lanes on streets': sum(streets.filter((o) => side(o.t).includes('lane'))), 'tracks on streets': sum(streets.filter((o) => side(o.t).includes('track'))), 'lane or track on streets': sum(streets.filter((o) => side(o.t).some(real))),
      'shoulder only': sum(streets.filter((o) => side(o.t).includes('shoulder') && !side(o.t).some(real))),
      'one-way street, bikeway on the left only, with the traffic': sum(roads.filter(({ t }) => real(t['cycleway:left']) && !real(t['cycleway:right']) && !['no', '-1'].includes(t['cycleway:left:oneway']) && t['oneway:bicycle'] !== 'no')),
      'one-way street, a bikeway on one side for both ways': sum(roads.filter(({ t }) => real(t['cycleway:left']) !== real(t['cycleway:right']) && (t['oneway:bicycle'] === 'no' || t['cycleway:left:oneway'] === 'no' || t['cycleway:right:oneway'] === 'no'))),
      'one-way street, bicycles allowed against the traffic with no lane or track': sum(roads.filter((o) => o.t['oneway:bicycle'] === 'no' && !side(o.t).some(real))),
      'width, buffer or what separates it is mapped': sum(streets.filter((o) => Object.keys(o.t).some((k) => /^cycleway.*:(width|buffer|separation|traffic_mode)/.test(k)))),
    },
    'pedestrian streets': { ...sum(walking), 'silent about bicycles': sum(silent(walking)) }, 'footways and paths silent about bicycles': sum(silent(ways.filter((o) => ['footway', 'path'].includes(o.t.highway)))),
    'underpasses on foot': sum(ways.filter(({ t }) => ['footway', 'path', 'steps', 'pedestrian'].includes(t.highway) && t.tunnel === 'yes')),
    steps: { ...sum(steps), 'say which way is up': steps.filter((o) => ['up', 'down'].includes(o.t.incline)).length, 'say how many steps': steps.filter((o) => o.t.step_count).length, 'note a ramp, or that there is none': steps.filter((o) => Object.keys(o.t).some((k) => /^ramp/.test(k))).length },
    junctions: { 'three or more street arms': junctions.length, 'a signal within 30 m': junctions.length - left.length, 'a stop or give-way sign within 30 m, no signal': left.filter(bySign).length, 'nothing mapped': left.filter((p) => !bySign(p)).length },
    'signals, stop signs, give-way signs': [signals.length, stops.length, yields.length],
    crossings: { all: crossings.length, 'with lights': lights.length, 'without lights': crossings.filter((o) => !lights.includes(o) && (['uncontrolled', 'unmarked', 'marked', 'zebra'].includes(o.tags.crossing) || o.tags['crossing:signals'] === 'no')).length, 'not said': crossings.filter((o) => !lights.includes(o) && !o.tags.crossing && !o.tags['crossing:signals']).length },
    'streets marked as priority roads': streets.filter((o) => o.t.priority_road).length, 'gates and bollards': { all: gates.length, 'on a street': gates.filter((o) => onStreet.has(o.id)).length },
    'street names': { all: names.length, 'hold ə, ı or İ': names.filter(([n]) => /[əıİ]/i.test(n)).length, 'also in English': names.filter(([, t]) => t['name:en']).length, 'also in Russian': names.filter(([, t]) => t['name:ru']).length, 'with an old name': names.filter(([, t]) => Object.keys(t).some((k) => k.startsWith('old_name'))).length, 'end in küçəsi': ending('küçəsi'), 'end in prospekti': ending('prospekti'), 'in Cyrillic': names.filter(([n]) => /[а-я]/i.test(n)).length },
    'streets without a name': sum(streets.filter((o) => !o.t.name)),
  }
}
async function buildingsAndTrees(P) {
  const all = await mapOf(P), inside = within(P), buildings = all.filter((o) => o.tags?.building && o.tags.building !== 'no'), high = (o) => o.tags.height, floors = (o) => o.tags['building:levels'], trees = all.filter((o) => o.type === 'node' && o.tags?.natural === 'tree' && inside(o))
  return {
    buildings: buildings.length, 'with height': buildings.filter(high).length, 'with floors': buildings.filter(floors).length, 'with either': buildings.filter((o) => high(o) || floors(o)).length, 'with neither': buildings.filter((o) => !high(o) && !floors(o)).length,
    'Flame Towers, height (m)': Object.fromEntries(buildings.filter((o) => /^Tower [123]$/.test(o.tags.name ?? '')).map((o) => [o.tags.name, Number(o.tags.height)]).sort()),
    'single trees': trees.length, 'trees with a height': trees.filter((o) => o.tags.height).length, 'trees with a kind': trees.filter((o) => o.tags.species || o.tags.genus || o.tags['species:en'] || o.tags['genus:en']).length, 'rows of trees': all.filter((o) => o.type === 'way' && o.tags?.natural === 'tree_row').length,
    'pieces of coastline': all.filter((o) => o.tags?.natural === 'coastline').length, 'points with a height': all.filter((o) => o.type === 'node' && o.tags?.ele && inside(o)).length, 'funicular ways': all.filter((o) => o.tags?.railway === 'funicular').length,
  }
}
/** The kept streets and cycleways, a point every 10 m, with how far along its way each lies. */
const alongStreets = async (P) => {
  const cut = piecesOf(P), { toLonLat } = measure(P)
  return (await mapOf(P)).filter((o) => o.type === 'way' && o.tags?.highway && ['street', 'path'].includes(kindOf(o.tags))).sort((a, b) => a.id - b.id).map((o) => {
    const points = []
    let next = 0, gone = 0
    for (const { a, b, m } of cut(o)) { for (; next <= gone + m; next += 10) { const t = (next - gone) / m; points.push(toLonLat(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) } gone += m }
    return points
  })
}
/** Heights from orbit, as published: what each says of the sea and of the streets. Fitting them to the streets is docs/frq/frq-11-hills-from-rough-heights.md. */
const DEMS = { Copernicus: 'COP30/COP30_hh/Copernicus_DSM_10_N40_00_E049_00_DEM.tif', SRTM: 'SRTM_GL1/SRTM_GL1_srtm/N40E049.tif', AW3D30: 'AW3D30/AW3D30_global/ALPSMLC30_N040E049_DSM.tif' }
const heights = (P) => async () => {
  const lines = await alongStreets(P)
  const grades = await Promise.all(Object.entries(DEMS).map(async ([name, path]) => {
    const image = await (await fromUrl(`https://opentopography.s3.sdsc.edu/raster/${path}`)).getImage(), [w, , , n] = image.getBoundingBox(), [dx, , ] = image.getResolution(), size = Math.abs(dx)
    const x0 = Math.floor((P.west - w) / size) - 2, y0 = Math.floor((n - P.north) / size) - 2, x1 = Math.ceil((P.east - w) / size) + 2, y1 = Math.ceil((n - P.south) / size) + 2, z = await image.readRasters({ interleave: true, window: [x0, y0, x1, y1] })
    const at = ([lon, lat]) => { const x = (lon - w) / size - 0.5 - x0, y = (n - lat) / size - 0.5 - y0, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, c = (p, q) => z[q * (x1 - x0) + p]; return (c(i, j) * (1 - u) + c(i + 1, j) * u) * (1 - v) + (c(i, j + 1) * (1 - u) + c(i + 1, j + 1) * u) * v }
    const found = lines.map((l) => l.map(at)), flat = found.flat(), sea = at([49.858, 40.36])
    if (flat.some((v) => !Number.isFinite(v) || v < -200)) throw new Error(`${name} has gaps`)
    const slope = found.flatMap((l) => l.slice(3).map((v, i) => (v - l[i]) / 30))
    return { name, sea: round(sea), below: round(flat.filter((v) => v < 0).length * 100 / flat.length, 0), low: round(flat.reduce((a, b) => Math.min(a, b))), high: round(flat.reduce((a, b) => Math.max(a, b))), steep: round(slope.filter((g) => Math.abs(g) > 0.08).length * 100 / slope.length), slope }
  }))
  const agree = (a, b) => round(a.slope.filter((g, i) => Math.abs(g - b.slope[i]) <= 0.01).length * 100 / a.slope.length)
  return { ...Object.fromEntries(grades.map(({ name, sea, below, low, high, steep }) => [name, { 'the sea reads (m)': sea, 'street points below 0 m (%)': below, 'lowest and highest street point (m)': [low, high], 'grade over 30 m steeper than 8% (%)': steep }])), 'two sources agree on the grade within 1 point (% of points)': Object.fromEntries([[0, 1], [0, 2], [1, 2]].map(([i, j]) => [`${grades[i].name} and ${grades[j].name}`, agree(grades[i], grades[j])])) }
}
/** Meta and WRI's canopy height map, a model's guess from satellite photos: a cell of about 0.9 m on the ground here, in whole metres. */
const canopy = (P) => async () => {
  const image = await (await fromUrl('https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/123000112.tif', { blockSize: 2 ** 20 })).getImage(), [w, , , n] = image.getBoundingBox(), size = image.getResolution()[0], R = 6378137, rad = Math.PI / 180
  const px = (lon) => (lon * rad * R - w) / size, py = (lat) => (n - R * Math.log(Math.tan(Math.PI / 4 + lat * rad / 2))) / size, x0 = Math.floor(px(P.west)), x1 = Math.ceil(px(P.east)), y0 = Math.floor(py(P.north)), y1 = Math.ceil(py(P.south)), W = x1 - x0, H = y1 - y0
  const z = new Uint8Array(W * H), cell = size * Math.cos((P.south + P.north) / 2 * rad), r = Math.ceil(3 / cell), disc = [] // Web Mercator stretches lengths by 1/cos(latitude)
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if ((i || j) && Math.hypot(i, j) * cell <= 3) disc.push([i, j])
  // The file keeps each row apart, so it is read a megabyte at a time (blockSize) and some rows at a time: else thousands of small questions at once.
  for (let y = 0; y < H; y += 256) z.set(await image.readRasters({ interleave: true, window: [x0, y0 + y, x1, Math.min(y1, y0 + y + 256)] }), y * W)
  const get = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? 0 : z[j * W + i])
  let tall = 0, tops = 0
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = get(i, j); if (v < 3) continue; tall++; if (disc.every(([a, b]) => { const u = get(i + a, j + b); return u < v || (u === v && (b > 0 || (b === 0 && a > 0))) })) tops++ }
  const covered = (lon, lat) => { const i = Math.floor(px(lon)) - x0, j = Math.floor(py(lat)) - y0; return get(i, j) >= 3 || disc.some(([a, b]) => get(i + a, j + b) >= 3) }
  const trees = (await mapOf(P)).filter((o) => o.type === 'node' && o.tags?.natural === 'tree' && within(P)(o))
  let seed = 7, hit = 0
  const dice = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  for (let i = 0; i < 20_000; i++) if (covered(P.west + dice() * (P.east - P.west), P.south + dice() * (P.north - P.south))) hit++
  return { 'canopy 3 m or taller (ha)': round(tall * cell * cell / 1e4), 'share of the area (%)': round(tall * 100 / z.length), 'crown tops': tops, 'mapped trees with canopy within 3 m': trees.filter((o) => covered(o.lon, o.lat)).length, 'of mapped trees': trees.length, 'random points with canopy within 3 m (%)': round(hit / 200, 0) }
}
const rest = (seconds) => new Promise((ok) => setTimeout(ok, seconds * 1000))
/** For a source too slow to ask every time: keeps the answer saved for the same area. */
const slow = (P, name, run) => async () => {
  const before = existsSync(saved(P)) ? JSON.parse(readFileSync(saved(P), 'utf8')) : null, kept = before?.results[name]
  if (kept && !process.argv.includes('--fresh') && ['south', 'west', 'north', 'east'].every((k) => before.area[k] === P[k])) return kept
  console.error(`${name}: counting now, which takes minutes.`)
  return { counted: new Date().toISOString().slice(0, 10), ...await run() }
}
/** Dated street photos anyone may open without a key. Mapillary needs one and is not asked. */
const commons = (P) => async () => {
  // Commons lets a stranger ask about ten times a minute, and asks for half a minute's rest when that is passed.
  const once = async (params) => { await rest(6.5); const r = await fetchOnce(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', ...params })}`); if (r.error) throw new Error(r.error.info); return r.query }
  const ask = async (params) => { for (let i = 0; i < 4; i++) try { return await once(params) } catch { await rest(30) } return once(params) }
  const ids = new Set(), cols = 4, rows = 3, dx = (P.east - P.west) / cols, dy = (P.north - P.south) / rows
  const list = async ([s, w, n, e]) => {
    const { geosearch } = await ask({ list: 'geosearch', gsbbox: `${n}|${w}|${s}|${e}`, gslimit: '500', gsnamespace: '6' })
    if (geosearch.length < 500) return geosearch.forEach((p) => ids.add(p.pageid))
    const y = (s + n) / 2, x = (w + e) / 2 // the most the service lists for one box: a full box is asked again in four parts
    for (const part of [[s, w, y, x], [s, x, y, e], [y, w, n, x], [y, x, n, e]]) await list(part)
  }
  for (let k = 0; k < cols * rows; k++) { const s = P.south + Math.floor(k / cols) * dy, w = P.west + (k % cols) * dx; await list([s, w, s + dy, w + dx]) }
  const all = [...ids].sort((a, b) => a - b), years = []
  for (let i = 0; i < all.length; i += 50) years.push(...Object.values((await ask({ pageids: all.slice(i, i + 50).join('|'), prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'DateTimeOriginal' })).pages).map((p) => /\b(1[89]\d\d|20\d\d)\b/.exec(p.imageinfo?.[0].extmetadata?.DateTimeOriginal?.value ?? '')?.[1] ?? 'no date'))
  return { photos: years.length, 'by year taken': tally(years) }
}
const panoramax = (P) => async () => {
  const { features } = await fetchOk(`https://api.panoramax.xyz/api/search?bbox=${P.west},${P.south},${P.east},${P.north}&limit=1000`)
  if (features.length === 1000) throw new Error('more photos than one page holds')
  return { photos: features.length, 'by year taken': tally(features.map((f) => f.properties.datetime?.slice(0, 4) ?? 'no date')) }
}
/** A circle, 500 m at most, answers with one photo of each drive that passes through it. So the drives are found first, then each is read whole. */
const kartaview = (P) => async () => {
  const { toLocal, toLonLat } = measure(P), [w, s] = toLocal(P.west, P.south), [e, n] = toLocal(P.east, P.north), nx = Math.ceil((e - w) / 700), ny = Math.ceil((n - s) / 700)
  const ask = async (params) => {
    const found = []
    for (let page = 1, more = true; more; page++) {
      const { result, status } = await fetchOk(`https://api.kartaview.org/2.0/photo/?${new URLSearchParams({ ...params, itemsPerPage: '100', page })}`)
      if (status.apiCode !== 600 || !result?.data) throw new Error(status.apiMessage)
      found.push(...result.data); more = result.hasMoreData
    }
    return found
  }
  const spots = Array.from({ length: nx * ny }, (_, k) => toLonLat(w + (k % nx + 0.5) * (e - w) / nx, s + (Math.floor(k / nx) + 0.5) * (n - s) / ny))
  const drives = [...new Set((await inTurn(spots, ([lng, lat]) => ask({ lat, lng, radius: '500' }))).flat().map((p) => p.sequenceId))].sort()
  const photos = (await inTurn(drives, (sequenceId) => ask({ sequenceId }))).flat().filter((p) => within(P)({ lon: Number(p.lng), lat: Number(p.lat) }))
  return { photos: photos.length, drives: new Set(photos.map((p) => p.sequenceId)).size, 'by year taken': tally(photos.map((p) => p.shotDate?.slice(0, 4) ?? 'no date')) }
}
const passes = async (P, name) => (await fetchOk(`https://cmr.earthdata.nasa.gov/search/granules.json?${new URLSearchParams({ ...name, bounding_box: `${P.west},${P.south},${P.east},${P.north}`, page_size: '2000' })}`)).feed.entry
/** Laser points from orbit, one for every 100 m of a beam. NASA's catalogue lists the passes and OpenAltimetry reads out their points, both without an account. It takes up to a minute for a pass. */
const icesat = (P) => async () => {
  const list = (await passes(P, { short_name: 'ATL08' })).map((g) => g.title).sort()
  const counts = await inTurn(list, async (title) => {
    const [, date, track] = /^ATL08_(\d{8})\d{6}_(\d{4})/.exec(title), beams = ['gt1l', 'gt1r', 'gt2l', 'gt2r', 'gt3l', 'gt3r'].map((b) => `&beamName=${b}`).join('')
    // Asked for a box about 40 km wide: an answer with no beam at all then says nothing about the area: cloud, or a pass the service does not hold. It is not counted as zero.
    const { series } = await fetchOk(`https://openaltimetry.earthdatacloud.nasa.gov/data/api/icesat2/atl08?date=${date.replace(/(....)(..)(..)/, '$1-$2-$3')}&trackId=${Number(track)}&minx=${P.west - 0.22}&maxx=${P.east + 0.22}&miny=${P.south}&maxy=${P.north}${beams}&client=portal&outputFormat=json`, { timeout: 120_000 })
    return [title, series.length ? series.flatMap((b) => b.lat_lon_elev_canopy).filter(([lat, lon]) => within(P)({ lon, lat })).length : 'nothing served']
  })
  const read = counts.filter(([, n]) => n !== 'nothing served')
  return { 'passes listed': list.length, 'passes that could be read': read.length, 'passes with points in the area': read.filter(([, n]) => n).length, points: read.reduce((n, [, k]) => n + k, 0), 'points by pass': Object.fromEntries(counts) }
}
/** GEDI's files ask for an account, so its points are not counted: only how often it passed over. */
const gedi = (P) => async () => { const list = await passes(P, { short_name: 'GEDI02_A', version: '003' }); return { 'files whose outline touches the area': list.length, first: list.map((g) => g.time_start.slice(0, 10)).sort()[0], last: list.map((g) => g.time_start.slice(0, 10)).sort().at(-1), points: 'not counted: the files need an account' } }
const BAKU_SOURCES = {
  'OpenStreetMap streets, by length inside the area (Overpass)': () => streetMap(BAKU),
  'OpenStreetMap buildings, trees and water (Overpass)': () => buildingsAndTrees(BAKU),
  'Heights from orbit along the streets, as published (OpenTopography)': heights(BAKU),
  'Canopy height map, version 1 (Meta and WRI)': canopy(BAKU),
  'Photos on Wikimedia Commons': slow(BAKU, 'Photos on Wikimedia Commons', commons(BAKU)),
  'Photos on Panoramax': panoramax(BAKU),
  'Photos on KartaView': kartaview(BAKU),
  'ICESat-2 land points (ATL08)': slow(BAKU, 'ICESat-2 land points (ATL08)', icesat(BAKU)),
  'GEDI ground footprints (GEDI02_A)': gedi(BAKU),
}
const SOURCES = { [PILOT.id]: SF_SOURCES, [SASKATOON.id]: SASKATOON_SOURCES, [N.id]: NEW_YORK_SOURCES, [BAKU.id]: BAKU_SOURCES }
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
  } else if (process.argv.includes('--write')) await writeFile(saved(P, P.parts[i]), JSON.stringify(report, null, 2) + '\n')
}
