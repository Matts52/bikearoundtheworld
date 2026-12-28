// Baku's ground. No laser survey exists, so hills are ESTIMATED from heights measured from orbit: docs/frq/frq-11-hills-from-rough-heights.md.
// Everything the rest of the build knows about the ground comes from `fitGround`, and where the heights come from is one choice, SOURCE.
// 1. A cell under roofs is a CEILING: the ground is not higher than this. An open cell is an estimate. The map's outlines tell the two apart.
// 2. One smooth ground under everything, bent as little as the cells allow, never below the sea. Solved coarse to fine: 60, 30, 15 m.
// 3. Along each street, and straight on through its junctions, heights are made smoother still. Streets that meet share one height.
// 4. The ground is laid again so that it meets the streets.
// 5. Each street piece gets a band, from this source and the map alone. Too wide a band, a tunnel or a bridge: grade not known.
// The settings were chosen on San Francisco, where the laser survey knows the answer. Nothing about Baku chose them.
import type { Vec } from '../src/geo/coords.ts'
import { Grid, type Line } from '../src/geo/polyline.ts'
import type { Edge, LaneGraph } from '../src/world/graph.ts'
import type { PackInfo } from '../src/world/pack.ts'
import { openHeights } from './canada.ts'
import type { Height, Records, Report } from './frame.ts'

/** How much the ground, and then a street along its length, resists bending. The rougher source needs more. */
export interface Stiff { ground: number; along: number }
/** Half-widths in points of grade that held the laser's grade at nine blocks in ten in San Francisco. */
export interface Band { base: number; short: number; slope: number; miss: number; /** For each percent the land falls ACROSS the street: cells are 30 m wide, and on a hillside they mix the street with what lies above and below it. */ cross: number }
interface Source {
  /** The window we keep, and the whole file it is cut from. Another file than the one we tried stops the download. */
  file: string; url: string; sha256: string
  /** What marks a gap, or null. */
  mark: number | null
  stiff: Stiff; band: Band
  name: string; date: string; licence: string; page: string
  /** Words the licence asks for, wherever the game or the pack names this source. */
  notice: string
}
const STORE = 'https://opentopography.s3.sdsc.edu/raster/'
const SOURCES = {
  copernicus: {
    file: 'cop30.gz', url: `${STORE}COP30/COP30_hh/Copernicus_DSM_10_N40_00_E049_00_DEM.tif`, sha256: '96d69d4eb6c73805bdbb05baa72bf9965cfe96523b0566f2fb63fb710aa8aa14', mark: null,
    stiff: { ground: 50, along: 400 }, band: { base: 0.8, short: 1.5, slope: 0.3, miss: 1.4, cross: 0.2 },
    name: 'Copernicus GLO-30', date: '2011 to 2015', licence: 'Copernicus WorldDEM-30 licence, with notices that must be kept', page: 'https://doi.org/10.5069/G9028PQB',
    // Word for word: docs/chores/chore-1-licences-for-baku.md.
    notice: 'Ground heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. European Space Agency (2024). Copernicus Global Digital Elevation Model. Distributed by OpenTopography. https://doi.org/10.5069/G9028PQB. Accessed 2026-12-27.',
  },
  // Not used. Both citations are asked for: NASA's, and that of OpenTopography, where the file comes from. The way back, should the notices above not be wanted: no restrictions, and hills less sure (FRQ-11).
  nasadem: {
    file: 'nasadem.gz', url: `${STORE}NASADEM/NASADEM_be/NASADEM_HGT_n40e049.tif`, sha256: '05522493b3ef0079984cd9e6ef593cd0eeda58327a976464d2c4f74204353a21', mark: -32768,
    stiff: { ground: 50, along: 800 }, band: { base: 2.3, short: 1.65, slope: 0.4, miss: 1.85, cross: 0.25 },
    name: 'NASA, NASADEM', date: '2000-02', licence: 'No restrictions (NASA data use guidance)', page: 'https://doi.org/10.5067/MEASURES/NASADEM/NASADEM_HGT.001',
    notice: 'Ground heights: NASA JPL. (2020). NASADEM Merged DEM Global 1 arc second V001 [Data set]. NASA Land Processes Distributed Active Archive Center. https://doi.org/10.5067/MEASURES/NASADEM/NASADEM_HGT.001. NASA JPL (2021). NASADEM Merged DEM Global 1 arc second V001. Distributed by OpenTopography. https://doi.org/10.5069/G93T9FD9. Accessed 2026-12-27.',
  },
} satisfies Record<string, Source>
/** THE choice of source. Change it here, and `facts.ground` in src/world/cities.ts (a test holds the two together), then download and build again. */
export const HEIGHTS: Source = SOURCES.copernicus

