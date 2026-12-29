// A river that lies flat: how high it stands along its course and where its edge runs, from the map's outline and a height survey.
// The map says which water it is. The survey says how high it stood on the day it was flown, and near the outline where its edge was: the outline is drawn by hand, and climbs banks.
import type { Vec } from '../src/geo/coords.ts'
import { area, boxOf, clamp, Line, simplify } from '../src/geo/polyline.ts'
import { shoreOf } from '../src/world/ground.ts'
import type { Flow } from '../src/world/pack.ts'
import { cm } from './frame.ts'

type Height = (x: number, y: number) => number
export interface Course { rings: Vec[][]; flow: Flow; report: Record<string, number> }
/** `outline`: the river's rings, islands among them. `fine` is the survey, NaN where it did not look, `coarse` a rougher one for the rest. `dry`: ways on the ground that must stay out of the water. `over`: bridges, whose decks a survey smears into the ground it reads under them. */
export function river(outline: Vec[][], fine: Height, coarse: Height, dry: Vec[][] = [], over: Vec[][] = []): Course {
  const [w, s, e, n] = boxOf(outline.flat()), mapped = shoreOf(outline), line = middle(mapped, [w, s, e, n]), cells: number[][] = line.pts.map(() => []), seen = line.pts.map(() => 0)
  // The height of a reach: the low median of the cells under it, that is the middle of the lower half. Bars and banks under the outline only ever stand higher.
  for (let y = s + 6; y < n; y += 12) for (let x = w + 6; x < e; x += 12) if (mapped(x, y)) { const k = Math.min(cells.length - 1, Math.round(line.nearest([x, y]).s / REACH)), z = fine(x, y); if (Number.isFinite(z)) seen[k]++; cells[k].push(Number.isFinite(z) ? z : coarse(x, y)) }
  let level = cells.map((l) => l.sort((a, b) => a - b)[l.length >> 2] ?? NaN), pts = line.pts, known = cells.map((l, k) => (l.length ? (seen[k] * 2 > l.length ? 'surveyed' as const : 'coarse' as const) : null)), how: Flow['how'] = known.map((h, i) => h ?? known.slice(0, i).findLast(Boolean) ?? known.find(Boolean)!)
  level = level.map((z, i) => (Number.isFinite(z) ? z : level.slice(0, i).findLast(Number.isFinite) ?? level.find(Number.isFinite)!))
  const fifth = Math.ceil(level.length / 5), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
  if (mean(level.slice(0, fifth)) < mean(level.slice(-fifth))) { level.reverse(); how.reverse(); pts = [...pts].reverse() }
  level = falling(level, cells.length === level.length ? level.map(() => 1) : [])
  const { flow, falls } = step({ line: pts.map(([x, y]) => [cm(x), cm(y)]), z: level, how }), course = new Line(flow.line), at = (d: number) => heightAt(flow, course, d)
  const rings = edge(outline, mapped, fine, dry, over, course, at)
  return { rings, flow: { ...flow, z: flow.z.map(cm) }, report: { reaches: flow.z.length, 'reaches surveyed': flow.how.filter((h) => h === 'surveyed').length, 'highest, m': cm(flow.z[0]), 'lowest, m': cm(flow.z[flow.z.length - 1]), weirs: falls.length, 'fall at the weir, m': cm(falls[0] ?? 0), rings: rings.length, 'corners of the shore': rings.reduce((t, r) => t + r.length, 0) } }
}
/** Metres from one point of a river's middle to the next. */
const REACH = 50
const heightAt = ({ z }: Flow, l: Line, d: number) => { let i = 0; while (i < l.at.length - 2 && l.at[i + 1] < d) i++; return z[i] + (z[i + 1] - z[i]) * clamp((d - l.at[i]) / (l.at[i + 1] - l.at[i]), 0, 1) }

