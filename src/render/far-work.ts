// Makes the shapes of the city from above, away from the page: walls and roofs of every building, the ground, crowns of trees, and how high the shadow stands over every place.
// @ts-expect-error three ships it without types
import earcut from 'three/src/extras/lib/earcut.js'
import type { Vec } from '../geo/coords.ts'
import { filling, FROM_TENTH, openOverview, type Overview, type OverviewData } from '../world/overview.ts'

/** Heights on a regular net. */
export interface Net { x: number; y: number; step: number; nx: number; ny: number; z: Float32Array }
export interface Ask { data: ArrayBuffer; near: Net; wide: Net; sun: [number, number, number]; level: number; /** Outlines of the buildings that have a model of their own (monuments.ts): no block is drawn there. */ own: Vec[][] }
export interface Chunk { pos: Float32Array; paint: Uint8Array; own: Uint16Array; ids: Uint32Array; box: [number, number, number, number, number]; /** The tallest house in it, metres over its own foot. */ rise: number; walls: number }
export interface Ground { pos: Float32Array; ids: Uint32Array }
/** `shade`: for every cell the height of the shadow over it and how high the roofs stand around it, metres over `low`, as halves. */
export interface Shade { data: Uint16Array; nx: number; ny: number; x: number; y: number; step: number }
export type Told = { kind: 'shapes'; head: Overview; chunks: Chunk[]; ground: Ground; trees: Float32Array; count: number } | { kind: 'shade'; shade: Shade }

const post = (m: Told, move: Transferable[]) => (self as unknown as Worker).postMessage(m, move)
const CHUNK = 1024
/** Beyond a small riding area the town is thin: six wedges round the middle, so that it never costs more than six draws. */
const wedge = (b: Overview['near'], x: number, y: number) => `past ${Math.floor((Math.atan2(y - (b[1] + b[3]) / 2, x - (b[0] + b[2]) / 2) / Math.PI + 1) * 3) % 6}`
const read = (n: Net, x: number, y: number) => { const u = Math.min(n.nx - 1.001, Math.max(0, (x - n.x) / n.step)), v = Math.min(n.ny - 1.001, Math.max(0, (y - n.y) / n.step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n.nx + i; return (n.z[k] * (1 - a) + n.z[k + 1] * a) * (1 - b) + (n.z[k + n.nx] * (1 - a) + n.z[k + n.nx + 1] * a) * b }
const holds = (n: Net, x: number, y: number) => x >= n.x && y >= n.y && x <= n.x + (n.nx - 1) * n.step && y <= n.y + (n.ny - 1) * n.step

let city: OverviewData, near: Net, wide: Net, roofs: { z: Float32Array; soft: Float32Array; nx: number; ny: number; x: number; y: number; step: number }
self.onmessage = (e: MessageEvent<Ask | { sun: [number, number, number] }>) => {
  const ask = e.data
  if ('data' in ask) {
    city = openOverview(ask.data); near = ask.near; wide = ask.wide
    const chunks = build(filling(city, ask.own)), ground = land(ask.level), trees = crowns()
    post({ kind: 'shapes', head: city.head, chunks, ground, trees, count: city.count }, [...chunks.flatMap((c) => [c.pos.buffer, c.paint.buffer, c.own.buffer, c.ids.buffer]), ground.pos.buffer, ground.ids.buffer, trees.buffer])
    raster()
  }
  const shade = shadow(ask.sun); post({ kind: 'shade', shade }, [shade.data.buffer])
}

// ---------- Colours of walls. INVENTED where the file does not say what a wall is made of: by the building's number, its height and where it stands.
const hex = (s: string) => s.match(/\w{6}/g)!.map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)))
const LOW = hex('8a5442 7a4a3c 9a6552 a87c62 b39478 c2b49c 9c9184 84675a 6e4a40 b9a890 cfc6b4 8f7a6a'), MID = hex('b08a6c 9a6a52 c4b296 a39482 d0c6b2 8b5e4c b8a68c 96897c 7f6a5e c9bda6'), HIGH = hex('bdb3a2 a79c8c c8c2b6 8f8a84 d2ccc0 9a8674 b2aca4'), GLASS = hex('6f8797 5f7888 7f97a0 4f6474 8aa0a6 5a6c74 3f4e5a')
const BY: Record<string, number[][]> = { brick: hex('8a4a3a 7a4236 9a5a46 a06a50'), brownstone: hex('6e4a3c 7a5344'), stone: hex('c0b59f b0a48e cbc2ae'), concrete: hex('a5a19a b4b0a8 96928c'), glass: GLASS, wood: hex('b8b2a4 a9b0b2 c9c2b0'), plaster: hex('cfc6b2 d6cbb4 c2b49a dad2c2'), metal: hex('8f9496 a2a6a8'), iron: hex('c9c4b8 b0aca4') }
/** SF is painted wood and stucco, Baku yellow stone, a prairie town brick and pale siding. Baku's is the stone of facade-style.ts at every height, so that no block changes its colour as one comes near. */
const PLACE = { 'sf': hex('d6cfc0 c9beaa dcd6ca b7bdbb c8b49c e0dace aeb4b0 cdbfa6 bfa58c d8d3cb a9a498 d2c3ae'), 'baku': hex('dccfb0 d6c7a4 e0d6bd cfc0a0 d2c8b4 d8cbae c6bfb0'), 'saskatoon': hex('b7a998 8f6350 c8c0b2 a7785f d2ccbf 9b9890 7d5445 bdb5a6') } as Record<string, number[][]>