export type Box = [number, number, number, number]
/** Heights at points, local metres, rows from north to south. NaN: nothing was read there. */
export interface Cells { nx: number; ny: number; x0: number; y0: number; dx: number; dy: number; z: Float64Array }
/** A stretch of street between two junctions. `off`: in a tunnel or on a bridge, so not on the ground. */
export interface Piece { a: number; b: number; line: Line; off: boolean }
export interface Land { nx: number; ny: number; step: number; x0: number; y0: number; z: Float64Array }
/** Heights at even spaces along each piece, about every 10 m, both ends included. */
export type Heights = Float64Array[]

const SET = {
  /** A cell more than this much under roofs is a ceiling. */ share: 0.3,
  /** How far beyond its own edge a cell sees, metres. */ spread: 6,
  /** Noise of an open cell, metres; how many times that is still believed above the ground (cars, trees, roofs the map lacks) and below it (holes). */ noise: 1.5, above: 2, below: 3,
}
const GAP = 10

/** The window we keep, in local metres. Both files give heights at POINTS, and the first point sits on the file's corner: a window's edge is a point, not the edge of a cell. Read as cells, everything lands 12 m east and 15 m south of where it is. */
export function readCells(file: Buffer, box: Box, toLocal: (lon: number, lat: number) => Vec): Cells {
  const seen = openHeights(file), mid = seen.lonLat(0, 0), next = seen.lonLat(1, 1), step = next[0] - mid[0], point = (i: number, j: number) => toLocal(mid[0] + (i - 0.5) * step, mid[1] - (j - 0.5) * step), p = point(0, 0), q = point(1, 1), dx = q[0] - p[0], dy = p[1] - q[1]
  const i0 = Math.max(0, Math.floor((box[0] - p[0]) / dx)), i1 = Math.min(seen.nx, Math.ceil((box[2] - p[0]) / dx) + 1), j0 = Math.max(0, Math.floor((p[1] - box[3]) / dy)), j1 = Math.min(seen.ny, Math.ceil((p[1] - box[1]) / dy) + 1), nx = i1 - i0
  return { nx, ny: j1 - j0, x0: p[0] + i0 * dx, y0: p[1] - j0 * dy, dx, dy, z: Float64Array.from({ length: nx * (j1 - j0) }, (_, k) => seen.cell(i0 + (k % nx), j0 + Math.floor(k / nx))) }
}
const between = (g: { nx: number; ny: number; z: ArrayLike<number> }, u: number, v: number) => { const i = Math.max(0, Math.min(g.nx - 2, Math.floor(u))), j = Math.max(0, Math.min(g.ny - 2, Math.floor(v))), a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j)), k = j * g.nx + i; return (g.z[k] * (1 - a) + g.z[k + 1] * a) * (1 - b) + (g.z[k + g.nx] * (1 - a) + g.z[k + g.nx + 1] * a) * b }
export const groundAt = (g: Land, x: number, y: number) => between(g, (x - g.x0) / g.step, (y - g.y0) / g.step)


