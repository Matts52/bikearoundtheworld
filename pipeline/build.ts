// Builds the San Francisco city pack from the pinned files in data/raw/sf. The same files always give the same bytes.
// Usage: npm run data:build
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fromArrayBuffer } from 'geotiff'
import { readCanopy } from './canopy.ts'
import { ORIGIN, PILOT, pieceAt, SURVEY } from './pilot-area.ts'
import { areaKind, findTrees, type ParkRecord, plant, readParks, treeShapes } from './parks.ts'
import { PLANTING } from './planting.ts'
import { giveDoors, openStreets, readPlaces } from './places.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { angleDiff, area, dist, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { type Bikeway, packHeights, PACK_VERSION, type PackBike, type PackCity, type PackEdge, type PackInfo, type PackStreets, type PackTile, tileOf } from '../src/world/pack.ts'
import { shopSigns } from '../src/world/fronts.ts'
import { LaneGraph } from '../src/world/graph.ts'
import { Ground } from '../src/world/ground.ts'
import { standing as room } from '../src/world/standing.ts'

const RAW = new URL('../data/raw/sf/', import.meta.url), OUT = new URL('../data/packs/sf-wiggle/', import.meta.url)
if (!existsSync(new URL('manifest.json', RAW))) { console.error('No downloaded data. Run: npm run data:get'); process.exit(1) }
const raw = (name: string) => readFileSync(new URL(name, RAW))
const manifest = JSON.parse(raw('manifest.json').toString())
for (const [name, m] of Object.entries<any>(manifest))
  if (createHash('sha256').update(raw(name)).digest('hex') !== m.sha256) { console.error(`${name} does not match the manifest. Run: npm run data:get -- --force`); process.exit(1) }

interface Feature { properties: Record<string, string | null>; geometry: { type: string; coordinates: any } }
const features = (name: string): Feature[] => JSON.parse(raw(`${name}.geojson`).toString()).features.filter((f: Feature) => f.geometry || f.properties.latitude)
const cm = (v: number) => Math.round(v * 100) / 100
const origin = ORIGIN
const { toLocal, toLonLat } = projection(origin)
const pt = ([lon, lat]: number[]): Vec => { const [x, y] = toLocal(lon, lat); return [cm(x), cm(y)] }
const [w, s] = pt([PILOT.west, PILOT.south]), [e, n] = pt([PILOT.east, PILOT.north])
const bounds: [number, number, number, number] = [w, s, e, n]
const inArea = (p: Vec, pad = 25) => p[0] > w - pad && p[0] < e + pad && p[1] > s - pad && p[1] < n + pad
const report: Record<string, number | string | Record<string, number>> = {}
const lines = (f: Feature): Line[] => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).filter((c: any) => c.length > 1).map((c: number[][]) => new Line(c.map(pt)))
const count = <T>(items: T[], key: (t: T) => string) => { const c: Record<string, number> = {}; for (const i of items) c[key(i)] = (c[key(i)] ?? 0) + 1; return c }

// ---------- Ground
async function open(name: string) {
  const b = raw(name), image = await (await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)).getImage()
  const [W, S, E, N] = image.getBoundingBox(), pw = image.getWidth(), ph = image.getHeight()
  const px = (await image.readRasters({ interleave: true })) as unknown as Float32Array
  const read = (lon: number, lat: number) => {
    const u = Math.min(pw - 1.001, Math.max(0, ((lon - W) / (E - W)) * pw - 0.5)), v = Math.min(ph - 1.001, Math.max(0, ((N - lat) / (N - S)) * ph - 0.5))
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * pw + i
    const at = (q: number) => (px[q] > -100 && px[q] < 5000 ? px[q] : 0) // No-data over the bay is sea level.
    return (at(k) * (1 - fu) + at(k + 1) * fu) * (1 - fv) + (at(k + pw) * (1 - fu) + at(k + pw + 1) * fu) * fv
  }
  return read
}
type Height = (x: number, y: number) => number
function grid(at: Height, x: number, y: number, stepX: number, stepY: number, nx: number, ny: number, blur: number): Float64Array {
  let z = new Float64Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = at(x + i * stepX, y + j * stepY)
  // A light blur takes out kerb and car noise; it moves the grade of a block very little (tests/city.test.ts checks this).
  const kernel = [1, 4, 6, 4, 1].map((k) => k / 16)
  for (let pass = 0; pass < blur; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const out = new Float64Array(z.length)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let sum = 0
      for (let k = -2; k <= 2; k++) sum += kernel[k + 2] * z[Math.min(ny - 1, Math.max(0, j + dy * k)) * nx + Math.min(nx - 1, Math.max(0, i + dx * k))]
      out[j * nx + i] = sum
    }
    z = out
  }
  return z
}
const centimetres = (z: Float64Array) => Int16Array.from(z, (v) => Math.round(v * 100))
const step = 2, ground = { x: Math.floor(w - 200), y: Math.floor(s - 200), step, nx: 0, ny: 0 }
ground.nx = Math.ceil((e + 200 - ground.x) / step) + 1; ground.ny = Math.ceil((n + 200 - ground.y) / step) + 1
const pieces = await Promise.all(SURVEY.map((t) => open(t.name))), surface = (x: number, y: number) => { const [lon, lat] = toLonLat(x, y); return pieces[pieceAt(lon, lat)](lon, lat) }
const land = grid(surface, ground.x, ground.y, step, step, ground.nx, ground.ny, 2)
const far = { x: Math.floor(w - 4500), y: Math.floor(s - 4500), stepX: 60, stepY: 60, nx: Math.ceil((e - w + 9000) / 60), ny: Math.ceil((n - s + 9000) / 60) }
const zFar = centimetres(grid(((read) => (x: number, y: number) => read(...toLonLat(x, y)))(await open('ground-far.tif')), far.x, far.y, far.stepX, far.stepY, far.nx, far.ny, 0))

