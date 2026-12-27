// Downtown San Francisco, where the 2010 building records will not do: roofs, piers, bridges and freeways as the laser survey of April 2023 saw them.
// Outlines of buildings and piers are OpenStreetMap's; heights are the survey's (USGS 3D Elevation Program, public domain). docs/adr/0002-data-and-licences.md has the reasons.
import type { Vec } from '../src/geo/coords.ts'
import { area, boxOf, clamp, Grid, inside, Line, simplify } from '../src/geo/polyline.ts'
import type { Edge, LaneGraph } from '../src/world/graph.ts'
import type { Tier } from '../src/world/pack.ts'
import type { Canopy } from './canopy.ts'
import { type Building, cm, type Frame, type Height, type Osm } from './frame.ts'

const middle = (sorted: number[]) => sorted[sorted.length >> 1]
const share = (sorted: number[], t: number) => sorted[clamp(Math.floor(sorted.length * t), 0, sorted.length - 1)]
const up = (l: number[]) => l.sort((a, b) => a - b)
/** Closed outlines of a map record, with their courtyards. */
export function outlines(o: Osm, pt: Frame['pt']): { ring: Vec[]; holes: Vec[][] }[] {
  type G = { lat: number; lon: number }[]
  const closed = (g: G) => g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon, ringOf = (g: G) => simplify(g.slice(0, -1).map((q) => pt([q.lon, q.lat])), 0.2)
  const of = (role: string): G[] => {
    // The pieces of an outline, joined end to end.
    const open = (o.members ?? []).filter((m) => m.role === role && m.geometry).map((m) => m.geometry!.slice()), out: G[] = []
    while (open.length) {
      const ring = open.shift()!
      for (let i = 0; i < open.length && !closed(ring); i++) { const g = open[i], end = ring[ring.length - 1], same = (a: G[number]) => a.lat === end.lat && a.lon === end.lon; if (same(g[0])) ring.push(...g.slice(1)); else if (same(g[g.length - 1])) ring.push(...g.slice().reverse().slice(1)); else continue; open.splice(i, 1); i = -1 }
      if (closed(ring)) out.push(ring)
    }
    return out
  }
  const outer = o.type === 'way' ? (o.geometry && closed(o.geometry) ? [o.geometry] : []) : of('outer'), holes = o.type === 'way' ? [] : of('inner').map(ringOf).filter((h) => h.length >= 3 && Math.abs(area(h)) > 4)
  return outer.map(ringOf).filter((r) => r.length >= 3).map((ring) => ({ ring, holes: holes.filter((h) => inside(h[0], ring)) }))
}
/** The highest thing the survey met in each square metre, above sea level. NaN where it met nothing. */
export function roofHeights({ x, y, nx, ny, z }: Canopy) {
  const at: Height = (px, py) => { const i = Math.floor(px - x), j = Math.floor(py - y); if (i < 0 || j < 0 || i >= nx || j >= ny) return NaN; const v = z[j * nx + i]; return v === -32768 ? NaN : v / 100 }
  return { at, covers: (p: Vec) => p[0] > x + 60 && p[1] > y + 60 && p[0] < x + nx - 60 && p[1] < y + ny - 60 }
}

// ---------- Piers
export interface Pier { ring: Vec[]; z: number }
/** Piers wide enough to stand on. The ground survey leaves some out; the laser survey saw their decks. */
export function readPiers(shore: Osm[], pt: Frame['pt'], roof: Height): Pier[] {
  return shore.filter((o) => o.tags?.man_made === 'pier' && o.tags.floating !== 'yes').sort((a, b) => a.id - b.id).flatMap((o) => outlines(o, pt).map(({ ring }) => ring)).filter((r) => Math.abs(area(r)) > 120).map((ring) => {
    const [w, s, e, n] = boxOf(ring), seen: number[] = []
    for (let x = w + 0.5; x < e; x += 2) for (let y = s + 0.5; y < n; y += 2) if (inside([x, y], ring)) { const z = roof(x, y); if (z > 1.8) seen.push(z) }
    // Sheds cover most of some piers: the lowest tenth is the deck. Where all of it is roof, the usual height of the seawall.
    const deck = seen.length > 12 ? share(up(seen), 0.1) : NaN
    return { ring, z: deck < 4.8 ? cm(deck) : 3.5 }
  })
}
export const onPier = (piers: Pier[]) => { const g = new Grid<Pier>(40); for (const p of piers) g.add(p, ...boxOf(p.ring)); return (x: number, y: number) => { let z = -Infinity; for (const p of g.near(x, y, x, y)) if (p.z > z && inside([x, y], p.ring)) z = p.z; return z } }