// ---------- What the map knows about each cell
/** The share of every cell that lies under roofs. Outlines with their courtyards. */
export function roofShare(roofs: Vec[][][], cells: Cells, box: Box): Float64Array {
  const R = 2.5, [w, s, e, n] = box, nx = Math.ceil((e - w) / R), ny = Math.ceil((n - s) / R), under = new Uint8Array(nx * ny)
  for (const rings of roofs) {
    const ys = rings.flatMap((r) => r.map((p) => p[1])), from = Math.max(0, Math.floor((ys.reduce((a, b) => Math.min(a, b)) - s) / R)), to = Math.min(ny - 1, Math.floor((ys.reduce((a, b) => Math.max(a, b)) - s) / R))
    for (let j = from; j <= to; j++) {
      const y = s + (j + 0.5) * R, xs: number[] = []
      for (const ring of rings) for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) { const [ax, ay] = ring[a], [bx, by] = ring[b]; if (ay > y !== by > y) xs.push(((bx - ax) * (y - ay)) / (by - ay) + ax) }
      xs.sort((p, q) => p - q)
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - w) / R - 0.5)); i <= Math.min(nx - 1, Math.floor((xs[k + 1] - w) / R - 0.5)); i++) under[j * nx + i] = 1
    }
  }
  const S = new Float64Array((nx + 1) * (ny + 1))
  for (let j = 0; j < ny; j++) { let row = 0; for (let i = 0; i < nx; i++) { row += under[j * nx + i]; S[(j + 1) * (nx + 1) + i + 1] = S[j * (nx + 1) + i + 1] + row } }
  const at = (v: number, most: number) => Math.max(0, Math.min(most, Math.round(v / R)))
  return Float64Array.from(cells.z, (_, k) => {
    const x = cells.x0 + (k % cells.nx) * cells.dx - w, y = cells.y0 - Math.floor(k / cells.nx) * cells.dy - s, hx = cells.dx / 2 + SET.spread, hy = cells.dy / 2 + SET.spread
    const i0 = at(x - hx, nx), i1 = at(x + hx, nx), j0 = at(y - hy, ny), j1 = at(y + hy, ny), N = nx + 1, size = (i1 - i0) * (j1 - j0)
    return size ? (S[j1 * N + i1] - S[j0 * N + i1] - S[j1 * N + i0] + S[j0 * N + i0]) / size : 0
  })
}
// ---------- Least squares: each row says that a weighted sum of a few unknowns should be a value
class Rows {
  private at = [0]; private col: number[] = []; private val: number[] = []; private rhs: number[] = []; private w: number[] = []
  add(cols: number[], vals: number[], rhs: number, w: number) { for (let i = 0; i < cols.length; i++) { this.col.push(cols[i]); this.val.push(vals[i]) } this.at.push(this.col.length); this.rhs.push(rhs); this.w.push(w) }
  get count() { return this.rhs.length }
  pack() { return { at: Int32Array.from(this.at), col: Int32Array.from(this.col), val: Float64Array.from(this.val), rhs: Float64Array.from(this.rhs), w: Float64Array.from(this.w) } }
}
type Packed = ReturnType<Rows['pack']>
const says = (m: Packed, row: number, x: Float64Array) => { let s = 0; for (let k = m.at[row]; k < m.at[row + 1]; k++) s += m.val[k] * x[m.col[k]]; return s }
/** Conjugate gradients, scaled by the diagonal. Improves x in place. */
function solve(m: Packed, x: Float64Array, tol: number, most: number) {
  const n = x.length, r = new Float64Array(n), D = new Float64Array(n).fill(1e-9), q = new Float64Array(n), z = new Float64Array(n)
  for (let i = 0; i < m.w.length; i++) { const w = m.w[i], off = w && w * (m.rhs[i] - says(m, i, x)); if (w) for (let k = m.at[i]; k < m.at[i + 1]; k++) { r[m.col[k]] += m.val[k] * off; D[m.col[k]] += w * m.val[k] * m.val[k] } }
  let rz = 0; for (let i = 0; i < n; i++) { z[i] = r[i] / D[i]; rz += r[i] * z[i] }
  const p = z.slice(), first = rz
  for (let it = 0; it < most && rz > tol * tol * first && rz > 1e-14; it++) {
    q.fill(0)
    for (let i = 0; i < m.w.length; i++) if (m.w[i]) { const s = m.w[i] * says(m, i, p); for (let k = m.at[i]; k < m.at[i + 1]; k++) q[m.col[k]] += m.val[k] * s }
    let pq = 0; for (let i = 0; i < n; i++) pq += p[i] * q[i]
    const a = rz / pq; let next = 0
    for (let i = 0; i < n; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; z[i] = r[i] / D[i]; next += r[i] * z[i] }
    const b = next / rz; rz = next
    for (let i = 0; i < n; i++) p[i] = z[i] + b * p[i]
  }
}