// ---------- Buildings (city, 2010)
const buildings = features('buildings').flatMap((f) => f.geometry.coordinates.map((poly: number[][][]) => {
  const rings = poly.map((r) => simplify(r.slice(0, -1).map(pt), 0.2)).filter((r) => r.length >= 3)
  return { ring: rings[0], holes: rings.slice(1).filter((r) => Math.abs(area(r)) > 4), h: cm(Number(f.properties.hgt_median_m)) }
})).filter((b) => b.ring && Math.abs(area(b.ring)) > 6 && b.h >= 2)
const wallGrid = new Grid<(typeof buildings)[number]>(25)
for (const b of buildings) { const xs = b.ring.map((p: Vec) => p[0]), ys = b.ring.map((p: Vec) => p[1]); wallGrid.add(b, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }

// ---------- Streets (OpenStreetMap only)
interface Osm { type: string; id: number; tags?: Record<string, string>; nodes?: number[]; geometry?: { lat: number; lon: number }[]; lat?: number; lon?: number; members?: { role: string; geometry?: { lat: number; lon: number }[] }[] }
const osm: Osm[] = JSON.parse(raw('osm.json').toString()).elements
const STREET = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'])
const kindOf = (t: Record<string, string>): PackEdge['kind'] | null => {
  const h = t.highway
  if (h === 'motorway' || h === 'motorway_link') return 'freeway'
  if (t.area === 'yes' || t.access === 'private' || t.access === 'no') return null
  if (h === 'busway') return 'busway'
  if ((STREET.has(h) || (h === 'service' && t.name && !t.service && t.bicycle !== 'no')) && t.motor_vehicle === 'no' && ![t.bus, t.psv, t.taxi].includes('yes')) return 'path' // closed to cars
  if (STREET.has(h)) return 'street'
  if (h === 'service') return t.service === 'alley' || (t.name && !t.service) ? 'street' : null
  if (h === 'cycleway') return 'path'
  if (['path', 'pedestrian', 'footway'].includes(h) && ['yes', 'designated'].includes(t.bicycle)) return 'path'
  return null
}
const ways = osm.filter((o) => o.type === 'way' && o.tags?.highway && o.geometry).map((o) => ({ ...o, tags: o.tags!, kind: kindOf(o.tags!) })).filter((o) => o.kind).sort((a, b) => a.id - b.id)
const uses = new Map<number, number>()
for (const way of ways) way.nodes!.forEach((id, i) => uses.set(id, (uses.get(id) ?? 0) + (i === 0 || i === way.nodes!.length - 1 ? 2 : 1)))
const nodes: Vec[] = [], nodeId = new Map<number, number>()
const node = (id: number, p: Vec) => { if (!nodeId.has(id)) { nodeId.set(id, nodes.length); nodes.push(p) } return nodeId.get(id)! }
const num = (v?: string) => { const x = parseInt(v ?? '', 10); return Number.isFinite(x) ? x : null }
const parking = (t: Record<string, string>, side: 'left' | 'right') => {
  const v = t[`parking:${side}`] ?? t['parking:both'] ?? t[`parking:lane:${side}`] ?? t['parking:lane:both']
  return v === undefined ? null : !['no', 'no_parking', 'no_stopping', 'separate', 'fire_lane'].includes(v)
}
const LOOSE = new Set(['dirt', 'earth', 'ground', 'gravel', 'fine_gravel', 'pebblestone', 'compacted', 'unpaved', 'sand', 'mud', 'grass', 'woodchips'])
let busSideless = 0
const edges: PackEdge[] = []
for (const way of ways) {
  const t = way.tags, pts = way.geometry!.map((g) => pt([g.lon, g.lat])), oneway = ['yes', '1', 'true', '-1'].includes(t.oneway) || t.junction === 'roundabout'
  let turned = false
  if (t.oneway === '-1') { pts.reverse(); way.nodes!.reverse() }
  // `lanes=4` with no markings on a small street counts the parked cars. Such a count says nothing about travel lanes.
  const lanes = t.lane_markings === 'no' && ['residential', 'unclassified', 'living_street'].includes(t.highway) ? null : num(t.lanes), link = way.kind !== 'street'
  const transit = (side: 'forward' | 'backward' | '') => { const at = side && `:${side}`; return num(t[`lanes:psv${at}`]) ?? num(t[`lanes:bus${at}`]) ?? ((t[`bus:lanes${at}`] ?? t[`psv:lanes${at}`] ?? '').split('|').filter((v) => v === 'designated').length || (oneway && t.busway === 'lane' && side !== 'backward' ? 1 : 0)) }
  // On a two-way street a bare `busway=lane` does not say which way the buses go: the lane is left out, and the lane count is marked as not known.
  if (!oneway && t.busway === 'lane' && !transit('forward') && !transit('backward')) busSideless++
  let fwd: number, back: number, mid = num(t['lanes:both_ways']) ?? 0, busF = 0, busB = transit('backward')
  if (oneway) { fwd = Math.max(1, (lanes ?? 1 + busB) - busB); back = 0; mid = 0; busF = transit('forward') || transit(''); fwd = Math.max(1, fwd - busF) } else {
    const f = num(t['lanes:forward']), b = num(t['lanes:backward'])
    const total = lanes ?? (f ?? 1) + (b ?? 1) + mid
    if (f !== null || b !== null) { fwd = f ?? Math.max(1, total - b! - mid); back = b ?? Math.max(1, total - f! - mid) }
    else { if (total % 2 && total > 1 && !mid) mid = 1; fwd = back = Math.max(1, (total - mid) / 2) }
    busF = Math.min(fwd, transit('forward')); busB = Math.min(back, busB); fwd -= busF; back -= busB
    if (!fwd && !back) { fwd = busF; back = busB; busF = busB = 0 }
    if (!fwd) { pts.reverse(); way.nodes!.reverse(); [fwd, back, busF, busB] = [back, fwd, busB, busF]; turned = true }
  }
  const base = {
    way: way.id, name: t.name ?? '', kind: way.kind!, cls: t.highway, fwd, back, mid, busF, busB, lanesKnown: (lanes !== null && !(!oneway && t.busway === 'lane' && !busF && !busB) && (oneway || lanes > 1)) || link, oneway: oneway || back === 0, // one way for everyone but the bus is one way
    bikeBack: oneway && (t['oneway:bicycle'] === 'no' || /^opposite/.test(t.cycleway ?? t['cycleway:left'] ?? '')),
    bikeOk: way.kind !== 'freeway' && t.bicycle !== 'no' && (way.kind !== 'busway' || ['yes', 'designated'].includes(t.bicycle)),
    bikeLeft: oneway && ['track', 'lane', 'separate'].includes(t['cycleway:left']) && !['track', 'lane', 'separate'].includes(t['cycleway:right']) && t['oneway:bicycle'] !== 'no',
    parkL: parking(t, turned ? 'right' : 'left'), parkR: parking(t, turned ? 'left' : 'right'), bridge: t.bridge !== undefined && t.bridge !== 'no', ...(LOOSE.has(t.surface) ? { loose: true as const } : {}),
  }
  // Is the lane beside the bikeway a turn lane? Bus and bike lanes at that edge are skipped.
  const across = (side: 'forward' | 'backward' | '', left: boolean) => {
    const list = (t[`turn:lanes${side && `:${side}`}`] ?? '').split('|'), bikes = (t[`bicycle:lanes${side && `:${side}`}`] ?? '').split('|')
    if (list.length < 2) return false
    const lane = (left ? list : list.reverse())[left ? 0 : bikes[bikes.length - 1] === 'designated' ? 1 : 0] ?? ''
    return lane !== '' && lane.split(';').every((v) => (left ? /left|reverse/ : /right/).test(v))
  }
  let crossF = across(oneway && !t['turn:lanes:forward'] ? '' : 'forward', base.bikeLeft), crossB = !oneway && across('backward', false)
  if (turned) [crossF, crossB] = [crossB, crossF]
  let run: number[] = []
  const flush = () => {
    if (run.length > 1) {
      const line = run.map((i) => pts[i]), a = way.nodes![run[0]], b = way.nodes![run[run.length - 1]]
      if (new Line(line).length > 0.5) edges.push({ a: node(a, line[0]), b: node(b, line[line.length - 1]), ...base, pts: line, roomL: 30, roomR: 30, crossF, crossB })
    }
    run = []
  }
  pts.forEach((p, i) => {
    if (!inArea(p)) return flush()
    run.push(i)
    if (run.length > 1 && uses.get(way.nodes![i])! > 1) { flush(); run = [i] }
  })
  flush()
}
// Turns the signs forbid. Kept by the headings at the junction, because the street pieces are about to be joined.
const turnsOff = { used: 0, 'bikes exempt': 0, 'part of the day': 0, 'over more than one street, not used': 0, 'outside the area': 0 }
const signs: { node: number; from: { h: number; name: string }; to: { h: number; name: string } | null; only: boolean; cars: boolean; bikes: boolean }[] = []
const out = (edge: PackEdge, n: number) => { const line = new Line(edge.pts), q = line.place(edge.a === n ? Math.min(6, line.length / 2) : Math.max(line.length - 6, line.length / 2)).p; return Math.atan2(q[1] - nodes[n][1], q[0] - nodes[n][0]) }
for (const o of osm) {
  const t = o.tags ?? {}
  if (o.type !== 'relation' || !t.type?.startsWith('restriction')) continue
  const always = t.restriction ?? t['restriction:bicycle'], rule = always ?? t['restriction:conditional']?.split('@')[0].trim() ?? ''
  if (!/^(no_(left|right)_turn|no_straight_on|only_)/.test(rule) || rule.endsWith('on_red')) continue
  const by = (role: string) => (o.members as any[]).filter((m) => m.role === role), via = by('via'), node = via.length === 1 && via[0].type === 'node' ? nodeId.get(via[0].ref) : undefined
  if (via[0]?.type === 'way') { turnsOff['over more than one street, not used']++; continue }
  const end = (role: string) => { const edge = node === undefined ? undefined : edges.find((x) => x.way === by(role)[0]?.ref && (x.a === node || x.b === node)); return edge ? { h: out(edge, node!), name: edge.name } : null }
  const from = end('from'), to = end('to')
  if (!from || !to) { turnsOff['outside the area']++; continue }
  const bikes = !/bicycle/.test(t.except ?? '')
  signs.push({ node: node!, from, to, only: rule.startsWith('only_'), cars: true, bikes }); turnsOff.used++
  if (!bikes) turnsOff['bikes exempt']++
  if (!always) turnsOff['part of the day']++
}
/** Names the city and the map write differently for the same road. */
const ALIAS: [RegExp, string][] = [[/\bmartin l(uther)? king( jr| junior)?\b/, 'martin luther king'], [/\b(upper|lower) great (highway|hwy)\b/, 'great highway'], [/\b(stow|blue heron) lake\b.*/, 'blue heron lake'], [/.*\btea garden\b.*/, 'tea garden'], [/\bnancy pelosi\b.*|\bmiddle ?(dr(ive)? )?(east|west)\b.*/, 'middle'], [/\b(chain of lakes)\b.*/, '$1']]
const plain = (name: string) => ALIAS.reduce((s, [a, b]) => s.replace(a, b), name.toLowerCase()).replace(/\b(street|highway|hwy|st|avenue|ave|av|boulevard|blvd|road|rd|terrace|ter|lane|ln|alley|al|place|pl|terr|way|wy|drive|dr|court|ct|park)\b\.?/g, '').replace(/\b0+(\d)/g, '$1').replace(/[^a-z0-9]/g, '')
// The map draws some kerbside bikeways a second time, as a path beside the street. The city's record is the source for bikeways, so drop the copy.
let copies = 0, copiesKept = 0
{
  const kerbside = features('bikeways').filter((f) => f.properties.facility_t === 'CLASS IV').flatMap((f) => lines(f).map((line) => ({ line, name: plain(f.properties.streetname ?? '') }))), g = new Grid<(typeof kerbside)[number]>(30)
  for (const k of kerbside) { const { line } = k; const xs = line.pts.map((p) => p[0]), ys = line.pts.map((p) => p[1]); g.add(k, Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16) }
  const twice = new Set<PackEdge>(), streetGrid = new Grid<{ o: PackEdge; l: Line }>(40)
  for (const o of edges) if (o.kind === 'street') { const xs = o.pts.map((p) => p[0]), ys = o.pts.map((p) => p[1]); streetGrid.add({ o, l: new Line(o.pts) }, Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16) }
  for (let i = edges.length - 1; i >= 0; i--) {
    if (edges[i].kind !== 'path' || edges[i].cls !== 'cycleway') continue
    const line = new Line(edges[i].pts), N = 9
    let near = 0
    const recorded = new Set<string>()
    for (let k = 0; k < N; k++) { const q = line.place((line.length * (k + 0.5)) / N); if ([...g.near(q.p[0], q.p[1], q.p[0], q.p[1])].filter(({ line: l, name }) => { const h = l.nearest(q.p), hit = h.d < 14 && h.s > 0.5 && h.s < l.length - 0.5 && Math.abs(Math.cos(h.heading - q.heading)) > 0.92; if (hit) recorded.add(name); return hit }).length) near++ }
    // Only a true copy: the street beside it must be the one the record names, and carry riders the same way. A path against a one-way street is a bikeway of its own.
    const mid = line.place(line.length / 2), carries = (way: number) => [...streetGrid.near(mid.p[0], mid.p[1], mid.p[0], mid.p[1])].some(({ o, l }) => { if (!recorded.has(plain(o.name))) return false; const h = l.nearest(mid.p), cos = Math.cos(h.heading - mid.heading) * way; return h.d < 16 && Math.abs(cos) > 0.9 && (cos > 0 || !o.oneway) })
    if (near / N > 0.7 && carries(1) && (edges[i].oneway || carries(-1))) twice.add(edges[i])
  }
  // Half a path is worse than two: a path goes only if every piece of it is a copy.
  for (const e of [...twice]) if (edges.some((o) => o.way === e.way && !twice.has(o) && o.kind === 'path')) { twice.delete(e); copiesKept++ }
  // A copy stays where it is the only way on: a path that goes on across a junction must still be joined to the street network.
  const meet = nodes.map(() => [] as PackEdge[]), on = (id: number, e: PackEdge) => meet[id].filter((o) => o !== e)
  for (const e of edges) { meet[e.a].push(e); meet[e.b].push(e) }
  for (let again = true; again;) {
    again = false
    for (const e of twice) if ([e.a, e.b].some((id) => { const rest = on(id, e).filter((o) => !twice.has(o)); return rest.some((o) => o.kind === 'path') && !rest.some((o) => o.kind === 'street') })) { twice.delete(e); copiesKept++; again = true }
  }
  copies = twice.size; edges.splice(0, edges.length, ...edges.filter((e) => !twice.has(e)))
}
// The map cuts a street wherever a tag changes. Join the pieces again when nothing we use differs, or when one is too short to drive on.
let joined = 0
{
  const at = nodes.map(() => new Set<PackEdge>())
  for (const edge of edges) { at[edge.a].add(edge); at[edge.b].add(edge) }
  const turned = (o: PackEdge): PackEdge => ({ ...o, a: o.b, b: o.a, pts: o.pts.slice().reverse(), fwd: o.back, back: o.fwd, busF: o.busB, busB: o.busF, crossF: o.crossB, crossB: o.crossF, parkL: o.parkR, parkR: o.parkL })
  const size = (o: PackEdge) => new Line(o.pts).length
  const gone = new Set<PackEdge>()
  for (let again = true; again;) {
    again = false
    for (let n = 0; n < nodes.length; n++) {
      if (at[n].size !== 2) continue
      let [p, q] = [...at[n]]
      if (p.a === p.b || q.a === q.b || p.kind !== q.kind || p.kind === 'freeway' || p.name !== q.name || p.oneway !== q.oneway || p.bridge !== q.bridge || p.loose !== q.loose || p.bikeOk !== q.bikeOk) continue
      const [p0, q0] = [p, q]
      if (p.oneway) { if (p.b !== n) [p, q] = [q, p]; if (p.b !== n || q.a !== n) continue } else { if (p.b !== n) p = turned(p); if (q.a !== n) q = turned(q) }
      if (p.a === q.b) continue // would close a loop
      const same = (['fwd', 'back', 'mid', 'busF', 'busB', 'bikeBack', 'bikeLeft', 'parkL', 'parkR', 'cls', 'crossF', 'crossB'] as const).every((k) => p[k] === q[k]), lp = size(p), lq = size(q)
      if (!same && Math.min(lp, lq) > 22) continue
      const m: PackEdge = { ...(lp >= lq ? p : q), a: p.a, b: q.b, pts: [...p.pts, ...q.pts.slice(1)], lanesKnown: p.lanesKnown && q.lanesKnown, crossF: q.crossF, crossB: p.crossB }
      for (const o of [p0, q0]) { gone.add(o); at[o.a].delete(o); at[o.b].delete(o) }
      at[m.a].add(m); at[m.b].add(m); edges.push(m); joined++; again = true
    }
  }
  const kept = edges.filter((o) => !gone.has(o))
  edges.splice(0, edges.length, ...kept)
}
// Free room each side of a street, up to the nearest building. The 15th percentile, so one porch does not narrow a block.
const toWall = (p: Vec, h: number) => {
  const dx = Math.cos(h), dy = Math.sin(h)
  let best = 30
  for (const b of wallGrid.near(Math.min(p[0], p[0] + dx * 30), Math.min(p[1], p[1] + dy * 30), Math.max(p[0], p[0] + dx * 30), Math.max(p[1], p[1] + dy * 30)))
    for (let i = 0; i < b.ring.length; i++) {
      const a = b.ring[i], c = b.ring[(i + 1) % b.ring.length], ex = c[0] - a[0], ey = c[1] - a[1], det = ex * dy - ey * dx
      if (Math.abs(det) < 1e-9) continue
      const t = (ex * (a[1] - p[1]) - ey * (a[0] - p[0])) / det, u = (dx * (a[1] - p[1]) - dy * (a[0] - p[0])) / det
      if (t > 0 && t < best && u >= 0 && u <= 1) best = t
    }
  return best
}
for (const edge of edges) {
  if (edge.kind !== 'street') continue
  const line = new Line(edge.pts), L: number[] = [], R: number[] = []
  for (let d = Math.min(8, line.length / 2); d < line.length; d += 4) { const q = line.place(d); L.push(toWall(q.p, q.heading + Math.PI / 2)); R.push(toWall(q.p, q.heading - Math.PI / 2)) }
  const low = (v: number[]) => cm(v.sort((a, b) => a - b)[Math.floor(v.length * 0.15)] ?? 30)
  edge.roomL = low(L); edge.roomR = low(R)
}
const ringOf = (g: { lat: number; lon: number }[]) => simplify(g.map((q) => pt([q.lon, q.lat])), 0.3)
const areas: PackStreets['areas'] = []
const parkRecords: ParkRecord[] = JSON.parse(raw('parks.json').toString()).elements
for (const o of [...osm, ...parkRecords.filter((r) => r.tags?.natural === 'bare_rock' || r.tags?.natural === 'shrubbery') as Osm[]]) {
  const t = o.tags
  if (!t) continue
  // A garden on top of a building is not at street level.
  const kind = t['building:part'] || t.location === 'roof' ? null : areaKind(t)
  if (!kind) continue
  const outers = o.type === 'way' && o.geometry ? [o.geometry] : (o.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry!)
  if (o.type === 'relation') { // Join the pieces of a park outline end to end.
    const rings: { lat: number; lon: number }[][] = [], open = outers.map((g) => g.slice()), same = (a: any, b: any) => a.lat === b.lat && a.lon === b.lon
    while (open.length) {
      const ring = open.shift()!
      for (let again = true; again && !same(ring[0], ring[ring.length - 1]);) {
        again = false
        for (let i = 0; i < open.length; i++) {
          const g = open[i], end = ring[ring.length - 1]
          if (same(g[0], end)) ring.push(...g.slice(1)); else if (same(g[g.length - 1], end)) ring.push(...g.slice().reverse().slice(1)); else continue
          open.splice(i, 1); again = true; break
        }
      }
      rings.push(ring)
    }
    outers.splice(0, outers.length, ...rings)
  }
  for (const g of outers) { const ring = ringOf(g); if (ring.length >= 4 && Math.abs(area(ring)) > 30) areas.push({ kind, name: t.name ?? '', ring, ...(kind === 'pitch' && t.sport ? { sport: t.sport } : {}), ...(t.surface ? { surface: t.surface } : {}) }) }
  // An island in a lake is land again. Only whole rings: an island in pieces is left out.
  if (kind === 'water') for (const m of o.members ?? []) if (m.role === 'inner' && m.geometry) { const ring = ringOf(m.geometry); if (ring.length >= 4 && Math.abs(area(ring)) > 200) areas.push({ kind: 'wood', name: '', ring }) }
}
areas.sort((a, b) => Math.abs(area(b.ring)) - Math.abs(area(a.ring)))
// Walks, and roads inside parks that the map gives no lanes for. A way that leaves the area is cut at its edge.
const inGreen = (p: Vec) => areas.some((a) => !['grass', 'pitch', 'water', 'beach'].includes(a.kind) && inside(p, a.ring))
/** The parts of a line where something holds, cut where it stops holding and not at the last point before: points can lie hundreds of metres apart. */
const within = (pts: Vec[], ok: (p: Vec) => boolean) => {
  const runs: Vec[][] = [[]]
  pts.forEach((p, i) => {
    if (i && ok(pts[i - 1]) !== ok(p)) { let a = pts[i - 1], b = p; const was = ok(a); for (let k = 0; k < 16; k++) { const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (ok(m) === was) a = m; else b = m } const e = was ? a : b; if (!was) runs.push([]); runs[runs.length - 1].push([cm(e[0]), cm(e[1])]) }
    if (ok(p)) runs[runs.length - 1].push(p)
  })
  return runs.filter((r) => r.length > 1)
}
const mapped = osm.filter((o) => o.type === 'way' && o.geometry && o.tags?.highway && !(Number(o.tags.layer) < 0) && !['yes', 'building_passage'].includes(o.tags.tunnel ?? '')), FOOT = ['footway', 'path', 'pedestrian', 'bridleway']
const footing = (t: Record<string, string>) => (t.highway === 'steps' ? 'steps' : t.highway === 'service' ? 'road' : !t.surface ? 'unknown' : t.surface === 'asphalt' ? 'asphalt' : /^(dirt|ground|earth|gravel|fine_gravel|compacted|woodchips|sand|unpaved)$/.test(t.surface) ? 'dirt' : 'paved')
const sidewalk = (t: Record<string, string>) => ['sidewalk', 'crossing', 'traffic_island'].includes(t.footway ?? '')
const walks = mapped.filter(({ tags: t }) => t!.highway === 'steps' || (FOOT.includes(t!.highway) && !sidewalk(t!) && t!.indoor !== 'yes') || t!.highway === 'service')
  .flatMap((o) => within(ringOf(o.geometry!), inArea).map((pts): PackStreets['walks'][number] => ({ pts, kind: footing(o.tags!) }))).filter((w) => w.kind !== 'road' || w.pts.some(inGreen))
/** Every way on the map, sidewalks and those the game leaves out as well: nothing in a park may stand on one. */
const anyWay = mapped.filter(({ tags: t }) => !['motorway', 'motorway_link', 'corridor', 'proposed', 'construction', 'elevator'].includes(t!.highway) && t!.indoor !== 'yes' && t!.area !== 'yes').flatMap((o) => within(ringOf(o.geometry!), inArea))
const tracks = osm.filter((o) => o.type === 'way' && o.geometry && o.tags?.railway && o.tags.tunnel !== 'yes' && !(Number(o.tags.layer) < 0)).map((o) => o.geometry!.map((g) => pt([g.lon, g.lat])).filter((p) => inArea(p, 100))).filter((g) => g.length > 1)
const streets: PackStreets = { nodes, edges, tracks, areas, walks, places: [] }

// ---------- City records joined to streets by name, position and direction
/** For one edge: the records whose line runs along it, by the share of the edge they cover. */
function joiner(rows: { f: Feature; name: string }[]) {
  const g = new Grid<{ row: number; line: Line }>(30)
  rows.forEach(({ f }, row) => { for (const line of lines(f)) { const xs = line.pts.map((p) => p[0]), ys = line.pts.map((p) => p[1]); g.add({ row, line }, Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16) } })
  return (edge: PackEdge) => {
    const line = new Line(edge.pts), cover = new Map<number, number>(), want = plain(edge.name), N = 7
    for (let k = 0; k < N; k++) {
      const q = line.place((line.length * (k + 0.5)) / N)
      for (const { row, line: l } of g.near(q.p[0], q.p[1], q.p[0], q.p[1])) {
        if (want !== plain(rows[row].name)) continue
        const hit = l.nearest(q.p), turn = Math.abs(angleDiff(hit.heading, q.heading))
        if (hit.d < 16 && Math.min(turn, Math.PI - turn) < 0.45 && hit.s > -1) cover.set(row, (cover.get(row) ?? 0) + (hit.d < 15.9 && ((hit.s > 0.5 && hit.s < l.length - 0.5) || hit.d < 3) ? 1 / N : 0))
      }
    }
    return [...cover].filter(([, c]) => c > 0.4).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([row]) => rows[row].f)
  }
}
const COMPASS: Record<string, number> = { E: 0, N: Math.PI / 2, W: Math.PI, S: -Math.PI / 2 }
const RANK: Bikeway[] = ['none', 'shared', 'lane', 'buffered', 'separated', 'path']
const day = (p: Record<string, string | null>) => (p.data_as_of ?? '').slice(0, 10)
const toBike = (p: Record<string, string | null>): PackBike => ({
  type: p.facility_t === 'CLASS I' ? 'path' : p.facility_t === 'CLASS IV' ? 'separated' : p.facility_t === 'CLASS III' ? 'shared' : p.buffered === 'YES' ? 'buffered' : 'lane',
  parkingBarrier: /PARKING/.test(p.barrier ?? ''), barrier: (p.barrier ?? '').toLowerCase(), year: Math.max(Number(p.update_yr) || 0, Number(p.install_yr) || 0), disputed: false, date: day(p),
})
const data: PackCity = { bike: {}, speed: {}, signals: [], stops: [], crosswalks: [], bans: [], treeShapes: {}, dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '2010' } }
/** The date most rows carry. The newest would make old records look fresh. */
const asOf = (fs: Feature[]) => { const c = count(fs, (f) => day(f.properties)); return Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b))[0] ?? '' }
const bikeRows = features('bikeways'), speedRows = features('speeds')
data.dates.bikeways = asOf(bikeRows); data.dates.speeds = asOf(speedRows)
const bikeFor = joiner(bikeRows.map((f) => ({ f, name: f.properties.streetname ?? '' }))), speedFor = joiner(speedRows.map((f) => ({ f, name: `${f.properties.street} ${f.properties.st_type}` })))
const dropped = { 'against a one-way street': 0 }, usedBike = new Set<Feature>(), offRoad = new Set<Feature>(), besideOnly = new Set<number>(), disputes: string[] = [], droppedAt: Record<string, number> = {}
edges.forEach((edge, id) => {
  if (edge.kind !== 'street' || !edge.name) return
  const line = new Line(edge.pts), first = line.pts[0], last = line.pts[line.pts.length - 1], heading = Math.atan2(last[1] - first[1], last[0] - first[0])
  const sides: { f: PackBike[]; b: PackBike[] } = { f: [], b: [] }
  for (const row of bikeFor(edge)) {
    usedBike.add(row)
    // Class I is a path away from the road by definition. The map draws the path itself, so the road beside it gets nothing from this record.
    if (row.properties.facility_t === 'CLASS I') { offRoad.add(row); besideOnly.add(id); continue }
    const d = COMPASS[(row.properties.dir ?? '').toUpperCase()], bike = toBike(row.properties)
    // Records near a right angle to their own compass letter cannot be given a direction, so they count for both.
    const along = d === undefined ? 0 : Math.cos(angleDiff(heading, d))
    if (d === undefined || Math.abs(along) < 0.2) { sides.f.push(bike); sides.b.push(bike) } else sides[along > 0 ? 'f' : 'b'].push(bike)
  }
  if (edge.oneway && !edge.bikeBack && sides.b.length) { dropped['against a one-way street']++; droppedAt[edge.name] = (droppedAt[edge.name] ?? 0) + 1; sides.b = [] }
  // Records that disagree: take the newest; if equally new, the less protected, and say so.
  const pick = (all: PackBike[]): PackBike | null => {
    if (!all.length) return null
    const newest = Math.max(...all.map((b) => b.year)), now = all.filter((b) => b.year === newest).sort((a, b) => RANK.indexOf(a.type) - RANK.indexOf(b.type))
    const disputed = new Set(all.map((b) => b.type)).size > 1
    if (disputed) disputes.push(`${edge.name}: ${[...new Set(all.map((b) => `${b.type} ${b.year}`))].join(' / ')}`)
    return { ...now[0], disputed }
  }
  const f = pick(sides.f), b = pick(sides.b)
  if (f || b) data.bike[id] = { f, b }
  const v = speedFor(edge).map((r) => ({ mph: Number(r.properties.speedlimit), date: day(r.properties) })).filter((x) => x.mph !== 99).sort((a, b) => b.mph - a.mph)
  if (v.length) data.speed[id] = v[0].mph > 0 ? { mph: v[0].mph, assumedDefault: false, date: v[0].date } : { mph: 25, assumedDefault: true, date: v[0].date }
})
// A record that runs along a street but was not matched to it by name: then nobody may say that the street has no bikeway.
{
  const lost = bikeRows.filter((f) => !usedBike.has(f)).flatMap(lines), g = new Grid<Line>(30)
  for (const l of lost) { const xs = l.pts.map((p) => p[0]), ys = l.pts.map((p) => p[1]); g.add(l, Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12) }
  data.unsure = edges.flatMap((edge, id) => {
    if (edge.kind !== 'street' || data.bike[id]) return []
    const line = new Line(edge.pts), near = [0.25, 0.5, 0.75].filter((k) => { const q = line.place(line.length * k); return [...g.near(q.p[0], q.p[1], q.p[0], q.p[1])].some((l) => { const h = l.nearest(q.p); return h.d < 12 && Math.abs(Math.cos(h.heading - q.heading)) > 0.9 }) })
    return near.length > 1 ? [id] : []
  })
  data.beside = [...besideOnly].filter((id) => !data.bike[id])
}
const signalRows = features('signals').filter((f) => f.properties.type === 'SIGNAL')
data.dates.signals = asOf(signalRows); data.signals = signalRows.map((f) => pt(f.geometry.coordinates))
const stopRows = features('stops'); data.dates.stops = asOf(stopRows)
const FACING: Record<string, number> = { EB: 0, NB: Math.PI / 2, WB: Math.PI, SB: -Math.PI / 2 }
let stopsShared = 0, stopsMoved = 0
const stopKeys = new Set<string>(), stopsLost: string[] = []
{
  // A record names the street, the cross street and the way drivers face. Give it to the approach that fits, whichever corner node the map ends it on.
  const g = new LaneGraph(streets, data), names = g.junctions.map((j) => new Set(j.nodes.flatMap((n) => g.at[n]).map((id) => plain(edges[id].name))))
  const loose: { f: Feature; p: Vec; want: string; cross: string }[] = []
  const place = (p: Vec, want: string, cross: string, h: number | undefined): boolean => {
    let best: string | null = null, score = 0.35
    if (h !== undefined) for (const j of g.junctions) for (const a of j.approaches) {
      const edge = g.edges[a.edge], node = g.end(edge, a.dir), d = dist(nodes[node], p), along = Math.cos(angleDiff(a.heading, h))
      if (d > 55 || along < 0.5 || edge.src.kind === 'freeway' || plain(edge.src.name) !== want || !(g.carMay(edge, a.dir) || g.bikeMay(edge, a.dir))) continue
      const fit = along - d / 60 + (names[j.id].has(cross) ? 0.4 : 0) - (stopKeys.has(`${a.edge}:${node}`) ? 0.15 : 0)
      if (fit > score) { score = fit; best = `${a.edge}:${node}` }
    }
    if (best) stopKeys.add(best)
    return best !== null
  }
  for (const f of stopRows) {
    const p = pt(f.geometry.coordinates), want = plain(f.properties.street ?? ''), cross = plain(f.properties.x_street ?? ''), h = FACING[f.properties.st_facing ?? '']
    if (!place(p, want, cross, h)) loose.push({ f, p, want, cross })
  }
  // Some records face a compass letter the street does not run. When as many are left over as that street has approaches without a sign there, they are the same ones.
  const filed = stopRows.map((f) => ({ p: pt(f.geometry.coordinates), want: plain(f.properties.street ?? ''), cross: plain(f.properties.x_street ?? ''), ew: /^[EW]B$/.test(f.properties.st_facing ?? '') }))
  const turned = (want: string, cross: string, p: Vec) => { const same = filed.filter((o) => o.want === want && o.cross === cross && dist(o.p, p) < 20); return same.some((o) => o.ew) && same.some((o) => !o.ew) }
  for (const { f, p, want, cross } of loose) {
    const free = g.junctions.filter((j) => names[j.id].has(cross)).flatMap((j) => j.approaches).map((a) => ({ edge: a.edge, node: g.end(g.edges[a.edge], a.dir), a })).filter(({ edge, node, a }) => plain(edges[edge].name) === want && edges[edge].kind === 'street' && dist(nodes[node], p) < 55 && g.carMay(g.edges[edge], a.dir) && !stopKeys.has(`${edge}:${node}`))
    const same = loose.filter((o) => o.want === want && o.cross === cross && dist(o.p, p) < 20).length
    if (free.length && free.length <= same) for (const { edge, node } of free) stopKeys.add(`${edge}:${node}`)
    // Some junctions list every sign under one of the two names; the way it faces then tells which street it is on. Only then: signs that all face along one line belong to the street they name.
    else if (!turned(want, cross, p) || !place(p, cross, want, FACING[f.properties.st_facing ?? ''])) stopsLost.push(`${f.properties.street} at ${f.properties.x_street}, ${f.properties.st_facing}`)
  }
  // Where a street runs as two roadways side by side, past a platform or an island, one record speaks for both.
  const signed = g.junctions.flatMap((j) => j.approaches.map((a) => ({ a, j, node: g.end(g.edges[a.edge], a.dir), name: plain(edges[a.edge].name) }))).filter((x) => x.name && edges[x.a.edge].kind === 'street' && (g.carMay(g.edges[x.a.edge], x.a.dir) || g.bikeMay(g.edges[x.a.edge], x.a.dir)))
  for (const x of signed.filter((x) => stopKeys.has(`${x.a.edge}:${x.node}`))) for (const y of signed) {
    if (y.name !== x.name || y.a === x.a || y.j.signal || Math.abs(angleDiff(x.a.heading, y.a.heading)) > (x.j === y.j ? 0.9 : 0.5) || stopKeys.has(`${y.a.edge}:${y.node}`)) continue
    const dx = nodes[y.node][0] - nodes[x.node][0], dy = nodes[y.node][1] - nodes[x.node][1], c = Math.cos(x.a.heading), s = Math.sin(x.a.heading)
    if (x.j === y.j || Math.abs(dx * c + dy * s) < 12 && Math.abs(dy * c - dx * s) < 30) { stopKeys.add(`${y.a.edge}:${y.node}`); stopsShared++ }
  }
  // Traffic stops once, before the first roadway it crosses: not again, or only, on the short piece between two roadways.
  const others = (n: number, own: string) => g.at[n].filter((id) => edges[id].kind === 'street').map((id) => plain(edges[id].name)).filter((s) => s && s !== own)
  for (const x of signed) {
    const e = g.edges[x.a.edge], start = x.a.dir === 1 ? e.a : e.b, key = `${x.a.edge}:${x.node}`
    if (!stopKeys.has(key) || e.line.length > 25) continue
    const same = others(start, x.name).some((s) => others(x.node, x.name).includes(s))
    const before = signed.filter((y) => y.node === start && y.name === x.name && y.a.edge !== x.a.edge && !y.j.signal && Math.abs(angleDiff(x.a.heading, y.a.heading)) < 0.9)
    if (!before.length || (!same && (e.line.length > 13 || !before.some((y) => stopKeys.has(`${y.a.edge}:${y.node}`))))) continue
    stopsMoved++
    // Of two signs for one crossing, keep the one where a street crosses, not a path just before it.
    const meets = (j: (typeof x)['j']) => j.approaches.some((o) => edges[o.edge].kind === 'street' && plain(edges[o.edge].name) && plain(edges[o.edge].name) !== x.name)
    if (!same && meets(x.j) && !before.some((y) => meets(y.j))) { for (const y of before) stopKeys.delete(`${y.a.edge}:${y.node}`); continue }
    stopKeys.delete(key)
    for (const y of before) stopKeys.add(`${y.a.edge}:${y.node}`)
  }
  // A bus lane against the traffic stops where the rest of its street does.
  for (const j of g.junctions) for (const a of j.approaches) { const x = edges[a.edge]; if (x.kind === 'street' && !g.carMay(g.edges[a.edge], a.dir) && (a.dir === 1 ? x.busF : x.busB) && j.approaches.some((o) => o !== a && edges[o.edge].name === x.name && stopKeys.has(`${o.edge}:${g.end(g.edges[o.edge], o.dir)}`))) stopKeys.add(`${a.edge}:${g.end(g.edges[a.edge], a.dir)}`) }
  // A path that enters a junction beside a street obeys the same sign.
  for (const j of g.junctions) for (const a of j.approaches) if (edges[a.edge].kind === 'path' && j.approaches.some((o) => stopKeys.has(`${o.edge}:${g.end(g.edges[o.edge], o.dir)}`) && Math.cos(angleDiff(o.heading, a.heading)) > 0.85)) stopKeys.add(`${a.edge}:${g.end(g.edges[a.edge], a.dir)}`)
  data.stops = [...stopKeys].map((k) => { const [edge, node] = k.split(':').map(Number); return { node, edge } }).sort((a, b) => a.edge - b.edge || a.node - b.node)
  // Turn signs, back from headings to street pieces.
  const fit = (n: number, want: { h: number; name: string }) => g.at[n].filter((id) => edges[id].name === want.name && Math.abs(angleDiff(out(edges[id], n), want.h)) < 0.5).sort((x, y) => Math.abs(angleDiff(out(edges[x], n), want.h)) - Math.abs(angleDiff(out(edges[y], n), want.h)))[0]
  for (const b of signs) {
    const from = fit(b.node, b.from), to = b.to ? fit(b.node, b.to) : undefined
    if (from === undefined || to === undefined) continue
    for (const id of b.only ? g.at[b.node].filter((x) => x !== to && x !== from) : [to]) data.bans.push({ node: b.node, from, to: id, bikes: b.bikes })
  }
}
data.crosswalks = features('crosswalks').filter((f) => f.properties.continental === 'YES').map((f) => pt(f.geometry.coordinates))

