// San Francisco: DataSF's records and USGS heights, as the build needs them.
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, area, dist, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { LaneGraph } from '../src/world/graph.ts'
import type { Bikeway, PackBike, PackEdge } from '../src/world/pack.ts'
import { treeKind } from '../src/world/street-trees.ts'
import { readCanopy } from './canopy.ts'
import { findTrees, plant } from './parks.ts'
import { cranes, heightsFrom, onPier, passages, readBuildings, readDecks, readPiers, readRoads, roofHeights } from './downtown.ts'
import { DOWNTOWN, PART, pieceAt, SURVEY, WEST } from './pilot-area.ts'
import { PLANTING } from './planting.ts'
import { openPicture } from './usgs.ts'
import { fromMap, giveSanFrancisco, wallsOf } from './facts.ts'
import { type Building, cm, count, type Feature, type Frame, type Height, linesOf, type Osm, type Records } from './frame.ts'

/** Names the city and the map write differently for the same road. */
const ALIAS: [RegExp, string][] = [[/\bmartin l(uther)? king( jr| junior)?\b/, 'martin luther king'], [/\b(upper|lower) great (highway|hwy)\b/, 'great highway'], [/\b(stow|blue heron) lake\b.*/, 'blue heron lake'], [/.*\btea garden\b.*/, 'tea garden'], [/\bnancy pelosi\b.*|\bmiddle ?(dr(ive)? )?(east|west)\b.*/, 'middle'], [/\b(chain of lakes)\b.*/, '$1'], [/\bterry (a\.? )?fran[cç]ois\b/, 'terry francois'], [/\bcolin p\.? kelly( jr\.?| junior)?\b/, 'colin p kelly'], [/\bdaniel burnham\b/, 'hemlock']]
const plain = (name: string) => ALIAS.reduce((s, [a, b]) => s.replace(a, b), name.toLowerCase()).replace(/\b(street|highway|hwy|st|avenue|ave|av|boulevard|blvd|road|rd|terrace|ter|lane|ln|alley|aly|al|place|pl|terr|way|wy|drive|dr|court|ct|park)\b\.?/g, '').replace(/\b0+(\d)/g, '$1').replace(/[^a-z0-9]/g, '')
const COMPASS: Record<string, number> = { E: 0, N: Math.PI / 2, W: Math.PI, S: -Math.PI / 2 }
const RANK: Bikeway[] = ['none', 'shared', 'lane', 'buffered', 'separated', 'path']
const day = (p: Record<string, string | null>) => (p.data_as_of ?? '').slice(0, 10)
const toBike = (p: Record<string, string | null>): PackBike => ({
  type: p.facility_t === 'CLASS I' ? 'path' : p.facility_t === 'CLASS IV' ? 'separated' : p.facility_t === 'CLASS III' ? 'shared' : p.buffered === 'YES' ? 'buffered' : 'lane',
  parkingBarrier: /PARKING/.test(p.barrier ?? ''), barrier: (p.barrier ?? '').toLowerCase(), year: Math.max(Number(p.update_yr) || 0, Number(p.install_yr) || 0), disputed: false, date: day(p),
})