// ---------- The ground
/** `sea`: its level in THIS source, and where it lies. Left out for a city with no sea. `skip`: cells kept out, for a test. */
export function smoothGround(cells: Cells, share: Float64Array, box: Box, stiffness: Stiff, sea?: { level: number; at: (x: number, y: number) => boolean }, skip?: Uint8Array): Land {
  const [w, s, e, n] = box, floor = sea?.level ?? -Infinity, wetCell = Uint8Array.from(cells.z, (_, k) => (sea?.at(cells.x0 + (k % cells.nx) * cells.dx, cells.y0 - Math.floor(k / cells.nx) * cells.dy) ? 1 : 0))
  let was: Land | null = null
  for (const step of [60, 30, 15]) {
    const nx = Math.ceil((e - w) / step) + 1, ny = Math.ceil((n - s) / step) + 1, rows = new Rows(), x = new Float64Array(nx * ny), bend = stiffness.ground / step ** 2
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, X = w + i * step, Y = s + j * step, wet = sea?.at(X, Y) ?? false, stiff = wet ? bend * 0.02 : bend // the shore may turn sharply
      if (i > 0 && i < nx - 1) rows.add([k - 1, k, k + 1], [1, -2, 1], 0, stiff)
      if (j > 0 && j < ny - 1) rows.add([k - nx, k, k + nx], [1, -2, 1], 0, stiff)
      if (i < nx - 1 && j < ny - 1) rows.add([k, k + 1, k + nx, k + nx + 1], [1, -1, -1, 1], 0, 2 * stiff)
      if (wet) rows.add([k], [1], floor, 10)
      const guess = was ? groundAt(was, X, Y) : between(cells, (X - cells.x0) / cells.dx, (cells.y0 - Y) / cells.dy) - 4 // a little under the roofs
      x[k] = wet || Number.isNaN(guess) ? floor : guess
    }
    const used: number[] = [], first = rows.count
    for (let k = 0; k < cells.z.length; k++) {
      const u = (cells.x0 + (k % cells.nx) * cells.dx - w) / step, v = (cells.y0 - Math.floor(k / cells.nx) * cells.dy - s) / step, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * nx + i
      if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1 || wetCell[k] || skip?.[k] || Number.isNaN(cells.z[k])) continue
      used.push(k); rows.add([q, q + 1, q + nx, q + nx + 1], [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], cells.z[k], 0)
    }
    const m = rows.pack()
    for (let round = 0; round < (was ? 3 : 8); round++) {
      used.forEach((k, i) => { m.w[first + i] = belief(cells.z[k] - says(m, first + i, x), share[k]) })
      solve(m, x, 1e-3, 150)
    }
    was = { nx, ny, step, x0: w, y0: s, z: x }
  }
  for (let k = 0; k < was!.z.length; k++) if (was!.z[k] < floor) was!.z[k] = floor
  return was!
}
/** How much a cell counts, `over` metres above the ground as it now stands. */
function belief(over: number, share: number) {
  if (share > SET.share && over > 0) return 0 // a roof: only a ceiling
  const q = over / (SET.noise * (over > 0 ? SET.above : SET.below))
  return 1 / SET.noise ** 2 / (1 + q * q)
}

