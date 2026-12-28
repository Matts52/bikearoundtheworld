// Takes a city's map again, into a folder of its own, and says what changed against the pinned files. Builds nothing, and never writes to the pinned folder.
// Usage: npm run data:changes [-- --force]. Baku only: the other cities take their facts from records of their own. The server is asked once a day at most: a second run reads the first one's file.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { closedOn } from './baku.ts'
import type { Osm } from './frame.ts'
import { BAKU_ALSO, mark, streetsQuery } from './map-query.ts'
import { BAKU, type Box, chosen } from './pilot-area.ts'

type Tags = Record<string, string>
const STREET = /^((trunk|primary|secondary|tertiary)(_link)?|residential|unclassified|living_street)$/
/** Tags that change where one may ride, how it is scored or what it is called. Anything else is counted and not listed. */
const TELLS = /^(highway|name|oneway|oneway:.*|maxspeed|lanes|lanes:.*|cycleway|cycleway:.*|bicycle|bicycle_road|foot|segregated|access|vehicle|motor_vehicle|motorcar|junction|bridge|tunnel|layer|crossing|crossing:signals|kerb|direction|traffic_signals:direction|restriction|except)$/
/** Metres of a way inside the box: a way is given whole, however far it runs beyond. Flat, on the scale of the box's middle. */
export function inside(o: Osm, { south, west, north, east }: Box): number {
  const g = o.geometry ?? [], ky = 111_195, kx = ky * Math.cos((((south + north) / 2) * Math.PI) / 180); let sum = 0
  for (let i = 1; i < g.length; i++) {
    const a = g[i - 1], b = g[i]; if (!a || !b) continue
    let from = 0, to = 1
    for (const [at, by, low, high] of [[a.lon, b.lon - a.lon, west, east], [a.lat, b.lat - a.lat, south, north]]) {
      if (by === 0) { if (at < low || at > high) to = -1; continue }
      const [p, q] = [(low - at) / by, (high - at) / by]; from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q))
    }
    if (to > from) sum += (to - from) * Math.hypot((b.lon - a.lon) * kx, (b.lat - a.lat) * ky)
  }
  return sum
}
/** What kinds of bikeway a way carries, in the map's own words. */
function bikeways(t: Tags): string[] {
  if (t.highway === 'cycleway') return [t.cycleway === 'crossing' ? 'a cycleway over a crossing' : 'a cycleway of its own']
  if (['path', 'footway', 'pedestrian'].includes(t.highway)) return ['yes', 'designated'].includes(t.bicycle) ? ['a way on foot where the map lets bicycles ride'] : []
  if (!STREET.test(t.highway ?? '')) return []
  const kinds = new Set(['cycleway', 'cycleway:left', 'cycleway:right', 'cycleway:both'].map((k) => t[k]).filter((v) => v && !['no', 'none', 'separate', 'crossing'].includes(v)))
  return [...kinds].map((v) => `on a street: ${v}`)
}
const noCars = (t: Tags) => t.highway === 'pedestrian' || (STREET.test(t.highway ?? '') && [t.access, t.vehicle, t.motor_vehicle, t.motorcar].includes('no'))
const SIGNS: [string, (t: Tags) => boolean][] = [
  ['traffic signals', (t) => t.highway === 'traffic_signals'], ['crossings', (t) => t.highway === 'crossing'], ['crossings with signals', (t) => t.highway === 'crossing' && (t.crossing === 'traffic_signals' || t['crossing:signals'] === 'yes')],
  ['stop signs', (t) => t.highway === 'stop'], ['give-way signs', (t) => t.highway === 'give_way'], ['turn bans', (t) => /^restriction/.test(t.type ?? '')],
]
export interface Changes { /** What is measured or counted, before and after. */ table: { what: string; unit: 'km' | ''; was: number; now: number }[]; /** One line for each thing that changed. */ lines: string[]; /** Changed only in what a rider would not notice. */ other: number }
const key = (o: Osm) => `${o.type} ${o.id}`
/** An answer may hold a thing twice, the second time as a bare line for what it is part of: the one with tags counts. */
function byKey(all: Osm[]) { const m = new Map<string, Osm>(); for (const o of all) if (o.tags || !m.has(key(o))) m.set(key(o), o); return m }
/** What changed between two downloads of one box. */
export function changes(was: Osm[], now: Osm[], box: Box): Changes {
  const before = byKey(was), after = byKey(now), table: Changes['table'] = [], lines: string[] = []
  const total = (list: Osm[], f: (o: Osm) => string[]) => { const m = new Map<string, number>(); for (const o of list) for (const k of f(o)) m.set(k, (m.get(k) ?? 0) + (o.type === 'way' ? inside(o, box) / 1000 : 1)); return m }
  const both = (unit: 'km' | '', f: (o: Osm) => string[]) => { const [a, b] = [total(was, f), total(now, f)]; for (const what of [...new Set([...a.keys(), ...b.keys()])].sort()) table.push({ what, unit, was: a.get(what) ?? 0, now: b.get(what) ?? 0 }) }
  const way = (f: (t: Tags) => string[]) => (o: Osm) => (o.type === 'way' && o.tags ? f(o.tags) : [])
  both('km', way((t) => bikeways(t).map((k) => `Bikeway, ${k}`)))
  both('km', way((t) => (noCars(t) ? ['Street closed to cars'] : [])))
  both('km', way((t) => (STREET.test(t.highway ?? '') ? ['Street', ...(t.maxspeed ? ['Street with a speed limit'] : []), ...(t.lanes ? ['Street with a lane count'] : []), ...(t.name ? ['Street with a name'] : [])] : [])))
  both('', (o) => (o.type !== 'way' && o.tags ? SIGNS.filter(([, is]) => is(o.tags!)).map(([k]) => `Number of ${k}`) : []))
  // A street cut in two on the map shows as a new way and a shorter one. The lengths above do not change with it.
  const matters = (o?: Osm) => !!o?.tags && (o.type === 'way' ? STREET.test(o.tags.highway ?? '') || bikeways(o.tags).length > 0 || noCars(o.tags) : SIGNS.some(([, is]) => is(o.tags!)))
  const call = (o: Osm) => `${key(o)}${o.tags?.name ? ` ${o.tags.name}` : ''} (${o.tags?.highway ?? o.tags?.restriction ?? o.tags?.type}${o.type === 'way' ? `, ${Math.round(inside(o, box))} m` : ''})`
  let other = 0
  for (const k of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const a = before.get(k), b = after.get(k), t = a?.tags ?? {}, u = b?.tags ?? {}
    if (!matters(a) && !matters(b)) { if (JSON.stringify(a) !== JSON.stringify(b)) other++; continue }
    if (!a) { lines.push(`new: ${call(b!)}`); continue }
    if (!b) { lines.push(`gone: ${call(a)}`); continue }
    const told = [...new Set([...Object.keys(t), ...Object.keys(u)])].sort().filter((x) => t[x] !== u[x] && TELLS.test(x)).map((x) => `${x} ${t[x] ?? 'not said'} -> ${u[x] ?? 'not said'}`), moved = a.type === 'way' ? Math.round(inside(b, box) - inside(a, box)) : 0
    if (Math.abs(moved) >= 5) told.push(`${Math.abs(moved)} m ${moved > 0 ? 'longer' : 'shorter'}`)
    if (told.length) lines.push(`changed: ${call(b)}: ${told.join(', ')}`)
    else if (JSON.stringify(a) !== JSON.stringify(b)) other++
  }
  return { table, lines, other }
}