// ---------- Buildings
/** Parts of a roof this far apart in height are different roofs, metres. */
const APART = 4
/** The least that counts as a tower on a wide building: square metres, and metres above the roof around it. */
const TOWER = 50, RISES = 10
/** Splits a building into its lowest roof and what stands on it. Shapes are read on a grid that lies along the building's own walls, so they keep its corners. */
export function shapeOf(ring: Vec[], holes: Vec[][], roof: Height, land: number): { h: number; tiers: Tier[]; seen: number } {
  let long = 0, turn = 0
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > long) { long = L; turn = Math.atan2(b[1] - a[1], b[0] - a[0]) } })
  const c = Math.cos(turn), s = Math.sin(turn), into = (p: Vec): Vec => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], out = (p: Vec): Vec => [cm(p[0] * c - p[1] * s), cm(p[0] * s + p[1] * c)]
  const own = ring.map(into), courts = holes.map((h) => h.map(into)), [w, so, e, n] = boxOf(own), nx = Math.max(1, Math.ceil(e - w)), ny = Math.max(1, Math.ceil(n - so)), z = new Float32Array(nx * ny).fill(NaN), here = new Uint8Array(nx * ny)
  const all: number[] = []
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p: Vec = [w + i + 0.5, so + j + 0.5]
    if (!inside(p, own) || courts.some((h) => inside(p, h))) continue
    const [x, y] = [p[0] * c - p[1] * s, p[0] * s + p[1] * c], v = roof(x, y) - land
    here[j * nx + i] = 1
    if (v > 1) { z[j * nx + i] = v; all.push(v) }
  }
  const inside_ = here.reduce((t, v) => t + v, 0)
  if (all.length < 6 || all.length < inside_ * 0.15) return { h: 0, tiers: [], seen: all.length }
  up(all)
  const whole = middle(all)
  const flat = share(all, 0.96) - share(all, 0.06) < APART + 1 || share(all, 0.96) < 14 || inside_ < 150
  if (flat && (inside_ < 600 || share(all, 1 - TOWER / all.length) < whole + RISES)) return { h: cm(whole), tiers: [], seen: all.length }
  // A cell the survey missed takes the height of its nearest neighbours.
  for (let round = 0; round < 6; round++) { const was = z.slice(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!here[k] || !Number.isNaN(was[k])) continue; const l: number[] = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < nx && v < ny && was[v * nx + u] > 0) l.push(was[v * nx + u]) } if (l.length) z[k] = middle(up(l)) } }
  // The roofs: heights that much of the building shares, found from the commonest down.
  const least = Math.max(40, inside_ * 0.05), roofs: number[] = [], left = [...all]
  while (left.length >= least && roofs.length < 7) {
    let best = 0, at = 0
    for (let i = 0, j = 0; j < left.length; j++) { while (left[j] - left[i] > 3) i++; if (j - i + 1 > best) { best = j - i + 1; at = i } }
    if (best < least) break
    roofs.push(middle(left.slice(at, at + best))); left.splice(at, best)
  }
  // A roof that slopes, or a tower that narrows all the way up, has no common heights: cut it in even steps.
  if (left.length > all.length * 0.4 || !roofs.length) { roofs.length = 0; const lo = share(all, 0.1), hi = share(all, 0.985), steps = clamp(Math.round((hi - lo) / 9), 2, 7); for (let i = 0; i <= steps; i++) roofs.push(lo + ((hi - lo) * i) / steps) }
  if (flat) roofs.splice(0, roofs.length, whole)
  up(roofs)
  const level: number[] = []
  for (const r of roofs) if (level.length && r - level[level.length - 1] < APART) level[level.length - 1] = (level[level.length - 1] + r) / 2; else level.push(r)
  const tiers: Tier[] = []
  for (let l = 1; l < level.length; l++) {
    const cut = (level[l - 1] + level[l]) / 2, mask = new Uint8Array(nx * ny)
    for (let k = 0; k < mask.length; k++) mask[k] = z[k] > cut ? 1 : 0
    tidy(mask, nx, ny)
    for (const { ring: found, cells } of shapes(mask, nx, ny)) {
      if (cells.length < Math.max(30, inside_ * 0.03)) continue
      // As high as its own roof: whatever of it does not carry the next one.
      const next = l + 1 < level.length ? (level[l] + level[l + 1]) / 2 : Infinity, mine = up(cells.map((k) => z[k]).filter((v) => v <= next && v > cut)), h = mine.length > 8 ? middle(mine) : level[l]
      // When it fills the building, it is the building: its walls go up from the street.
      const full = cells.length > inside_ * 0.93 && !holes.length, shape = full ? ring : simplify([...found, found[0]], 1.9).slice(0, -1).map(([i, j]) => out([w + i, so + j]))
      if (shape.length >= 3 && Math.abs(area(shape)) > 25) tiers.push({ ring: shape, h: cm(h) })
    }
  }
  while (tiers.length && tiers[0].ring === ring) { level[0] = tiers[0].h; tiers.shift() }
  // A clock tower or a dome on a wide building is too small a share of it to be a roof above. It is read again as a building of its own.
  {
    const top = Math.max(level[0], ...tiers.map((t) => t.h)), over = new Uint8Array(nx * ny)
    for (let k = 0; k < over.length; k++) over[k] = z[k] > top + RISES ? 1 : 0
    tidy(over, nx, ny)
    if (inside_ >= 600) for (const { ring: found, cells } of shapes(over, nx, ny)) {
      if (cells.length < TOWER || cells.length > inside_ * 0.5) continue
      // What goes on past the walls belongs to a neighbour, or is a bridge overhead.
      let rim = 0, past = 0
      for (const k of cells) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = k % nx, j = Math.floor(k / nx), u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < nx && v < ny && over[v * nx + u]) continue; rim++; const [px, py] = out([w + i + 0.5 + a * 3, so + j + 0.5 + b * 3]); if (!inside([px, py], ring) && roof(px, py) - land > top + RISES) past++ }
      if (past > rim * 0.1) continue
      const foot = simplify([...found, found[0]], 1.5).slice(0, -1).map(([i, j]) => out([w + i, so + j])), own = shapeOf(foot, [], roof, land)
      if (foot.length >= 3 && own.h > top + 1.5) tiers.push({ ring: foot, h: own.h }, ...own.tiers)
    }
  }
  // A spire or a crown is too thin to be a roof. On a tower, what the survey saw well above the highest roof is one, as long as it is no taller than a spire: a crane beside a low building is not.
  const highest = Math.max(level[0], ...tiers.map((t) => t.h)), above = new Uint8Array(nx * ny)
  if (highest > 60) {
    for (let k = 0; k < above.length; k++) above[k] = z[k] > highest + 4 && z[k] < highest * 1.22 ? 1 : 0
    const peak = shapes(above, nx, ny).filter((q) => q.cells.length > 2).sort((a, b) => Math.max(...b.cells.map((k) => z[k])) - Math.max(...a.cells.map((k) => z[k])))[0]
    if (peak) {
      // As wide as what was seen, and never wider than 4 m: a mast with stays is not a block.
      const best = peak.cells.reduce((a, b) => (z[b] > z[a] ? b : a)), r = clamp(Math.sqrt(peak.cells.length) / 2, 0.6, 2), u = (best % nx) + 0.5, v = Math.floor(best / nx) + 0.5
      tiers.push({ ring: ([[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]] as Vec[]).map(([i, j]) => out([w + i, so + j])), h: cm(share(up(peak.cells.map((k) => z[k])), 0.9)) })
    }
  }
  return { h: cm(Math.max(3, level[0])), tiers: tiers.filter((t) => t.h > level[0] + 1.5), seen: all.length }
}
/** Takes away specks and closes pinholes: each cell goes with most of the eight around it, twice. */
function tidy(m: Uint8Array, nx: number, ny: number) {
  for (let round = 0; round < 2; round++) { const was = m.slice(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < nx && v < ny) t += was[v * nx + u] } m[j * nx + i] = t >= 5 ? 1 : t <= 3 ? 0 : was[j * nx + i] } }
}
/** The separate patches of a mask, each with the line around it, anticlockwise, along the edges of its cells. */
function shapes(m: Uint8Array, nx: number, ny: number): { ring: Vec[]; cells: number[] }[] {
  const mark = new Int32Array(nx * ny), out: { ring: Vec[]; cells: number[] }[] = [], on = (i: number, j: number, n: number) => i >= 0 && j >= 0 && i < nx && j < ny && mark[j * nx + i] === n
  let n = 0
  for (let k = 0; k < m.length; k++) {
    if (!m[k] || mark[k]) continue
    n++; const cells = [k]; mark[k] = n
    for (let q = 0; q < cells.length; q++) { const i = cells[q] % nx, j = Math.floor(cells[q] / nx); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, o = v * nx + u; if (u >= 0 && v >= 0 && u < nx && v < ny && m[o] && !mark[o]) { mark[o] = n; cells.push(o) } } }
    // Its first cell in reading order is at the bottom left, so its lower side is on the outside. Walk with the patch on the left.
    const ring: Vec[] = [], i0 = k % nx, j0 = Math.floor(k / nx)
    let i = i0, j = j0, d = 0 // corner, and heading: east, north, west, south
    do {
      ring.push([i, j])
      i += [1, 0, -1, 0][d]; j += [0, 1, 0, -1][d]
      const ahead = [[0, 0, 0, -1], [-1, 0, 0, 0], [-1, -1, -1, 0], [0, -1, -1, -1]][d], left = on(i + ahead[0], j + ahead[1], n), right = on(i + ahead[2], j + ahead[3], n)
      d = !left ? (d + 1) % 4 : right ? (d + 3) % 4 : d
    } while ((i !== i0 || j !== j0 || d !== 0) && ring.length < 20_000)
    out.push({ ring: ring.filter((p, q) => { const a = ring[(q + ring.length - 1) % ring.length], b = ring[(q + 1) % ring.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]) }), cells })
  }
  return out
}

