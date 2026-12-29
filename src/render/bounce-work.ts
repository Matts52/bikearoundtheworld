// Works out, off the page's thread, how much sunlight the walls round the rider throw back and into what: once from the sun to a wall, once from there to the shade.
// The walls, their places and their colours are those that are drawn. What is left out: a second bounce, light off the road and off cars, trees in the way, and landmarks with a model of their own.

/** Points of the net, west to east, up, and south to north, and the metres between them. */
export const NET = { nx: 64, ny: 16, nz: 64, flat: 3, high: 4 } as const
/** Numbers for each wall in a list: from a to b with the outside on the right, foot and top, and the share of light it gives back in red, green and blue. */
export const WALL = 9
/** Heights of the ground on squares of `step` metres from a south-west corner, `n` to a side. */
export interface Low { x: number; y: number; step: number; n: number; z: Float32Array }
/** South-west corner and foot of the net, which lies on whole steps, so that the same point always gets the same light. */
export type Corner = [x: number, y: number, z: number]
export type Ask = { open: string; walls: Float32Array } | { close: string } | { id: number; at: Corner; sun: [east: number, north: number, up: number]; low: Low }
/** Four numbers a point. `light`: what comes in from all round, for a sun that gives 1, and 1 where the point is in the open. `way`: the mean way to where it comes from, east, up and south, short when it comes from many sides; and again 1. As halves. */
export interface Told { id: number; at: Corner; light: Uint16Array<ArrayBuffer>; way: Uint16Array<ArrayBuffer>; ms: number }