export async function sanFrancisco({ raw, taken, pt, toLonLat, inArea, osm }: Frame): Promise<Records> {
  const read = (file: string): Feature[] => JSON.parse(raw(`${file}.geojson`).toString()).features.filter((f: Feature) => f.geometry || f.properties.latitude)
  /** A record that touches both boxes was fetched twice: once is enough. */
  const features = (name: string): Feature[] => { const seen = new Set<string>(); return [...read(name), ...read(name + PART)].filter((f) => { const key = `${f.properties.treeid ?? ''}|${f.properties.objectid ?? ''}|${JSON.stringify(f.geometry)}`; return !seen.has(key) && seen.add(key) }) }
  const lines = (f: Feature) => linesOf(f, pt)
  /** Height by longitude and latitude. */
  const open = (name: string): Promise<Height> => openPicture(raw(name))

  // ---------- Ground. The sea is level: below it the survey holds the bed of the bay, which nobody sees.
  const pieces = await Promise.all(SURVEY.map((t) => open(t.name))), farLand = await open('ground-far.tif')
  const roof = roofHeights(readCanopy(raw(`roofs${PART}.bin.gz`))), shore: Osm[] = JSON.parse(raw(`shore${PART}.json`).toString()).elements, piers = readPiers(shore, pt, roof.at), pier = onPier(piers)
  const far: Height = (x, y) => Math.max(0, farLand(...toLonLat(x, y))), surface: Height = (x, y) => { const [lon, lat] = toLonLat(x, y), k = pieceAt(lon, lat); return k < 0 ? far(x, y) : Math.max(0, pieces[k](lon, lat), pier(x, y)) }

  // ---------- Buildings: the city's of 2010, and downtown, where most towers are newer, the map's outlines with the laser survey's heights
  const box = (b: typeof DOWNTOWN) => [...pt([b.west, b.south]), ...pt([b.east, b.north])], [w0, s0, e0, n0] = box(DOWNTOWN), [w1, s1, e1, n1] = box(WEST)
  const old = (p: Vec) => p[0] > w1 && p[0] < e1 && p[1] > s1 && p[1] < n1, core = (p: Vec, pad = 0) => p[0] > w0 - pad && p[0] < e0 + pad && p[1] > s0 - pad && p[1] < n0 + pad, newer = (p: Vec) => core(p) || (core(p, 150) && !old(p))
  const towers = readBuildings(JSON.parse(raw(`buildings${PART}.json`).toString()).elements, pt, newer, surface, roof.at), over = new Grid<Building>(40)
  for (const b of towers) { const xs = b.ring.map((p) => p[0]), ys = b.ring.map((p) => p[1]); over.add(b, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) }
  /** The highest point of each building of 2010, by its outline: `h` is only the middle of its roofs. */
  const tops = new Map<Vec[], number>()
  const older = read('buildings').flatMap((f) => f.geometry.coordinates.map((poly: number[][][]) => {
    const rings = poly.map((r) => simplify(r.slice(0, -1).map(pt), 0.2)).filter((r) => r.length >= 3)
    if (rings[0]) tops.set(rings[0], cm(Number(f.properties.hgt_maxcm) / 100))
    return { ring: rings[0], holes: rings.slice(1).filter((r) => Math.abs(area(r)) > 4), h: cm(Number(f.properties.hgt_median_m)) }
  })).filter((b) => {
    if (!b.ring || Math.abs(area(b.ring)) <= 6 || b.h < 2 || newer(b.ring[0])) return false
    // Where the two sources meet, a building is not drawn twice.
    const mid: Vec = [b.ring.reduce((t: number, p: Vec) => t + p[0], 0) / b.ring.length, b.ring.reduce((t: number, p: Vec) => t + p[1], 0) / b.ring.length]
    return ![...over.near(...mid, ...mid)].some((o) => inside(mid, o.ring))
  }) as Building[]
  const buildings = [...older, ...towers], factsTally: Record<string, number> = {}
  {
    const rows = (name: string) => JSON.parse(raw(name).toString()), outside = (lon: number, lat: number) => !(lat < WEST.north && lat > WEST.south && lon > WEST.west && lon < WEST.east), seen = new Set<string>()
    const roll = [...rows('roll.json'), ...rows(`roll${PART}.json`).filter((r: any) => r.the_geom && outside(r.the_geom.coordinates[0], r.the_geom.coordinates[1]))]
    const parcels = [...read('parcels'), ...read(`parcels${PART}`)].filter((f) => !seen.has(f.properties.blklot!) && !!seen.add(f.properties.blklot!)).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((poly: number[][][]) => ({ id: f.properties.blklot!, ring: poly[0].slice(0, -1).map(pt) })))
    const tall = rows('tall.json').map((r: any) => ({ facts: { walls: wallsOf(r.facade_material) }, ring: (r.polygon.type === 'Polygon' ? r.polygon.coordinates[0] : r.polygon.coordinates[0][0]).slice(0, -1).map(pt) })).map((t: any) => (t.facts.walls ? t : { ...t, facts: {} }))
    giveSanFrancisco(buildings, pt, roll, parcels, tall, fromMap([...rows('facades.json').elements, ...rows(`buildings${PART}.json`).elements], pt), factsTally)
  }

  /** How far a record's line may lie from its street, metres. One line stands for both roadways of the Embarcadero, 40 m across. */
  const FAR = 25
  /** For one edge: the records whose line runs along it, by the share of the edge they cover. */
  function joiner(rows: { f: Feature; name: string }[]) {
    const g = new Grid<{ row: number; line: Line }>(30)
    rows.forEach(({ f }, row) => { for (const line of lines(f)) { const xs = line.pts.map((p) => p[0]), ys = line.pts.map((p) => p[1]); g.add({ row, line }, Math.min(...xs) - FAR, Math.min(...ys) - FAR, Math.max(...xs) + FAR, Math.max(...ys) + FAR) } })
    return (edge: PackEdge) => {
      const line = new Line(edge.pts), cover = new Map<number, number>(), want = plain(edge.name), N = 7
      for (let k = 0; k < N; k++) {
        const q = line.place((line.length * (k + 0.5)) / N)
        for (const { row, line: l } of g.near(q.p[0], q.p[1], q.p[0], q.p[1])) {
          if (want !== plain(rows[row].name)) continue
          const hit = l.nearest(q.p), turn = Math.abs(angleDiff(hit.heading, q.heading))
          if (hit.d < FAR && Math.min(turn, Math.PI - turn) < 0.45 && hit.s > -1) cover.set(row, (cover.get(row) ?? 0) + (hit.d < FAR - 0.1 && ((hit.s > 0.5 && hit.s < l.length - 0.5) || hit.d < 3) ? 1 / N : 0))
        }
      }
      return [...cover].filter(([, c]) => c > 0.4).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([row]) => rows[row].f)
    }
  }
  /** The date most rows carry. The newest would make old records look fresh. */
  const asOf = (fs: Feature[]) => { const c = count(fs, (f) => day(f.properties)); return Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b))[0] ?? '' }
  const bikeRows = features('bikeways'), speedRows = features('speeds')
  const bikeFor = joiner(bikeRows.map((f) => ({ f, name: f.properties.streetname ?? '' }))), speedFor = joiner(speedRows.map((f) => ({ f, name: `${f.properties.street} ${f.properties.st_type ?? ''}` })))
  const dropped = { 'against a one-way street': 0 }, usedBike = new Set<Feature>(), offRoad = new Set<Feature>(), besideOnly = new Set<number>(), disputes: string[] = [], droppedAt: Record<string, number> = {}
  const signalRows = features('signals').filter((f) => f.properties.type === 'SIGNAL'), stopRows = features('stops'), stopsLost: string[] = [], stopsLostAt: Vec[] = []

  // ---------- City records joined to streets by name, position and direction
  let placed = 0, stopsShared = 0, stopsMoved = 0, unmatched = 0
  const signs = [...new Map([...JSON.parse(raw('signs.json').toString()).elements, ...JSON.parse(raw(`signs${PART}.json`).toString()).elements].map((o: Osm) => [o.id, o])).values()] as Osm[], mapSigns = { 'on the map and on record': 0, 'on the map only, now not known': 0, 'other ways into an all-way stop on the map, now not known': 0, 'at a light, or fits no street end': 0 }
  const fit: Records['fit'] = (streets, data) => {
    const { edges, nodes } = streets, turnedRound = new Set<number>()
    edges.forEach((edge, id) => {
      if (edge.kind !== 'street' || !edge.name) return
      const line = new Line(edge.pts), first = line.pts[0], last = line.pts[line.pts.length - 1], heading = Math.atan2(last[1] - first[1], last[0] - first[0])
      const sides: { f: PackBike[]; b: PackBike[] } = { f: [], b: [] }, contra = new Set<PackBike>()
      for (const row of bikeFor(edge)) {
        usedBike.add(row)
        // Class I is a path away from the road by definition. The map draws the path itself, so the road beside it gets nothing from this record.
        if (row.properties.facility_t === 'CLASS I') { offRoad.add(row); besideOnly.add(id); continue }
        const d = COMPASS[(row.properties.dir ?? '').toUpperCase()], bike = toBike(row.properties)
        if (row.properties.contraflow === 'YES') contra.add(bike)
        // Records near a right angle to their own compass letter cannot be given a direction, so they count for both.
        const along = d === undefined ? 0 : Math.cos(angleDiff(heading, d))
        if (d === undefined || Math.abs(along) < 0.2) { sides.f.push(bike); sides.b.push(bike) } else sides[along > 0 ? 'f' : 'b'].push(bike)
      }
      // A lane against the traffic belongs to the roadway whose traffic it runs against, and to no other. Two records for one way of a divided street, and none for the other, are a wrong compass letter: nobody can say which.
      if (edge.oneway) {
        sides.f = sides.f.filter((x) => !contra.has(x)); if (sides.b.some((x) => contra.has(x))) sides.b = sides.b.filter((x) => contra.has(x))
        if (!sides.f.length && sides.b.filter((x) => !contra.has(x)).length > 1) turnedRound.add(id)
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
      // Where the map does not say at which kerb, two of the same kind and year, one of them against the traffic, are one bikeway on the right.
      if (edge.oneway && !edge.bikeBoth && f?.type === 'separated' && b?.type === 'separated' && f.year === b.year && sides.b.some((x) => contra.has(x))) edge.bikeBoth = edge.bikeLeft ? 'left' : 'right'
      if (f || b) data.bike[id] = { f, b }
      const v = speedFor(edge).map((r) => ({ mph: Number(r.properties.speedlimit), date: day(r.properties) })).filter((x) => x.mph !== 99).sort((a, b) => b.mph - a.mph)
      if (v.length) data.speed[id] = v[0].mph > 0 ? { mph: v[0].mph, assumedDefault: false, date: v[0].date } : { mph: 25, assumedDefault: true, date: v[0].date }
    })
    // A record that runs along a street but was not matched to it by name: then nobody may say that the street has no bikeway.
    {
      const lost = bikeRows.filter((f) => !usedBike.has(f)).flatMap(lines), g = new Grid<Line>(30)
      for (const l of lost) { const xs = l.pts.map((p) => p[0]), ys = l.pts.map((p) => p[1]); g.add(l, Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12) }
      // The next pieces of the same roadway, when the crooked record reaches them no better: up to the next piece that has one.
      const at = nodes.map(() => [] as number[]); edges.forEach((e, i) => { at[e.a].push(i); at[e.b].push(i) })
      for (const id of turnedRound) for (const n of [edges[id].a, edges[id].b]) for (const i of at[n]) if (edges[i].kind === 'street' && edges[i].oneway && edges[i].name === edges[id].name && !data.bike[i]) turnedRound.add(i)
      data.bikeUnsure = edges.flatMap((edge, id) => {
        if (edge.kind !== 'street' || data.bike[id]) return []
        if (turnedRound.has(id)) return [id]
        const line = new Line(edge.pts), near = [0.25, 0.5, 0.75].filter((k) => { const q = line.place(line.length * k); return [...g.near(q.p[0], q.p[1], q.p[0], q.p[1])].some((l) => { const h = l.nearest(q.p); return h.d < 12 && Math.abs(Math.cos(h.heading - q.heading)) > 0.9 }) })
        return near.length > 1 ? [id] : []
      })
      data.beside = [...besideOnly].filter((id) => !data.bike[id])
    }
    unmatched = data.bikeUnsure!.length
    data.signals = signalRows.map((f) => pt(f.geometry.coordinates))
    const FACING: Record<string, number> = { EB: 0, NB: Math.PI / 2, WB: Math.PI, SB: -Math.PI / 2 }
    const stopKeys = new Set<string>()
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
        else if (!turned(want, cross, p) || !place(p, cross, want, FACING[f.properties.st_facing ?? ''])) { stopsLostAt.push(p); stopsLost.push(`${f.properties.street} at ${f.properties.x_street}, ${f.properties.st_facing}`) }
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
      data.stops = [...stopKeys].map((k) => { const [edge, node] = k.split(':').map(Number); return { node, edge } }).sort((a, b) => a.edge - b.edge || a.node - b.node); placed = data.stops.length
      // Near a record that found no street, nobody may say that there is no sign.
      // Signs on the map are only compared with the city's, never used in their place. Where the map has one and the city's list does not, nobody can tell which is right.
      const doubt = new Set<string>()
      for (const o of signs) {
        const p = pt([o.lon!, o.lat!])
        let best = 30, key = ''
        for (const e of g.near(p[0], p[1], p[0], p[1])) { const h = e.line.nearest(p); if (e.src.kind === 'street' && h.d < 3) for (const dir of [1, -1] as const) {
          const a = g.approachOf(e.id, dir), left = dir === 1 ? e.line.length - h.s : h.s
          if (a && g.carMay(e, dir) && left < best && g.junctions[a.junction].approaches.length > 2 && !g.junctions[a.junction].signal) { best = left; key = `${e.id}:${g.end(e, dir)}` }
        } }
        if (!key) mapSigns['at a light, or fits no street end']++; else if (stopKeys.has(key)) mapSigns['on the map and on record']++; else { mapSigns['on the map only, now not known']++; doubt.add(key) }
        // An all-way stop on the map is about every street that comes in.
        if (key && o.tags?.stop === 'all') { const node = Number(key.split(':')[1]), j = g.junctions[g.junctionOf[node]!]; if (j) for (const a of j.approaches) { const k = `${a.edge}:${g.end(g.edges[a.edge], a.dir)}`; if (edges[a.edge].kind === 'street' && g.carMay(g.edges[a.edge], a.dir) && !stopKeys.has(k) && !doubt.has(k)) { mapSigns['other ways into an all-way stop on the map, now not known']++; doubt.add(k) } } }
      }
      const lost = stopsLostAt.map((p) => g.junctions.filter((j) => !j.signal && dist(j.p, p) < 40).sort((a, b) => dist(a.p, p) - dist(b.p, p))[0]).filter((j) => j !== undefined)
      for (const j of new Set(lost)) for (const a of j.approaches) { const key = `${a.edge}:${g.end(g.edges[a.edge], a.dir)}`; if (edges[a.edge].kind === 'street' && !stopKeys.has(key)) doubt.add(key) }
      data.unsure = [...doubt].map((k) => { const [edge, node] = k.split(':').map(Number); return { node, edge } }).sort((a, b) => a.edge - b.edge || a.node - b.node); data.partial = true
    }
    data.crosswalks = features('crosswalks').filter((f) => f.properties.continental === 'YES').map((f) => pt(f.geometry.coordinates))
  }
  let unsized = 0
  const treesLeft = { 'a stump, an empty site or a shrub': 0, 'no name and no trunk size': 0 }, inchesOf = (f: Feature) => Math.max(0, Math.round(Number(f.properties.mapdbh)) || 0), nameOf = (f: Feature) => String(f.properties.species ?? '').trim()
  const trees: Records['trees'] = () => {
    const rows = features('trees').filter((f) => {
      const kind = treeKind(nameOf(f))
      if (kind === 'none') { treesLeft['a stump, an empty site or a shrub']++; return false }
      if (kind === 'unnamed' && !inchesOf(f)) { treesLeft['no name and no trunk size']++; return false }
      return true
    }), species = [...new Set(rows.map(nameOf))].sort(), speciesAt = new Map(species.map((name, i) => [name, i]))
    const trees = rows.map((f) => {
      const p = pt([Number(f.properties.longitude), Number(f.properties.latitude)])
      return [p[0], p[1], inchesOf(f), speciesAt.get(nameOf(f))!] as [number, number, number, number]
    }).filter((t) => inArea([t[0], t[1]], 0)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    unsized = trees.filter((t) => !t[2]).length
    return { trees, species }
  }
  const parkTrees: Records['parkTrees'] = (areas, { trees: street, buildings }, stand, mapped, ground) => {
    const at = (ok: (t: Record<string, string>) => boolean) => mapped.filter((o) => o.type === 'node' && ok(o.tags ?? {})).map((o) => pt([o.lon!, o.lat!])), canopy = readCanopy(raw('canopy.bin.gz')), read = areas.filter((a) => a.name in PLANTING)
    // Two surveys of parks, one for each box. Where they overlap, the first one counts.
    const land: Height = (x, y) => ground.height(x, y), found = findTrees(canopy, land, areas, buildings), known = new Grid<Vec>(8)
    for (const t of found) known.add(t.p, ...t.p, ...t.p)
    const more = findTrees(readCanopy(raw(`canopy${PART}.bin.gz`)), land, areas, buildings).filter((t) => !old(t.p) && ![...known.around(t.p, 3)].some((o) => dist(o, t.p) < 3))
    const { trees, left } = plant([...found, ...more], areas, street, stand, at((t) => t.man_made === 'mast' || t.man_made === 'flagpole' || t.highway === 'street_lamp'), at((t) => t.natural === 'tree' && t.leaf_type === 'broadleaved'))
    return { trees, left, observed: canopy.observed[1], unread: trees.filter((t) => !read.some((a) => inside([t[0], t[1]], a.ring))).length }
  }
  const tally: Records['tally'] = {
    get bikeways() { return { 'bikeway records': { joined: usedBike.size, 'not joined': bikeRows.length - usedBike.size }, 'city path records beside a road, left to the map': offRoad.size, 'streets beside a bikeway record that was not matched, shown as unknown': unmatched } },
    get joins() { return { 'building heights downtown from': heightsFrom, 'what records say of buildings': factsTally, 'parts of towers left out as cranes': cranes.left, 'bikeway records dropped': dropped, 'bikeway disputes': disputes.length, 'stop signs': { records: stopRows.length, approaches: placed, 'not placed': stopsLost.length, 'compared with the map': mapSigns, 'shared with a roadway beside': stopsShared, 'moved to before the first of two roadways': stopsMoved } } },
    get trees() { return { 'left out': treesLeft, 'trunk size unknown': unsized } },
  }
  const layers = new Map(osm.filter((o) => o.type === 'way' && o.tags?.bridge).map((o) => [o.id, Number(o.tags!.layer) || 1]))
  return {
    surface, far, sea: true, buildings, peak: (ring) => tops.get(ring), piers, passages: passages(osm, pt), road: readRoads(surface, roof.at, roof.covers, osm.filter((o) => o.type === 'way' && o.tags?.tunnel === 'yes' && o.geometry && ['primary', 'secondary', 'tertiary', 'residential'].includes(o.tags.highway)).flatMap((o) => [o.geometry![0], o.geometry![o.geometry!.length - 1]]).map((g) => pt([g.lon, g.lat]))), decks: (graph, land) => readDecks(graph, land, roof.at, roof.covers, layers), plain, fit, trees, parkTrees, tally,
    dates: { parkTrees: '', bikeways: asOf(bikeRows), speeds: asOf(speedRows), stops: asOf(stopRows), signals: asOf(signalRows), buildings: '2010; downtown 2023' },
    kerbside: features('bikeways').filter((f) => f.properties.facility_t === 'CLASS IV').flatMap((f) => lines(f).map((line) => ({ line, name: plain(f.properties.streetname ?? '') }))),
    sources: {
      streets: { name: '© OpenStreetMap contributors', licence: 'ODbL 1.0', taken: taken('osm.json'), url: 'https://www.openstreetmap.org/copyright' },
      city: { name: 'DataSF, City and County of San Francisco', licence: 'PDDL', taken: taken('bikeways.geojson'), url: 'https://data.sf.gov' },
      ground: { name: 'USGS 3D Elevation Program', licence: 'Public domain', taken: taken(SURVEY[0].name), url: 'https://www.usgs.gov/3d-elevation-program' },
      buildings: { name: 'DataSF building footprints of 2010; downtown, outlines © OpenStreetMap contributors', licence: 'PDDL; ODbL 1.0', taken: taken(`buildings${PART}.json`), url: 'https://data.sf.gov' },
      roofs: { name: 'USGS 3D Elevation Program, laser survey CA_SanFrancisco_1_B23: heights of buildings, piers and bridges downtown', licence: 'Public domain', taken: taken(`roofs${PART}.bin.gz`), url: 'https://www.usgs.gov/3d-elevation-program' },
      roll: { name: 'San Francisco Assessor-Recorder, property tax roll of 2025: year, floors and use of each parcel', licence: 'PDDL', taken: taken('roll.json'), url: 'https://data.sf.gov/d/wv5m-vpq2' },
      tall: { name: 'San Francisco Tall Building Inventory: walls of tall buildings', licence: 'PDDL', taken: taken('tall.json'), url: 'https://data.sf.gov/d/5kya-mfst' },
      parks: { name: '© OpenStreetMap contributors, things in parks', licence: 'ODbL 1.0', taken: taken('parks.json'), url: 'https://www.openstreetmap.org/copyright' },
      parkTrees: { name: 'USGS 3D Elevation Program, laser survey CA_SanFrancisco_1_B23', licence: 'Public domain', taken: taken('canopy.bin.gz'), url: 'https://www.usgs.gov/3d-elevation-program' },
    },
    licence: 'streets.json, city.json, ground.bin, skyline.json and tiles contain information from OpenStreetMap, © OpenStreetMap contributors, and are available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).\ncity.json is DataSF records (Public Domain Dedication and License) joined and fitted to OpenStreetMap streets. tiles holds DataSF buildings and trees, moved or left out to fit those streets, downtown buildings with OpenStreetMap outlines and heights from a USGS 3D Elevation Program laser survey (public domain), park trees found in a USGS 3D Elevation Program laser survey (public domain), shop names, things in parks, and walls, colours and roofs of some buildings from OpenStreetMap, and the year, floors, use and walls of buildings from the city\'s tax roll, parcels and tall building inventory (DataSF, Public Domain Dedication and License). ground.bin is USGS 3D Elevation Program heights (public domain) shaped along OpenStreetMap streets and piers. skyline.json repeats the tallest buildings of tiles.\nfar.bin: USGS 3D Elevation Program, public domain.\nMade by pipeline/build.ts in the project this pack comes with.\n',
    joins: () => {
      console.log('not joined:', bikeRows.filter((f) => !usedBike.has(f)).map((f) => `${f.properties.streetname} ${f.properties.from_st}-${f.properties.to_st} ${f.properties.dir}`))
      console.log('stops not placed:', stopsLost); console.log('disputes:', disputes); console.log('dropped:', droppedAt)
    },
  }
}
