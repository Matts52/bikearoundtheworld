// San Francisco: DataSF's records and USGS heights, as the build needs them.
import { fromArrayBuffer } from 'geotiff'
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, area, dist, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { LaneGraph } from '../src/world/graph.ts'
import type { Bikeway, PackBike, PackEdge } from '../src/world/pack.ts'
import { treeKind } from '../src/world/street-trees.ts'
import { readCanopy } from './canopy.ts'
import { findTrees, plant } from './parks.ts'
import { PLANTING } from './planting.ts'
import { cm, count, type Feature, type Frame, type Height, linesOf, type Records } from './frame.ts'

const plain = (name: string) => name.toLowerCase().replace(/\b(street|st|avenue|ave|av|boulevard|blvd|road|rd|terrace|ter|lane|ln|alley|al|place|pl|terr|way|wy|drive|dr|court|ct|park)\b\.?/g, '').replace(/\b0+(\d)/g, '$1').replace(/[^a-z0-9]/g, '')
const COMPASS: Record<string, number> = { E: 0, N: Math.PI / 2, W: Math.PI, S: -Math.PI / 2 }
const RANK: Bikeway[] = ['none', 'shared', 'lane', 'buffered', 'separated', 'path']
const day = (p: Record<string, string | null>) => (p.data_as_of ?? '').slice(0, 10)
const toBike = (p: Record<string, string | null>): PackBike => ({
  type: p.facility_t === 'CLASS I' ? 'path' : p.facility_t === 'CLASS IV' ? 'separated' : p.facility_t === 'CLASS III' ? 'shared' : p.buffered === 'YES' ? 'buffered' : 'lane',
  parkingBarrier: /PARKING/.test(p.barrier ?? ''), barrier: (p.barrier ?? '').toLowerCase(), year: Math.max(Number(p.update_yr) || 0, Number(p.install_yr) || 0), disputed: false, date: day(p),
})

