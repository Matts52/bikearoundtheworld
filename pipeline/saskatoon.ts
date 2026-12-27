// Saskatoon: the city's road network, Canada's 2021 height survey and more of OpenStreetMap, as the build needs them.
// Streets, bikeways, building outlines, crosswalks and turn bans: OpenStreetMap. Speed limits, signals, stop and yield signs: the city.
// Ground, bridge decks, building heights and trees: the survey.
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, area, clamp, dist, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { type Edge, LaneGraph } from '../src/world/graph.ts'
import type { PackBike, PackEdge } from '../src/world/pack.ts'
import { openHeights } from './canada.ts'
import { type Building, cm, count, type Feature, type Frame, linesOf, type Records } from './frame.ts'

/** What the city's road network calls each end of a street. Codes and names are the service's own. */
const CONTROL = { unknown: 0, open: 10, yield: 15, stop: 20, signal: 25, button: 30, corridor: 31, flashing: 32, roundabout: 60 }
/** Things that cut a row in two without being a junction: railways, traffic calming, warnings of a slower zone. */
const BETWEEN = new Set([40, 50, 70, 80, 85, 86])
const KM_PER_MILE = 1.609344
const SHORT: Record<string, string> = { street: 'st', avenue: 'ave', crescent: 'cres', drive: 'dr', road: 'rd', place: 'pl', court: 'ct', crt: 'ct', north: 'n', south: 's', east: 'e', west: 'w' }
/** "12 Street East" and "12th St E" are one street. Without the quarter of the city, which the map sometimes leaves out. */
const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).map((w) => SHORT[w] ?? w.replace(/^(\d+)(st|nd|rd|th)$/, '$1')).filter((w, i, all) => !(i === all.length - 1 && all.length > 2 && /^[nsew]$/.test(w))).join(' ')