// ---------- The streets
export const parts = (p: Piece) => Math.max(1, Math.round(p.line.length / GAP))
export function fitStreets(pieces: Piece[], junctions: number, ground: Land, stiffness: Stiff, floor = -Infinity): Heights {
  let n = junctions
  const id = pieces.map((p) => { const k = parts(p), a = new Int32Array(k + 1); a[0] = p.a; a[k] = p.b; for (let i = 1; i < k; i++) a[i] = n++; return a }), rows = new Rows(), x = new Float64Array(n)
  const bend = (a: number, b: number, c: number, s0: number, s1: number) => rows.add([a, b, c], [1 / s0, -1 / s0 - 1 / s1, 1 / s1], 0, (stiffness.along * 4000) / (s0 + s1))
  const next = onward(pieces, junctions)
  pieces.forEach((p, i) => {
    const k = parts(p), s = p.line.length / k
    for (let j = 0; j <= k; j++) { const q = p.line.place(s * j).p, z = groundAt(ground, q[0], q[1]); x[id[i][j]] = z; if (!p.off || j === 0 || j === k) rows.add([id[i][j]], [1], z, (s / GAP) * (j === 0 || j === k ? 0.5 : 1)) }
    for (let j = 1; j < k; j++) bend(id[i][j - 1], id[i][j], id[i][j + 1], s, s) // with no ground under it, a tunnel or bridge runs smoothly from end to end
    for (const end of [0, 1] as const) { const o = next[i][end]; if (o && o.p > i) { const l = parts(pieces[o.p]); bend(id[i][end ? k - 1 : 1], id[i][end ? k : 0], id[o.p][o.end ? l - 1 : 1], s, pieces[o.p].line.length / l) } }
  })
  solve(rows.pack(), x, 1e-4, 2000)
  return id.map((a) => Float64Array.from(a, (i) => Math.max(floor, x[i])))
}
type Arm = { p: number; end: 0 | 1 }
/** For each end of each piece, the piece that carries straight on from it. */
function onward(pieces: Piece[], junctions: number): [Arm | null, Arm | null][] {
  const arms: Arm[][] = Array.from({ length: junctions }, () => []), out: [Arm | null, Arm | null][] = pieces.map(() => [null, null])
  pieces.forEach((p, i) => { arms[p.a].push({ p: i, end: 0 }); arms[p.b].push({ p: i, end: 1 }) })
  const heading = ({ p, end }: Arm) => { const l = pieces[p].line, o = l.place(end ? l.length : 0).p, q = l.place(end ? Math.max(0, l.length - 8) : Math.min(8, l.length)).p; return Math.atan2(q[1] - o[1], q[0] - o[0]) }
  for (const list of arms) {
    const h = list.map(heading), pairs: [number, number, number][] = [], used = new Set<number>()
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (list[i].p !== list[j].p) pairs.push([Math.cos(h[i] - h[j]), i, j])
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
    for (const [turn, i, j] of pairs) if (turn < -0.7 && !used.has(i) && !used.has(j)) { used.add(i); used.add(j); out[list[i].p][list[i].end] = list[j]; out[list[j].p][list[j].end] = list[i] }
  }
  return out
}
/** The ground laid again to meet the streets: the difference fades out over some 30 m beside them. Every 5 m. */
export function layGround(ground: Land, pieces: Piece[], streets: Heights, floor = -Infinity): Land {
  const step = 5, wide = 7, reach = 30, nx = Math.floor(((ground.nx - 1) * ground.step) / step) + 1, ny = Math.floor(((ground.ny - 1) * ground.step) / step) + 1, sum = new Float64Array(nx * ny), weight = new Float64Array(nx * ny)
  pieces.forEach((p, i) => {
    if (p.off) return
    const k = parts(p), many = Math.max(1, Math.ceil(p.line.length / 5))
    for (let j = 0; j <= many; j++) {
      const t = j / many, q = p.line.place(p.line.length * t).p, u = Math.min(k - 1e-9, t * k), f = Math.floor(u), z = streets[i][f] + (streets[i][f + 1] - streets[i][f]) * (u - f), d = z - groundAt(ground, q[0], q[1])
      const a = (q[0] - ground.x0) / step, b = (q[1] - ground.y0) / step, r = reach / step
      for (let y = Math.max(0, Math.ceil(b - r)); y <= Math.min(ny - 1, b + r); y++) for (let x = Math.max(0, Math.ceil(a - r)); x <= Math.min(nx - 1, a + r); x++) { const D2 = ((x - a) ** 2 + (y - b) ** 2) * step * step, g = Math.exp(-D2 / (2 * wide * wide)); sum[y * nx + x] += g * d; weight[y * nx + x] += g }
    }
  })
  const z = Float64Array.from(sum, (v, k) => Math.max(floor, groundAt(ground, ground.x0 + (k % nx) * step, ground.y0 + Math.floor(k / nx) * step) + v / (weight[k] + 0.05)))
  return { nx, ny, step, x0: ground.x0, y0: ground.y0, z }
}