function build(gone: Set<number>): Chunk[] {
  const { count, corners, x, y, foot, high, tile, wall, seed, head, grain } = city, groups = new Map<string, number[]>(), first = new Uint32Array(count + 1)
  const lon = head.sources, dress = 'around' in lon ? null : /T13UCT/.test(lon.sentinel?.url ?? '') ? PLACE.saskatoon : 'sentinel' in lon ? PLACE.baku : PLACE.sf
  for (let b = 0; b < count; b++) { first[b + 1] = first[b] + corners[b]; if (gone.has(b)) continue; const at = first[b], key = tile[b] < 0 && 'outskirts' in lon ? wedge(head.near, x[at] * grain, y[at] * grain) : `${Math.floor((x[at] * grain) / CHUNK)},${Math.floor((y[at] * grain) / CHUNK)},${tile[b] < 0 ? 0 : 1}`, g = groups.get(key); if (g) g.push(b); else groups.set(key, [b]) }
  return [...groups.values()].map((list) => {
    let edges = 0; for (const b of list) edges += corners[b]
    const pos = new Float32Array(edges * 5 * 3), paint = new Uint8Array(edges * 5 * 4), own = new Uint16Array(edges * 5 * 4), ids = new Uint32Array(edges * 9)
    let v = 0, n = 0, west = Infinity, south = Infinity, east = -Infinity, north = -Infinity, tall = -Infinity, rise = 0
    const put = (px: number, py: number, pz: number, c: number[], kind: number, u: number, z0: number, b: number) => { pos[v * 3] = px; pos[v * 3 + 1] = pz; pos[v * 3 + 2] = -py; paint[v * 4] = c[0]; paint[v * 4 + 1] = c[1]; paint[v * 4 + 2] = c[2]; paint[v * 4 + 3] = kind; own[v * 4] = Math.min(65535, u * 100); own[v * 4 + 1] = Math.min(65535, Math.max(0, (z0 + 1000) * 10)); own[v * 4 + 2] = tile[b] + 1; own[v * 4 + 3] = seed[b] * 256 + (b & 255); return v++ }
    for (const b of list) {
      const from = first[b], m = corners[b], z0 = foot[b] * FROM_TENTH, h = high[b] * FROM_TENTH, z1 = z0 + h, s = seed[b], says = head && wall[b] ? BY[(['', 'brick', 'brownstone', 'stone', 'concrete', 'glass', 'wood', 'plaster', 'metal', 'iron'] as const)[wall[b]]] : null
      const glassy = wall[b] === 5 || (!wall[b] && h > 38 && s / 255 < Math.min(0.62, (h - 30) / 230)), list = says ?? (glassy ? GLASS : h > 60 ? HIGH : dress === PLACE.baku ? dress : h > 26 ? MID : dress ?? LOW), base = list[(s * 7 + (b & 7)) % list.length], shift = 0.88 + ((b * 37) & 63) / 260, c = base.map((k) => Math.min(255, k * shift)), kind = glassy ? 80 : 0
      // A roof of a tall building is grey; a low one takes its colour from the picture from the air, which is of that very roof.
      const pale = 95 + ((s * 13) & 63), top = [pale, pale * 0.985, pale * 0.96], lid = h > 34 ? 255 : 170
      const flat: number[] = []; let u = 0
      for (let i = 0; i < m; i++) {
        const j = i + 1 < m ? i + 1 : 0, ax = x[from + i] * grain, ay = y[from + i] * grain, bx = x[from + j] * grain, by = y[from + j] * grain, L = Math.hypot(bx - ax, by - ay)
        west = Math.min(west, ax); east = Math.max(east, ax); south = Math.min(south, ay); north = Math.max(north, ay); flat.push(ax, ay)
        const bays = Math.max(1, Math.round(L / 2.7)) * 2.7, k = put(ax, ay, z0, c, kind, 0, z0, b); put(bx, by, z0, c, kind, bays, z0, b); put(bx, by, z1, c, kind, bays, z0, b); put(ax, ay, z1, c, kind, 0, z0, b)
        ids[n++] = k; ids[n++] = k + 1; ids[n++] = k + 2; ids[n++] = k; ids[n++] = k + 2; ids[n++] = k + 3; u += L
      }
      tall = Math.max(tall, z1); rise = Math.max(rise, h)
      const k = v; for (let i = 0; i < m; i++) put(flat[i * 2], flat[i * 2 + 1], z1, top, lid, 0, z1, b)
      for (const t of earcut(flat, [], 2)) ids[n++] = k + t
    }
    return { pos: pos.slice(0, v * 3), paint: paint.slice(0, v * 4), own: own.slice(0, v * 4), ids: ids.slice(0, n), box: [west, south, east, north, tall] as Chunk['box'], rise, walls: edges }
  })
}
/** The ground: a fine net under the riding area, a coarse one around it with that part left out. */
function land(level: number): Ground {
  const pos: number[] = [], ids: number[] = [], net = (n: Net, skip: ((i: number, j: number) => boolean) | null, lower: (x: number, y: number) => number) => {
    const from = pos.length / 3
    for (let j = 0; j < n.ny; j++) for (let i = 0; i < n.nx; i++) { const px = n.x + i * n.step, py = n.y + j * n.step; pos.push(px, Math.max(n.z[j * n.nx + i], level) - lower(px, py), -py) }
    for (let j = 0; j < n.ny - 1; j++) for (let i = 0; i < n.nx - 1; i++) if (!skip?.(i, j)) { const a = from + j * n.nx + i, b = a + 1, c = a + n.nx, d = c + 1; ids.push(a, b, d, a, d, c) }
  }
  net(near, null, () => 0)
  // The two nets overlap by a cell, and there the coarse one lies a little lower.
  const deep = (x: number, y: number) => holds(near, x - wide.step, y - wide.step) && holds(near, x + 2 * wide.step, y + 2 * wide.step)
  net(wide, (i, j) => deep(wide.x + i * wide.step, wide.y + j * wide.step), (x, y) => (holds(near, x, y) ? 2.5 : 0))
  return { pos: new Float32Array(pos), ids: new Uint32Array(ids) }
}
/** Four numbers a tree: place, foot and size (height and width in one: whole metres, then tenths over a hundred). */
function crowns() { const { x, y, high, wide: broad } = city.trees, out = new Float32Array(x.length * 4); for (let i = 0; i < x.length; i++) { out[i * 4] = x[i]; out[i * 4 + 1] = read(near, x[i], y[i]); out[i * 4 + 2] = -y[i]; out[i * 4 + 3] = Math.max(3, Math.round(high[i] / 4)) + Math.min(0.99, broad[i] / 1000) } return out }

