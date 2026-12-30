// Builds a city pack from the pinned files in data/raw. The same files always give the same bytes.
// Usage: npm run data:build [-- --city saskatoon]. Without a city, builds them all, side by side.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { baku } from './baku.ts'
import { isOneway } from './bikeways.ts'
import { coverage } from './facts.ts'
import { cm, count, type Frame, inTunnel, type Osm, type Records, type Report } from './frame.ts'
import { type Area, AREAS, BAKU, chosen, DOWNTOWN, NEW_YORK, PILOT, SASKATOON } from './pilot-area.ts'
import { roadside } from './kerb.ts'
import { newYork } from './new-york.ts'
import { areaKind, type ParkRecord, readParks, treeShapes } from './parks.ts'
import { outskirts, toBoxes } from './outskirts.ts'
import { giveDoors, kindOf as kindOfPlace, openStreets, readPlaces } from './places.ts'
import { sanFrancisco } from './san-francisco.ts'
import { saskatoon } from './saskatoon.ts'
import { sightsOf } from './sights.ts'
import { findSpots } from './spots.ts'
import { type Bounds, onMap } from '../src/world/area.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { sectionOf } from '../src/world/section.ts'
import { angleDiff, area, boxOf, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { packGrids, PACK_VERSION, type PackCity, type PackEdge, type PackInfo, type PackStreets, type PackTile, type Tall, tileOf } from '../src/world/pack.ts'
import { roofOf, shopFloor, shopSigns, strollsOf } from '../src/world/fronts.ts'
import { openCity } from '../src/world/city.ts'
import { LaneGraph } from '../src/world/graph.ts'
import { middleTrunks, treeKind, wallsBeside } from '../src/world/street-trees.ts'
import { Ground } from '../src/world/ground.ts'
import { standing as room } from '../src/world/standing.ts'

const CITIES: Record<string, (frame: Frame) => Promise<Records>> = { [PILOT.id]: sanFrancisco, [SASKATOON.id]: saskatoon, [NEW_YORK.id]: newYork, [BAKU.id]: baku }

/** Builds the pack of one area into the folder OUT, from its raw files and its city's reading of them. */
export async function build(AREA: Area, city: (frame: Frame) => Promise<Records>, { raw, taken }: Pick<Frame, 'raw' | 'taken'>, OUT: URL) {
  const origin = AREA.origin ?? { lon: (AREA.west + AREA.east) / 2, lat: (AREA.south + AREA.north) / 2 }
  const { toLocal, toLonLat } = projection(origin)
  const pt = ([lon, lat]: number[]): Vec => { const [x, y] = toLocal(lon, lat); return [cm(x), cm(y)] }
  const [w, s] = pt([AREA.west, AREA.south]), [e, n] = pt([AREA.east, AREA.north])
  const bounds: Bounds = [w, s, e, n], boxes = AREA.boxes.map((b): Bounds => [...pt([b.west, b.south]), ...pt([b.east, b.north])])
  const inArea = (p: Vec, pad = 25) => onMap({ boxes }, p, -pad)
  /** A record in both boxes was fetched twice: the newer one counts. */
  const { parts } = AREA, fetched = (name: string, from = parts): Osm[] => { const all = new Map<string, Osm>(); for (const file of from.map((part) => `${name}${part}.json`)) for (const o of JSON.parse(raw(file).toString()).elements as Osm[]) { const key = `${o.type}${o.id}`; if (o.tags || !all.get(key)?.tags) all.set(key, o) } return [...all.values()] }
  const report: Report = {}
  const osm = fetched('osm')
  const records = await city({ raw, taken, pt, toLonLat, inArea, osm })

  // ---------- Ground
  function grid(at: Records['surface'], x: number, y: number, stepX: number, stepY: number, nx: number, ny: number, blur: number): Float64Array {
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
  const base = records.base ?? 0, centimetres = (z: Float64Array) => Int16Array.from(z, (v) => Math.round((v - base) * 100))
  const step = 2, ground = { x: Math.floor(w - 200), y: Math.floor(s - 200), step, nx: 0, ny: 0 }
  ground.nx = Math.ceil((e + 200 - ground.x) / step) + 1; ground.ny = Math.ceil((n + 200 - ground.y) / step) + 1
  const surface = records.surface, land = grid(surface, ground.x, ground.y, step, step, ground.nx, ground.ny, 2)
  // The blur rounds off the edge of a pier, which is a wall in the water.
  for (const { ring, z } of records.piers ?? []) { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); for (let j = Math.ceil((Math.min(...ys) - ground.y) / step); j <= (Math.max(...ys) - ground.y) / step; j++) for (let i = Math.ceil((Math.min(...xs) - ground.x) / step); i <= (Math.max(...xs) - ground.x) / step; i++) { const k = j * ground.nx + i; if (i >= 0 && j >= 0 && i < ground.nx && j < ground.ny && land[k] < z && inside([ground.x + i * step, ground.y + j * step], ring)) land[k] = z } }
  const far = { x: Math.floor(w - 4500), y: Math.floor(s - 4500), stepX: 60, stepY: 60, nx: Math.ceil((e - w + 9000) / 60), ny: Math.ceil((n - s + 9000) / 60) }
  const zFar = centimetres(grid(records.far, far.x, far.y, far.stepX, far.stepY, far.nx, far.ny, 0))

  // ---------- Buildings
  const buildings = records.buildings
  const wallGrid = new Grid<(typeof buildings)[number]>(25)
  for (const b of buildings) { const xs = b.ring.map((p: Vec) => p[0]), ys = b.ring.map((p: Vec) => p[1]); wallGrid.add(b, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }

  // ---------- Streets (OpenStreetMap only)
  const STREET = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'])
  const busesRun = (t: Record<string, string>) => [t.bus, t.psv, t.taxi].some((v) => v === 'yes' || v === 'designated')
  const MAJOR = new Set(['primary', 'secondary', 'tertiary'])
  /** Closed to private cars. */
  const shut = (t: Record<string, string>) => [t.motor_vehicle, t.motorcar, t.vehicle].some((v) => v === 'no' || v === 'private')
  /** Streets closed to private cars that buses run along. A short piece without the bus tag, in the middle of one, is no path. */
  const busStreets = new Set(osm.filter((o) => o.type === 'way' && o.tags && STREET.has(o.tags.highway) && o.tags.name && shut(o.tags) && busesRun(o.tags)).map((o) => o.tags!.name))
  /** Buses and taxis may, private cars may not. */
  const noCars = (t: Record<string, string>) => shut(t) && (busesRun(t) || (MAJOR.has(t.highway) && busStreets.has(t.name)))
  const kindOf = (t: Record<string, string>): PackEdge['kind'] | null => {
    const h = t.highway
    if (!records.noTunnels && t.tunnel === 'yes' && (STREET.has(h) || h === 'service' || h?.startsWith('motorway') || h === 'busway')) return null // under the ground: named in the report
    if (h === 'motorway' || h === 'motorway_link') return 'freeway'
    if (t.area === 'yes' || t.access === 'private' || t.access === 'no') return null
    if (h === 'busway') return 'busway'
    if ((STREET.has(h) || (h === 'service' && t.name && !t.service && t.bicycle !== 'no')) && [t.motor_vehicle, t.vehicle].includes('no') && !noCars(t)) return 'path' // closed to cars
    if (STREET.has(h)) return 'street'
    if (h === 'service') return t.service === 'alley' || (t.name && !t.service) ? 'street' : null
    if (h === 'cycleway') return 'path'
    if (['path', 'pedestrian', 'footway'].includes(h) && ['yes', 'designated'].includes(t.bicycle)) return 'path'
    return null
  }
  const allWays = osm.filter((o) => o.type === 'way' && o.tags?.highway && o.geometry).map((o) => ({ ...o, tags: o.tags!, kind: kindOf(o.tags!) })).filter((o) => o.kind).sort((a, b) => a.id - b.id)
  // Cut before anything else sees them: a street under the ground has no height here, and meets nothing between its mouths.
  const under = allWays.filter((o) => records.noTunnels && (o.kind !== 'path' || records.noTunnels === 'paths too') && inTunnel(o.tags)), ways = allWays.filter((o) => !under.includes(o))
  const uses = new Map<number, number>()
  for (const way of ways) way.nodes!.forEach((id, i) => uses.set(id, (uses.get(id) ?? 0) + (i === 0 || i === way.nodes!.length - 1 || records.cuts?.has(id) ? 2 : 1)))
  const nodes: Vec[] = [], nodeId = new Map<number, number>()
  const node = (id: number, p: Vec) => { if (!nodeId.has(id)) { nodeId.set(id, nodes.length); nodes.push(p) } return nodeId.get(id)! }
  const num = (v?: string) => { const x = parseInt(v ?? '', 10); return Number.isFinite(x) ? x : null }
  const parking = (t: Record<string, string>, side: 'left' | 'right') => {
    const v = t[`parking:${side}`] ?? t['parking:both'] ?? t[`parking:lane:${side}`] ?? t['parking:lane:both']
    return v === undefined ? null : !['no', 'no_parking', 'no_stopping', 'separate', 'fire_lane'].includes(v)
  }
  const LOOSE = new Set(['dirt', 'earth', 'ground', 'gravel', 'fine_gravel', 'pebblestone', 'compacted', 'unpaved', 'sand', 'mud', 'grass', 'woodchips'])
  const STONE = new Set(['sett', 'cobblestone', 'unhewn_cobblestone'])
  let busSideless = 0
  const edges: PackEdge[] = []
  for (const way of ways) {
    const t = way.tags, pts = way.geometry!.map((g) => pt([g.lon, g.lat])), oneway = isOneway(t) || (way.kind === 'path' && t['oneway:bicycle'] === 'yes'), bikes = records.bikeways?.(t)
    let turned = false
    if (t.oneway === '-1') { pts.reverse(); way.nodes!.reverse() }
    // `lanes=4` with no markings on a small street counts the parked cars. Such a count says nothing about travel lanes.
    const lanes = t.lane_markings === 'no' && ['residential', 'unclassified', 'living_street'].includes(t.highway) ? null : num(t.lanes), link = way.kind !== 'street', drawn = lanes ?? (link ? null : records.lanes?.get(way.id) ?? null)
    const transit = (side: 'forward' | 'backward' | '') => { const at = side && `:${side}`; return num(t[`lanes:psv${at}`]) ?? num(t[`lanes:bus${at}`]) ?? ((t[`bus:lanes${at}`] ?? t[`psv:lanes${at}`] ?? '').split('|').filter((v) => v === 'designated').length || (oneway && t.busway === 'lane' && side !== 'backward' ? 1 : 0)) }
    // On a two-way street a bare `busway=lane` does not say which way the buses go: the lane is left out, and the lane count is marked as not known.
    if (!oneway && t.busway === 'lane' && !transit('forward') && !transit('backward')) busSideless++
    let fwd: number, back: number, mid = num(t['lanes:both_ways']) ?? 0, busF = 0, busB = transit('backward')
    if (oneway) { fwd = Math.max(1, (drawn ?? 1 + busB) - busB); back = 0; mid = 0; busF = transit('forward') || transit(''); fwd = Math.max(1, fwd - busF) } else {
      const f = num(t['lanes:forward']), b = num(t['lanes:backward'])
      const total = drawn ?? (f ?? 1) + (b ?? 1) + mid
      if (f !== null || b !== null) { fwd = f ?? Math.max(1, total - b! - mid); back = b ?? Math.max(1, total - f! - mid) }
      else { if (total % 2 && total > 1 && !mid) mid = 1; fwd = back = Math.max(1, (total - mid) / 2) }
      busF = Math.min(fwd, transit('forward')); busB = Math.min(back, busB); fwd -= busF; back -= busB
      if (!fwd && !back) { fwd = busF; back = busB; busF = busB = 0 }
      if (!fwd) { pts.reverse(); way.nodes!.reverse(); [fwd, back, busF, busB] = [back, fwd, busB, busF]; turned = true }
    }
    // A city whose records do not say which side: both ways of a bikeway are at one kerb if that is the only side of a one-way street that has one, where bikes may go both ways, and not marked as being for one way.
    const kerb = (side: 'left' | 'right') => ['track', 'lane', 'separate'].includes(t[`cycleway:${side}`]), bare = (side: 'left' | 'right') => [undefined, 'no'].includes(t[`cycleway:${side}`]) && [undefined, 'no'].includes(t['cycleway:both'])
    const sameSide = !records.sides && oneway && t.oneway !== '-1' && (t['oneway:bicycle'] === 'no' || t['cycleway:left:oneway'] === 'no' || t['cycleway:right:oneway'] === 'no') ? (['left', 'right'] as const).find((s) => kerb(s) && bare(s === 'left' ? 'right' : 'left') && t[`cycleway:${s}:oneway`] !== '-1' && t[`cycleway:${s}:oneway`] !== 'yes') : undefined
    // Both directions beside one kerb. Left and right are the map's, so they change over when the line is turned.
    const TOLD = ['track', 'lane', 'separate'], sideTag = (s: string) => t[`cycleway:${s}`] ?? t['cycleway:both'], one = (['left', 'right'] as const).find((s) => TOLD.includes(sideTag(s)) && t[`cycleway:${s}:oneway`] === 'no' && !TOLD.includes(sideTag(s === 'left' ? 'right' : 'left')))
    const both = one && (turned || t.oneway === '-1' ? (one === 'left' ? 'right' : 'left') : one), beside = !bikes ? sameSide ?? both : bikes.together ? (bikes.left ? 'left' : 'right') : undefined
    const base = {
      way: way.id, name: t.name ?? '', kind: way.kind!, cls: t.highway, fwd, back, mid, busF, busB, lanesKnown: (lanes !== null && !(!oneway && t.busway === 'lane' && !busF && !busB) && (oneway || lanes > 1)) || link, oneway: oneway || back === 0, // one way for everyone but the bus is one way
      bikeBack: bikes ? bikes.back : oneway && (t['oneway:bicycle'] === 'no' || /^opposite/.test(t.cycleway ?? t['cycleway:left'] ?? '')),
      bikeOk: way.kind !== 'freeway' && t.bicycle !== 'no' && ((way.kind !== 'busway' && t.vehicle !== 'no') || ['yes', 'designated'].includes(t.bicycle)),
      ...(way.kind === 'path' && t.segregated !== 'yes' && (records.shared ? t.segregated === 'no' || ['yes', 'designated'].includes(t.foot) : t.foot !== 'no' && (t.highway !== 'cycleway' || ['yes', 'designated'].includes(t.foot))) ? { shared: true as const } : {}),
      bikeLeft: bikes ? bikes.left : sameSide ? sameSide === 'left' : oneway && ['track', 'lane', 'separate'].includes(t['cycleway:left']) && !['track', 'lane', 'separate'].includes(t['cycleway:right']) && (t['oneway:bicycle'] !== 'no' || one === 'left'),
      ...(beside ? { bikeBoth: beside } : {}), ...(records.sides && ['left', 'right'].some((s) => TOLD.includes(sideTag(s))) ? { told: true } : {}),
      parkL: parking(t, turned ? 'right' : 'left'), parkR: parking(t, turned ? 'left' : 'right'), bridge: t.bridge !== undefined && t.bridge !== 'no', ...(way.kind === 'street' && noCars(t) ? { noCars: true as const, ...(t['rideshare:conditional'] ? { hail: true as const } : {}) } : {}), ...(LOOSE.has(t.surface) ? { loose: true as const } : {}), ...(records.stone && STONE.has(t.surface) ? { stone: true as const } : {}), ...(records.slabs && way.kind === 'street' && t.surface === 'paving_stones' ? { slabs: true as const } : {}), ...(records.crosses && way.kind === 'path' && t.cycleway === 'crossing' ? { crosses: true as const } : {}), ...(records.turned?.has(way.id) ? { turned: records.turned.get(way.id)! } : {}),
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
  // The map draws some kerbside bikeways a second time, as a path beside the street. The city's record is the source for bikeways, so drop the copy.
  let copies = 0, copiesKept = 0
  {
    const { kerbside, plain } = records, g = new Grid<(typeof kerbside)[number]>(30)
    for (const k of kerbside) { const { line } = k; const xs = line.pts.map((p) => p[0]), ys = line.pts.map((p) => p[1]); g.add(k, Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16) }
    const twice = new Set<PackEdge>(), streetGrid = new Grid<{ o: PackEdge; l: Line }>(40)
    for (const o of edges) if (o.kind === 'street') { const xs = o.pts.map((p) => p[0]), ys = o.pts.map((p) => p[1]); streetGrid.add({ o, l: new Line(o.pts) }, Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16) }
    for (let i = edges.length - 1; i >= 0; i--) {
      if (edges[i].kind !== 'path' || edges[i].cls !== 'cycleway') continue
      const line = new Line(edges[i].pts), N = 9
      let near = 0
      const recorded = new Set<string>()
      let both = false
      for (let k = 0; k < N; k++) { const q = line.place((line.length * (k + 0.5)) / N); if ([...g.near(q.p[0], q.p[1], q.p[0], q.p[1])].filter(({ line: l, name, both: two }) => { const h = l.nearest(q.p), hit = h.d < 14 && h.s > 0.5 && h.s < l.length - 0.5 && Math.abs(Math.cos(h.heading - q.heading)) > 0.92; if (hit) { recorded.add(name); both ||= !!two } return hit }).length) near++ }
      // Only a true copy: the street beside it must be the one the record names, and carry riders the same way. A path against a one-way street is a bikeway of its own.
      const mid = line.place(line.length / 2), carries = (way: number) => [...streetGrid.near(mid.p[0], mid.p[1], mid.p[0], mid.p[1])].some(({ o, l }) => { if (!recorded.has(plain(o.name))) return false; const h = l.nearest(mid.p), cos = Math.cos(h.heading - mid.heading) * way; return h.d < 16 && Math.abs(cos) > 0.9 && (cos > 0 || !o.oneway) })
      // A record with both directions on one line is one street's: half a divided street does not carry riders back.
      const single = () => [...streetGrid.near(mid.p[0], mid.p[1], mid.p[0], mid.p[1])].some(({ o, l }) => { const h = l.nearest(mid.p); return recorded.has(plain(o.name)) && h.d < 16 && Math.abs(Math.cos(h.heading - mid.heading)) > 0.9 && (!o.oneway || o.bikeBack) })
      if (both && !edges[i].oneway && !single()) continue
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
    const turned = (o: PackEdge): PackEdge => ({ ...o, a: o.b, b: o.a, pts: o.pts.slice().reverse(), fwd: o.back, back: o.fwd, busF: o.busB, busB: o.busF, crossF: o.crossB, crossB: o.crossF, parkL: o.parkR, parkR: o.parkL, ...(o.bikeBoth ? { bikeBoth: o.bikeBoth === 'left' ? 'right' : 'left' } : {}) })
    const size = (o: PackEdge) => new Line(o.pts).length
    const gone = new Set<PackEdge>(), held = new Set([...records.cuts ?? []].map((k) => nodeId.get(k)))
    for (let again = true; again;) {
      again = false
      for (let n = 0; n < nodes.length; n++) {
        if (at[n].size !== 2 || held.has(n)) continue
        let [p, q] = [...at[n]]
        if (p.a === p.b || q.a === q.b || p.kind !== q.kind || p.kind === 'freeway' || p.name !== q.name || p.oneway !== q.oneway || p.bridge !== q.bridge || p.loose !== q.loose || p.noCars !== q.noCars || p.hail !== q.hail || p.stone !== q.stone || p.slabs !== q.slabs || (records.shared && p.shared !== q.shared) || p.crosses !== q.crosses || p.turned !== q.turned || p.bikeOk !== q.bikeOk) continue
        const [p0, q0] = [p, q]
        if (p.oneway) { if (p.b !== n) [p, q] = [q, p]; if (p.b !== n || q.a !== n) continue } else { if (p.b !== n) p = turned(p); if (q.a !== n) q = turned(q) }
        if (p.a === q.b || (records.tell && records.tell(p) !== records.tell(q))) continue // would close a loop, or lose a bikeway
        const same = (['fwd', 'back', 'mid', 'busF', 'busB', 'bikeBack', 'bikeLeft', 'bikeBoth', 'shared', 'parkL', 'parkR', 'cls', 'crossF', 'crossB'] as const).every((k) => p[k] === q[k]), lp = size(p), lq = size(q)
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
  /** A river's outline runs for many kilometres: keep the part that can be seen. */
  const clip = (ring: Vec[]): Vec[] => {
    for (const [axis, at, sign] of [[0, w - 4600, 1], [0, e + 4600, -1], [1, s - 4600, 1], [1, n + 4600, -1]] as const) {
      const kept: Vec[] = []
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], a = (p[axis] - at) * sign, b = (q[axis] - at) * sign
        if (a >= 0) kept.push(p)
        if (a >= 0 !== b >= 0) { const t = a / (a - b); kept.push([cm(p[0] + (q[0] - p[0]) * t), cm(p[1] + (q[1] - p[1]) * t)]) }
      })
      ring = kept
    }
    return ring
  }
  const areas: PackStreets['areas'] = [], islands = new Set<PackStreets['areas'][number]>()
  const parkRecords = fetched('parks') as unknown as ParkRecord[]
  for (const o of [...osm, ...parkRecords.filter((r) => r.tags?.natural === 'bare_rock' || r.tags?.natural === 'shrubbery') as Osm[]]) {
    const t = o.tags
    if (!t) continue
    // A garden on top of a building is not at street level.
    const kind = t['building:part'] || t.location === 'roof' || Number(t.level) > 0 || Number(t.layer) > 1 ? null : areaKind(t)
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
    for (const g of outers) { const ring = kind === 'water' ? clip(ringOf(g)) : ringOf(g); if (ring.length >= 4 && Math.abs(area(ring)) > 30) areas.push({ kind, name: t.name ?? '', ring, ...(kind === 'pitch' && t.sport ? { sport: t.sport } : {}), ...(t.surface ? { surface: t.surface } : {}) }) }
    // An island in a lake is land again. Only whole rings: an island in pieces is left out.
    if (kind === 'water') for (const m of o.members ?? []) if (m.role === 'inner' && m.geometry) { const ring = ringOf(m.geometry); if (ring.length >= 4 && Math.abs(area(ring)) > 200) { const island: PackStreets['areas'][number] = { kind: 'wood', name: '', ring }; islands.add(island); areas.push(island) } }
  }
  for (const { ring } of records.piers ?? []) areas.push({ kind: 'pier', name: '', ring })
  // Water is painted last, and its islands after it.
  const layer = (a: PackStreets['areas'][number]) => (islands.has(a) ? 2 : a.kind === 'water' ? 1 : 0)
  areas.sort((a, b) => layer(a) - layer(b) || Math.abs(area(b.ring)) - Math.abs(area(a.ring)))
  // Walks, and roads inside parks that the map gives no lanes for. A way that leaves the area is cut at its edge.
  const inGreen = (p: Vec) => areas.some((a) => !['grass', 'pitch', 'water', 'beach', 'pier'].includes(a.kind) && inside(p, a.ring))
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
  const walks = mapped.filter(({ id, tags: t }) => !records.above?.has(id) && (t!.highway === 'steps' || (FOOT.includes(t!.highway) && !sidewalk(t!) && t!.indoor !== 'yes' && !(Number(t!.level) > 0 || (Number(t!.layer) > 1 && !t!.bridge))) || t!.highway === 'service'))
    .flatMap((o) => within(ringOf(o.geometry!), inArea).map((pts): PackStreets['walks'][number] => ({ pts, kind: footing(o.tags!), ...records.walk?.(o.tags!) }))).filter((w) => w.kind !== 'road' || w.pts.some(inGreen))
  /** Every way on the map, sidewalks and those the game leaves out as well: nothing in a park may stand on one. */
  const anyWay = mapped.filter(({ tags: t }) => !['motorway', 'motorway_link', 'corridor', 'proposed', 'construction', 'elevator'].includes(t!.highway) && t!.indoor !== 'yes' && t!.area !== 'yes').flatMap((o) => within(ringOf(o.geometry!), inArea))
  const tracks = osm.filter((o) => o.type === 'way' && o.geometry && o.tags?.railway && o.tags.tunnel !== 'yes' && !(Number(o.tags.layer) < 0)).map((o) => o.geometry!.map((g) => pt([g.lon, g.lat])).filter((p) => inArea(p, 100))).filter((g) => g.length > 1)
  const streets: PackStreets = { nodes, edges, tracks, areas, walks, places: [] }
  if (records.sea && records.sea !== true) { streets.sea = records.sea.rings; if (records.sea.flow) streets.flow = records.sea.flow }
  if (records.underpasses) {
    // One tunnel is often several ways. Where it comes up beside nothing we keep, there is nothing to say.
    const left = under.map((o) => ({ name: o.tags.name ?? '', kind: o.kind === 'path' ? 'path' as const : 'street' as const, nodes: o.nodes!, ends: [0, o.nodes!.length - 1].map((i) => ({ id: o.nodes![i], p: pt([o.geometry![i].lon, o.geometry![i].lat]) })) })), kept = edges.map((o) => new Line(o.pts))
    for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) { const p = left[i], q = left[j], k = p.ends.find((a) => q.ends.some((b) => b.id === a.id)); if (k && p.name === q.name && p.kind === q.kind) { p.ends = [...p.ends.filter((a) => a !== k), ...q.ends.filter((b) => b.id !== k.id)]; left.splice(j, 1); j = i } }
    streets.underpasses = left.map(({ name, kind, ends }) => ({ name, kind, ends: ends.map(({ p }) => p).filter((p) => kept.some((l) => l.nearest(p).d < 1)) })).filter((u) => u.ends.length)
  }

  // ---------- The city's records, fitted to the streets
  const unsided = new Set<PackEdge>()
  const data: PackCity = { bike: {}, speed: {}, signals: [], stops: [], crosswalks: [], bans: [], treeShapes: {}, species: [], dates: records.dates }
  if (records.sides) {
    // Which side of a one-way street the bikeway is on: where the map does not say, that of the nearest piece of the same street that does.
    const at = nodes.map(() => [] as number[]), told = (e: PackEdge) => (e as { told?: true }).told, guess = new Map<PackEdge, PackEdge>()
    edges.forEach((e, i) => { at[e.a].push(i); at[e.b].push(i) })
    for (const e of edges) if (e.kind === 'street' && e.oneway && e.name && !told(e)) {
      const seen = new Set([e]), queue = [{ e, far: 0 }]; 
      while (queue.length) { queue.sort((p, q) => p.far - q.far); const { e: x, far } = queue.shift()!; if (far > 400) break; if (told(x)) { guess.set(e, x); break } for (const i of [...at[x.a], ...at[x.b]]) { const o = edges[i]; if (!seen.has(o) && o.oneway && o.kind === 'street' && o.name === e.name) { seen.add(o); queue.push({ e: o, far: far + new Line(o.pts).length }) } } }
      unsided.add(e)
    }
    for (const [e, x] of guess) { e.bikeLeft = x.bikeLeft; if (x.bikeBoth && e.bikeBack) e.bikeBoth = x.bikeBoth }
    for (const e of edges) delete (e as { told?: true }).told
  }
  records.fit(streets, data)
  if (records.sides) data.sideUnsure = edges.flatMap((e, i) => { const b = data.bike[i]?.f; return unsided.has(e) && b && b.type !== 'shared' ? [i] : [] })
  // ASSUMED: on a main road of 60 km/h or more nobody parks, nor on a side where the nearest building is far, as on 8th Street past the lots of its shops.
  if (records.bareRoads) {
    const FAST = 59 / 1.609344, FAR = 25, bare: PackEdge[] = []
    edges.forEach((e, id) => {
      if (e.kind !== 'street' || !/^(trunk|primary|secondary|unclassified)$/.test(e.cls)) return
      const fast = (data.speed[id]?.mph ?? 0) >= FAST, open = (room: number) => fast || (e.cls !== 'unclassified' && room >= FAR)
      if (e.parkL === null && open(e.roomL)) e.bareL = true
      if (e.parkR === null && open(e.roomR)) e.bareR = true
      if (e.bareL || e.bareR) bare.push(e)
    })
    report['main roads with no parked cars drawn, km'] = Math.round(bare.reduce((s, e) => s + new Line(e.pts).length, 0) / 100) / 10
  }
  // Where a mapped bike path runs through the strip where parked cars are assumed, none are drawn. INFERRED from where the two lie.
  if (!records.parkBeside) {
    const near = new Grid<Line>(30); let count = 0, stay = 0
    for (const e of edges) if (e.kind === 'path' && e.bikeOk) { const [w, s, x, n] = boxOf(e.pts); near.add(new Line(e.pts), w, s, x, n) }
    edges.forEach((e, id) => {
      if (e.kind !== 'street' || e.cls === 'service' || (e.parkL !== null && e.parkR !== null)) return
      const bike = data.bike[id], strips = sectionOf(e, bike?.f ?? null, bike?.b ?? null).strips.filter((s) => s.kind === 'park'), line = new Line(e.pts), seen = { l: 0, r: 0, n: 0 }
      if (!strips.length) return
      const edgeL = Math.max(0, ...strips.map((s) => s.to)), edgeR = Math.max(0, ...strips.map((s) => -s.from))
      for (let d = Math.min(8, line.length / 2); d < line.length; d += 8) {
        const q = line.place(d); let l = false, r = false; seen.n++
        for (const o of near.around(q.p, 16)) { const h = o.nearest(q.p); if (Math.abs(Math.cos(h.heading - q.heading)) < 0.9 || h.d < 2) continue; if (Math.cos(q.heading) * (h.p[1] - q.p[1]) - Math.sin(q.heading) * (h.p[0] - q.p[0]) > 0) l ||= h.d - 1.6 < edgeL - 0.5; else r ||= h.d - 1.6 < edgeR - 0.5 }
        if (l) seen.l++; if (r) seen.r++
      }
      // Without parking the street is narrower, and its lanes move to its new middle. Where that puts more of the path under a car lane than it frees, the parking stays.
      const covered = () => {
        const x = sectionOf(e, bike?.f ?? null, bike?.b ?? null); let lane = 0, all = 0
        for (let d = Math.min(8, line.length / 2); d < line.length; d += 8) {
          const q = line.place(d), on = new Set([...near.around(q.p, 16)].flatMap((o) => { const h = o.nearest(q.p); if (Math.abs(Math.cos(h.heading - q.heading)) < 0.9) return []; const side = Math.cos(q.heading) * (h.p[1] - q.p[1]) - Math.sin(q.heading) * (h.p[0] - q.p[0]); return x.strips.filter((s) => side > s.from && side < s.to).map((s) => s.kind) }))
          const under = on.has('drive') || on.has('turn') || on.has('bus'); if (under) lane++; if (under || on.has('park')) all++
        }
        return { lane, all }
      }
      const tightL = e.parkL === null && seen.l > seen.n / 2, tightR = e.parkR === null && seen.r > seen.n / 2
      if (!tightL && !tightR) return
      const before = covered()
      if (tightL) e.tightL = true
      if (tightR) e.tightR = true
      const after = covered()
      if (after.lane - before.lane > before.all - after.all) { delete e.tightL; delete e.tightR; stay++ } else count += Number(tightL) + Number(tightR)
    })
    report['street sides with no parked cars drawn, because a bike path runs there'] = count
    report['streets that keep assumed parking beside a bike path, so that no car lane moves on to it'] = stay
  }
  // A copy of a kerbside bikeway that had to stay, because other paths are joined to it, is laid on the bikeway the city records: one bikeway, where it is, and not a second one in a car lane.
  {
    const near = new Grid<{ line: Line; e: PackEdge; bikes: { mid: number; dirs: number[] }[]; left: number; right: number }>(40), only = nodes.map(() => true), STEP = 4; let moved = 0, paths = 0
    // The city's record has no side for a one-way street. Where the map draws that bikeway along the left kerb, it is on the left. A path against the cars is another bikeway, and says nothing about this one.
    const drawn = new Grid<{ line: Line; oneway: boolean }>(40), sided: string[] = []
    for (const e of edges) if (e.kind === 'path' && e.cls === 'cycleway' && e.bikeOk) { const [w, so, ea, n] = boxOf(e.pts); drawn.add({ line: new Line(e.pts), oneway: e.oneway }, w, so, ea, n) }
    const open = (e: PackEdge, id: number) => e.kind === 'street' && e.oneway && !e.bikeLeft && !e.bikeBoth && !e.bridge && data.bike[id]?.f?.type === 'separated' && !data.bike[id]?.b, onRight = new Set<PackEdge>()
    if (!records.sides) edges.forEach((e, id) => {
      if (!open(e, id)) return
      const line = new Line(e.pts), half = sectionOf(e, data.bike[id]!.f, null).left; let left = 0, right = 0, n = 0
      for (let d = Math.min(3, line.length / 2); d < line.length; d += 5) {
        const q = line.place(d); let l = false, r = false; n++
        for (const { line: o, oneway } of drawn.around(q.p, 14)) { const h = o.nearest(q.p); if (oneway && Math.cos(h.heading - q.heading) < 0) continue; const x = Math.cos(q.heading) * (h.p[1] - q.p[1]) - Math.sin(q.heading) * (h.p[0] - q.p[0]); if (h.s < 0.5 || h.s > o.length - 0.5 || Math.abs(Math.cos(h.heading - q.heading)) < 0.9 || Math.abs(x) < half - 4 || Math.abs(x) > half + 5) continue; if (x > 0) l = true; else r = true }
        if (l) left++; if (r) right++
      }
      if (left > n * 0.6 && right < n * 0.2) { e.bikeLeft = true; sided.push(e.name) } else if (right) onRight.add(e)
    })
    // A piece between two that are on the left is on the left as well, if the map shows nothing on its right.
    if (!records.sides) edges.forEach((e, id) => { if (open(e, id) && !onRight.has(e) && [e.a, e.b].every((n) => edges.some((o) => o !== e && (o.a === n || o.b === n) && o.name === e.name && o.oneway && o.bikeLeft && sided.includes(o.name)))) { e.bikeLeft = true; sided.push(e.name) } })
    report['one-way streets whose bikeway the map draws on the left'] = count(sided, (n) => n)
    edges.forEach((e, id) => {
      if (e.kind !== 'path') only[e.a] = only[e.b] = false
      if (e.kind !== 'street') return
      const bike = data.bike[id], x = sectionOf(e, bike?.f ?? null, bike?.b ?? null), groups: { from: number; to: number; dirs: number[] }[] = []
      for (const s of x.strips) if (s.kind === 'bike') { const l = groups[groups.length - 1]; if (l && Math.abs(l.to - s.from) < 0.05) { l.to = s.to; l.dirs.push(s.dir) } else if (l && Math.abs(l.from - s.to) < 0.05) { l.from = s.from; l.dirs.push(s.dir) } else groups.push({ from: s.from, to: s.to, dirs: [s.dir] }) }
      if (groups.length) { const [w, so, ea, n] = boxOf(e.pts); near.add({ line: new Line(e.pts), e, bikes: groups.map((g) => ({ mid: (g.from + g.to) / 2, dirs: g.dirs })), left: x.left, right: x.right }, w - 16, so - 16, ea + 16, n + 16) }
    })
    const ends = new Map<number, Vec[]>()
    const laid = edges.filter((e) => e.kind === 'path' && e.cls === 'cycleway' && e.bikeOk).map((e) => {
      const line = new Line(e.pts), n = Math.max(2, Math.ceil(line.length / STEP)), at = Array.from({ length: n + 1 }, (_, i) => line.place((line.length * i) / n))
      const to = at.map((q): Vec | null => {
        let best = Infinity, by: Vec | null = null
        for (const o of near.near(q.p[0], q.p[1], q.p[0], q.p[1])) {
          const h = o.line.nearest(q.p)
          if (o.e.bridge !== e.bridge || h.s < 1 || h.s > o.line.length - 1 || Math.abs(Math.cos(h.heading - q.heading)) < 0.9 || h.side > o.left - 0.5 || h.side < 0.5 - o.right) continue
          for (const { mid, dirs } of o.bikes) { const d = mid - h.side, way = Math.cos(h.heading - q.heading) > 0 ? 1 : -1; if (Math.abs(d) < 5 && (!e.oneway || dirs.includes(way)) && Math.abs(d) < best) { best = Math.abs(d); by = [-Math.sin(h.heading) * d, Math.cos(h.heading) * d] } }
        }
        return by
      })
      return { e, at, to, inside: to.filter((d) => d && Math.hypot(...d) > 1).length * STEP }
    }).filter((x) => x.inside > 14)
    for (const { e, at, to } of laid) {
      // The move grows and fades over a few steps, so the path has no corner in it.
      const by = to.map((_, i): Vec => { let x = 0, y = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(to.length - 1, i + 2); k++) { x += to[k]?.[0] ?? 0; y += to[k]?.[1] ?? 0; n++ } return [x / n, y / n] })
      const first = only[e.a] ? by[0] : [0, 0] as Vec, last = only[e.b] ? by[by.length - 1] : [0, 0] as Vec
      for (const [id, d] of [[e.a, first], [e.b, last]] as const) if (only[id]) ends.set(id, [...(ends.get(id) ?? []), d])
      const pts = at.map((q, i): Vec => { const d = i === 0 ? first : i === at.length - 1 ? last : by[i]; return [cm(q.p[0] + d[0]), cm(q.p[1] + d[1])] })
      e.pts = simplify(pts, 0.1); moved += to.filter((d) => d && Math.hypot(...d) > 1).length * STEP; paths++
    }
    // Paths that meet stay joined.
    for (const [id, ds] of ends) nodes[id] = [cm(nodes[id][0] + ds.reduce((t, d) => t + d[0], 0) / ds.length), cm(nodes[id][1] + ds.reduce((t, d) => t + d[1], 0) / ds.length)]
    for (const e of edges) for (const [id, i] of [[e.a, 0], [e.b, e.pts.length - 1]] as const) if (ends.has(id)) e.pts[i] = [...nodes[id]] as Vec
    report['copies of a kerbside bikeway laid on it'] = { paths, metres: moved }
  }
  {
    const g = new LaneGraph(streets, data)
    // Turn signs, back from headings to street pieces.
    const fit = (n: number, want: { h: number; name: string }) => g.at[n].filter((id) => edges[id].name === want.name && Math.abs(angleDiff(out(edges[id], n), want.h)) < 0.5).sort((x, y) => Math.abs(angleDiff(out(edges[x], n), want.h)) - Math.abs(angleDiff(out(edges[y], n), want.h)))[0]
    for (const b of signs) {
      const from = fit(b.node, b.from), to = b.to ? fit(b.node, b.to) : undefined
      if (from === undefined || to === undefined) continue
      for (const id of b.only ? g.at[b.node].filter((x) => x !== to && x !== from) : [to]) data.bans.push({ node: b.node, from, to: id, bikes: b.bikes })
    }
  }

  // ---------- Give every street a smooth bed. The survey blurs walls and cuts into the road beside them, so take heights along the
  // centre line only, smooth them lengthwise, and lay them flat across the street, fading into the land at its edges.
  const cover = new Float32Array(land.length)
  {
    const bed = new LaneGraph(streets, data), road = records.road?.(bed), sum = new Float64Array(land.length), weight = new Float64Array(land.length), FADE = 5
    for (const g of bed.edges) {
      if (g.src.kind === 'freeway' || g.src.bridge) continue // a bridge does not shape the ground under it
      const L = g.line.length, n = Math.max(2, Math.round(L / 2)), step = L / n, read = Array.from({ length: n + 1 }, (_, i) => { const h = road ? road(g, i * step) : surface(...g.line.place(i * step).p); return typeof h === 'number' ? { z: h, mended: false } : h }), raw = read.map((r) => r.z)
      // Beside a bridge the survey sees the cut under it. What was put right there counts for far more than the paths down in the cut.
      const calm = raw.map((_, i) => { const w = raw.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b); return i < 3 || i > n - 3 ? raw[i] : w[w.length >> 1] })
      // Ends keep the height of the ground at the junction, so streets that meet agree.
      const smooth = calm.map((_, i) => { const reach = Math.min(7, i, n - i); let s = 0, t = 0; for (let k = -reach; k <= reach; k++) { const w = Math.exp((-k * k) / 18); s += w * calm[i + k]; t += w } return s / t })
      const half = g.section.left + (g.src.kind === 'path' ? 0.6 : 1), out = half + FADE, xs = g.line.pts.map((p) => p[0]), ys = g.line.pts.map((p) => p[1])
      for (let j = Math.max(0, Math.floor((Math.min(...ys) - out - ground.y) / 2)); j <= Math.min(ground.ny - 1, Math.ceil((Math.max(...ys) + out - ground.y) / 2)); j++) for (let i = Math.max(0, Math.floor((Math.min(...xs) - out - ground.x) / 2)); i <= Math.min(ground.nx - 1, Math.ceil((Math.max(...xs) + out - ground.x) / 2)); i++) {
        const p: Vec = [ground.x + i * 2, ground.y + j * 2], h = g.line.nearest(p)
        if (h.d >= out) continue
        const u0 = Math.min(n - 1, Math.floor(h.s / step)), right = read[u0].mended || read[u0 + 1].mended
        if (right && h.d > 2.5 && (h.s <= 0.01 || h.s >= L - 0.01)) continue // what was put right beside a bridge does not spill over the end into the cut
        const u = h.s / step, a = Math.min(n - 1, Math.floor(u)), height = smooth[a] + (smooth[a + 1] - smooth[a]) * (u - a), t = h.d <= half ? 1 : 1 - (h.d - half) / FADE, w = (t * t * (3 - 2 * t)) ** 2 / (0.6 + h.d / half) * (right ? 60 : 1), k = j * ground.nx + i
        sum[k] += height * w; weight[k] += w; cover[k] = Math.max(cover[k], t * t * (3 - 2 * t))
      }
    }
    for (let k = 0; k < land.length; k++) if (weight[k] > 0) land[k] += (sum[k] / weight[k] - land[k]) * cover[k]
    // The sea is level. Points of the grid within QUAY metres of land keep the height the land has there, so that land is level right up to its mapped shore and the grid does not show in it. The water itself is drawn at its own level.
    if (records.sea && records.sea !== true && records.sea.level) {
      const { rings, level: { level }, flow } = records.sea, { nx, ny } = ground, shore = new Ground([{ z: new Int16Array(4), g: { ...ground, nx: 2, ny: 2 } }], 0, [], undefined, { rings, level, flow }), wet = Uint8Array.from(land, (_, k) => +shore.isSea(ground.x + (k % nx) * step, ground.y + Math.floor(k / nx) * step))
      const QUAY = 5, reach = Math.floor(QUAY / step), dry = (k: number) => { const i = k % nx, j = Math.floor(k / nx); for (let v = Math.max(0, j - reach); v <= Math.min(ny - 1, j + reach); v++) for (let u = Math.max(0, i - reach); u <= Math.min(nx - 1, i + reach); u++) if (!wet[v * nx + u] && Math.hypot(u - i, v - j) * step <= QUAY) return true; return false }
      // A river has a height for each place, and land far from it may lie lower than it stands.
      const stands = (k: number) => (flow ? (wet[k] ? shore.water(ground.x + (k % nx) * step, ground.y + Math.floor(k / nx) * step)! : -Infinity) : level)
      for (let k = 0; k < land.length; k++) { const h = stands(k); if (land[k] < h || (wet[k] && cover[k] < 0.5 && !dry(k))) land[k] = h }
    }
  }
  // To the centimetre on and beside every street and path. Elsewhere to 4 cm, far finer than the survey is right: that takes an eighth off the download.
  const z = centimetres(land).map((h, k) => (cover[k] > 0 ? h : Math.round(h / 4) * 4))
  // Kept for each box and 200 m around it, not for the box around them all, most of which nobody rides.
  const grids = boxes.map(([bw, bs, be, bn]) => {
    const i0 = Math.floor((bw - 200 - ground.x) / step), j0 = Math.floor((bs - 200 - ground.y) / step), nx = Math.min(ground.nx - i0, Math.ceil((be - bw + 400) / step) + 1), ny = Math.min(ground.ny - j0, Math.ceil((bn - bs + 400) / step) + 1), out = new Int16Array(nx * ny)
    for (let j = 0; j < ny; j++) out.set(z.subarray((j0 + j) * ground.nx + i0, (j0 + j) * ground.nx + i0 + nx), j * nx)
    return { z: out, nx, g: { x: ground.x + i0 * step, y: ground.y + j0 * step, step, nx, ny } }
  }), whole = () => new Ground([{ z, g: ground }], base), landAt = (x: number, y: number) => {
    const u = (x - ground.x) / step, v = (y - ground.y) / step, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * ground.nx + i
    return (land[k] * (1 - fu) + land[k + 1] * fu) * (1 - fv) + (land[k + ground.nx] * (1 - fu) + land[k + ground.nx + 1] * fu) * fv
  }
  if (records.decks) data.decks = records.decks(new LaneGraph(streets, data), landAt)

  // ---------- Remove buildings that stand on a street today, and place trees beside it
  const graph = new LaneGraph(streets, data)
  if (records.grades) data.grades = records.grades(graph, landAt)
  /** The walls of a building that reach the ground: all but those near a street that runs through it. */
  function legsOf(ring: Vec[], through: Line[]): [Vec, Vec][] {
    const OPEN = 13, out: [Vec, Vec][] = []
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 4)), at = (k: number): Vec => [cm(a[0] + ((b[0] - a[0]) * k) / n), cm(a[1] + ((b[1] - a[1]) * k) / n)]
      let from = -1
      for (let k = 0; k <= n; k++) { const solid = k < n && !through.some((l) => l.nearest(at(k + 0.5)).d < OPEN); if (solid && from < 0) from = k; if (!solid && from >= 0) { out.push([at(from), at(k)]); from = -1 } }
    })
    return out
  }
  /** How far up a building begins where a street runs through it, metres. ASSUMED. */
  const CLEAR = 5, passages = records.passages ?? []
  let gone = 0, lifted = 0
  const standing = buildings.filter((b) => {
    const A = Math.abs(area(b.ring))
    let on = 0, through = false
    for (const g of graph.near(Math.min(...b.ring.map((p: Vec) => p[0])), Math.min(...b.ring.map((p: Vec) => p[1])), Math.max(...b.ring.map((p: Vec) => p[0])), Math.max(...b.ring.map((p: Vec) => p[1])))) {
      if (g.src.kind === 'freeway' || g.src.bridge) continue
      for (let d = 1; d < g.line.length; d += 2) if (inside(g.line.place(d).p, b.ring)) on += 2
    }
    if (on && b.h > 8) through = passages.some((l) => { for (let d = 1; d < l.length; d += 2) if (inside(l.place(d).p, b.ring)) return true; return false })
    if (through) { b.lift = CLEAR; b.legs = legsOf(b.ring, passages); lifted++; return true }
    if (on > 8 || (A < 60 && on > 3)) { gone++; return false }
    return true
  }).map(({ holes, ...b }) => (holes.length ? { ...b, holes } : b))
  const planting = records.trees(graph, standing)
  const treesPut = { 'moved off the road': 0, 'no room beside the road': 0 }
  {
    const place = roadside(openCity({ version: PACK_VERSION, id: AREA.id, ground: [ground], base, boxes } as PackInfo, streets, data, packGrids([{ z, nx: ground.nx }]).buffer as ArrayBuffer, new ArrayBuffer(8)), standing)
    planting.trees = planting.trees.flatMap((t): PackTile['trees'] => {
      const p: Vec = [t[0], t[1]], q = place(p)
      if (!q) { treesPut['no room beside the road']++; return [] }
      if (q !== p) treesPut['moved off the road']++
      return inArea(q, 0) ? [[q[0], q[1], t[2], t[3]]] : []
    }).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  }
  Object.assign(data, { species: planting.species, ...(planting.treeHeights ? { treeHeights: true } : { trunks: middleTrunks(planting.trees, planting.species) }) })
  // The wall nearest to a tree may stand on another tile, so the tree keeps how far it is.
  const trees = wallsBeside({ graph, data }, planting.trees, standing).map((wall, i): PackTile['trees'][number] => { const [x, y, size, species] = planting.trees[i]; return wall === undefined ? [x, y, size, species] : [x, y, size, species, wall] })

  // ---------- Parks: trees where the city's records have a survey of their own for them, everything else from OpenStreetMap
  const stand = room(graph, streets, standing, anyWay), parks = readParks(parkRecords, pt, (p) => inArea(p, 100), areas, stand)
  const planted = records.parkTrees?.(areas, { trees, buildings: standing }, stand, parkRecords, whole()), parkTrees = planted?.trees ?? []
  if (planted) { data.treeShapes = treeShapes(parkTrees); data.dates.parkTrees = planted.observed }

  // ---------- Places (OpenStreetMap only), each with a spot on a street a rider can reach
  const { places, left: placesLeft } = readPlaces([...fetched('places'), ...(AREA === PILOT ? fetched('buildings', parts.slice(1)) : []).filter((o) => kindOfPlace(o.tags ?? {})?.what === 'tower').map((o) => ({ ...o, timestamp: records.sources.streets.taken }))], pt, (p) => inArea(p, 0), records.searched, records.quarters, records.halls)
  const reachable = openStreets(graph, boxes), fly = findSpots(AREA.id, graph, reachable, toLocal)
  streets.spots = fly.spots
  report['places to fly to'] = { found: fly.spots.length, 'not on this map': fly.lost.join(', '), 'looking against a one-way street': fly.against.join(', ') } as unknown as Report[string]
  // Nobody gets off a bridge at what lies under it.
  for (const id of Object.keys(data.decks ?? {})) reachable.delete(Number(id))
  giveDoors(places, graph, reachable)
  streets.places = places.map(({ ring: _, ...p }) => p)
  if (records.names) { const used = new Set([...edges, ...walks, ...places].map((o) => o.name)); streets.names = Object.fromEntries(Object.entries(records.names).filter(([name]) => used.has(name)).sort(([a], [b]) => (a < b ? -1 : 1))) }
  const sights = [...(records.landmarks?.(standing, streets) ?? []), ...sightsOf(AREA.id, standing, pt, records.peak, buildings), ...(records.beyond ?? [])]
  if (sights.length) streets.landmarks = sights

  // ---------- Report and write
  const road = edges.map((edge, id) => ({ edge, id })).filter(({ edge }) => edge.kind === 'street' && edge.cls !== 'service')
  const km = (list: { edge: PackEdge }[]) => Math.round(list.reduce((sum, { edge }) => sum + new Line(edge.pts).length, 0) / 100) / 10
  report['street km'] = km(road); report['path km'] = km(edges.filter((x) => x.kind === 'path').map((edge) => ({ edge })))
  report['map pieces joined'] = joined
  report['edges'] = count(edges, (x) => x.kind)
  if (records.stone) report['stone paving, km'] = km(edges.filter((x) => x.stone).map((edge) => ({ edge })))
  if (records.crosses) report['pieces of path that cross a road'] = edges.filter((x) => x.crosses).length
  if (records.turned) report['one-way on the map, driven the other way once'] = Object.fromEntries(edges.flatMap((x, id) => (x.turned ? [[`edge ${id}, way ${x.way}`, x.turned]] : [])))
  if (records.shared) report['paths the map says are shared with people on foot, km'] = km(edges.filter((x) => x.shared).map((edge) => ({ edge })))
  if (records.noTunnels) report['streets in a tunnel, left out, metres'] = under.reduce((sum, o) => { const m = Math.round(within(o.geometry!.map((g) => pt([g.lon, g.lat])), inArea).reduce((s, l) => s + new Line(l).length, 0)), name = o.tags.name ?? `no name, ${o.kind === 'path' ? `${o.tags.highway} ` : ''}way ${o.id}`; if (m) sum[name] = (sum[name] ?? 0) + m; return sum }, {} as Record<string, number>)
  if (records.grades) { const ridden = edges.map((edge, id) => ({ edge, id })).filter(({ edge }) => edge.kind !== 'freeway'); report['grade, km'] = { 'an estimate': km(ridden.filter(({ id }) => data.grades?.[id] !== undefined)), 'not known': km(ridden.filter(({ id }) => data.grades?.[id] === undefined)) } }
  report['lane count, km'] = { mapped: km(road.filter(({ edge }) => edge.lanesKnown)), inferred: km(road.filter(({ edge }) => !edge.lanesKnown)) }
  report['speed limit, km'] = { posted: km(road.filter(({ id }) => data.speed[id] && !data.speed[id].assumedDefault)), 'city default': km(road.filter(({ id }) => data.speed[id]?.assumedDefault)), unknown: km(road.filter(({ id }) => !data.speed[id])) }
  report['parking, km'] = { mapped: km(road.filter(({ edge }) => edge.parkL !== null && edge.parkR !== null)), 'assumed present': km(road.filter(({ edge }) => edge.parkL === null || edge.parkR === null)) }
  report['lane, parking and kerb widths'] = 'all inferred'
  report['streets narrowed to fit between buildings'] = graph.edges.filter((x) => x.section.squeezed && x.src.cls !== 'service').length
  Object.assign(report, records.tally.bikeways)
  report['bikeway direction-km by type'] = Object.fromEntries(Object.entries(graph.edges.reduce((c, x) => { for (const b of [x.bikeF, x.bikeB]) if (b && x.src.kind === 'street') c[b.type] = (c[b.type] ?? 0) + x.line.length / 1000; return c }, {} as Record<string, number>)).map(([k, v]) => [k, Math.round(v * 10) / 10]))
  Object.assign(report, records.tally.joins)
  report['banned turns'] = turnsOff
  report['bikeways drawn twice on the map'] = { 'copy dropped': copies, 'kept, as the only way on': copiesKept }
  report['unpaved path km'] = km(edges.filter((x) => x.loose).map((edge) => ({ edge })))
  report['bus lanes on the map with no side given, not placed'] = busSideless
  report['junctions'] = { signal: graph.junctions.filter((j) => j.signal).length, 'with a stop sign': graph.junctions.filter((j) => j.approaches.some((a) => a.control === 'stop')).length, all: graph.junctions.length }
  report['signal timings'] = 'assumed'
  report['buildings'] = { kept: standing.length, 'removed, on a street today': gone, 'over a street that runs through them': lifted, 'in several heights': standing.filter((b) => b.tiers).length }
  report['what is on record about buildings'] = coverage(standing)
  if (standing.some((b) => b.how)) report['building heights'] = count(standing, (b) => b.how ?? 'as the city\'s source')
  if (!records.noTunnels) report['streets in tunnels, left out'] = count(osm.filter((o) => o.type === 'way' && o.tags?.tunnel === 'yes' && o.geometry?.some((g) => inArea(pt([g.lon, g.lat]))) && (STREET.has(o.tags.highway) || o.tags.highway?.startsWith('motorway') || o.tags.highway === 'busway')), (o) => `${o.tags!.name ?? 'no name'} (way ${o.id})`)
  report['closed to private cars, km'] = km(edges.filter((x) => x.noCars).map((edge) => ({ edge })))
  report['trees'] = { street: trees.length, ...treesPut, ...records.tally.trees, kinds: count(trees, (t) => { const k = treeKind(data.species[t[3]]); return k === 'unnamed' ? 'plain' : k }) } as PackInfo['report'][string]
  if (records.parkTrees) Object.assign(report, { 'park trees': { ...count(parkTrees, (t) => t[4]), ...planted!.left }, 'park tree kinds': planted!.kinds ?? 'assumed from the mix written for each park in pipeline/planting.ts', 'park trees where we have read nothing about the park': planted!.unread })
  report['heights of fences and walls'] = 'assumed where the map gives none'
  report['walks'] = count(walks, (w) => w.kind)
  if (records.walk) report['walks, why no bikes'] = count(walks, (w) => w.bikes ?? 'none given')
  report['things in parks'] = { ...count(parks.things, (t) => t.kind), ...count(parks.barriers, (b) => b.kind), ...parks.left }
  const TILE = 256, tiles = new Map<string, PackTile>()
  const tileAt = (p: Vec) => { const k = tileOf(p, TILE); let t = tiles.get(k); if (!t) tiles.set(k, (t = { buildings: [], trees: [] })); return t }
  standing.forEach((b, id) => tileAt(b.ring[0]).buildings.push({ id, ...b }))
  // Shop names hang on a wall, so they go where the building goes.
  const { signs: boards, walls: fronts, left: signsLeft } = shopSigns(AREA.id, graph, whole(), places, standing.map((b, id) => ({ id, ...b })), records.strolls && strollsOf(streets.walks))
  // The height of a ground floor with a shop goes with its building, so that signs and fronts are drawn to one line.
  const shops = new Set([...fronts].map((w) => Number(w.split(':')[0]))); for (const t of tiles.values()) for (const b of t.buildings) if (shops.has(b.id) || b.facts?.use === 'mixed' || b.facts?.use === 'shop') b.shop = shopFloor(AREA.id, b)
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
  Object.assign(report, records.tally.more)
  // The town past the edge: worked out here so that it is counted, drawn by overview.ts.
  const past = 300, beyond = records.around && outskirts(records.around, pt, standing, toBoxes(boxes), ([x, y]) => x > far.x + past && y > far.y + past && x < far.x + (far.nx - 1) * far.stepX - past && y < far.y + (far.ny - 1) * far.stepY - past)
  if (beyond) report['buildings beyond the riding area'] = beyond.report as unknown as Report[string]
  // Everything tall downtown, or in the whole of a smaller city, once more, for seeing it from across the city before its tile is open.
  const TALL = records.skyline ?? 45, core = AREA === PILOT ? ([...pt([DOWNTOWN.west, DOWNTOWN.south]), ...pt([DOWNTOWN.east, DOWNTOWN.north])] as Bounds) : undefined, final = whole()
  const skyline: Tall[] = core || records.skyline ? standing.flatMap((b, id) => { const top = Math.max(b.h, ...(b.tiers ?? []).map((t) => t.h)); if (top < TALL || (core && (b.ring[0][0] < core[0] || b.ring[0][0] > core[2] || b.ring[0][1] < core[1] || b.ring[0][1] > core[3]))) return []; const ring = b.ring, { low, top: roof } = roofOf(final, ring, b.h), up = roof - b.h; return [{ id, tile: tileOf(ring[0], TILE), ring: simplify(ring, 1), foot: cm(low), top: cm(roof), ...(b.look ? { look: b.look } : {}), ...(b.tiers ? { tiers: b.tiers.map((t) => ({ ring: t.ring, top: cm(up + t.h) })) } : {}) }] }) : []
  report['tall buildings kept for the skyline'] = skyline.length
  // A river is drawn and ridden by as the sea is, and is no lake as well.
  if (streets.flow) {
    const { line } = streets.flow, river = areas.filter((a) => a.kind === 'water' && line.some((p) => inside(p, a.ring))), name = river.find((a) => a.name)?.name
    streets.areas = areas.filter((a) => !river.includes(a)); if (name) streets.flow = { ...streets.flow, name }
  }
  const info: PackInfo = {
    version: PACK_VERSION, id: AREA.id, name: AREA.name, origin, bounds, boxes, ...(core ? { core } : {}), ...(skyline.length ? { skyline: true as const } : {}), ground: grids.map((o) => o.g), far, tiles: { size: TILE, have: [...tiles.keys()].sort() }, hash: '', report,
    sources: records.sources, ...(base ? { base } : {}), ...(records.sea === true ? { sea: true as const } : records.sea?.level ? { sea: records.sea.level } : {}),
  }
  const files: Record<string, Buffer> = {
    'streets.json': Buffer.from(JSON.stringify(streets)), 'city.json': Buffer.from(JSON.stringify(data)),
    'ground.bin': Buffer.from(packGrids(grids).buffer), 'far.bin': Buffer.from(zFar.buffer), ...(skyline.length ? { 'skyline.json': Buffer.from(JSON.stringify(skyline)) } : {}),
    ...(beyond ? { 'outskirts.json': Buffer.from(JSON.stringify({ taken: taken('around.json'), buildings: beyond.buildings })) } : {}),
    'LICENCE.txt': Buffer.from(records.licence),
  }
  for (const [k, t] of tiles) files[`tiles/${k}.json`] = Buffer.from(JSON.stringify(t))
  const digest = createHash('sha256')
  for (const name of Object.keys(files).sort()) digest.update(name).update(files[name])
  info.hash = digest.digest('hex').slice(0, 12)
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(new URL('tiles/', OUT), { recursive: true })
  // What the start needs is written compressed: hosts leave .bin files alone, and not all of them compress text. The hash above is of what is inside.
  for (const [name, body] of Object.entries(files)) writeFileSync(new URL(name, OUT), ['streets.json', 'city.json', 'ground.bin', 'outskirts.json'].includes(name) ? gzipSync(body, { level: 9 }) : body)
  writeFileSync(new URL('pack.json', OUT), JSON.stringify(info, null, 1))
  return { report, joins: records.joins, summary: `Pack ${info.id} ${info.hash}: ${Object.entries(files).filter(([k]) => !k.startsWith('tiles/')).map(([k, v]) => `${k} ${(v.length / 1e6).toFixed(1)} MB`).join(', ')}, ${tiles.size} tiles ${(Object.entries(files).reduce((n, [k, v]) => n + (k.startsWith('tiles/') ? v.length : 0), 0) / 1e6).toFixed(1)} MB` }
}