/** The line down the middle of a long piece of water: from one far end of it to the other, through the middle of all that is equally far by water. */
export function middle(wet: (x: number, y: number) => boolean, [w, s, e, n]: [number, number, number, number], cell = 12): Line {
  const nx = Math.ceil((e - w) / cell), ny = Math.ceil((n - s) / cell), is = Uint8Array.from({ length: nx * ny }, (_, k) => +wet(w + ((k % nx) + 0.5) * cell, s + (Math.floor(k / nx) + 0.5) * cell))
  /** How far each cell is from one, in thirds of a cell. */
  const from = (k0: number) => {
    const far = new Int32Array(nx * ny).fill(-1), done = new Uint8Array(nx * ny), rows: number[][] = [[k0]]; far[k0] = 0; let last = k0
    for (let d = 0; d < rows.length; d++) for (const k of rows[d] ?? []) {
      if (done[k]) continue; done[k] = 1; last = k; const i = k % nx, j = Math.floor(k / nx)
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = (j + v) * nx + i + u, t = d + (u && v ? 4 : 3); if ((u || v) && i + u >= 0 && i + u < nx && j + v >= 0 && j + v < ny && is[q] && !done[q] && (far[q] < 0 || t < far[q])) { far[q] = t; (rows[t] ??= []).push(q) } }
    }
    return { far, last }
  }
  // The largest piece of water in the outline is the river. A cell that a corner cut off is not.
  let best = { far: new Int32Array(0), last: -1 }, most = 0
  const known = new Uint8Array(nx * ny); for (let k = 0; k < is.length; k++) if (is[k] && !known[k]) { const f = from(k); let c = 0; f.far.forEach((d, q) => { if (d >= 0) { known[q] = 1; c++ } }); if (c > most) { most = c; best = f } }
  if (!most) throw new Error('no water in the outline')
  const { far } = from(best.last), sums: [number, number, number][] = []
  far.forEach((d, k) => { if (d < 0) return; const b = Math.floor((d * cell) / 3 / REACH), t = (sums[b] ??= [0, 0, 0]); t[0] += w + ((k % nx) + 0.5) * cell; t[1] += s + (Math.floor(k / nx) + 0.5) * cell; t[2]++ })
  let pts = sums.filter(Boolean).map(([x, y, c]): Vec => [x / c, y / c])
  for (let k = 0; k < 4; k++) pts = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return i && i < pts.length - 1 ? [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] : p })
  // The first and last of it curl towards a corner of the cut outline: they run straight on instead.
  if (pts.length > 24) { const cut = 5, on = (a: Vec, b: Vec): Vec => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, by = (cut + 1) * REACH; return [a[0] + ((a[0] - b[0]) * by) / L, a[1] + ((a[1] - b[1]) * by) / L] }; pts = pts.slice(cut, -cut); pts = [on(pts[0], pts[3]), ...pts, on(pts[pts.length - 1], pts[pts.length - 4])] }
  const l = new Line(pts), count = Math.max(1, Math.round(l.length / REACH)); return new Line(Array.from({ length: count + 1 }, (_, i) => l.place((l.length * i) / count).p))
}
/** The nearest levels to these that never rise: neighbours that would are given their mean. */
export function falling(z: number[], weight = z.map(() => 1)): number[] {
  const runs: { z: number; w: number; n: number }[] = []
  z.forEach((v, i) => { runs.push({ z: v, w: weight[i], n: 1 }); while (runs.length > 1 && runs[runs.length - 1].z > runs[runs.length - 2].z) { const b = runs.pop()!, a = runs.pop()!; runs.push({ z: (a.z * a.w + b.z * b.w) / (a.w + b.w), w: a.w + b.w, n: a.n + b.n }) } })
  return runs.flatMap((r) => Array<number>(r.n).fill(r.z))
}
/** A fall of more than this within `SPAN` metres is a weir. A survey smears it over the reaches beside it; here the water stands at its upper level to the crest and is down `APRON` metres further on, a length that is ASSUMED. */
const FALL = 1, SPAN = 300, APRON = 8
export function step(flow: Flow): { flow: Flow; falls: number[] } {
  const l = new Line(flow.line), z = [...flow.z], n = z.length, falls: number[] = [], extra: { i: number; d: number; a: number; b: number }[] = []
  for (;;) {
    // The steepest stretch first, from as far down as it is still as steep.
    let i = 0, j = 0, most = FALL; for (let p = 0, q = 0; p < n - 1; p++) { while (q < n - 1 && l.at[q + 1] - l.at[p] <= SPAN) q++; if (z[p] - z[q] >= most && !extra.some((x) => x.i > p && x.i <= q)) { most = z[p] - z[q]; i = p; j = q } }
    if (!j) break
    // From the last reach at the upper level to the first at the lower one.
    let a = i, b = j; while (a < j && z[i] - z[a + 1] < 0.12) a++; while (b > a + 1 && z[b - 1] - z[j] < 0.12) b--
    const up = z[a], down = z[b], half = (up + down) / 2; let k = a; while (z[k + 1] > half) k++
    const d = l.at[k] + ((z[k] - half) / (z[k] - z[k + 1])) * (l.at[k + 1] - l.at[k])
    for (let q = a; q <= b; q++) z[q] = l.at[q] <= d ? up : down
    falls.push(up - down); extra.push({ i: l.at.findIndex((t) => t > d), d, a: up, b: down })
  }
  const line = [...flow.line], how = [...flow.how]
  for (const x of extra.sort((p, q) => q.i - p.i)) { line.splice(x.i, 0, ...[-0.5, 0.5].map((t): Vec => l.place(x.d + t * APRON).p.map(cm) as Vec)); z.splice(x.i, 0, x.a, x.b); how.splice(x.i, 0, how[x.i], how[x.i]) }
  // A reach that begins inside the apron would turn the line back on itself.
  for (let i = line.length - 2; i > 0; i--) if (Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) < 2) { line.splice(i, 1); z.splice(i, 1); how.splice(i, 1) }
  return { flow: { line, z, how }, falls }
}