// ---------- Shadow without a shadow picture: over every cell, how high up one must be to see the sun.
function raster() {
  const [w, s, e, n] = city.head.wide, step = Math.max(3, Math.max(e - w, n - s) / 2400), nx = Math.ceil((e - w) / step), ny = Math.ceil((n - s) / step), z = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const px = w + (i + 0.5) * step, py = s + (j + 0.5) * step; z[j * nx + i] = read(holds(near, px, py) ? near : wide, px, py) }
  let from = 0
  const cross: number[] = []
  for (let b = 0; b < city.count; b++) {
    const m = city.corners[b], top = (city.foot[b] + city.high[b]) * FROM_TENTH, X = (i: number) => (city.x[from + i] * city.grain - w) / step - 0.5, Y = (i: number) => (city.y[from + i] * city.grain - s) / step - 0.5
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < m; i++) { lo = Math.min(lo, Y(i)); hi = Math.max(hi, Y(i)) }
    for (let r = Math.max(0, Math.ceil(lo)); r <= Math.min(ny - 1, Math.floor(hi)); r++) {
      cross.length = 0; for (let i = 0; i < m; i++) { const j = i + 1 < m ? i + 1 : 0, a = Y(i), c = Y(j); if (a > r !== c > r) cross.push(X(i) + ((r - a) / (c - a)) * (X(j) - X(i))) }
      cross.sort((p, q) => p - q); for (let q = 0; q + 1 < cross.length; q += 2) for (let i = Math.max(0, Math.ceil(cross[q])); i <= Math.min(nx - 1, Math.floor(cross[q + 1])); i++) { const k = r * nx + i; if (z[k] < top) z[k] = top }
    }
    from += m
  }
  const R = Math.max(2, Math.round(16 / step)), blur = (a: Float32Array, along: number, across: number, st: number, jump: number) => { const out = new Float32Array(a.length); for (let q = 0; q < across; q++) { const at = (t: number) => a[q * jump + Math.min(along - 1, Math.max(0, t)) * st]; let sum = 0; for (let t = -R; t <= R; t++) sum += at(t); for (let t = 0; t < along; t++) { out[q * jump + t * st] = sum / (2 * R + 1); sum += at(t + R + 1) - at(t - R) } } return out }
  roofs = { z, soft: blur(blur(z, nx, ny, 1, nx), ny, nx, nx, 1), nx, ny, x: w, y: s, step }
}
const half = (() => { const f = new Float32Array(1), i = new Uint32Array(f.buffer); return (v: number) => { f[0] = v; const b = i[0], s = (b >> 16) & 0x8000, e = ((b >> 23) & 255) - 112; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | ((b >> 13) & 1023) } })()
/** Every line of cells that runs towards the sun is walked once, from its sunny end: the shadow falls by the same amount with each cell. */
function shadow(sun: [number, number, number]): Shade {
  const { z, soft, nx, ny, x, y, step } = roofs, [sx, up, back] = sun, sy = -back, flat = Math.hypot(sx, sy) || 1e-6, major = Math.abs(sx) >= Math.abs(sy), run = Math.max(Math.abs(sx), Math.abs(sy)) || 1e-6, fall = (Math.max(0.03, up) / flat) * step * (flat / run), slope = (major ? sy : sx) / run, go = Math.sign(major ? sx : sy) || 1
  const N = major ? nx : ny, M = major ? ny : nx, top = new Float32Array(z.length).fill(-1e4), reach = Math.ceil(Math.abs(slope) * N) + 1
  for (let line = -reach; line < M + reach; line++) {
    let high = -1e4
    for (let q = 0; q < N; q++) { // q counts away from the sun
      const a = go > 0 ? N - 1 - q : q, b = Math.round(line - slope * q); high -= fall
      if (b < 0 || b >= M) continue
      const k = major ? b * nx + a : a * nx + b; if (high > top[k]) top[k] = high; if (z[k] > high) high = z[k]
    }
  }
  const data = new Uint16Array(nx * ny * 2); for (let k = 0; k < z.length; k++) { data[k * 2] = half(Math.max(-500, top[k])); data[k * 2 + 1] = half(soft[k]) }
  return { data, nx, ny, x, y, step }
}