// ---------- How far a block's grade can be trusted
/** Wider than this and we say "grade not known". */
export const LOST = 5
/** Where nothing was measured, count it as this many metres off. */
const NONE = 3
/** Where the land beside a street falls quite unlike the street, a line drawn 20 m off would have another grade. Past this many points of difference nobody can say which it is: in San Francisco, one such block in ten was wrong by more than LOST. */
const TWIST = 2
/** For each piece, its grade from end to end and the half-width, both in points; `known` is false where no number should be shown. Uses the chosen source and the map, nothing else. `none`: cells that hold no measurement of this land. */
export function bands(pieces: Piece[], streets: Heights, cells: Cells, share: Float64Array, ground: Land, b: Band, sea?: (x: number, y: number) => boolean, none?: Uint8Array): { grade: number; half: number; known: boolean }[] {
  const wet = new Map<number, boolean>(), inSea = (q: number, X: number, Y: number) => { if (!wet.has(q)) wet.set(q, sea?.(X, Y) ?? false); return wet.get(q)! }
  return pieces.map((p, i) => {
    const h = streets[i], k = parts(p), grade = ((h[k] - h[0]) / p.line.length) * 100, off = new Map<number, number>()
    let across = 0
    for (let j = 0; j <= k; j++) { // open cells within 30 m, and how far each lies from the ground we drew
      const [x, y] = p.line.place((p.line.length * j) / k).p, [l, r] = [25, -25].map((o) => p.line.place((p.line.length * j) / k, o).p)
      across += Math.abs(groundAt(ground, l[0], l[1]) - groundAt(ground, r[0], r[1])) * 2 / (k + 1)
      const u = Math.round((x - cells.x0) / cells.dx), v = Math.round((cells.y0 - y) / cells.dy)
      for (let r = Math.max(0, v - 2); r <= Math.min(cells.ny - 1, v + 2); r++) for (let c = Math.max(0, u - 2); c <= Math.min(cells.nx - 1, u + 2); c++) {
        const q = r * cells.nx + c, X = cells.x0 + c * cells.dx, Y = cells.y0 - r * cells.dy
        if (share[q] <= SET.share && !Number.isNaN(cells.z[q]) && Math.hypot(X - x, Y - y) < 30 && !inSea(q, X, Y)) off.set(q, none?.[q] ? NONE : Math.abs(cells.z[q] - groundAt(ground, X, Y)))
      }
    }
    const miss = off.size ? [...off.values()].reduce((s, d) => s + d, 0) / off.size : NONE
    const half = Math.hypot(b.base, (b.short * 100) / Math.max(40, p.line.length), b.slope * grade, b.miss * miss, b.cross * across) // under 40 m a grade from end to end means little: use the street's own around it
    const L = p.line.length, beside = (o: number) => { const [s, t] = [0.01, L - 0.01].map((m) => p.line.place(m, o).p); return ((groundAt(ground, t[0], t[1]) - groundAt(ground, s[0], s[1])) / Math.max(40, L)) * 100 }, twist = (Math.abs(beside(20) - beside(0)) + Math.abs(beside(-20) - beside(0))) / 2
    return { grade, half, known: !p.off && half <= LOST && twist < TWIST }
  })
}