// ---------- Give every street a smooth bed. The survey blurs walls and cuts into the road beside them, so take heights along the
// centre line only, smooth them lengthwise, and lay them flat across the street, fading into the land at its edges.
{
  const bed = new LaneGraph(streets, data), sum = new Float64Array(land.length), weight = new Float64Array(land.length), cover = new Float64Array(land.length), FADE = 5
  for (const g of bed.edges) {
    if (g.src.kind === 'freeway' || g.src.bridge) continue
    const L = g.line.length, n = Math.max(2, Math.round(L / 2)), step = L / n, raw = Array.from({ length: n + 1 }, (_, i) => { const q = g.line.place(i * step).p; return surface(q[0], q[1]) })
    const calm = raw.map((_, i) => { const w = raw.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b); return i < 3 || i > n - 3 ? raw[i] : w[w.length >> 1] })
    // Ends keep the height of the ground at the junction, so streets that meet agree.
    const smooth = calm.map((_, i) => { const reach = Math.min(7, i, n - i); let s = 0, t = 0; for (let k = -reach; k <= reach; k++) { const w = Math.exp((-k * k) / 18); s += w * calm[i + k]; t += w } return s / t })
    const half = g.section.left + (g.src.kind === 'path' ? 0.6 : 1), out = half + FADE, xs = g.line.pts.map((p) => p[0]), ys = g.line.pts.map((p) => p[1])
    for (let j = Math.max(0, Math.floor((Math.min(...ys) - out - ground.y) / 2)); j <= Math.min(ground.ny - 1, Math.ceil((Math.max(...ys) + out - ground.y) / 2)); j++) for (let i = Math.max(0, Math.floor((Math.min(...xs) - out - ground.x) / 2)); i <= Math.min(ground.nx - 1, Math.ceil((Math.max(...xs) + out - ground.x) / 2)); i++) {
      const p: Vec = [ground.x + i * 2, ground.y + j * 2], h = g.line.nearest(p)
      if (h.d >= out) continue
      const u = h.s / step, a = Math.min(n - 1, Math.floor(u)), height = smooth[a] + (smooth[a + 1] - smooth[a]) * (u - a), t = h.d <= half ? 1 : 1 - (h.d - half) / FADE, w = (t * t * (3 - 2 * t)) ** 2 / (0.6 + h.d / half), k = j * ground.nx + i
      sum[k] += height * w; weight[k] += w; cover[k] = Math.max(cover[k], t * t * (3 - 2 * t))
    }
  }
  for (let k = 0; k < land.length; k++) if (weight[k] > 0) land[k] += (sum[k] / weight[k] - land[k]) * cover[k]
}
const z = centimetres(land)

