// Saskatoon: the city's road network, Canada's height surveys of 2021 and 2022 and more of OpenStreetMap, as the build needs them.
// The survey of 2021 was flown along the river, that of 2022 over the southeast. Where both looked the first one counts, for heights, roofs and trees alike.
// Streets, bikeways, building outlines, crosswalks and turn bans: OpenStreetMap. Speed limits, signals, stop and yield signs: the city.
// Ground, bridge decks, building heights and trees: the survey. A building put up after it has the height the map gives, and says so (`how`).
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, area, boxOf, clamp, dist, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import { bridges } from './bridges.ts'
import { mapBikeways } from './bikeways.ts'
import { LaneGraph } from '../src/world/graph.ts'
import { levels, shoreOf } from '../src/world/ground.ts'
import { closeRings, giveHeights, type Known } from './baku.ts'
import { type Heights, openHeights } from './canada.ts'
import { giveFromMap } from './facts.ts'
import { type Building, cm, count, type Feature, type Frame, linesOf, type Osm, type Records } from './frame.ts'
import { SASKATOON } from './pilot-area.ts'
import { levelPonds } from './ponds.ts'
import { boxed, river } from './water.ts'

/** What the city's road network calls each end of a street. Codes and names are the service's own. */
const CONTROL = { unknown: 0, open: 10, yield: 15, stop: 20, signal: 25, button: 30, corridor: 31, flashing: 32, roundabout: 60 }
/** Things that cut a row in two without being a junction: railways, traffic calming, warnings of a slower zone. */
const BETWEEN = new Set([40, 50, 70, 80, 85, 86])
const KM_PER_MILE = 1.609344
const SHORT: Record<string, string> = { street: 'st', avenue: 'ave', crescent: 'cres', drive: 'dr', road: 'rd', place: 'pl', court: 'ct', crt: 'ct', north: 'n', south: 's', east: 'e', west: 'w' }
/** "12 Street East" and "12th St E" are one street. Without the quarter of the city, which the map sometimes leaves out. */
const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).map((w) => SHORT[w] ?? w.replace(/^(\d+)(st|nd|rd|th)$/, '$1')).filter((w, i, all) => !(i === all.length - 1 && all.length > 2 && /^[nsew]$/.test(w))).join(' ')