/** Metres of a cell of the map of roofs, how far beyond the net the map goes, how far light off a wall is followed, and the size of a piece of wall. */
const CELL = 2, ROUND = 110, REACH = 36, PIECE = 4
/** Less light than this from one piece is not worth asking what stands between. */
const FAINT = 0.0004
const half = (() => { const f = new Float32Array(1), i = new Uint32Array(f.buffer); return (v: number) => { f[0] = v; const b = i[0], s = (b >> 16) & 0x8000, e = ((b >> 23) & 255) - 112; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | ((b >> 13) & 1023) } })()
const between = (l: Low, x: number, y: number) => { const u = Math.min(l.n - 1.001, Math.max(0, (x - l.x) / l.step)), v = Math.min(l.n - 1.001, Math.max(0, (y - l.y) / l.step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * l.n + i; return (l.z[k] * (1 - a) + l.z[k + 1] * a) * (1 - b) + (l.z[k + l.n] * (1 - a) + l.z[k + l.n + 1] * a) * b }

/** `lists`: walls of whole buildings, each building's one after the other, for the map of roofs is filled from them. */
export function gather(lists: Iterable<Float32Array>, at: Corner, sun: [number, number, number], low: Low): Pick<Told, 'light' | 'way'> {
  const { nx, ny, nz, flat, high } = NET, [x0, y0, z0] = at, x1 = x0 + (nx - 1) * flat, y1 = y0 + (nz - 1) * flat
  // How high it stands over every cell: ground, then roofs by the rule of odd and even crossings, all walls with one top at a time.
  const mx = x0 - ROUND, my = y0 - ROUND, mw = Math.ceil((x1 - x0 + 2 * ROUND) / CELL), mh = Math.ceil((y1 - y0 + 2 * ROUND) / CELL), map = new Float32Array(mw * mh)
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) map[j * mw + i] = between(low, mx + (i + 0.5) * CELL, my + (j + 0.5) * CELL)
  let most = -Infinity
  const cross: number[] = []
  for (const w of lists) for (let from = 0, to = 0; from < w.length; from = to) {
    // A building's walls close a ring: it ends where a wall comes back to where the first one began.
    let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity
    for (to = from; to < w.length;) { west = Math.min(west, w[to]); east = Math.max(east, w[to]); south = Math.min(south, w[to + 1]); north = Math.max(north, w[to + 1]); to += WALL; if (w[to - WALL + 2] === w[from] && w[to - WALL + 3] === w[from + 1]) break }
    if (east < mx || west > mx + mw * CELL || north < my || south > my + mh * CELL) continue
    const top = w[from + 5]; most = Math.max(most, top)
    for (let r = Math.max(0, Math.ceil((south - my) / CELL - 0.5)); r <= Math.min(mh - 1, Math.floor((north - my) / CELL - 0.5)); r++) {
      const y = my + (r + 0.5) * CELL; cross.length = 0
      for (let k = from; k < to; k += WALL) { const a = w[k + 1], b = w[k + 3]; if (a > y !== b > y) cross.push(w[k] + ((y - a) / (b - a)) * (w[k + 2] - w[k])) }
      cross.sort((p, q) => p - q)
      for (let q = 0; q + 1 < cross.length; q += 2) for (let i = Math.max(0, Math.ceil((cross[q] - mx) / CELL - 0.5)); i <= Math.min(mw - 1, Math.floor((cross[q + 1] - mx) / CELL - 0.5)); i++) if (map[r * mw + i] < top) map[r * mw + i] = top
    }
  }
  /** Whether nothing stands on a straight line, which leaves its first and last metres out. */
  const clear = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, skip: number) => {
    const L = Math.hypot(bx - ax, by - ay), n = Math.floor(L / CELL)
    for (let k = 1; k < n; k++) { const t = k / n; if (t * L < skip || (1 - t) * L < skip) continue; const i = ((ax + (bx - ax) * t - mx) / CELL) | 0, j = ((ay + (by - ay) * t - my) / CELL) | 0; if (i < 0 || j < 0 || i >= mw || j >= mh) return true; if (map[j * mw + i] > az + (bz - az) * t) return false }
    return true
  }
  // Pieces of wall that the sun reaches, kept by squares of ground.
  const wide = Math.ceil((x1 - x0 + 2 * REACH) / REACH), deep = Math.ceil((y1 - y0 + 2 * REACH) / REACH), near: number[][] = Array.from({ length: wide * deep }, () => []), pieces: number[] = [], [sx, sy, sz] = sun, level = Math.hypot(sx, sy)
  if (sz > 0.02) for (const w of lists) for (let k = 0; k < w.length; k += WALL) {
    const ax = w[k], ay = w[k + 1], ex = w[k + 2] - ax, ey = w[k + 3] - ay, L = Math.hypot(ex, ey), foot = w[k + 4], top = w[k + 5]; if (L < 0.8 || top - foot < 1) continue
    const px = ey / L, py = -ex / L, facing = px * sx + py * sy; if (facing < 0.03) continue
    const n = Math.max(1, Math.round(L / PIECE)), m = Math.max(1, Math.round((top - foot) / PIECE)), size = (L / n) * ((top - foot) / m)
    for (let i = 0; i < n; i++) {
      const x = ax + (ex * (i + 0.5)) / n + px * 0.4, y = ay + (ey * (i + 0.5)) / n + py * 0.4, c = Math.floor((x - x0 + REACH) / REACH), d = Math.floor((y - y0 + REACH) / REACH); if (c < 0 || d < 0 || c >= wide || d >= deep) continue
      // A wall that another house stands against gives nothing to anybody.
      const u = Math.floor((x + px * 1.6 - mx) / CELL), v = Math.floor((y + py * 1.6 - my) / CELL), beside = map[v * mw + u]
      for (let j = 0; j < m; j++) {
        const z = foot + ((top - foot) * (j + 0.5)) / m; if (beside > z) continue
        const run = Math.min(ROUND, level * Math.max(0, (most - z) / sz)); if (run > CELL && !clear(x, y, z, x + (sx / level) * run, y + (sy / level) * run, z + (sz / level) * run, 1)) continue
        near[d * wide + c].push(pieces.length); pieces.push(x, y, z, px, py, size, w[k + 6] * facing, w[k + 7] * facing, w[k + 8] * facing)
      }
    }
  }
  const light = new Uint16Array(nx * ny * nz * 4), way = new Uint16Array(nx * ny * nz * 4), one = half(1)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * flat, y = y0 + j * flat, under = map[Math.floor((y - my) / CELL) * mw + Math.floor((x - mx) / CELL)], c = Math.floor((x - x0 + REACH) / REACH), d = Math.floor((y - y0 + REACH) / REACH), list: number[] = []
    for (let q = Math.max(0, d - 1); q <= Math.min(deep - 1, d + 1); q++) for (let p = Math.max(0, c - 1); p <= Math.min(wide - 1, c + 1); p++) list.push(...near[q * wide + p])
    for (let h = 0; h < ny; h++) {
      const z = z0 + h * high; if (z < under) continue
      let r = 0, g = 0, b = 0, vx = 0, vy = 0, vz = 0, sum = 0
      for (const o of list) {
        const ex = pieces[o] - x, ey = pieces[o + 1] - y, ez = pieces[o + 2] - z, dd = ex * ex + ey * ey + ez * ez; if (dd > REACH * REACH) continue
        const D = Math.sqrt(dd) || 1e-6, from = -(ex * pieces[o + 3] + ey * pieces[o + 4]) / D; if (from <= 0) continue
        // The share of all it sees that this piece takes up; the term in size keeps it finite close by. It fades out before it is cut off.
        const size = pieces[o + 5], much = ((size * from) / (Math.PI * dd + size)) * Math.min(1, (REACH - D) / 8); if (much < FAINT || !clear(x, y, z, pieces[o], pieces[o + 1], pieces[o + 2], 1)) continue
        const lr = pieces[o + 6] * much, lg = pieces[o + 7] * much, lb = pieces[o + 8] * much, l = lr * 0.3 + lg * 0.6 + lb * 0.1
        r += lr; g += lg; b += lb; sum += l; vx += (ex / D) * l; vy += (ey / D) * l; vz += (ez / D) * l
      }
      // Rows run from north to south, as z does in the picture.
      const k = (((nz - 1 - j) * ny + h) * nx + i) * 4; light[k + 3] = way[k + 3] = one
      if (sum > 0) { light[k] = half(r); light[k + 1] = half(g); light[k + 2] = half(b); way[k] = half(vx / sum); way[k + 1] = half(vz / sum); way[k + 2] = half(-vy / sum) }
    }
  }
  return { light, way }
}

if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') {
  const tiles = new Map<string, Float32Array>()
  addEventListener('message', (e: MessageEvent<Ask>) => {
    const a = e.data
    if ('open' in a) tiles.set(a.open, a.walls)
    else if ('close' in a) tiles.delete(a.close)
    else { const t0 = performance.now(), { light, way } = gather([...tiles.values()], a.at, a.sun, a.low); postMessage({ id: a.id, at: a.at, light, way, ms: performance.now() - t0 } satisfies Told, { transfer: [light.buffer, way.buffer] }) }
  })
}