// ---------- Remove 2010 buildings that stand on a street today, and place trees at the kerb
const graph = new LaneGraph(streets, data)
let gone = 0
const standing = buildings.filter((b) => {
  const A = Math.abs(area(b.ring))
  let on = 0
  for (const g of graph.near(Math.min(...b.ring.map((p: Vec) => p[0])), Math.min(...b.ring.map((p: Vec) => p[1])), Math.max(...b.ring.map((p: Vec) => p[0])), Math.max(...b.ring.map((p: Vec) => p[1])))) {
    if (g.src.kind === 'freeway' || g.src.bridge) continue
    for (let d = 1; d < g.line.length; d += 2) if (inside(g.line.place(d).p, b.ring)) on += 2
  }
  if (on > 8 || (A < 60 && on > 3)) { gone++; return false }
  return true
}).map((b) => (b.holes?.length ? b : { ring: b.ring, h: b.h }))
const shapeOf = (species: string) => /palm|phoenix|washingtonia|trachycarpus|syagrus|cordyline|dracaena/i.test(species) ? 2 : /prunus|cherry|plum|magnolia|pear|malus|crape|jacaranda/i.test(species) ? 3 : /pine|pinus|cypress|cupress|redwood|sequoia|ginkgo|poplar|populus|eucalyptus|brisbane|cedar|podocarpus/i.test(species) ? 1 : 0
let treesMoved = 0
const trees = features('trees').map((f) => {
  let p = pt([Number(f.properties.longitude), Number(f.properties.latitude)])
  for (const g of graph.near(p[0], p[1], p[0], p[1])) {
    if (g.src.kind !== 'street') continue
    const h = g.line.nearest(p), half = g.section.left + 0.8
    if (h.d < half && h.d > 1.5 && h.s > 0.5 && h.s < g.line.length - 0.5) { const q = g.line.place(h.s, Math.sign(h.side) * half).p; p = [cm(q[0]), cm(q[1])]; treesMoved++ }
  }
  return [p[0], p[1], Math.min(60, Number(f.properties.mapdbh) || 0), shapeOf(f.properties.species ?? '')] as [number, number, number, number]
}).filter((t) => inArea([t[0], t[1]], 0)).sort((a, b) => a[0] - b[0] || a[1] - b[1])