export async function saskatoon({ raw, taken, pt, toLonLat, inArea, osm }: Frame): Promise<Records> {
  // In the order they count: the river's window of the survey of 2021, its window of the southeast, the survey of 2022.
  const flown: { bare: Heights; top: Heights }[] = ['', '-south', '-east'].map((part) => ({ bare: openHeights(raw(`dtm${part}.gz`)), top: openHeights(raw(`dsm${part}.gz`)) })), older = openHeights(raw('dsm-2019.gz')), wide = openHeights(raw('dtm-far.gz'))
  /** Metres of bridge a survey takes for ground: they agree within a hand elsewhere. */
  const KEPT = 3
  /** The first survey that looked at a place, or -1. */
  const which = (lon: number, lat: number) => flown.findIndex((f) => Number.isFinite(f.bare.at(lon, lat)))
  const spans = new Grid<Line>(60); for (const o of osm) if (o.type === 'way' && o.geometry && o.tags?.highway && o.tags.bridge && o.tags.bridge !== 'no') { const l = new Line(o.geometry.map((q) => pt([q.lon, q.lat]))), [w, s, e, n] = boxOf(l.pts); spans.add(l, w, s, e, n) }
  const fine = (x: number, y: number) => { const at = toLonLat(x, y); let first = NaN
    // A survey sometimes keeps a bridge as ground, as that of 2021 did Clarence Avenue over Circle Drive. Where another looked too and is lower by more than a storey, that one saw what lies under it. Only at a bridge on the map: elsewhere somebody dug, as in Churchill Park, and half a pit is no ground at all.
    for (const f of flown) { const z = f.bare.at(...at); if (Number.isFinite(z) && (Number.isNaN(first) || (z < first - KEPT && [...spans.around([x, y], 30)].some((l) => l.nearest([x, y]).d < 30)))) first = z } return first }
  const far = (x: number, y: number) => { const z = wide.at(...toLonLat(x, y)); if (!Number.isFinite(z)) throw new Error('the far ground has a gap'); return z }
  const land = (x: number, y: number) => { const z = fine(x, y); return Number.isFinite(z) ? z : far(x, y) }
  const roof = (x: number, y: number) => { const at = toLonLat(x, y), k = which(...at); return k < 0 ? NaN : flown[k].top.at(...at) }, roof2019 = (x: number, y: number) => older.at(...toLonLat(x, y))

  // ---------- The river: the map says where it is, the survey how high it stood in 2021 and where its edge was then
  const { rings: outline } = closeRings(osm.filter((o) => o.type === 'relation' && o.tags?.natural === 'water' && o.tags.name === 'South Saskatchewan River').flatMap((o) => (o.members ?? []).filter((m) => m.geometry).map((m) => m.geometry!.map((q) => pt([q.lon, q.lat])))))
  const [w0, s0] = pt([SASKATOON.west, SASKATOON.south]), [e0, n0] = pt([SASKATOON.east, SASKATOON.north]), PAST = 4600
  // Ways on the ground stay dry; one on a bridge has the river under it.
  const no = (v = 'no') => v === 'no', ways = osm.filter((o) => o.type === 'way' && o.geometry && o.tags?.highway && no(o.tags.tunnel)), line = (o: Osm) => simplify(o.geometry!.map((q) => pt([q.lon, q.lat])), 0.3)
  const water = river(outline.map((r) => boxed(simplify([...r, r[0]], 0.3).slice(0, -1), [w0 - PAST, s0 - PAST, e0 + PAST, n0 + PAST])).filter((r) => r.length > 3 && Math.abs(area(r)) > 200), fine, far, ways.filter((o) => no(o.tags!.bridge)).map(line), ways.filter((o) => !no(o.tags!.bridge)).map(line))
  const inRiver = shoreOf(water.rings), stands = levels(water.flow), distant = (x: number, y: number) => (inRiver(x, y) ? stands(x, y) : far(x, y)), here = water.flow.z.filter((_, i) => inArea(water.flow.line[i], 0)).sort((a, b) => a - b)

  // ---------- Ponds lie level: a survey reads reeds, ice and stray echoes on them
  const ponds = levelPonds(osm, pt, fine, (p) => inArea(p, 150)), surface = (x: number, y: number) => ponds.at(x, y) ?? land(x, y)

  /** The newer survey misses towers. Where the older one saw a roof this much higher, metres, the older one is right. */
  const TOWER = 10
  const oldest = (name: string, end: string) => SASKATOON.parts.map((part) => taken(`${name}${part}.${end}`)).sort()[0], /** The boxes were fetched on different days. The oldest counts: nothing is said to be newer than it is. */ mapped = oldest('osm', 'json').slice(0, 10), listed = new Date(JSON.parse(raw('roads-item.json').toString()).modified).toISOString().slice(0, 10)

  // ---------- Buildings: outlines from the map, heights from the survey
  const heights = { 'surveyed in 2021 or 2022': 0, 'a tower, surveyed in 2019': 0, 'in no survey, height on the map': 0, 'in no survey, that of its neighbours': 0, 'in no survey, that usual for its size': 0, 'small and under a tree, that of its neighbours': 0 }
  /** ASSUMED: a garage or a small house does not stand 8 m high. The survey read the tree over it. */
  const under = new Set<Vec[]>()
  const middle = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1] ?? 0
  /** For a house that the first survey found no roof on: what a later one saw, over its own ground. Put up between the two flights. */
  const later = (ring: Vec[], holes: Vec[][], x0: number, y0: number, x1: number, y1: number, step: number) => {
    for (const f of flown.slice(1)) { const rise: number[] = []; for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) if (inside([x, y], ring) && !holes.some((h) => inside([x, y], h))) { const at = toLonLat(x, y), h = f.top.at(...at) - f.bare.at(...at); if (Number.isFinite(h)) rise.push(h) } if (middle(rise) >= 2) return middle(rise) }
    return 0
  }
  const rings = (o: Frame['osm'][number]): Vec[][] => (o.type === 'way' && o.geometry ? [o.geometry] : (o.members ?? []).filter((m) => m.geometry && m.role === 'outer').map((m) => m.geometry!)).filter((g) => g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon).map((g) => simplify(g.slice(0, -1).map((q) => pt([q.lon, q.lat])), 0.2))
  const buildings: Building[] = osm.filter((o) => o.tags?.building && !['no', 'roof'].includes(o.tags.building) && o.tags.location !== 'underground').sort((a, b) => a.id - b.id).flatMap((o) => rings(o).filter((r) => r.length >= 3 && Math.abs(area(r)) > 6 && inArea(r[0], 150)).map((ring) => {
    const holes = o.type === 'way' ? [] : (o.members ?? []).filter((m) => m.role === 'inner' && m.geometry).map((m) => simplify(m.geometry!.slice(0, -1).map((q) => pt([q.lon, q.lat])), 0.2)).filter((h) => h.length >= 3 && Math.abs(area(h)) > 4 && inside(h[0], ring))
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), said = Number(o.tags!.height), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), step = Math.max(1, Math.sqrt(((x1 - x0) * (y1 - y0)) / 400)), rise: number[] = [], before: number[] = []
    for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) if (inside([x, y], ring) && !holes.some((h) => inside([x, y], h))) { const land = surface(x, y), h = roof(x, y) - land, was = roof2019(x, y) - land; if (Number.isFinite(h)) rise.push(h); if (Number.isFinite(was)) before.push(was) }
    const now = middle(rise) >= 2 ? middle(rise) : later(ring, holes, x0, y0, x1, y1, step), was = middle(before), tower = was > 30 && was - now > TOWER, tree = !tower && now > 8 && Math.abs(area(ring)) < 100, h = tower ? was : tree ? 0 : now
    // Nutrien Tower was a pit under cranes in 2019 and is missing in 2021: only the map knows how high it became.
    const mapped = h < 2 && said >= 2
    if (tree && !mapped) under.add(ring)
    if (mapped || h >= 2) heights[mapped ? 'in no survey, height on the map' : tower ? 'a tower, surveyed in 2019' : 'surveyed in 2021 or 2022']++
    return mapped ? { ring, holes, h: cm(said), how: 'mapped' as const } : h >= 2 ? { ring, holes, h: cm(h) } : { ring, holes, h: 0, how: 'unknown' as const }
  }))
  // Built since the last survey, as whole streets of Rosewood were, or missed by it: as high as its surveyed neighbours of a like size, and marked as such.
  {
    const all = buildings.map((b, i): Known => { const [w, s, e, n] = boxOf(b.ring); return { ...b, how: b.how ?? 'mapped', id: String(i).padStart(6, '0'), p: [(w + e) / 2, (s + n) / 2], size: Math.abs(area(b.ring)) } }), lack = all.filter((b) => b.how === 'unknown')
    giveHeights(all)
    for (const b of lack) { Object.assign(buildings[Number(b.id)], { h: b.h, how: b.how }); heights[under.has(b.ring) ? 'small and under a tree, that of its neighbours' : b.how === 'inferred' ? 'in no survey, that of its neighbours' : 'in no survey, that usual for its size']++ }
  }
  /** The highest roof inside an outline, by whichever survey saw it higher: the middle height above is that of a low wing where a building has many. One point in a thousand may be a bird or a mast. */
  const peak = (ring: Vec[]) => {
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), all: number[] = []
    for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let y = Math.min(...ys); y < Math.max(...ys); y++) if (inside([x, y], ring)) { const land = surface(x, y), h = Math.max(...[roof(x, y), roof2019(x, y)].filter(Number.isFinite)) - land; if (Number.isFinite(h)) all.push(h) }
    return all.length ? cm(all.sort((a, b) => a - b)[Math.floor(all.length * 0.999)]) : 0
  }
  const factsTally: Record<string, number> = {}
  giveFromMap(buildings, osm, pt, factsTally)
  const walls = new Grid<Building>(25)
  for (const b of buildings) walls.add(b, Math.min(...b.ring.map((p) => p[0])) - 2, Math.min(...b.ring.map((p) => p[1])) - 2, Math.max(...b.ring.map((p) => p[0])) + 2, Math.max(...b.ring.map((p) => p[1])) + 2)

  // ---------- Bikeways, from the map
  const bikeways = mapBikeways(osm, pt, mapped)

  // ---------- The city's road network
  interface Row { name: string; line: Line; way: 0 | 1 | 2; from: number; to: number; kmh: number; school: boolean }
  const listing = new Map<unknown, Feature>(SASKATOON.parts.flatMap((part) => JSON.parse(raw(`roads${part}.geojson`).toString()).features as Feature[]).map((f) => [(f.properties as Record<string, unknown>).OBJECTID, f]))
  const rows: Row[] = [...listing.values()].flatMap((f) => linesOf(f, pt).map((line): Row => { const p = f.properties as Record<string, any>; return { name: plain(p.ONLINE_STREET_NAME ?? ''), line, way: p.TRAFFIC_DIRECTION ?? 0, from: p.FROM_CONTROL ?? 0, to: p.TO_CONTROL ?? 0, kmh: Number(p.SPEED_LIMIT) || 0, school: p.SPEED_ZONE_TYPE === 1 } }))
  const near = new Grid<Row>(40)
  for (const r of rows) { const xs = r.line.pts.map((p) => p[0]), ys = r.line.pts.map((p) => p[1]); near.add(r, Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16) }
  const same = (r: Row, name: string) => r.name === name || (!r.name && !name)
  const lost: string[] = [], tallied: Record<string, number> = {}, renamed = new Set<string>()

  const fit: Records['fit'] = (streets, data) => {
    const { edges, nodes } = streets
    edges.forEach((edge, id) => {
      if (edge.kind !== 'street') return
      const line = new Line(edge.pts), want = plain(edge.name), cover = new Map<Row, number>(), N = 7
      const bike = bikeways.of(edge)
      if (bike) data.bike[id] = bike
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

  const { road, decks } = bridges(surface, roof)

  // ---------- Trees: the tops of the crowns in the survey. INFERRED: no open record of the city's trees exists.
  const crowns = { 'found in the height surveys of 2021 and 2022': 0 }
  const trees: Records['trees'] = (graph) => {
    const out: [number, number, number, number][] = []
    for (const [n, { bare, top }] of flown.entries()) {
    const { nx, ny } = top, h = new Float32Array(nx * ny), found: { i: number; j: number; h: number }[] = []
    if (bare.nx !== nx || bare.ny !== ny) throw new Error('the two height layers do not line up')
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const rise = top.cell(i, j) - bare.cell(i, j); h[j * nx + i] = Number.isFinite(rise) ? rise : 0 }
    for (let j = 6; j < ny - 6; j++) for (let i = 6; i < nx - 6; i++) {
      const k = j * nx + i, z = h[k]
      if (z < 4 || z > 32) continue
      const r = Math.round(clamp(z * 0.2, 2, 4))
      let peak = true, full = 0
      for (let v = -r; v <= r && peak; v++) for (let u = -r; u <= r; u++) { const o = h[k + v * nx + u]; if (o > z || (o === z && (v < 0 || (v === 0 && u < 0)))) { peak = false; break } if (Math.abs(u) < 2 && Math.abs(v) < 2 && o > z * 0.45) full++ }
      if (peak && full >= 7) found.push({ i, j, h: z }) // a lamp or a wire has no crown around its top
    }
    for (const t of found) {
      const at = top.lonLat(t.i, t.j), p = pt(at)
      // A crown on the line between two surveys is seen by both.
      if (n && which(...at) !== n) continue
      if (!inArea(p, 0) || [...walls.around(p, 0)].some((b) => inside(p, b.ring) || new Line([...b.ring, b.ring[0]]).nearest(p).d < 1.2)) continue
      if ([...graph.near(p[0], p[1], p[0], p[1])].some((e) => (e.src.bridge || e.src.kind === 'freeway') && e.line.nearest(p).d < e.section.left + 1.8)) continue
      let wide = 0
      for (let a = 0; a < 8; a++) if (h[(t.j + Math.round(3 * Math.sin((a * Math.PI) / 4))) * nx + t.i + Math.round(3 * Math.cos((a * Math.PI) / 4))] > t.h * 0.5) wide++
      out.push([p[0], p[1], Math.round(t.h * 10) / 10, wide >= 4 || t.h < 7 ? 0 : 1])
    }
    }
    crowns['found in the height surveys of 2021 and 2022'] = out.length
    return { trees: out.sort((a, b) => a[0] - b[0] || a[1] - b[1]), species: ['(unnamed, round)', '(unnamed, narrow)'], treeHeights: true }
  }

  return {
    around: JSON.parse(raw('around.json').toString()).elements, skyline: 30,
    bareRoads: true,
    surface, far: distant, sea: { rings: water.rings, flow: water.flow, level: { level: here[here.length >> 1], source: 'Natural Resources Canada, height survey', date: '2021' } }, base: 450, buildings, peak, kerbside: [], plain, bikeways: bikeways.read, tell: bikeways.tell, fit, road, decks, trees,
    dates: { parkTrees: '', bikeways: mapped, speeds: listed, stops: listed, signals: listed, buildings: '2021 and 2022, towers 2019' },
    tally: { more: { 'the river, as high as the surveys saw it': water.report, 'ponds laid level': ponds.report }, bikeways: {}, get joins() { return { 'street ends by who must stop': tallied, 'streets matched by place, names differ': renamed.size, 'what records say of buildings': factsTally } }, get trees() { return crowns } },
    sources: {
      streets: { name: '© OpenStreetMap contributors', licence: 'ODbL 1.0', taken: oldest('osm', 'json'), url: 'https://www.openstreetmap.org/copyright' },
      city: { name: 'City of Saskatoon, Open Data', licence: 'City of Saskatoon open data terms', taken: oldest('roads', 'geojson'), url: 'https://opendata.saskatoon.ca' },
      ground: { name: 'Natural Resources Canada, height surveys of 2021 and 2022, and of 2019 for towers', licence: 'Open Government Licence - Canada 2.0', taken: taken('dtm.gz'), url: 'https://open.canada.ca/en/open-government-licence-canada' },
    },
    licence: 'streets.json, city.json, ground.bin, far.bin, skyline.json, outskirts.json, overview.bin and tiles contain information from OpenStreetMap, © OpenStreetMap contributors, and are available under the Open Database License 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).\ncity.json also holds speed limits, signals, stop and yield signs from "Road Network - Divided", City of Saskatoon Open Data (https://opendata.saskatoon.ca), fitted to OpenStreetMap streets. All rights, title and interest in that information remain vested in the City of Saskatoon, which gives no warranty of its accuracy.\nground.bin, far.bin, the bridge decks in city.json, and the building heights and trees in tiles contain information licensed under the Open Government Licence - Canada (Natural Resources Canada: HRDEM lidar surveys of 2019, 2021 and 2022, MRDEM-30).\nThe edge of the river in streets.json is the outline in OpenStreetMap, moved by up to 24 m to where the 2021 survey saw water, and its height along its course is the low median of that survey and, outside it, of MRDEM-30. It is how high the water stood on the day of the survey, not today.\nMade by pipeline/build.ts in the project this pack comes with.\n',
    joins: () => { console.log('street ends with no record:', lost); console.log('matched by place:', [...renamed], count(buildings, (b) => b.how ?? 'surveyed'), heights) },
  }
}