export async function sanFrancisco({ raw, taken, pt, toLonLat, inArea }: Frame): Promise<Records> {
  const features = (name: string): Feature[] => JSON.parse(raw(`${name}.geojson`).toString()).features.filter((f: Feature) => f.geometry || f.properties.latitude)
  const lines = (f: Feature) => linesOf(f, pt)
  const open = async (name: string): Promise<Height> => {
    const b = raw(name), image = await (await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)).getImage()
    const [W, S, E, N] = image.getBoundingBox(), pw = image.getWidth(), ph = image.getHeight()
    const px = (await image.readRasters({ interleave: true })) as unknown as Float32Array
    const read = (lon: number, lat: number) => {
      const u = Math.min(pw - 1.001, Math.max(0, ((lon - W) / (E - W)) * pw - 0.5)), v = Math.min(ph - 1.001, Math.max(0, ((N - lat) / (N - S)) * ph - 0.5))
      const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * pw + i
      const at = (q: number) => (px[q] > -100 && px[q] < 5000 ? px[q] : 0) // No-data over the bay is sea level.
      return (at(k) * (1 - fu) + at(k + 1) * fu) * (1 - fv) + (at(k + pw) * (1 - fu) + at(k + pw + 1) * fu) * fv
    }
    return (x: number, y: number) => { const [lon, lat] = toLonLat(x, y); return read(lon, lat) }
  }

  // ---------- Buildings (city, 2010)
  const buildings = features('buildings').flatMap((f) => f.geometry.coordinates.map((poly: number[][][]) => {
    const rings = poly.map((r) => simplify(r.slice(0, -1).map(pt), 0.2)).filter((r) => r.length >= 3)
    return { ring: rings[0], holes: rings.slice(1).filter((r) => Math.abs(area(r)) > 4), h: cm(Number(f.properties.hgt_median_m)) }
  })).filter((b) => b.ring && Math.abs(area(b.ring)) > 6 && b.h >= 2)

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
  /** The date most rows carry. The newest would make old records look fresh. */
  const asOf = (fs: Feature[]) => { const c = count(fs, (f) => day(f.properties)); return Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b))[0] ?? '' }
  const bikeRows = features('bikeways'), speedRows = features('speeds')
  const bikeFor = joiner(bikeRows.map((f) => ({ f, name: f.properties.streetname ?? '' }))), speedFor = joiner(speedRows.map((f) => ({ f, name: `${f.properties.street} ${f.properties.st_type}` })))
  const dropped = { 'against a one-way street': 0 }, usedBike = new Set<Feature>(), disputes: string[] = [], droppedAt: Record<string, number> = {}
  const signalRows = features('signals').filter((f) => f.properties.type === 'SIGNAL'), stopRows = features('stops'), stopsLost: string[] = []

  // ---------- City records joined to streets by name, position and direction
  let placed = 0
  const fit: Records['fit'] = (streets, data) => {
    const { edges, nodes } = streets
    edges.forEach((edge, id) => {
      if (edge.kind !== 'street' || !edge.name) return
      const line = new Line(edge.pts), first = line.pts[0], last = line.pts[line.pts.length - 1], heading = Math.atan2(last[1] - first[1], last[0] - first[0])
      const sides: { f: PackBike[]; b: PackBike[] } = { f: [], b: [] }
      for (const row of bikeFor(edge)) {
        usedBike.add(row)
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
      for (const { f, p, want, cross } of loose) {
        const free = g.junctions.filter((j) => names[j.id].has(cross)).flatMap((j) => j.approaches).map((a) => ({ edge: a.edge, node: g.end(g.edges[a.edge], a.dir), a })).filter(({ edge, node, a }) => plain(edges[edge].name) === want && edges[edge].kind === 'street' && dist(nodes[node], p) < 55 && g.carMay(g.edges[edge], a.dir) && !stopKeys.has(`${edge}:${node}`))
        const same = loose.filter((o) => o.want === want && o.cross === cross && dist(o.p, p) < 20).length
        if (free.length && free.length <= same) for (const { edge, node } of free) stopKeys.add(`${edge}:${node}`)
        // Some junctions list every sign under one of the two names; the way it faces then tells which street it is on.
        else if (!place(p, cross, want, FACING[f.properties.st_facing ?? ''])) stopsLost.push(`${f.properties.street} at ${f.properties.x_street}, ${f.properties.st_facing}`)
      }
      // A bus lane against the traffic stops where the rest of its street does.
      for (const j of g.junctions) for (const a of j.approaches) { const x = edges[a.edge]; if (x.kind === 'street' && !g.carMay(g.edges[a.edge], a.dir) && (a.dir === 1 ? x.busF : x.busB) && j.approaches.some((o) => o !== a && edges[o.edge].name === x.name && stopKeys.has(`${o.edge}:${g.end(g.edges[o.edge], o.dir)}`))) stopKeys.add(`${a.edge}:${g.end(g.edges[a.edge], a.dir)}`) }
      // A path that enters a junction beside a street obeys the same sign.
      for (const j of g.junctions) for (const a of j.approaches) if (edges[a.edge].kind === 'path' && j.approaches.some((o) => stopKeys.has(`${o.edge}:${g.end(g.edges[o.edge], o.dir)}`) && Math.cos(angleDiff(o.heading, a.heading)) > 0.85)) stopKeys.add(`${a.edge}:${g.end(g.edges[a.edge], a.dir)}`)
      data.stops = [...stopKeys].map((k) => { const [edge, node] = k.split(':').map(Number); return { node, edge } }).sort((a, b) => a.edge - b.edge || a.node - b.node); placed = data.stops.length
    }
    data.crosswalks = features('crosswalks').filter((f) => f.properties.continental === 'YES').map((f) => pt(f.geometry.coordinates))
  }
  let treesMoved = 0, unsized = 0
  const treesLeft = { 'a stump, an empty site or a shrub': 0, 'no name and no trunk size': 0 }, inchesOf = (f: Feature) => Math.max(0, Math.round(Number(f.properties.mapdbh)) || 0), nameOf = (f: Feature) => String(f.properties.species ?? '').trim()
  const trees: Records['trees'] = (graph) => {
    const rows = features('trees').filter((f) => {
      const kind = treeKind(nameOf(f))
      if (kind === 'none') { treesLeft['a stump, an empty site or a shrub']++; return false }
      if (kind === 'unnamed' && !inchesOf(f)) { treesLeft['no name and no trunk size']++; return false }
      return true
    }), species = [...new Set(rows.map(nameOf))].sort(), speciesAt = new Map(species.map((name, i) => [name, i]))
    const trees = rows.map((f) => {
      let p = pt([Number(f.properties.longitude), Number(f.properties.latitude)])
      for (const g of graph.near(p[0], p[1], p[0], p[1])) {
        if (g.src.kind !== 'street') continue
        const h = g.line.nearest(p), half = g.section.left + 0.8
        if (h.d < half && h.d > 1.5 && h.s > 0.5 && h.s < g.line.length - 0.5) { const q = g.line.place(h.s, Math.sign(h.side) * half).p; p = [cm(q[0]), cm(q[1])]; treesMoved++ }
      }
      return [p[0], p[1], inchesOf(f), speciesAt.get(nameOf(f))!] as [number, number, number, number]
    }).filter((t) => inArea([t[0], t[1]], 0)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    unsized = trees.filter((t) => !t[2]).length
    return { trees, species }
  }
  const parkTrees: Records['parkTrees'] = (areas, data, stand, mapped, ground) => {
    const at = (ok: (t: Record<string, string>) => boolean) => mapped.filter((o) => o.type === 'node' && ok(o.tags ?? {})).map((o) => pt([o.lon!, o.lat!])), canopy = readCanopy(raw('canopy.bin.gz'))
    const { trees, left } = plant(findTrees(canopy, (x, y) => ground.height(x, y), areas, data.buildings), areas, data.trees, stand, at((t) => t.man_made === 'mast' || t.man_made === 'flagpole' || t.highway === 'street_lamp'), at((t) => t.natural === 'tree' && t.leaf_type === 'broadleaved'))
    return { trees, left, observed: canopy.observed[1], unread: trees.filter((t) => !areas.some((a) => a.name in PLANTING && inside([t[0], t[1]], a.ring))).length }
  }
  const tally: Records['tally'] = {
    get bikeways() { return { 'bikeway records': { joined: usedBike.size, 'not joined': bikeRows.length - usedBike.size } } },
    get joins() { return { 'bikeway records dropped': dropped, 'bikeway disputes': disputes.length, 'stop signs': { records: stopRows.length, approaches: placed, 'not placed': stopsLost.length } } },
    get trees() { return { 'moved to the kerb': treesMoved, 'left out': treesLeft, 'trunk size unknown': unsized } },
  }
  return {
    surface: await open('ground.tif'), far: await open('ground-far.tif'), buildings, fit, trees, parkTrees, tally,
    dates: { parkTrees: '', bikeways: asOf(bikeRows), speeds: asOf(speedRows), stops: asOf(stopRows), signals: asOf(signalRows), buildings: '2010' },
    kerbside: features('bikeways').filter((f) => f.properties.facility_t === 'CLASS IV').flatMap(lines),
    sources: {
      streets: { name: '© OpenStreetMap contributors', licence: 'ODbL 1.0', taken: taken('osm.json'), url: 'https://www.openstreetmap.org/copyright' },
      city: { name: 'DataSF, City and County of San Francisco', licence: 'PDDL', taken: taken('bikeways.geojson'), url: 'https://data.sf.gov' },
      ground: { name: 'USGS 3D Elevation Program', licence: 'Public domain', taken: taken('ground.tif'), url: 'https://www.usgs.gov/3d-elevation-program' },
      parks: { name: '© OpenStreetMap contributors, things in parks', licence: 'ODbL 1.0', taken: taken('parks.json'), url: 'https://www.openstreetmap.org/copyright' },
      parkTrees: { name: 'USGS 3D Elevation Program, laser survey CA_SanFrancisco_1_B23', licence: 'Public domain', taken: taken('canopy.bin.gz'), url: 'https://www.usgs.gov/3d-elevation-program' },
    },
    licence: 'streets.json, city.json and ground.bin contain information from OpenStreetMap, © OpenStreetMap contributors, and are available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).\ncity.json is DataSF records (Public Domain Dedication and License) joined and fitted to OpenStreetMap streets, and park trees found in a USGS 3D Elevation Program laser survey (public domain). ground.bin is USGS 3D Elevation Program heights (public domain) shaped along OpenStreetMap streets.\nfar.bin: USGS 3D Elevation Program, public domain.\nMade by pipeline/build.ts in the project this pack comes with.\n',
    joins: () => {
      console.log('not joined:', bikeRows.filter((f) => !usedBike.has(f)).map((f) => `${f.properties.streetname} ${f.properties.from_st}-${f.properties.to_st} ${f.properties.dir}`))
      console.log('stops not placed:', stopsLost); console.log('disputes:', disputes); console.log('dropped:', droppedAt)
    },
  }
}