export async function saskatoon({ raw, taken, pt, toLonLat, inArea, osm }: Frame): Promise<Records> {
  const bare = openHeights(raw('dtm.gz')), top = openHeights(raw('dsm.gz')), older = openHeights(raw('dsm-2019.gz')), wide = openHeights(raw('dtm-far.gz'))
  const far = (x: number, y: number) => { const z = wide.at(...toLonLat(x, y)); if (!Number.isFinite(z)) throw new Error('the far ground has a gap'); return z }
  const surface = (x: number, y: number) => { const z = bare.at(...toLonLat(x, y)); return Number.isFinite(z) ? z : far(x, y) }
  const roof = (x: number, y: number) => top.at(...toLonLat(x, y)), roof2019 = (x: number, y: number) => older.at(...toLonLat(x, y))
  /** The newer survey misses towers. Where the older one saw a roof this much higher, metres, the older one is right. */
  const TOWER = 10
  const mapped = taken('osm.json').slice(0, 10), listed = new Date(JSON.parse(raw('roads-item.json').toString()).modified).toISOString().slice(0, 10)

  // ---------- Buildings: outlines from the map, heights from the survey
  const heights = { 'surveyed in 2021': 0, 'a tower, surveyed in 2019': 0, 'no height in either survey, one storey assumed': 0 }
  const rings = (o: Frame['osm'][number]): Vec[][] => (o.type === 'way' && o.geometry ? [o.geometry] : (o.members ?? []).filter((m) => m.geometry && m.role === 'outer').map((m) => m.geometry!)).filter((g) => g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon).map((g) => simplify(g.slice(0, -1).map((q) => pt([q.lon, q.lat])), 0.2))
  const buildings: Building[] = osm.filter((o) => o.tags?.building && !['no', 'roof'].includes(o.tags.building) && o.tags.location !== 'underground').sort((a, b) => a.id - b.id).flatMap((o) => rings(o).filter((r) => r.length >= 3 && Math.abs(area(r)) > 6 && inArea(r[0], 150)).map((ring) => {
    const holes = o.type === 'way' ? [] : (o.members ?? []).filter((m) => m.role === 'inner' && m.geometry).map((m) => simplify(m.geometry!.slice(0, -1).map((q) => pt([q.lon, q.lat])), 0.2)).filter((h) => h.length >= 3 && Math.abs(area(h)) > 4 && inside(h[0], ring))
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), step = Math.max(1, Math.sqrt(((x1 - x0) * (y1 - y0)) / 400)), rise: number[] = [], before: number[] = []
    for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) if (inside([x, y], ring) && !holes.some((h) => inside([x, y], h))) { const land = surface(x, y), h = roof(x, y) - land, was = roof2019(x, y) - land; if (Number.isFinite(h)) rise.push(h); if (Number.isFinite(was)) before.push(was) }
    const middle = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1] ?? 0, now = middle(rise), was = middle(before), tower = was > 30 && was - now > TOWER, h = tower ? was : now
    heights[tower ? 'a tower, surveyed in 2019' : h >= 2 ? 'surveyed in 2021' : 'no height in either survey, one storey assumed']++
    return { ring, holes, h: h >= 2 ? cm(h) : 3.2 }
  }))
  const walls = new Grid<Building>(25)
  for (const b of buildings) walls.add(b, Math.min(...b.ring.map((p) => p[0])) - 2, Math.min(...b.ring.map((p) => p[1])) - 2, Math.max(...b.ring.map((p) => p[0])) + 2, Math.max(...b.ring.map((p) => p[1])) + 2)

  // ---------- Bikeways, from the map
  const ways = new Map(osm.filter((o) => o.type === 'way' && o.tags?.highway).map((o) => [o.id, o]))
  /** What the map draws on the right and on the left of a way. */
  const lanesOf = (t: Record<string, string>) => {
    const on = (side: 'left' | 'right'): PackBike | null => {
      const v = t[`cycleway:${side}`] ?? t['cycleway:both'] ?? t.cycleway, buffer = t[`cycleway:${side}:buffer`] ?? t['cycleway:both:buffer'] ?? t['cycleway:buffer']
      const type = v === 'track' ? 'separated' : v === 'lane' ? (buffer && buffer !== 'no' ? 'buffered' : 'lane') : v === 'shared_lane' || t.bicycle_road === 'yes' || t.cyclestreet === 'yes' ? 'shared' : null
      return type && { type, parkingBarrier: false, barrier: '', year: 0, disputed: false, date: mapped }
    }
    const right = on('right'), left = on('left')
    return ['yes', '1', 'true', '-1'].includes(t.oneway) ? { along: right ?? left, against: null } : { along: right, against: left }
  }
  const tell = (e: PackEdge) => JSON.stringify(lanesOf(ways.get(e.way)?.tags ?? {}))

  // ---------- The city's road network
  interface Row { name: string; line: Line; way: 0 | 1 | 2; from: number; to: number; kmh: number; school: boolean }
  const rows: Row[] = JSON.parse(raw('roads.geojson').toString()).features.flatMap((f: Feature) => linesOf(f, pt).map((line): Row => { const p = f.properties as Record<string, any>; return { name: plain(p.ONLINE_STREET_NAME ?? ''), line, way: p.TRAFFIC_DIRECTION ?? 0, from: p.FROM_CONTROL ?? 0, to: p.TO_CONTROL ?? 0, kmh: Number(p.SPEED_LIMIT) || 0, school: p.SPEED_ZONE_TYPE === 1 } }))
  const near = new Grid<Row>(40)
  for (const r of rows) { const xs = r.line.pts.map((p) => p[0]), ys = r.line.pts.map((p) => p[1]); near.add(r, Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16) }
  const same = (r: Row, name: string) => r.name === name || (!r.name && !name)
  const lost: string[] = [], tallied: Record<string, number> = {}, renamed = new Set<string>()

  const fit: Records['fit'] = (streets, data) => {
    const { edges, nodes } = streets
    edges.forEach((edge, id) => {
      if (edge.kind !== 'street') return
      const line = new Line(edge.pts), want = plain(edge.name), cover = new Map<Row, number>(), N = 7
      const way = ways.get(edge.way)!, map = new Line(way.geometry!.map((g) => pt([g.lon, g.lat]))), q = line.place(line.length / 2), { along, against } = lanesOf(way.tags!)
      const straight = Math.cos(map.nearest(q.p).heading - q.heading) > 0
      const f = straight || edge.oneway ? along : against, b = straight ? against : along
      if (f || (b && !edge.oneway)) data.bike[id] = { f, b: edge.oneway ? null : b }
      for (let k = 0; k < N; k++) {
        const q = line.place((line.length * (k + 0.5)) / N)
        for (const r of near.near(q.p[0], q.p[1], q.p[0], q.p[1])) {
          const h = r.line.nearest(q.p), turn = Math.abs(Math.cos(h.heading - q.heading)), ok = same(r, want) ? h.d < (want ? 16 : 7) : h.d < 5
          if (ok && turn > 0.9 && (h.s > 0.5 || h.d < 3) && (h.s < r.line.length - 0.5 || h.d < 3)) cover.set(r, (cover.get(r) ?? 0) + 1 / N)
        }
      }
      // Where the names differ, a record drawn on the very same line is still that street: bridges have names of their own.
      const named = [...cover].filter(([r, c]) => c > 0.25 && r.kmh > 0 && same(r, want)), hits = named.length ? named : [...cover].filter(([r, c]) => c > 0.6 && r.kmh > 0)
      if (!named.length && hits.length) renamed.add(`${edge.name || 'unnamed'} = ${hits[0][0].name || 'unnamed'}`)
      // A school zone is slower only at some hours, so the street keeps the city's 50 km/h here. Where records differ, the faster one counts.
      if (hits.length) data.speed[id] = { mph: Math.round((Math.max(...hits.map(([r]) => (r.school ? 50 : r.kmh))) / KM_PER_MILE) * 1000) / 1000, assumedDefault: false, date: listed }
    })
    const ends = rows.flatMap((r) => [
      ...(r.way !== 2 ? [{ r, code: r.to, p: r.line.pts[r.line.pts.length - 1], heading: r.line.place(r.line.length).heading }] : []),
      ...(r.way !== 1 ? [{ r, code: r.from, p: r.line.pts[0], heading: r.line.place(0).heading + Math.PI }] : []),
    ])
    const corners = new Set<string>()
    for (const x of ends) if (x.code === CONTROL.signal && !corners.has(x.p.join())) { corners.add(x.p.join()); data.signals.push(x.p) }
    data.signals.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const atEnd = new Grid<(typeof ends)[number]>(40)
    for (const x of ends) atEnd.add(x, x.p[0], x.p[1])
    const g = new LaneGraph(streets, data), stops = new Set<string>(), yields = new Set<string>(), unsure = new Set<string>(), buttons = new Set<string>(), tell = (what: string) => { tallied[what] = (tallied[what] ?? 0) + 1 }
    // Signs on the map are only compared with the city's, never used in their place. Where the map has one and the city says there is none, nobody can tell which is right.
    const disputed = new Set<string>()
    for (const o of osm) if (o.type === 'node' && ['stop', 'give_way'].includes(o.tags?.highway ?? '')) {
      const p = pt([o.lon!, o.lat!])
      let best = 35, key = ''
      for (const e of g.near(p[0], p[1], p[0], p[1])) if (e.src.kind === 'street' && e.line.nearest(p).d < 3) for (const dir of [1, -1] as const) {
        const a = g.approachOf(e.id, dir), s = e.line.nearest(p).s, left = dir === 1 ? e.line.length - s : s
        if (a && g.carMay(e, dir) && left < best && g.junctions[a.junction].approaches.length > 2) { best = left; key = `${e.id}:${g.end(e, dir)}` }
      }
      if (key) disputed.add(key)
    }
    for (const j of g.junctions) if (j.approaches.length > 2) for (const a of j.approaches) {
      const e = g.edges[a.edge], n = g.end(e, a.dir), p = nodes[n], want = plain(e.src.name), key = `${a.edge}:${n}`
      if (e.src.kind !== 'street' || !g.carMay(e, a.dir)) continue
      // The record that comes in beside this street, the same way, and ends nearest to the junction.
      const back = e.line.place(a.dir === 1 ? Math.max(0, e.line.length - 12) : Math.min(12, e.line.length)).p
      const hits = [...atEnd.around(p, 40)].filter((x) => !BETWEEN.has(x.code) && dist(x.p, p) < 34 && Math.cos(angleDiff(x.heading, a.heading)) > 0.8 && (same(x.r, want) ? x.r.line.nearest(back).d < 14 : x.r.line.nearest(back).d < 4)).sort((x, y) => Number(same(y.r, want)) - Number(same(x.r, want)) || dist(x.p, p) - dist(y.p, p))
      // Back lanes do not cut the city's rows: where one runs straight past, nobody on it has to stop.
      const past = !hits.length && [...near.around(p, 0)].some((r) => { const h = r.line.nearest(p); return same(r, want) && want !== '' && h.d < 14 && h.s > 1 && h.s < r.line.length - 1 && Math.abs(Math.cos(h.heading - a.heading)) > 0.8 })
      const code = hits[0]?.code ?? (past ? CONTROL.open : undefined)
      if (code === undefined) { if (!j.signal) { unsure.add(key); tell('no record'); lost.push(`${e.src.name || e.src.cls} at ${j.p.map(Math.round)}`) } else tell('signal') }
      else if (code === CONTROL.stop) { stops.add(key); tell('stop') }
      else if (code === CONTROL.yield || code === CONTROL.roundabout) { yields.add(key); tell('yield') }
      else if (!j.signal && code !== CONTROL.unknown && disputed.has(key)) { unsure.add(key); tell('a sign on the map, none in the city record') }
      else if (code === CONTROL.unknown && !j.signal) { unsure.add(key); tell('recorded as unknown') }
      else { if (code === CONTROL.button && !j.signal) buttons.add(key); tell(j.signal ? 'signal' : code === CONTROL.button ? 'button signal for people on foot, not simulated' : code === CONTROL.corridor || code === CONTROL.flashing ? 'crossing for people on foot' : 'no sign') }
    }
    // A path that enters a junction beside a street obeys the same sign.
    for (const j of g.junctions) for (const a of j.approaches) if (edges[a.edge].kind === 'path') for (const set of [stops, yields]) if (j.approaches.some((o) => set.has(`${o.edge}:${g.end(g.edges[o.edge], o.dir)}`) && Math.cos(angleDiff(o.heading, a.heading)) > 0.85)) set.add(`${a.edge}:${g.end(g.edges[a.edge], a.dir)}`)
    const list = (keys: Set<string>) => [...keys].map((k) => { const [edge, node] = k.split(':').map(Number); return { node, edge } }).sort((a, b) => a.edge - b.edge || a.node - b.node)
    data.stops = list(stops); data.yields = list(yields); data.unsure = list(unsure); data.buttons = list(buttons)
    data.crosswalks = osm.filter((o) => o.type === 'node' && o.tags?.highway === 'crossing' && (o.tags['crossing:markings'] ? o.tags['crossing:markings'] !== 'no' : ['marked', 'zebra'].includes(o.tags.crossing))).map((o) => pt([o.lon!, o.lat!]))
  }

  // ---------- Beside a bridge the bare-earth model also cuts away the solid end that the street stands on, so take the road's own height there.
  /** A footbridge over a ditch: a straight line between its ends will do, and trees hide it from above. */
  const small = (graph: LaneGraph, e: Edge) => { const q = e.line.place(e.line.length / 2).p; return e.src.kind === 'path' && e.line.length < 25 && ![...graph.near(q[0], q[1], q[0], q[1])].some((o) => o.src.kind === 'street' && o.src.bridge && o.line.nearest(q).d < 16) }
  const road: Records['road'] = (graph) => {
    const long = (id: number) => graph.edges[id].src.bridge && !small(graph, graph.edges[id])
    const from = graph.at.map((ids) => (ids.some(long) && ids.some((id) => !graph.edges[id].src.bridge) ? 0 : Infinity)), NEAR = 45
    for (let round = 0; round < 8; round++) for (const e of graph.edges) if (!e.src.bridge) { from[e.b] = Math.min(from[e.b], from[e.a] + e.line.length); from[e.a] = Math.min(from[e.a], from[e.b] + e.line.length) }
    // The survey also keeps some bridges as ground, so a street below one climbs over it. There, no higher than a straight line from one side to the other.
    const under = new Map<number, [number, number][]>()
    for (const e of graph.edges) if (!e.src.bridge && e.src.kind !== 'freeway') {
      const spans: [number, number][] = [], L = e.line.length
      for (let s = 0; s <= L; s += 2) {
        const q = e.line.place(s)
        if (![...graph.near(q.p[0] - 8, q.p[1] - 8, q.p[0] + 8, q.p[1] + 8)].some((o) => { const h = o.src.bridge && ![o.a, o.b].some((n) => n === e.a || n === e.b) && o.line.nearest(q.p); return h && h.d < o.section.left + 8 && Math.abs(Math.sin(h.heading - q.heading)) > 0.4 })) continue
        const last = spans[spans.length - 1]
        if (last && s - last[1] < 14) last[1] = Math.min(L, s + 2); else spans.push([Math.max(0, s - 2), Math.min(L, s + 2)])
      }
      if (spans.length) under.set(e.id, spans)
    }
    return (e, s) => {
      const h = height(e, s), span = under.get(e.id)?.find(([a, b]) => s > a && s < b)
      if (!span) return h
      const [a, b] = span, za = height(e, a), zb = height(e, b)
      return Math.min(h, za + ((zb - za) * (s - a)) / (b - a))
    }
    function height(e: Edge, s: number) {
      const p = e.line.place(s).p, low = surface(...p)
      if (e.src.bridge || Math.min(from[e.a] + s, from[e.b] + e.line.length - s) > NEAR) return low
      // Trees hang over the walkways, so beside a street they take the street's height.
      const street = e.src.kind === 'path' ? [...graph.near(p[0], p[1], p[0], p[1])].filter((o) => o.src.kind === 'street' && !o.src.bridge && o.line.nearest(p).d < 12)[0] : undefined
      if (street) return lift(street, street.line.nearest(p).s)
      return lift(e, s)
    }
    function lift(e: Edge, s: number) {
      const low = surface(...e.line.place(s).p), reach = Math.min(1.8, e.section.left - 0.3), z = [-1, -0.5, 0, 0.5, 1].map((o) => roof(...e.line.place(s, o * reach).p)).filter(Number.isFinite), high = Math.min(...z)
      return z.length && high > low && high - low < 7 ? high : low
    }
  }

  // ---------- Bridge decks. The ground is what lies under a bridge, so the roadway comes from the survey's top surface.
  const decks: Records['decks'] = (graph, land) => {
    const over = graph.edges.filter((e) => e.src.bridge && e.line.length > 6), out: Record<number, number[]> = {}, made = new Map<Edge, number[]>()
    const stations = (e: Edge) => Math.max(2, Math.round(e.line.length / 4) + 1)
    const read = (e: Edge): number[] => {
      const n = stations(e)
      if (small(graph, e)) return Array.from({ length: n }, (_, i) => between([land(...graph.nodes[e.a]), land(...graph.nodes[e.b])], i / (n - 1)))
      const reach = Math.min(2.5, e.section.left - 0.4), seen = Array.from({ length: n }, (_, i) => {
        // The lowest reading across the roadway: a truss, a lamp or a lorry can only add to it. Readings of the ground beside a narrow deck do not count.
        const s = (e.line.length * i) / (n - 1), z: number[] = [], up: number[] = []
        for (let o = -reach; o <= reach + 1e-6; o += reach / 3) { const p = e.line.place(s, o).p, h = roof(...p); if (Number.isFinite(h)) { z.push(h); if (h > surface(...p) + 1.5) up.push(h) } }
        const read = (up.length ? up : z).sort((a, b) => a - b)
        return read[e.src.kind === 'freeway' ? Math.floor(read.length * 0.4) : 0] ?? NaN // ramps are drawn close to their edge, where a reading is half river
      })
      // Fit a smooth curve and drop what stands far from it, until nothing does.
      let keep = seen.map((z, i) => ({ t: i / (n - 1), z })).filter((q) => Number.isFinite(q.z)), curve = (_: number) => keep[0]?.z ?? NaN
      for (let round = 0; round < 12 && keep.length >= 4; round++) {
        const fit = parabola(keep), off = keep.map((q) => q.z - fit(q.t)), spread = off.map(Math.abs).sort((a, b) => a - b)[off.length >> 1]
        curve = fit
        const next = keep.filter((_, i) => Math.abs(off[i]) <= Math.max(0.25, spread * 2.5))
        if (next.length === keep.length || next.length < n * 0.3) break
        keep = next
      }
      return Array.from({ length: n }, (_, i) => curve(i / (n - 1)))
    }
    const wide = (e: Edge) => (e.src.kind === 'path' ? 0 : 1)
    for (const e of over.filter(wide)) made.set(e, read(e))
    // Narrow walkways are hard to read beside their railings: one that runs along a road bridge has its height.
    for (const e of over.filter((x) => !wide(x))) {
      const n = stations(e), beside = Array.from({ length: n }, (_, i) => {
        const p = e.line.place((e.line.length * i) / (n - 1))
        let best = 18, z = NaN
        for (const [o, h] of made) { if (!wide(o)) continue; const q = o.line.nearest(p.p); if (q.d < best && Math.abs(Math.cos(q.heading - p.heading)) > 0.9 && q.s > 0 && q.s < o.line.length) { best = q.d; z = between(h, q.s / o.line.length) } }
        return z
      }), known = beside.filter(Number.isFinite).length
      made.set(e, known > n * 0.6 ? beside.map((z, i) => { if (Number.isFinite(z)) return z; for (let k = 1; k < n; k++) for (const o of [beside[i - k], beside[i + k]]) if (Number.isFinite(o)) return o; return z }) : read(e))
    }
    // Ends meet the street they lead to; bridges that meet share one height.
    const meet = new Map<number, number>()
    for (const e of over) for (const n of [e.a, e.b]) {
      const all = graph.at[n].map((id) => graph.edges[id]), lifted = all.filter((o) => made.has(o)).map((o) => made.get(o)![o.a === n ? 0 : made.get(o)!.length - 1]), ground = land(...graph.nodes[n]), mean = lifted.reduce((s, z) => s + z, 0) / lifted.length
      meet.set(n, all.some((o) => !made.has(o) && o.src.kind !== 'freeway') && Math.abs(mean - ground) < 4 ? ground : mean)
    }
    for (const [e, z] of made) {
      if (!z.every(Number.isFinite)) throw new Error(`no height for the bridge ${e.src.name} (way ${e.src.way})`)
      const L = e.line.length, n = z.length, da = meet.get(e.a)! - z[0], db = meet.get(e.b)! - z[n - 1], ease = Math.min(30, L / 2)
      out[e.id] = z.map((h, i) => { const s = (L * i) / (n - 1); return cm(h + da * Math.max(0, 1 - s / ease) + db * Math.max(0, 1 - (L - s) / ease)) })
    }
    return out
  }

  // ---------- Trees: the tops of the crowns in the survey. INFERRED: no open record of the city's trees exists.
  const crowns = { 'found in the 2021 height survey': 0, 'moved to the kerb': 0 }
  const trees: Records['trees'] = (graph) => {
    const { nx, ny } = top, h = new Float32Array(nx * ny), found: { i: number; j: number; h: number }[] = []
    if (bare.nx !== nx || bare.ny !== ny) throw new Error('the two height layers do not line up')
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = top.cell(i, j), b = bare.cell(i, j); h[j * nx + i] = a && b ? a - b : 0 }
    for (let j = 6; j < ny - 6; j++) for (let i = 6; i < nx - 6; i++) {
      const k = j * nx + i, z = h[k]
      if (z < 4 || z > 32) continue
      const r = Math.round(clamp(z * 0.2, 2, 4))
      let peak = true, full = 0
      for (let v = -r; v <= r && peak; v++) for (let u = -r; u <= r; u++) { const o = h[k + v * nx + u]; if (o > z || (o === z && (v < 0 || (v === 0 && u < 0)))) { peak = false; break } if (Math.abs(u) < 2 && Math.abs(v) < 2 && o > z * 0.45) full++ }
      if (peak && full >= 7) found.push({ i, j, h: z }) // a lamp or a wire has no crown around its top
    }
    const out: [number, number, number, number][] = []
    for (const t of found) {
      let p = pt(top.lonLat(t.i, t.j))
      if (!inArea(p, 0) || [...walls.around(p, 0)].some((b) => inside(p, b.ring) || new Line([...b.ring, b.ring[0]]).nearest(p).d < 1.2)) continue
      let on = false
      for (const e of graph.near(p[0], p[1], p[0], p[1])) {
        const q = e.line.nearest(p), half = e.section.left + 0.8
        if (q.d < half + 1 && (e.src.bridge || e.src.kind === 'freeway')) on = true
        else if (q.d < half && q.s > 0.5 && q.s < e.line.length - 0.5) { const o = e.line.place(q.s, (Math.sign(q.side) || 1) * half).p; p = [cm(o[0]), cm(o[1])]; crowns['moved to the kerb']++ }
      }
      if (on) continue
      let wide = 0
      for (let a = 0; a < 8; a++) if (h[(t.j + Math.round(3 * Math.sin((a * Math.PI) / 4))) * nx + t.i + Math.round(3 * Math.cos((a * Math.PI) / 4))] > t.h * 0.5) wide++
      out.push([p[0], p[1], Math.round(t.h * 10) / 10, wide >= 4 || t.h < 7 ? 0 : 1])
    }
    crowns['found in the 2021 height survey'] = out.length
    return { trees: out.sort((a, b) => a[0] - b[0] || a[1] - b[1]), species: ['(unnamed, round)', '(unnamed, narrow)'], treeHeights: true }
  }

  return {
    surface, far, base: 450, buildings, kerbside: [], plain, tell, fit, road, decks, trees,
    dates: { parkTrees: '', bikeways: mapped, speeds: listed, stops: listed, signals: listed, buildings: '2021, towers 2019' },
    tally: { bikeways: {}, get joins() { return { 'street ends by who must stop': tallied, 'streets matched by place, names differ': renamed.size } }, get trees() { return crowns } },
    sources: {
      streets: { name: '© OpenStreetMap contributors', licence: 'ODbL 1.0', taken: taken('osm.json'), url: 'https://www.openstreetmap.org/copyright' },
      city: { name: 'City of Saskatoon, Open Data', licence: 'City of Saskatoon open data terms', taken: taken('roads.geojson'), url: 'https://opendata.saskatoon.ca' },
      ground: { name: 'Natural Resources Canada, height survey of 2021, and of 2019 for towers', licence: 'Open Government Licence - Canada 2.0', taken: taken('dtm.gz'), url: 'https://open.canada.ca/en/open-government-licence-canada' },
    },
    licence: 'streets.json, city.json, ground.bin and tiles contain information from OpenStreetMap, © OpenStreetMap contributors, and are available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).\ncity.json also holds speed limits, signals, stop and yield signs from "Road Network - Divided", City of Saskatoon Open Data (https://opendata.saskatoon.ca), fitted to OpenStreetMap streets. All rights, title and interest in that information remain vested in the City of Saskatoon, which gives no warranty of its accuracy.\nground.bin, far.bin, the bridge decks in city.json, and the building heights and trees in tiles contain information licensed under the Open Government Licence - Canada (Natural Resources Canada: HRDEM lidar surveys of 2019 and 2021, MRDEM-30).\nMade by pipeline/build.ts in the project this pack comes with.\n',
    joins: () => { console.log('street ends with no record:', lost); console.log('matched by place:', [...renamed], count(buildings, (b) => (b.h === 3.2 ? 'assumed' : 'surveyed')), heights) },
  }
}
const between = (z: number[], t: number) => { const u = clamp(t, 0, 1) * (z.length - 1), i = Math.min(z.length - 2, Math.floor(u)); return z[i] + (z[i + 1] - z[i]) * (u - i) }
/** Least squares: z = a + b t + c t². */
function parabola(pts: { t: number; z: number }[]): (t: number) => number {
  const m = [0, 0, 0, 0, 0], r = [0, 0, 0]
  for (const { t, z } of pts) for (let k = 0, p = 1; k < 5; k++, p *= t) { m[k] += p; if (k < 3) r[k] += p * z }
  const A = [[m[0], m[1], m[2], r[0]], [m[1], m[2], m[3], r[1]], [m[2], m[3], m[4], r[2]]]
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k < 4; k++) A[j][k] -= f * A[i][k] }
  const [a, b, c] = [0, 1, 2].map((i) => A[i][3] / A[i][i])
  return (t) => a + b * t + c * t * t
}