/** Metres to a square of the net the shore is read on, and how far from the mapped outline the survey may move it. */
const NET = 4, OFF = 24
/** Ground this much over the water, metres, was no water when it was measured, and clear of a way by this much there is none. This near a bridge the survey is not asked, and out in the river not within `SMEAR` of one: its ground runs on there from the banks in tongues that no river has. */
const OVER = 0.3, CLEAR = 3.5, DECK = 45, SMEAR = 200
/** The edge of the water: where the survey's ground comes out of it. Where the survey did not look, by a bridge, and beside a weir, whose edge no level can tell, it is the map's outline. */
function edge(outline: Vec[][], mapped: (x: number, y: number) => boolean, fine: Height, dry: Vec[][], over: Vec[][], course: Line, at: (d: number) => number): Vec[][] {
  const box = boxOf(outline.flat()), x0 = box[0] - 40, y0 = box[1] - 40, nx = Math.ceil((box[2] + 40 - x0) / NET) + 1, ny = Math.ceil((box[3] + 40 - y0) / NET) + 1, off = new Float32Array(nx * ny).fill(OFF * 2), near = (lines: Vec[][], reach: number, out: Float32Array) => {
    for (const l of lines) for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]], vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1, lo = (p: number, q: number, o: number) => Math.max(0, Math.floor((Math.min(p, q) - reach - o) / NET)), hi = (p: number, q: number, o: number, m: number) => Math.min(m - 1, Math.ceil((Math.max(p, q) + reach - o) / NET))
      for (let v = lo(a[1], b[1], y0); v <= hi(a[1], b[1], y0, ny); v++) for (let u = lo(a[0], b[0], x0); u <= hi(a[0], b[0], x0, nx); u++) { const x = x0 + u * NET, y = y0 + v * NET, t = clamp(((x - a[0]) * vx + (y - a[1]) * vy) / L, 0, 1), d = Math.hypot(a[0] + vx * t - x, a[1] + vy * t - y), k = v * nx + u; if (d < out[k]) out[k] = d }
    }
  }
  near(outline.map((r) => [...r, r[0]]), OFF * 2, off)
  const ways = new Float32Array(nx * ny).fill(99); near(dry, 8, ways)
  const decks = new Float32Array(nx * ny).fill(999); near(over, SMEAR, decks)
  const f = Float32Array.from(off, (d, k) => {
    const x = x0 + (k % nx) * NET, y = y0 + Math.floor(k / nx) * NET, inside = mapped(x, y), own = inside ? d : -d
    let v = clamp(own, -4, 4)
    if (own > -OFF && decks[k] > (own > OFF ? SMEAR : DECK)) { const z = fine(x, y); if (Number.isFinite(z)) { const s = course.nearest([x, y]).s, level = at(s); if (at(s - 160) - at(s + 60) < 0.3) v = Math.min(clamp(((level + OVER - z) / OVER) * 2, -4, 4), own + OFF) } }
    return Math.min(v, ways[k] - CLEAR)
  })
  // Pools beside the river are not the river, and a bar smaller than a garden is not worth a shore of its own.
  const rings = contour(f, nx, ny).map((r) => tidy(r.map(([u, v]): Vec => [x0 + u * NET, y0 + v * NET]))).filter((r) => r.length >= 4), sizes = rings.map(area)
  const main = rings.filter((_, i) => sizes[i] > 20_000), bars = rings.filter((_, i) => sizes[i] < -1000)
  return [...main, ...bars].map((r) => r.map(([x, y]): Vec => [cm(x), cm(y)]))
}
/** A closed line is thinned in two halves, so that no corner is where it happens to begin. */
const tidy = (r: Vec[]) => { const far = r.length >> 1; return [...simplify(r.slice(0, far + 1), 0.6).slice(0, -1), ...simplify([...r.slice(far), r[0]], 0.6).slice(0, -1)] }
/** The lines on which a net of numbers is zero, closed, with what is above zero on their left. The rim of the net must be below. */
export function contour(f: ArrayLike<number>, nx: number, ny: number): Vec[][] {
  const next = new Map<number, number>(), place = (k: number): Vec => { const c = k >> 1, i = c % nx, j = Math.floor(c / nx), d = k & 1 ? nx : 1, t = f[c] / (f[c] - f[c + d]); return k & 1 ? [i, j + t] : [i + t, j] }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, up = [f[a] > 0, f[a + 1] > 0, f[a + nx + 1] > 0, f[a + nx] > 0], sides = [a * 2, (a + 1) * 2 + 1, (a + nx) * 2, a * 2 + 1], ins: number[] = [], outs: number[] = []
    // Round the square, water goes out where the line leaves it and comes in where the line arrives.
    for (let q = 0; q < 4; q++) if (up[q] !== up[(q + 1) % 4]) (up[q] ? outs : ins).push(q)
    if (outs.length === 1) next.set(sides[outs[0]], sides[ins[0]])
    else if (outs.length === 2) { const joined = f[a] + f[a + 1] + f[a + nx] + f[a + nx + 1] > 0; for (const o of outs) next.set(sides[o], sides[(o + (joined ? 1 : 3)) % 4]) }
  }
  const out: Vec[][] = []
  for (const k0 of [...next.keys()]) { if (!next.has(k0)) continue; const ring: Vec[] = []; let k: number | undefined = k0; while (k !== undefined && next.has(k)) { ring.push(place(k)); const q: number = next.get(k)!; next.delete(k); k = q } if (ring.length > 3) out.push(ring) }
  return out
}
/** The part of a ring that lies in a box. */
export function boxed(ring: Vec[], [w, s, e, n]: [number, number, number, number]): Vec[] {
  for (const [axis, at, sign] of [[0, w, 1], [0, e, -1], [1, s, 1], [1, n, -1]] as const) {
    const all = ring; ring = []
    all.forEach((p, i) => { const q = all[(i + 1) % all.length], a = (p[axis] - at) * sign, b = (q[axis] - at) * sign; if (a >= 0) ring.push(p); if (a >= 0 !== b >= 0) { const t = a / (a - b); ring.push([cm(p[0] + (q[0] - p[0]) * t), cm(p[1] + (q[1] - p[1]) * t)]) } })
  }
  return ring
}