/** `newer`: outlines the survey saw no building in. Their height is the map's own, or told by its count of floors, or left at one floor. */
export const heightsFrom = { 'the 2023 survey': 0, 'the map: built since the survey': 0, 'nothing: one floor assumed': 0 }
export const cranes = { left: 0 }
/** A pyramid as a stack of thin slices, from its outline to a point: the map says that it is one, the survey how high. Read as roofs it would be a few fat steps. */
const taper = (ring: Vec[], from: number, to: number): Tier[] => {
  const n = Math.round((to - from) / 4), mid: Vec = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]
  return Array.from({ length: n }, (_, i) => { const k = 1 - (i + 0.5) / n; return { ring: ring.map((p): Vec => [cm(mid[0] + (p[0] - mid[0]) * k), cm(mid[1] + (p[1] - mid[1]) * k)]), h: cm(from + ((to - from) * (i + 1)) / n) } })
}
/** Glass where the map says so. Stone where it gives a colour, or says the building is old or a landmark. The colour of the pyramid is by eye. */
const lookOf = (t: Record<string, string>) => { const c = t['building:colour'] ?? '', year = Number(/\b\d{4}\b/.exec(t.start_date ?? '')?.[0] ?? NaN), look = /glass/.test(t['building:material'] ?? '') ? 'glass' : /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : t['roof:shape'] === 'pyramidal' ? '#e4e0d6' : year < 1945 || t.heritage || t.historic ? 'stone' : ''; return look ? { look } : {} }
const metres = (v = '') => { const n = parseFloat(v); return Number.isFinite(n) ? (/'|ft/.test(v) ? n * 0.3048 : n) : 0 }
export function readBuildings(records: Osm[], pt: Frame['pt'], take: (p: Vec) => boolean, surface: Height, roof: Height): Building[] {
  const out: Building[] = [], grid = new Grid<Building>(40)
  const found = records.filter((o) => o.tags?.building && !['no', 'roof', 'bridge', 'construction', 'ship', 'houseboat', 'proposed'].includes(o.tags.building) && o.tags.location !== 'underground' && !o.tags['bridge:support'] && !(Number(o.tags.layer) < 0 && !(metres(o.tags.height) > 5))).flatMap((o) => outlines(o, pt).map((s) => ({ ...s, o, size: Math.abs(area(s.ring)) }))).filter((b) => b.size > 6 && take(b.ring[0])).sort((a, b) => b.size - a.size || a.o.id - b.o.id)
  for (const { ring, holes, o } of found) {
    // The map holds some buildings twice, whole and in parts: the whole one is enough, since its parts are read from the survey.
    const [w, s, e, n] = boxOf(ring), mid: Vec = [(w + e) / 2, (s + n) / 2]
    if ([...grid.near(...mid, ...mid)].some((b) => ring.every((p) => inside([p[0] + (mid[0] - p[0]) * 0.1, p[1] + (mid[1] - p[1]) * 0.1], b.ring)) && !b.holes.some((h) => inside(mid, h)))) continue
    const land = ring.reduce((t, p) => t + surface(...p), 0) / ring.length, { h, tiers: all } = shapeOf(ring, holes, roof, land), told = metres(o.tags!.height) || (Number(o.tags!['building:levels']) || 0) * 3.4
    const real = h >= 2
    // Thin, and far above what the map says of a tower: the survey met the crane that was building it, or a flagpole. Something wide up there is a tower that the map leaves out.
    const tiers = told > 40 ? all.filter((t) => t.h < told * 1.45 || Math.abs(area(t.ring)) > 100) : all; cranes.left += all.length - tiers.length
    heightsFrom[real ? 'the 2023 survey' : told > 2 ? 'the map: built since the survey' : 'nothing: one floor assumed']++
    const b: Building = { ring, holes, h: real ? h : cm(told > 2 ? told : 3.2), ...(tiers.length ? { tiers: o.tags!['roof:shape'] === 'pyramidal' && Math.max(...tiers.map((t) => t.h)) > 100 ? taper(ring, h, Math.max(...tiers.map((t) => t.h))) : tiers } : {}), ...lookOf(o.tags!) }
    out.push(b); grid.add(b, w, s, e, n)
  }
  return out
}

// ---------- Bridges and freeways
/** How far the lower roadway of a double bridge lies under the upper, metres. ASSUMED: the survey only sees the top. */
const UNDER = 6.5
/** Heights of every bridge the survey covers. A freeway follows the survey. A bridge that streets and paths lead to runs straight from end to end, so nobody meets a step. */
export function readDecks(graph: LaneGraph, land: Height, roof: Height, covers: (p: Vec) => boolean, layers: Map<number, number>): Record<number, number[]> {
  const over = graph.edges.filter((e) => e.src.bridge && e.line.length > 1 && e.src.pts.every(covers)), fast = over.filter((e) => e.src.kind === 'freeway'), slow = over.filter((e) => e.src.kind !== 'freeway'), out: Record<number, number[]> = {}, made = new Map<Edge, number[]>(), layer = (e: Edge) => layers.get(e.src.way) ?? 1
  const stations = (e: Edge) => Math.max(2, Math.round(e.line.length / 8) + 1), at = (z: number[], t: number) => { const u = clamp(t, 0, 1) * (z.length - 1), i = Math.min(z.length - 2, Math.floor(u)); return z[i] + (z[i + 1] - z[i]) * (u - i) }
  const near = new Grid<Edge>(40); for (const e of fast) near.add(e, ...boxOf(e.src.pts))
  /** What runs above a place, the same way, on a higher layer: then the survey saw that and not this. */
  const above = (e: Edge, p: Vec, heading: number) => [...near.around(p, 9)].filter((o) => layer(o) > layer(e)).find((o) => { const h = o.line.nearest(p); return h.d < o.section.left && Math.abs(Math.cos(h.heading - heading)) > 0.9 })
  for (const e of [...fast].sort((a, b) => layer(b) - layer(a) || a.id - b.id)) {
    const n = stations(e), reach = Math.max(1, e.section.left - 1.2), seen = Array.from({ length: n }, (_, i) => {
      const q = e.line.place((e.line.length * i) / (n - 1)), o = above(e, q.p, q.heading), z = o && made.get(o)
      if (z) return at(z, o.line.nearest(q.p).s / o.line.length) - UNDER
      const l: number[] = [], g = land(...q.p)
      for (let u = -reach; u <= reach; u += 1) for (const v of [-2, 0, 2]) { const p = e.line.place((e.line.length * i) / (n - 1) + v, u).p, h = roof(...p); if (h > g + 2) l.push(h) }
      return l.length > 3 ? share(up(l), 0.35) : NaN
    })
    const calm = seen.map((_, i) => { const l = up(seen.slice(Math.max(0, i - 5), i + 6).filter(Number.isFinite)); return l.length ? middle(l) : NaN })
    if (!calm.some(Number.isFinite)) continue
    for (let i = 0; i < n; i++) if (!Number.isFinite(calm[i])) { for (let k = 1; k < n; k++) { const v = [calm[i - k], calm[i + k]].find(Number.isFinite); if (v !== undefined) { calm[i] = v; break } } }
    made.set(e, calm.map((_, i) => { const l = calm.slice(Math.max(0, i - 3), i + 4); return l.reduce((s, v) => s + v, 0) / l.length }))
  }
  // Where freeways meet, they agree; where one comes down to the ground, it touches it.
  for (const [e, z] of made) {
    const L = e.line.length, n = z.length, end = (node: number) => { const all = graph.at[node].map((id) => graph.edges[id]), lifted = all.flatMap((o) => { const h = made.get(o); return h ? [h[o.a === node ? 0 : h.length - 1]] : [] }), mean = lifted.reduce((s, v) => s + v, 0) / lifted.length, ground = land(...graph.nodes[node]); return all.some((o) => !made.has(o)) && covers(graph.nodes[node]) && mean - ground < 5 ? ground : mean }
    const da = end(e.a) - z[0], db = end(e.b) - z[n - 1], ease = Math.min(60, L / 2)
    out[e.id] = z.map((h, i) => { const s = (L * i) / (n - 1); return cm(h + da * Math.max(0, 1 - s / ease) + db * Math.max(0, 1 - (L - s) / ease)) })
  }
  // Streets and paths: the ends stand on land; what lies between is found by evening out, longer pieces counting for less.
  const nodes = new Map<number, number>(), firm = new Set<number>()
  for (const e of slow) for (const n of [e.a, e.b]) { nodes.set(n, land(...graph.nodes[n])); if (graph.at[n].some((id) => !graph.edges[id].src.bridge && graph.edges[id].src.kind !== 'freeway')) firm.add(n) }
  for (let round = 0; round < 400; round++) for (const n of nodes.keys()) if (!firm.has(n)) {
    let t = 0, w = 0
    for (const e of slow) if (e.a === n || e.b === n) { const k = 1 / e.line.length; t += nodes.get(e.a === n ? e.b : e.a)! * k; w += k }
    if (w) nodes.set(n, t / w)
  }
  for (const e of slow) { const n = stations(e), a = nodes.get(e.a)!, b = nodes.get(e.b)!; out[e.id] = Array.from({ length: n }, (_, i) => cm(a + ((b - a) * i) / (n - 1))) }
  return out
}
/** Lines of streets that run through a building, from the map. */
export const passages = (osm: Osm[], pt: Frame['pt']) => osm.filter((o) => o.type === 'way' && o.geometry && o.tags?.tunnel === 'building_passage' && !/^(footway|steps|corridor|busway|platform|path|pedestrian)$/.test(o.tags.highway ?? 'footway')).map((o) => new Line(o.geometry!.map((g) => pt([g.lon, g.lat]))))

/** Height of a street or path along its own line, and whether it was put right. The ground survey is cut away under a bridge, some metres before the street reaches it, and climbs the hill over a tunnel's mouth. */
export function readRoads(surface: Height, roof: Height, covers: (p: Vec) => boolean, mouths: Vec[]) {
  const NEAR = 28, HOLD = 18
  return (graph: LaneGraph) => {
    const at = (n: number) => mouths.some((m) => Math.hypot(m[0] - graph.nodes[n][0], m[1] - graph.nodes[n][1]) < 1), from = graph.nodes.map(() => Infinity), land = (e: Edge, s: number) => surface(...e.line.place(s).p)
    const own = graph.edges.filter((e) => e.src.kind !== 'freeway' && e.src.pts.every(covers))
    for (const e of own) if (e.src.bridge) from[e.a] = from[e.b] = 0
    for (let again = true; again;) { again = false; for (const e of own) if (!e.src.bridge && e.line.length < NEAR) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) if (from[a] + e.line.length < Math.min(NEAR, from[b])) { from[b] = from[a] + e.line.length; again = true } }
    // A straight way across, from firm ground on one side of the bridge to firm ground on the other.
    const line = new Map<number, number>(), ties = new Map<number, { to: number | null; z: number; k: number }[]>()
    from.forEach((d, n) => { if (d < NEAR) { line.set(n, surface(...graph.nodes[n])); ties.set(n, []) } })
    for (const e of own) for (const [a, b, end] of [[e.a, e.b, 0], [e.b, e.a, 1]]) if (line.has(a)) {
      const L = e.line.length, far = Math.max(1, Math.min(L, NEAR - from[a]))
      if (e.src.bridge || (L < NEAR && line.has(b))) ties.get(a)!.push({ to: b, z: 0, k: 1 / Math.max(1, L) })
      else ties.get(a)!.push({ to: null, z: land(e, end ? L - far : far), k: 1 / far })
    }
    for (let round = 0; round < 600; round++) for (const [n, l] of ties) if (l.length) { let t = 0, w = 0; for (const o of l) { t += (o.to === null ? o.z : line.get(o.to)!) * o.k; w += o.k } line.set(n, t / w) }
    const known = new Set(own), roofs = graph.edges.filter((e) => e.src.kind === 'freeway'), above = new Grid<Edge>(40); for (const e of roofs) above.add(e, ...boxOf(e.src.pts))
    return (e: Edge, s: number): { z: number; mended: boolean } => {
      const L = e.line.length, low = land(e, s), as = (z: number, mended = false) => ({ z, mended })
      if (!known.has(e)) return as(low)
      if (at(e.a) && s < HOLD) return as(land(e, Math.min(HOLD, L)))
      if (at(e.b) && L - s < HOLD) return as(land(e, Math.max(0, L - HOLD)))
      // The straight way at this place, from whichever end is by a bridge.
      const reach = (n: number, d: number) => { const h = line.get(n); if (h === undefined || from[n] + d > NEAR) return []; const far = Math.min(L, NEAR - from[n]), other = n === e.a ? e.b : e.a, end = L < NEAR && line.has(other) ? line.get(other)! : land(e, n === e.a ? far : L - far); return [h + ((end - h) * d) / Math.max(1, L < NEAR && line.has(other) ? L : far)] }, ways = [...reach(e.a, s), ...reach(e.b, L - s)]
      if (!ways.length) return as(low)
      const way = Math.max(...ways), p = e.line.place(s).p, seen: number[] = []
      if (![...above.around(p, 12)].some((o) => o.line.nearest(p).d < o.section.left + 4)) for (let u = -3; u <= 3; u++) for (const v of [-1.4, 0, 1.4]) { const z = roof(...e.line.place(Math.max(0, Math.min(L, s + u)), v).p); if (Number.isFinite(z)) seen.push(z) }
      const deck = seen.length > 3 ? share(up(seen), 0.25) : NaN, best = Math.max(low, way, deck < way + 2.5 ? deck : -Infinity)
      return as(best, best > low + 0.4)
    }
  }
}