// ---------- Parks: trees from the laser survey, everything else from OpenStreetMap
const stand = room(graph, streets, standing, anyWay), parks = readParks(parkRecords, pt, (p) => inArea(p, 100), areas, stand)
const polesAt = (ok: (t: Record<string, string>) => boolean) => parkRecords.filter((o) => o.type === 'node' && ok(o.tags ?? {})).map((o) => pt([o.lon!, o.lat!]))
const canopy = readCanopy(raw('canopy.bin.gz')), bare = new Ground(z, ground), planted = plant(findTrees(canopy, (x, y) => bare.height(x, y), areas, standing), areas, trees, stand, polesAt((t) => t.man_made === 'mast' || t.man_made === 'flagpole' || t.highway === 'street_lamp'), polesAt((t) => t.natural === 'tree' && t.leaf_type === 'broadleaved'))
const parkTrees = planted.trees; data.treeShapes = treeShapes(parkTrees); data.dates.parkTrees = canopy.observed[1]

// ---------- Places (OpenStreetMap only), each with a spot on a street a rider can reach
const { places, left: placesLeft } = readPlaces(JSON.parse(raw('places.json').toString()).elements, pt, (p) => inArea(p, 0))
giveDoors(places, graph, openStreets(graph, bounds))
streets.places = places.map(({ ring: _, ...p }) => p)

