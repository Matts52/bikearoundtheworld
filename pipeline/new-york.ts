// New York: the city's own records, USGS ground and a laser survey of its bridges, as the build needs them.
// Bikeways, speed limits, stop signs, buildings and trees: the city. Streets, traffic lights, crosswalks and turn bans: OpenStreetMap.
// The city publishes no list of its traffic lights, so the game says they are the map's.
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, area, dist, Grid, Line, simplify } from '../src/geo/polyline.ts'
import { LaneGraph } from '../src/world/graph.ts'
import type { Bikeway, PackBike, PackEdge } from '../src/world/pack.ts'
import { treeKind } from '../src/world/street-trees.ts'
import { bridges } from './bridges.ts'
import { readCanopy } from './canopy.ts'
import { fromMap, giveNewYork } from './facts.ts'
import { type Building, cm, count, type Feature, type Frame, linesOf, type Records } from './frame.ts'
import { fromNewYorkFeet } from './lambert.ts'
import { NEW_YORK_SURVEY, newYorkPieceAt } from './pilot-area.ts'
import { beyond, onMap } from './sights.ts'
import { openPicture } from './usgs.ts'

const FOOT = 0.3048
const SHORT: Record<string, string> = {
  street: 'st', avenue: 'av', ave: 'av', road: 'rd', place: 'pl', court: 'ct', drive: 'dr', boulevard: 'blvd', plaza: 'plz', square: 'sq', bridge: 'br', lane: 'ln', terrace: 'ter', saint: 'st',
  east: 'e', west: 'w', north: 'n', south: 's', first: '1', second: '2', third: '3', fourth: '4', fifth: '5', sixth: '6', seventh: '7', eighth: '8',
}
/** Names the city and the map write differently for the same street. */
const ALIAS: Record<string, string> = { 'av of the americas': '6 av', '7 av s': '7 av', 'delancey st n': 'delancey st', 'delancey st s': 'delancey st', 'mac dougal st': 'macdougal st', 'laguardia pl': 'la guardia pl', 'franklin d roosevelt dr': 'fdr dr', 'e houston st': 'houston st', 'w houston st': 'houston st' }
/** "E 10 ST", "EAST   10 STREET", "10 ST" and "East 10th Street" are one street: East and West meet end to end at Fifth Avenue, and the records often leave them out. 1st Street and 1st Avenue are not. */
export const plain = (name: string) => { const s = name.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).map((w) => { const v = w.replace(/^(\d+)(st|nd|rd|th)$/, '$1'); return SHORT[v] ?? v }).join(' '); const known = ALIAS[s] ?? s; return known.replace(/^[ew] (?=\d)/, '') }

const RANK: Bikeway[] = ['none', 'shared', 'lane', 'buffered', 'separated', 'path']
/** The city's words for what is on one side of a street. What is not here is no place on the road: a sidewalk, a plaza, a greenway. */
const FACILITY: Record<string, Bikeway> = { Protected: 'separated', 'Conventional Buffered': 'buffered', 'Curbside Buffered': 'buffered', Conventional: 'lane', Curbside: 'lane', Shared: 'shared', 'Signed Route': 'shared', 'Wide Parking Lane': 'shared', Link: 'shared' }
/** Which way traffic goes that meets a sign: the record says which way the sign's face looks. */
const FACING: Record<string, number> = { East: Math.PI, North: -Math.PI / 2, West: 0, South: Math.PI / 2 }
/** Not a building that stands on the ground: a bridge between two others, or one not built yet. */
const NOT_STANDING = (p: Feature['properties']) => p.feature_code === '2110' || p.feature_code === '1003' || /^Marked for Construction|^Demolition/.test(p.last_status_type ?? '')

/** On one of the great bridges. The map leaves their stone approaches out, but they stand as high as the bridge does. */
export const onBridge = (t: Record<string, string>) => (t.bridge !== undefined && t.bridge !== 'no') || /^(Brooklyn|Manhattan|Williamsburg) Bridge( Bicycle Path)?$/.test(t.name ?? '')

interface Sign { on_street?: string; from_street?: string; facing_direction?: string; order_completed_on_date?: string; sign_x_coord: string; sign_y_coord: string }
interface Tree { dbh?: string; genusspecies?: string; tpcondition?: string; location: { coordinates: [number, number] } }