if (import.meta.main) {
  const wanted = chosen(AREAS), AREA = wanted[0]
  if (wanted.length > 1) {
    const codes = await Promise.all(wanted.map((a) => new Promise<number>((done) => spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1), '--city', a.id], { stdio: 'inherit' }).on('exit', (code) => done(code ?? 1)))))
    process.exit(Math.max(...codes))
  }
  const RAW = new URL(`../data/raw/${AREA.raw}/`, import.meta.url)
  if (!existsSync(new URL('manifest.json', RAW))) { console.error(`No downloaded data for ${AREA.name}. Run: npm run data:get`); process.exit(1) }
  const raw = (name: string) => readFileSync(new URL(name, RAW))
  const manifest = JSON.parse(raw('manifest.json').toString())
  for (const [name, m] of Object.entries<any>(manifest))
    if (createHash('sha256').update(raw(name)).digest('hex') !== m.sha256) { console.error(`${name} does not match the manifest. Run: npm run data:get -- --force`); process.exit(1) }
  const { report, joins, summary } = await build(AREA, CITIES[AREA.id], { raw, taken: (name) => manifest[name].taken }, new URL(`../data/packs/${AREA.id}/`, import.meta.url))
  console.log(JSON.stringify(report, null, 2))
  if (process.argv.includes('--joins')) joins()
  console.log(summary)
  // The city from above is made from the finished pack and from pictures it fetches itself. A pack without it still plays.
  await import('./overview.ts').then((m) => m.overview(AREA.id)).catch((e: Error) => console.warn(`No city from above for ${AREA.id}: ${e.message}`))
}