// ---------- All of it, for the build
export interface City {
  toLocal: (lon: number, lat: number) => Vec; isSea: (x: number, y: number) => boolean; bounds: Box
  /** Everything with a roof: outlines with their courtyards. */
  roofs: Vec[][][]
  /** The map's streets and paths between junctions, before the build joins or drops any. */
  pieces: Piece[]; junctions: number
}
export interface Fitted extends Pick<Records, 'grades'> { road: (graph: LaneGraph) => (edge: Edge, s: number) => number; surface: Height; far: Height; sea: Exclude<PackInfo['sea'], true | undefined>; report: Report }
/** How far past the area the ground is fitted, metres. The build's own ground goes 200 m past it. */
const PAD = 250
export function fitGround(file: Buffer, { toLocal, isSea, bounds: [w, s, e, n], roofs, pieces, junctions }: City): Fitted {
  const every = readCells(file, [-Infinity, -Infinity, Infinity, Infinity], toLocal), box: Box = [w - PAD, s - PAD, e + PAD, n + PAD], cells = readCells(file, box, toLocal), all = [...every.z].filter((_, k) => { const x = every.x0 + (k % every.nx) * every.dx, y = every.y0 - Math.floor(k / every.nx) * every.dy; return [[0, 0], [300, 0], [-300, 0], [0, 300], [0, -300]].every(([u, v]) => isSea(x + u, y + v)) }).sort((a, b) => a - b)
  // The sea stands as high as this same source saw it, so that shore and water agree. No ground is lower.
  const level = Math.round(all[all.length >> 1] * 10) / 10, { stiff, band } = HEIGHTS
  // The source levels all open water to one height, exactly. Where the map has land and the source that height, it was water when it was measured, or was taken for it: the shore has been built out since. A metre and more below the sea it saw a building pit. Neither says anything of the land there today.
  const drowned = Uint8Array.from(cells.z, (z, k) => +((Math.abs(z - all[all.length >> 1]) < 0.001 || z < level - 1) && !isSea(cells.x0 + (k % cells.nx) * cells.dx, cells.y0 - Math.floor(k / cells.nx) * cells.dy)))
  // INFERRED: made land stands as high as the measured land along the same shore, the middle of it. Its grades stay unsure: `bands` counts these cells as not measured.
  const share = roofShare(roofs, cells, box), place = (k: number): Vec => [cells.x0 + (k % cells.nx) * cells.dx, cells.y0 - Math.floor(k / cells.nx) * cells.dy], QUAY = 60
  const quay = [...cells.z].filter((z, k) => { const [x, y] = place(k); return !drowned[k] && share[k] <= SET.share && !isSea(x, y) && [[QUAY, 0], [-QUAY, 0], [0, QUAY], [0, -QUAY]].some(([u, v]) => isSea(x + u, y + v)) }).sort((a, b) => a - b), made = quay[quay.length >> 1]
  if (made !== undefined) drowned.forEach((v, k) => { if (v) cells.z[k] = made })
  const land = smoothGround(cells, share, box, stiff, { level, at: isSea }), streets = fitStreets(pieces, junctions, land, stiff, level), laid = layGround(land, pieces, streets, level)
  // The land goes on past the shore as it is just behind it: a quay is level up to its edge, and the build ends it where the water begins.
  const wet = Uint8Array.from(laid.z, (_, k) => +isSea(laid.x0 + (k % laid.nx) * laid.step, laid.y0 + Math.floor(k / laid.nx) * laid.step)), inland = laid.z.slice()
  wet.forEach((v, k) => { if (!v) return; const by = [-1, 0, 1].flatMap((dj) => [-1, 0, 1].map((di) => { const i = (k % laid.nx) + di, j = Math.floor(k / laid.nx) + dj, q = j * laid.nx + i; return i >= 0 && j >= 0 && i < laid.nx && j < laid.ny && !wet[q] ? inland[q] : NaN })).filter(Number.isFinite); if (by.length) laid.z[k] = by.reduce((a, b) => a + b, 0) / by.length })
  // The build joins some pieces and drops others, so a street's height is asked for by place.
  const by = new Grid<number>(25)
  pieces.forEach((p, i) => { const xs = p.line.pts.map((q) => q[0]), ys = p.line.pts.map((q) => q[1]); by.add(i, Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1) })
  const lost = { points: 0 }
  const along = (p: Vec): number => {
    let best = 0.5, z = NaN
    for (const i of by.near(p[0], p[1], p[0], p[1])) { const { line } = pieces[i], h = line.nearest(p); if (h.d < best) { const k = parts(pieces[i]), u = Math.min(k - 1e-9, (h.s / line.length) * k), f = Math.floor(u); best = h.d; z = streets[i][f] + (streets[i][f + 1] - streets[i][f]) * (u - f) } }
    if (Number.isNaN(z)) { lost.points++; return groundAt(laid, p[0], p[1]) }
    return z
  }
  return {
    surface: (x, y) => groundAt(laid, x, y), far: (x, y) => (isSea(x, y) ? level : Math.max(level, between(every, (x - every.x0) / every.dx, (every.y0 - y) / every.dy))),
    road: () => (edge, m) => along(edge.line.place(m).p),
    sea: { level, source: HEIGHTS.name, date: HEIGHTS.date },
    grades: (graph) => {
      const ridden = graph.edges.filter((g) => g.src.kind !== 'freeway'), own: Piece[] = ridden.map((g) => ({ a: 0, b: 0, line: g.line, off: g.src.bridge }))
      const heights = own.map((p) => { const k = parts(p); return Float64Array.from({ length: k + 1 }, (_, j) => along(p.line.place((p.line.length * j) / k).p)) })
      return Object.fromEntries(bands(own, heights, cells, share, land, band, isSea, drowned).flatMap(({ half, known }, i) => (known ? [[ridden[i].id, Math.round(half * 10) / 1000]] : [])))
    },
    report: { 'ground, how': `an estimate, fitted to the streets from ${HEIGHTS.name}: ${Math.round((share.filter((v) => v > SET.share).length / share.length) * 100)}% of its cells lie under roofs and only say how high the ground is at most`, 'sea level, metres': level, 'cells on land that the source saw as water or lower than the sea, not used': drowned.reduce((n, v) => n + v, 0), 'height given to them, that of measured land along the shore, metres': made ?? 0 },
  }
}