if (import.meta.main) {
  const day = new Date().toISOString().slice(0, 10), why = closedOn(day)
  chosen([BAKU]) // says so, and stops, for any other city
  const RAW = new URL('../data/raw/', import.meta.url), pinned = new URL(`${BAKU.raw}/`, RAW), own = new URL(`${BAKU.raw}-again-${day}/`, RAW), file = new URL('osm.json', own), query = streetsQuery(BAKU, BAKU_ALSO)
  const first = JSON.parse(readFileSync(new URL('manifest.json', pinned), 'utf8'))['osm.json']
  if (!first.url.endsWith(`#${mark(query)}`)) { console.error('The pinned map was asked for with another question. Run npm run data:get first: comparing the two would show the question, not the map.'); process.exit(1) }
  if (!existsSync(file)) {
    if (why && !process.argv.includes('--force')) { console.error(`${why} To take it all the same: npm run data:changes -- --force`); process.exit(1) }
    // Once, and no second try: this can wait for another day.
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(180_000), headers: { 'user-agent': 'city-pack-builder' } })
    if (!r.ok) { console.error(`The map server answered HTTP ${r.status}. Try again later.`); process.exit(1) }
    const data = Buffer.from(await r.arrayBuffer()), json = JSON.parse(data.toString())
    if (json.remark || !json.elements?.length) { console.error(`The map server gave no whole answer: ${json.remark ?? 'empty'}`); process.exit(1) }
    mkdirSync(own, { recursive: true }); writeFileSync(file, data)
    writeFileSync(new URL('manifest.json', own), JSON.stringify({ 'osm.json': { url: `https://overpass-api.de/api/interpreter#${mark(query)}`, taken: day, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') } }, null, 2))
  }
  const read = (at: URL) => { const b = readFileSync(new URL('osm.json', at)), j = JSON.parse(b.toString()); return { map: j.elements as Osm[], as: j.osm3s?.timestamp_osm_base ?? 'not said', sha256: createHash('sha256').update(b).digest('hex').slice(0, 16) } }
  const a = read(pinned), b = read(own), { table, lines, other } = changes(a.map, b.map, BAKU), show = (v: number, unit: string) => (unit ? v.toFixed(2) : String(v)), same = table.filter((r) => show(r.was, r.unit) === show(r.now, r.unit)).length
  console.log(`# What changed on the map of Baku\n\nPinned: the map as of ${a.as}, sha256 ${a.sha256}. Again: as of ${b.as}, sha256 ${b.sha256}, in data/raw/${BAKU.raw}-again-${day}. Lengths are inside the city's box.\n\n| | Pinned | Again | Change |\n|---|--:|--:|--:|`)
  for (const r of table) { const [p, q] = [show(r.was, r.unit), show(r.now, r.unit)], d = Number(q) - Number(p); console.log(`| ${r.what}${r.unit ? `, ${r.unit}` : ''} | ${p} | ${q} | ${d ? `${d > 0 ? '+' : ''}${r.unit ? d.toFixed(2) : d}` : ''} |`) }
  console.log(`\n${same} of ${table.length} rows are the same. ${lines.length} streets, bikeways, signals and signs changed; ${other} other things did.${lines.length ? '\n' : ''}`); for (const l of lines) console.log(`- ${l}`)
  console.log('\nNot compared: places, parks, the shore and the heights, which are other files. Nothing was built, and the pinned files are as they were.')
}