export async function newYork({ raw, taken, pt, toLonLat, inArea, osm }: Frame): Promise<Records> {
  const features = (name: string): Feature[] => JSON.parse(raw(`${name}.geojson`).toString()).features.filter((f: Feature) => f.geometry)
  /** When the city last changed a list whose rows carry no dates. */
  const changed = (id: string) => new Date(JSON.parse(raw(`${id}.about.json`).toString()).rowsUpdatedAt * 1000).toISOString().slice(0, 10)
  const bikesOf = changed('mzxg-pwib'), speedsOf = changed('5mad-ntua'), mapped = taken('osm.json').slice(0, 10)

  for (const { tags: t } of osm) if (t?.highway) {
    if (onBridge(t)) t.bridge ??= 'yes'
    // `use_sidepath` on the roadway of a bridge, and on the ramps to it: bikes have a path of their own, and no place here.
    if (t.bicycle === 'use_sidepath' && t.highway.startsWith('trunk')) t.bicycle = 'no'
  }

  // ---------- Ground, and the laser survey along the bridges
  const pieces = await Promise.all(NEW_YORK_SURVEY.map((t) => openPicture(raw(t.name)))), farLand = await openPicture(raw('ground-far.tif'))
  const bare = (x: number, y: number) => { const [lon, lat] = toLonLat(x, y); return pieces[newYorkPieceAt(lon, lat)](lon, lat) }
  // Where a highway dives under a street the survey has cut the street away, down to the highway. There the ground runs straight from one rim to the other.
  const sunk = new Grid<Line>(40)
  for (const o of osm) if (o.type === 'way' && o.geometry && /^(motorway|trunk)/.test(o.tags?.highway ?? '') && (o.tags!.tunnel ?? 'no') !== 'no') { const l = new Line(o.geometry.map((g) => pt([g.lon, g.lat]))), xs = l.pts.map((p) => p[0]), ys = l.pts.map((p) => p[1]); sunk.add(l, Math.min(...xs) - 14, Math.min(...ys) - 14, Math.max(...xs) + 14, Math.max(...ys) + 14) }
  // The highway itself is under the ground there, and is left out: the game draws no tunnels.
  for (const { tags: t } of osm) if (/^(motorway|trunk)/.test(t?.highway ?? '') && (t!.tunnel ?? 'no') !== 'no') delete t!.highway
  const surface = (x: number, y: number) => {
    const z = bare(x, y); let best = z
    for (const l of sunk.near(x, y, x, y)) {
      const h = l.nearest([x, y]); if (h.d > 14 || h.s <= 0 || h.s >= l.length) continue
      const rim = (way: number) => { let top = { d: 0, z }; for (let d = 2; d <= 34; d += 2) { const at = bare(x - Math.sin(h.heading) * way * d, y + Math.cos(h.heading) * way * d); if (at > top.z + 0.1) top = { d, z: at } } return top }
      const a = rim(1), b = rim(-1); if (a.z > z + 2 && b.z > z + 2) best = Math.max(best, a.z + ((b.z - a.z) * a.d) / (a.d + b.d))
    }
    return best
  }
  const laser = readCanopy(raw('bridges.bin.gz')), roof = (x: number, y: number) => { const i = Math.floor(x - laser.x), j = Math.floor(y - laser.y), z = i < 0 || j < 0 || i >= laser.nx || j >= laser.ny ? -32768 : laser.z[j * laser.nx + i]; return z === -32768 ? NaN : z / 100 }
  const { road, decks } = bridges(surface, roof, 90)

  // ---------- Buildings: one outline and the height of its roof, so a tower on a wide base is drawn as wide as its base
  let noHeight = 0
  const outlines = features('buildings').filter((f) => !NOT_STANDING(f.properties)).flatMap((f) => f.geometry.coordinates.map((poly: number[][][]) => {
    const rings = poly.map((r) => simplify(r.slice(0, -1).map(pt), 0.2)).filter((r) => r.length >= 3), h = Number(f.properties.height_roof) * FOOT
    return { ring: rings[0], holes: rings.slice(1).filter((r) => Math.abs(area(r)) > 4), h: cm(h), bin: f.properties.bin ?? '', garage: f.properties.feature_code === '5110' }
  })).filter((b: Building) => { if (!b.ring || Math.abs(area(b.ring)) <= 6 || !inArea(b.ring[0], 150)) return false; if (!(b.h >= 2)) { noHeight++; return false } return true })
  const rows = (name: string) => JSON.parse(raw(`${name}.json`).toString()), factsTally: Record<string, number> = {}
  const buildings = giveNewYork(outlines, { footprints: rows('footprints'), lots: rows('lots'), historic: rows('historic') }, fromMap(rows('facades').elements, pt), factsTally)

  // ---------- Records joined to streets by name, place and direction
  const joiner = (rows: { name: string; lines: Line[] }[]) => {
    const g = new Grid<{ row: number; line: Line }>(30)
    rows.forEach(({ lines }, row) => { for (const line of lines) { const xs = line.pts.map((p) => p[0]), ys = line.pts.map((p) => p[1]); g.add({ row, line }, Math.min(...xs) - 18, Math.min(...ys) - 18, Math.max(...xs) + 18, Math.max(...ys) + 18) } })
    /** `way` is 1 where the record's line runs as the street does, -1 where it runs against it. */
    return (edge: PackEdge): { row: number; way: 1 | -1; share: number }[] => {
      const line = new Line(edge.pts), want = plain(edge.name), cover = new Map<number, { share: number; way: number }>(), N = 7
      for (let k = 0; k < N; k++) {
        const q = line.place((line.length * (k + 0.5)) / N)
        for (const { row, line: l } of g.near(q.p[0], q.p[1], q.p[0], q.p[1])) {
          if (want !== rows[row].name) continue
          const h = l.nearest(q.p), cos = Math.cos(h.heading - q.heading)
          if (h.d >= 18 || Math.abs(cos) < 0.9 || ((h.s <= 0.5 || h.s >= l.length - 0.5) && h.d >= 3)) continue
          const c = cover.get(row) ?? { share: 0, way: 0 }
          c.share += 1 / N; c.way += Math.sign(cos); cover.set(row, c)
        }
      }
      return [...cover].map(([row, c]) => ({ row, share: c.share, way: (c.way < 0 ? -1 : 1) as 1 | -1 })).sort((a, b) => b.share - a.share || a.row - b.row)
    }
  }
  const row = (f: Feature) => ({ f, name: plain(f.properties.street ?? ''), lines: linesOf(f, pt) })
  const bikeRows = features('bikeways').map(row), speedRows = features('speeds').map(row), bikeFor = joiner(bikeRows), speedFor = joiner(speedRows)
  const onRoad = (p: Feature['properties']) => p.onoffst === 'ON', usedBike = new Set<number>(), against: Record<string, number> = {}, disputes: string[] = []
  const signs: (Sign & { p: Vec })[] = (JSON.parse(raw('stops.json').toString()) as Sign[]).map((s) => ({ ...s, p: pt(fromNewYorkFeet(Number(s.sign_x_coord), Number(s.sign_y_coord))) })).filter((s) => inArea(s.p, 0))
  const signTally = { records: signs.length, placed: 0, 'at a traffic light on the map, not used': 0, 'not placed': 0, 'fits two streets, not placed': 0, 'street ends with a stop sign': 0 }, unsureTally = { 'no sign on record at the junction': 0, 'a stop sign on the map, none on record': 0, 'beside a stop sign that fits no street': 0, 'a stop sign that could be for either street': 0 }, agree = { 'on the map and on record': 0, 'on the map only': 0 }, lostSigns: string[] = []
  let unmatched = 0
  interface Piece { share: number; bike: PackBike }

  const fit: Records['fit'] = (streets, data) => {
    const { edges, nodes } = streets, besideOnly = new Set<number>()
    const paths = new Grid<Line>(30)
    for (const e of edges) if (e.kind === 'path' && e.cls === 'cycleway' && !e.oneway) { const xs = e.pts.map((p) => p[0]), ys = e.pts.map((p) => p[1]); paths.add(new Line(e.pts), Math.min(...xs) - 18, Math.min(...ys) - 18, Math.max(...xs) + 18, Math.max(...ys) + 18) }
    const pathBeside = (edge: PackEdge) => { const line = new Line(edge.pts); return [0.2, 0.5, 0.8].filter((k) => { const q = line.place(line.length * k); return [...paths.near(q.p[0], q.p[1], q.p[0], q.p[1])].some((l) => { const h = l.nearest(q.p); return h.d < 18 && Math.abs(Math.cos(h.heading - q.heading)) > 0.9 }) }).length > 1 }
    edges.forEach((edge, id) => {
      if (edge.kind !== 'street' || !edge.name) return
      const f: Piece[] = [], b: Piece[] = []
      // The map draws the bike paths of the bridges themselves; the roadways carry none.
      if (edge.bikeOk) for (const { row, way, share } of bikeFor(edge)) {
        usedBike.add(row)
        const p = bikeRows[row].f.properties
        // Off the road, the second kind is what is on the road beside it.
        // Both directions on one line, and the map draws that bikeway as a path of its own, which stays: then it is not on the road as well.
        const off = !onRoad(p), apart = !off && !edge.bikeBoth && p.ft_facilit === 'Protected' && p.tf_facilit === 'Protected' && pathBeside(edge)
        if (off || apart) besideOnly.add(id)
        if (apart) continue
        for (const [side, dir] of [[off ? p.ft2facilit : p.ft_facilit, way], [off ? p.tf2facilit : p.tf_facilit, -way]] as const) {
          if (!side) continue
          const type = FACILITY[side]
          if (!type) { besideOnly.add(id); continue }
          ;(dir === 1 ? f : b).push({ share, bike: { type, parkingBarrier: false, barrier: '', year: Number(p.instdate?.slice(0, 4)) || 0, disputed: false, date: bikesOf } })
        }
      }
      if (edge.oneway && !edge.bikeBack && b.length) { against[edge.name] = (against[edge.name] ?? 0) + 1; b.length = 0 }
      // The city cuts a street into shorter pieces than the map does, so what counts is how much of the street all records of one kind cover.
      // Records that disagree: take the newest; if equally new, the less protected, and say so.
      const pick = (pieces: Piece[]): PackBike | null => {
        const cover = (type: Bikeway) => pieces.filter((x) => x.bike.type === type).reduce((s, x) => s + x.share, 0), most = pieces.filter((x) => cover(x.bike.type) > 0.4), any = pieces.reduce((s, x) => s + x.share, 0) > 0.5
        const all = (most.length ? most : any ? pieces : []).map((x) => x.bike)
        if (!all.length) return null
        const newest = Math.max(...all.map((x) => x.year)), now = all.filter((x) => x.year === newest).sort((x, y) => RANK.indexOf(x.type) - RANK.indexOf(y.type)), disputed = new Set(all.map((x) => x.type)).size > 1
        if (disputed) disputes.push(`${edge.name}: ${[...new Set(all.map((x) => `${x.type} ${x.year}`))].join(' / ')}`)
        return { ...now[0], disputed }
      }
      const along = pick(f), back = pick(b)
      if (along || back) data.bike[id] = { f: along, b: back }
      // 0 is no limit on record. Unsigned streets have the limit the city gives them; where records differ the faster one counts.
      const v = speedFor(edge).filter((x) => x.share > 0.25).map((x) => speedRows[x.row].f.properties).map((p) => ({ mph: Number(p.postvz_sl), signed: p.postvz_sg?.toUpperCase() === 'YES' })).filter((x) => x.mph > 0).sort((x, y) => y.mph - x.mph || Number(y.signed) - Number(x.signed))
      if (v.length) data.speed[id] = { mph: v[0].mph, assumedDefault: !v[0].signed && v[0].mph === 25, date: speedsOf }
    })
    // A record that runs along a street but was not matched to it by name: then nobody may say that the street has no bikeway.
    {
      const g = new Grid<Line>(30)
      for (const [i, r] of bikeRows.entries()) if (!usedBike.has(i)) for (const l of r.lines) { const xs = l.pts.map((p) => p[0]), ys = l.pts.map((p) => p[1]); g.add(l, Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12) }
      data.bikeUnsure = edges.flatMap((edge, id) => {
        if (edge.kind !== 'street' || !edge.bikeOk || data.bike[id]) return []
        const line = new Line(edge.pts), near = [0.25, 0.5, 0.75].filter((k) => { const q = line.place(line.length * k); return [...g.near(q.p[0], q.p[1], q.p[0], q.p[1])].some((l) => { const h = l.nearest(q.p); return h.d < 12 && Math.abs(Math.cos(h.heading - q.heading)) > 0.9 }) })
        return near.length > 1 ? [id] : []
      })
      data.beside = [...besideOnly].filter((id) => !data.bike[id]?.f || !data.bike[id]?.b); unmatched = data.bikeUnsure.length
    }
    data.signals = osm.filter((o) => o.type === 'node' && o.tags?.highway === 'traffic_signals').map((o) => pt([o.lon!, o.lat!])).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    data.crosswalks = osm.filter((o) => o.type === 'node' && o.tags?.highway === 'crossing' && (o.tags['crossing:markings'] ? o.tags['crossing:markings'] !== 'no' : ['marked', 'zebra'].includes(o.tags.crossing))).map((o) => pt([o.lon!, o.lat!]))

    // ---------- Stop signs. A record gives a point beside the kerb, the way the face looks and the two streets that meet, but not which of them has to stop.
    const g = new LaneGraph(streets, data), stops = new Set<string>(), unsure = new Set<string>(), near = new Set<string>(), either = new Set<string>()
    const ends = g.junctions.filter((j) => j.approaches.length > 2).flatMap((j) => j.approaches.map((a) => { const e = g.edges[a.edge]; return { j, a, e, n: g.end(e, a.dir), name: plain(e.src.name) } })).filter(({ e, a }) => e.src.kind === 'street' && (g.carMay(e, a.dir) || (a.dir === 1 ? e.src.busF : e.src.busB) > 0))
    const at = new Grid<(typeof ends)[number]>(40)
    for (const x of ends) at.add(x, nodes[x.n][0], nodes[x.n][1])
    for (const s of signs) {
      const way = FACING[s.facing_direction ?? ''], names = [s.on_street, s.from_street].map((x) => plain(x ?? ''))
      const hits = way === undefined ? [] : [...at.around(s.p, 45)].flatMap((x) => {
        const d = dist(nodes[x.n], s.p), along = Math.cos(angleDiff(x.a.heading, way))
        if (d > 45 || along < 0.6 || !names.includes(x.name)) return []
        // A sign stands before the junction it is for.
        const before = -((s.p[0] - nodes[x.n][0]) * Math.cos(x.a.heading) + (s.p[1] - nodes[x.n][1]) * Math.sin(x.a.heading))
        return [{ x, score: along - d / 60 + (before > -2 ? 0.25 : 0) }]
      }).sort((p, q) => q.score - p.score)
      if (!hits.length) { signTally['not placed']++; lostSigns.push(`${s.on_street} at ${s.from_street}, faces ${s.facing_direction}`)
        // Somebody has to stop here, and we cannot tell who.
        for (const x of at.around(s.p, 30)) if (!x.j.signal && dist(nodes[x.n], s.p) < 30) near.add(`${x.e.id}:${x.n}`)
        continue
      }
      const { x } = hits[0]
      if (x.j.signal) { signTally['at a traffic light on the map, not used']++; continue }
      // The compass is coarse and the streets stand askew: a sign that fits another street as well could be for either.
      const rival = hits.find((h) => h.x.name !== x.name && hits[0].score - h.score < 0.3)
      if (rival) { for (const h of [x, rival.x]) either.add(`${h.e.id}:${h.n}`); signTally['fits two streets, not placed']++; continue }
      signTally.placed++; stops.add(`${x.e.id}:${x.n}`)
    }
    signTally['street ends with a stop sign'] = stops.size
    for (const k of near) if (!stops.has(k)) { unsure.add(k); unsureTally['beside a stop sign that fits no street']++ }
    for (const k of either) if (!stops.has(k) && !unsure.has(k)) { unsure.add(k); unsureTally['a stop sign that could be for either street']++ }
    // Signs on the map are only compared with the city's, never used in their place.
    for (const o of osm) if (o.type === 'node' && o.tags?.highway === 'stop') {
      const p = pt([o.lon!, o.lat!])
      let best = 30, key = ''
      for (const e of g.near(p[0], p[1], p[0], p[1])) { const h = e.line.nearest(p); if (e.src.kind === 'street' && h.d < 3) for (const dir of [1, -1] as const) {
        const a = g.approachOf(e.id, dir), left = dir === 1 ? e.line.length - h.s : h.s
        if (a && g.carMay(e, dir) && left < best && g.junctions[a.junction].approaches.length > 2 && !g.junctions[a.junction].signal) { best = left; key = `${e.id}:${g.end(e, dir)}` }
      } }
      if (!key) continue
      if (stops.has(key)) agree['on the map and on record']++; else { agree['on the map only']++; if (!unsure.has(key)) unsureTally['a stop sign on the map, none on record']++; unsure.add(key) }
    }
    // The list holds the signs the city has worked on, and says nothing of a corner it has not. Where no street of a crossing has a sign or a light on record, nobody can tell who must stop.
    for (const j of g.junctions) {
      const here = ends.filter((x) => x.j === j && x.e.src.cls !== 'service'), keys = here.map((x) => `${x.e.id}:${x.n}`)
      if (j.signal || new Set(here.map((x) => x.name)).size < 2 || keys.some((k) => stops.has(k))) continue
      for (const k of keys) if (!unsure.has(k)) { unsure.add(k); unsureTally['no sign on record at the junction']++ }
    }
    // A path that enters a junction beside a street obeys the same sign.
    for (const j of g.junctions) for (const a of j.approaches) if (edges[a.edge].kind === 'path') for (const set of [stops, unsure]) if (j.approaches.some((o) => set.has(`${o.edge}:${g.end(g.edges[o.edge], o.dir)}`) && Math.cos(angleDiff(o.heading, a.heading)) > 0.85)) { set.add(`${a.edge}:${g.end(g.edges[a.edge], a.dir)}`); break }
    const list = (keys: Set<string>) => [...keys].map((k) => { const [edge, node] = k.split(':').map(Number); return { node, edge } }).sort((a, b) => a.edge - b.edge || a.node - b.node)
    data.stops = list(stops); data.unsure = list(unsure)
  }

  // ---------- Trees, those in parks too where the city looks after each one
  const treesLeft = { 'dead, a shrub or an empty site': 0 }
  let unsized = 0
  const inchesOf = (t: Tree) => Math.max(0, Math.round(Number(t.dbh)) || 0)
  /** The city writes `Latin - common`; the game reads `Latin :: Common`. */
  const nameOf = (t: Tree) => { const [latin, common] = (t.genusspecies ?? '').split(' - ').map((s) => s.trim()); return !latin || /^unknown/i.test(latin) ? 'Tree' : common ? `${latin} :: ${common[0].toUpperCase()}${common.slice(1)}` : latin }
  const trees: Records['trees'] = (graph) => {
    const rows = (JSON.parse(raw('trees.json').toString()) as Tree[]).filter((t) => { const gone = t.tpcondition === 'Dead' || treeKind(nameOf(t)) === 'none'; if (gone) treesLeft['dead, a shrub or an empty site']++; return !gone })
    const species = [...new Set(rows.map(nameOf))].sort(), at = new Map(species.map((name, i) => [name, i]))
    const out = rows.map((t) => { const p = pt(t.location.coordinates); return [p[0], p[1], inchesOf(t), at.get(nameOf(t))!] as [number, number, number, number] })
      .filter((t) => inArea([t[0], t[1]], 0) && ![...graph.near(t[0], t[1], t[0], t[1])].some((e) => e.src.bridge && e.line.nearest([t[0], t[1]]).d < e.section.left + 1)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    unsized = out.filter((t) => !t[2]).length
    return { trees: out, species }
  }
  const middleOf = (dates: string[]) => dates.sort()[dates.length >> 1] ?? ''
  return {
    beyond: [...beyond(rows('sights'), pt), ...onMap(rows('places').elements, pt)],
    surface, far: (x, y) => farLand(...toLonLat(x, y)), buildings, plain, fit, road, decks, trees,
    dates: { parkTrees: '', bikeways: bikesOf, speeds: speedsOf, stops: middleOf(signs.map((s) => (s.order_completed_on_date ?? '').slice(0, 10))), signals: mapped, buildings: taken('buildings.geojson') },
    kerbside: bikeRows.filter(({ f }) => onRoad(f.properties) && [f.properties.ft_facilit, f.properties.tf_facilit].includes('Protected')).flatMap(({ f, lines, name }) => lines.map((line) => ({ line, name, both: !!f.properties.ft_facilit && !!f.properties.tf_facilit }))), sides: true,
    tally: {
      get bikeways() { return { 'bikeway records': { joined: usedBike.size, 'not joined': bikeRows.length - usedBike.size }, 'streets beside a bikeway record that was not matched, shown as unknown': unmatched, 'one-way streets with a bikeway record for the other way, not used there': Object.values(against).reduce((s, n) => s + n, 0), 'bikeway disputes': disputes.length } },
      get joins() { return { 'stop signs': signTally, 'street ends where who must stop is not known': unsureTally, 'stop signs on the map, compared': agree, 'buildings with no height, left out': noHeight, 'what records say of buildings': factsTally } },
      get trees() { return { 'left out': treesLeft, 'trunk size unknown': unsized } },
    },
    sources: {
      streets: { name: '© OpenStreetMap contributors', licence: 'ODbL 1.0', taken: taken('osm.json'), url: 'https://www.openstreetmap.org/copyright' },
      city: { name: 'NYC Open Data', licence: 'NYC Open Data terms of use', taken: taken('bikeways.geojson'), url: 'https://opendata.cityofnewyork.us/overview/#termsofuse' },
      ground: { name: 'USGS 3D Elevation Program', licence: 'Public domain', taken: taken(NEW_YORK_SURVEY[0].name), url: 'https://www.usgs.gov/3d-elevation-program' },
      bridges: { name: `USGS 3D Elevation Program, laser survey NY_NewYorkCity, flown ${laser.observed.map((d) => d.slice(0, 4)).filter((y, i, all) => all.indexOf(y) === i).join(' to ')}`, licence: 'Public domain', taken: taken('bridges.bin.gz'), url: 'https://www.usgs.gov/3d-elevation-program' },
      footprints: { name: 'NYC Office of Technology and Innovation, year of each building', licence: 'NYC Open Data terms of use', taken: taken('footprints.json'), url: 'https://data.cityofnewyork.us/d/5zhs-2jue' },
      lots: { name: `NYC Department of City Planning, PLUTO ${rows('lots')[0].version}: floors and use`, licence: 'NYC Open Data terms of use', taken: taken('lots.json'), url: 'https://data.cityofnewyork.us/d/64uk-42ks' },
      historic: { name: 'NYC Landmarks Preservation Commission, buildings of landmarks and historic districts: walls', licence: 'NYC Open Data terms of use', taken: taken('historic.json'), url: 'https://data.cityofnewyork.us/d/gpmc-yuvp' },
    },
    licence: 'streets.json, city.json, ground.bin and tiles contain information from OpenStreetMap, © OpenStreetMap contributors, and are available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).\ncity.json also holds bikeways, speed limits and stop signs from the New York City Department of Transportation, fitted to OpenStreetMap streets; its traffic lights and crosswalks are OpenStreetMap\'s. tiles holds building outlines and roof heights from the New York City Office of Technology and Innovation and trees from the New York City Department of Parks and Recreation, moved or left out to fit those streets; the year of each building is from the same Office, its floors and use from the Department of City Planning (PLUTO), its walls from the Landmarks Preservation Commission or OpenStreetMap, which also gives colours and roofs. All through NYC Open Data (https://opendata.cityofnewyork.us), which gives no warranty of their completeness, accuracy or fitness for any purpose. This is not a City of New York product.\nground.bin is USGS 3D Elevation Program heights (public domain) shaped along OpenStreetMap streets; the bridge decks in city.json are from its laser survey of the city. far.bin: USGS 3D Elevation Program, public domain.\nMade by pipeline/build.ts in the project this pack comes with.\n',
    joins: () => { console.log('bikeways not joined:', count(bikeRows.filter((_, i) => !usedBike.has(i)), (r) => `${r.f.properties.street} ${r.f.properties.onoffst}`)); console.log('against one-way streets:', against); console.log('signs not placed:', lostSigns); console.log('disputes:', disputes) },
  }
}