// ---------- Report and write
const road = edges.map((edge, id) => ({ edge, id })).filter(({ edge }) => edge.kind === 'street' && edge.cls !== 'service')
const km = (list: { edge: PackEdge }[]) => Math.round(list.reduce((sum, { edge }) => sum + new Line(edge.pts).length, 0) / 100) / 10
report['street km'] = km(road); report['path km'] = km(edges.filter((x) => x.kind === 'path').map((edge) => ({ edge })))
report['map pieces joined'] = joined
report['edges'] = count(edges, (x) => x.kind)
report['lane count, km'] = { mapped: km(road.filter(({ edge }) => edge.lanesKnown)), inferred: km(road.filter(({ edge }) => !edge.lanesKnown)) }
report['speed limit, km'] = { posted: km(road.filter(({ id }) => data.speed[id] && !data.speed[id].assumedDefault)), 'city default': km(road.filter(({ id }) => data.speed[id]?.assumedDefault)), unknown: km(road.filter(({ id }) => !data.speed[id])) }
report['parking, km'] = { mapped: km(road.filter(({ edge }) => edge.parkL !== null && edge.parkR !== null)), 'assumed present': km(road.filter(({ edge }) => edge.parkL === null || edge.parkR === null)) }
report['lane, parking and kerb widths'] = 'all inferred'
report['streets narrowed to fit between buildings'] = graph.edges.filter((x) => x.section.squeezed && x.src.cls !== 'service').length
report['bikeway records'] = { joined: usedBike.size, 'not joined': bikeRows.length - usedBike.size }
report['bikeway direction-km by type'] = Object.fromEntries(Object.entries(graph.edges.reduce((c, x) => { for (const b of [x.bikeF, x.bikeB]) if (b) c[b.type] = (c[b.type] ?? 0) + x.line.length / 1000; return c }, {} as Record<string, number>)).map(([k, v]) => [k, Math.round(v * 10) / 10]))
report['bikeway records dropped'] = dropped
report['bikeway disputes'] = disputes.length
report['stop signs'] = { records: stopRows.length, approaches: data.stops.length, 'not placed': stopsLost.length }
report['banned turns'] = turnsOff
report['bikeways drawn twice on the map'] = { 'copy dropped': copies, 'kept, as the only way on': copiesKept }
report['city path records beside a road, left to the map'] = offRoad.size
report['streets beside a bikeway record that was not matched, shown as unknown'] = data.unsure!.length
report['stop signs shared with a roadway beside'] = stopsShared; report['stop signs moved to before the first of two roadways'] = stopsMoved
report['unpaved path km'] = km(edges.filter((x) => x.loose).map((edge) => ({ edge })))
report['bus lanes on the map with no side given, not placed'] = busSideless
report['junctions'] = { signal: graph.junctions.filter((j) => j.signal).length, 'with a stop sign': graph.junctions.filter((j) => j.approaches.some((a) => a.control === 'stop')).length, all: graph.junctions.length }
report['signal timings'] = 'assumed'
report['buildings'] = { kept: standing.length, 'removed, on a street today': gone }
report['trees'] = { street: trees.length, 'moved to the kerb': treesMoved }
report['park trees'] = { ...count(parkTrees, (t) => t[4]), ...planted.left }
report['park tree kinds'] = 'assumed from the mix written for each park in pipeline/planting.ts'
const readOf = areas.filter((a) => a.name in PLANTING)
report['park trees where we have read nothing about the park'] = parkTrees.filter((t) => !readOf.some((a) => inside([t[0], t[1]], a.ring))).length
report['heights of fences and walls'] = 'assumed where the map gives none'
report['walks'] = count(walks, (w) => w.kind)
report['things in parks'] = { ...count(parks.things, (t) => t.kind), ...count(parks.barriers, (b) => b.kind), ...parks.left }
const TILE = 256, tiles = new Map<string, PackTile>()
const tileAt = (p: Vec) => { const k = tileOf(p, TILE); let t = tiles.get(k); if (!t) tiles.set(k, (t = { buildings: [], trees: [] })); return t }
standing.forEach((b, id) => tileAt(b.ring[0]).buildings.push({ id, ...b }))
// Shop names hang on a wall, so they go where the building goes.
const { signs: boards, left: signsLeft } = shopSigns(graph, new Ground(z, ground), places, standing.map((b, id) => ({ id, ...b })))
for (const { place, p, heading, z, width, height, wall } of boards) (tileAt(standing[Number(wall.split(':')[0])].ring[0]).signs ??= []).push({ id: place.id, name: place.name, wall, p: [cm(p[0]), cm(p[1])], heading: Math.round(heading * 1e4) / 1e4, z: cm(z), width: cm(width), height: cm(height) })
for (const t of trees) tileAt([t[0], t[1]]).trees.push(t)
for (const t of parkTrees) (tileAt([t[0], t[1]]).parkTrees ??= []).push(t)
for (const t of parks.things) (tileAt(t.p).things ??= []).push(t)
for (const b of parks.barriers) { const l = new Line(b.pts); (tileAt(l.place(l.length / 2).p).barriers ??= []).push(b) }
report['places'] = count(places, (p) => p.kind)
report['places worth finding'] = places.filter((p) => p.find).length
report['places with no street a rider can reach'] = places.filter((p) => !p.door).length
report['place records left out'] = placesLeft
report['place records by year last changed'] = count(places, (p) => p.date.slice(0, 4))
report['shop signs'] = { hung: boards.length, ...signsLeft }
const info: PackInfo = {
  version: PACK_VERSION, id: 'sf-wiggle', name: PILOT.name, origin, bounds, ground, far, tiles: { size: TILE, have: [...tiles.keys()].sort() }, hash: '', report,
  sources: {
    streets: { name: '© OpenStreetMap contributors', licence: 'ODbL 1.0', taken: manifest['osm.json'].taken, url: 'https://www.openstreetmap.org/copyright' },
    city: { name: 'DataSF, City and County of San Francisco', licence: 'PDDL', taken: manifest['bikeways.geojson'].taken, url: 'https://data.sf.gov' },
    ground: { name: 'USGS 3D Elevation Program', licence: 'Public domain', taken: manifest[SURVEY[0].name].taken, url: 'https://www.usgs.gov/3d-elevation-program' },
    parks: { name: '© OpenStreetMap contributors, things in parks', licence: 'ODbL 1.0', taken: manifest['parks.json'].taken, url: 'https://www.openstreetmap.org/copyright' },
    parkTrees: { name: 'USGS 3D Elevation Program, laser survey CA_SanFrancisco_1_B23', licence: 'Public domain', taken: manifest['canopy.bin.gz'].taken, url: 'https://www.usgs.gov/3d-elevation-program' },
  },
}
const files: Record<string, Buffer> = {
  'streets.json': Buffer.from(JSON.stringify(streets)), 'city.json': Buffer.from(JSON.stringify(data)),
  'ground.bin': Buffer.from(packHeights(z, ground.nx).buffer), 'far.bin': Buffer.from(zFar.buffer),
  'LICENCE.txt': Buffer.from('streets.json, city.json, ground.bin and tiles contain information from OpenStreetMap, © OpenStreetMap contributors, and are available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).\ncity.json is DataSF records (Public Domain Dedication and License) joined and fitted to OpenStreetMap streets. tiles holds DataSF buildings and trees, moved or left out to fit those streets, park trees found in a USGS 3D Elevation Program laser survey (public domain), and shop names and things in parks from OpenStreetMap. ground.bin is USGS 3D Elevation Program heights (public domain) shaped along OpenStreetMap streets.\nfar.bin: USGS 3D Elevation Program, public domain.\nMade by pipeline/build.ts in the project this pack comes with.\n'),
}
for (const [k, t] of tiles) files[`tiles/${k}.json`] = Buffer.from(JSON.stringify(t))
const digest = createHash('sha256')
for (const name of Object.keys(files).sort()) digest.update(name).update(files[name])
info.hash = digest.digest('hex').slice(0, 12)
rmSync(OUT, { recursive: true, force: true }); mkdirSync(new URL('tiles/', OUT), { recursive: true })
// Heights are written compressed, because hosts that compress text leave .bin files alone. The hash above is of what is inside.
for (const [name, body] of Object.entries(files)) writeFileSync(new URL(name, OUT), name === 'ground.bin' ? gzipSync(body) : body)
writeFileSync(new URL('pack.json', OUT), JSON.stringify(info, null, 1))
console.log(JSON.stringify(report, null, 2))
if (process.argv.includes('--joins')) {
  console.log('not joined:', bikeRows.filter((f) => !usedBike.has(f)).map((f) => `${f.properties.streetname} ${f.properties.from_st}-${f.properties.to_st} ${f.properties.dir}`))
  console.log('stops not placed:', stopsLost); console.log('disputes:', disputes); console.log('dropped:', droppedAt)
}
console.log(`Pack ${info.id} ${info.hash}: ${Object.entries(files).filter(([k]) => !k.startsWith('tiles/')).map(([k, v]) => `${k} ${(v.length / 1e6).toFixed(1)} MB`).join(', ')}, ${tiles.size} tiles ${(Object.entries(files).reduce((n, [k, v]) => n + (k.startsWith('tiles/') ? v.length : 0), 0) / 1e6).toFixed(1)} MB`)
