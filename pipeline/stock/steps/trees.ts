// Leaves for trees, shrubs and grass: photographed leaves cut out one by one and set on drawn twigs, as sprays that hang on the limbs grown in src/render/grow.ts.
// The leaves are photographs; which leaf sits where on a twig is INVENTED. Red is how light, green a number for each leaf (0 is wood), blue how yellow against its own leaf,
// so that the season can colour the same picture anew. Bark is photographed, evened out like any other surface.
import sharp, { type OverlayOptions } from 'sharp'
import { rng } from '../../../src/geo/random.ts'
import type { Row } from '../ledger.ts'
import { raw, unzip, write } from '../tools.ts'

const S = 512, COLS = 6
/** The order of the sprays, two of each. src/render/leaves.ts has the same list. */
export const SPRAYS = ['plane', 'maple', 'oak', 'heart', 'toothed', 'evergreen', 'narrow', 'locust', 'ginkgo', 'pine', 'spruce', 'small', 'ivy', 'grass', 'frond', 'fan', 'litter'] as const
export const BARKS = ['japanese_sycamore', 'japanese_zelkova_bark', 'trident_maple_bark', 'jolcham_oak_bark_01', 'pine_bark', 'palm_bark', 'sakura_bark', 'bark_bluegum'] as const

/** One leaf, upright, stem down: light, yellow and how solid, at each dot. */
interface Leaf { w: number; h: number; light: Float32Array; warm: Float32Array; solid: Float32Array }
/** Cuts the leaves of a sheet apart. `turn` is how many quarters each must be turned for its stem to point down. */
async function cut(id: string, turn: number, least = 1500): Promise<Leaf[]> {
  const zip = unzip(raw(id, 'maps.zip')), find = (end: string) => [...zip].find(([k]) => k.endsWith(end))![1]
  const size = 1024, read = (b: Buffer, grey: boolean) => { const s = sharp(b); return (grey ? s.greyscale() : s.removeAlpha().toColourspace('srgb')).resize(size, undefined, { fit: 'inside' }).rotate(turn * 90).raw().toBuffer({ resolveWithObject: true }) }
  const { data: c, info } = await read(find('_Color.jpg'), false), { data: a } = await read(find('_Opacity.jpg'), true), { width: W, height: H } = info
  const seen = new Uint8Array(W * H), out: Leaf[] = [], queue = new Int32Array(W * H)
  for (let from = 0; from < W * H; from++) {
    if (seen[from] || a[from] < 100) continue
    let head = 0, tail = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; queue[tail++] = from; seen[from] = 1
    while (head < tail) {
      const i = queue[head++], x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !seen[j] && a[j] >= 100) { seen[j] = 1; queue[tail++] = j }
    }
    // Leaves that the edge of the photograph cuts off are left out.
    if (tail < least || x0 < 2 || y0 < 2 || x1 > W - 3 || y1 > H - 3) continue
    const w = x1 - x0 + 1, h = y1 - y0 + 1, leaf: Leaf = { w, h, light: new Float32Array(w * h), warm: new Float32Array(w * h), solid: new Float32Array(w * h) }, own = new Set(queue.subarray(0, tail))
    let light = 0, warm = 0
    for (const i of own) { light += (c[i * 3] * 0.35 + c[i * 3 + 1] * 0.55 + c[i * 3 + 2] * 0.1) / tail; warm += (c[i * 3] - c[i * 3 + 1]) / tail }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y + y0) * W + x + x0, k = y * w + x, l = c[i * 3] * 0.35 + c[i * 3 + 1] * 0.55 + c[i * 3 + 2] * 0.1
      leaf.solid[k] = own.has(i) ? 1 : 0; leaf.light[k] = own.has(i) ? l / light : 1; leaf.warm[k] = own.has(i) ? (c[i * 3] - c[i * 3 + 1] - warm) / 255 : 0
    }
    out.push(leaf)
  }
  if (!out.length) throw new Error(`${id}: no leaves found`)
  return out
}
/** A ginkgo's fan, cut from the skin of a photographed yellow leaf: nobody gives away a photographed ginkgo leaf that we found. */
function fanned(from: Leaf, chance: () => number): Leaf {
  const w = 220, h = 230, o: Leaf = { w, h, light: new Float32Array(w * h).fill(1), warm: new Float32Array(w * h), solid: new Float32Array(w * h) }, notch = (chance() - 0.5) * 0.15
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - w / 2) / (w / 2), up = (150 - y) / 150, a = Math.atan2(dx, up + 0.02), r = Math.hypot(dx, up), k = y * w + x, edge = 0.95 + 0.03 * Math.sin(a * 23) - 0.4 * Math.exp(-(((a - notch) / 0.05) ** 2)), stem = Math.abs(x - w / 2 - Math.sin((y - 150) / 40) * 4) < 3 && y > 140
    if ((r < edge && Math.abs(a) < 1.18 && up > -0.02) || stem) {
      o.solid[k] = 1; const q = Math.floor(from.h * 0.3 + (y / h) * from.h * 0.35) * from.w + Math.floor(from.w * 0.3 + (x / w) * from.w * 0.4)
      o.light[k] = from.light[q] * (stem ? 0.9 : 0.95 + 0.09 * Math.sin(a * 60)); o.warm[k] = from.warm[q]
    }
  }
  return o
}

class Sheet {
  light = new Float32Array(S * S).fill(1); id = new Float32Array(S * S); warm = new Float32Array(S * S); solid = new Float32Array(S * S)
  chance: () => number
  constructor(seed: number) { this.chance = rng(seed) }
  /** Lays a leaf with its stem at x, y (y grows downwards), pointing along `a` (0 is up, more is right), `size` dots long. */
  leaf(l: Leaf, x: number, y: number, a: number, size: number, squeeze = 1, shade = 1) {
    const k = l.h / size, c = Math.cos(a), s = Math.sin(a), wide = (l.w / k) * squeeze, r = Math.ceil(Math.hypot(size, wide / 2) + 4), id = 0.1 + this.chance() * 0.9, own = shade * (0.8 + this.chance() * 0.34)
    for (const pass of [0, 1]) for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(S - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(S - 1, x + r); i++) {
      const dx = i - x - (pass ? 0 : 3), dy = j - y - (pass ? 0 : 5), u = (dx * c + dy * s) / squeeze, v = -dx * s + dy * c, px = u * k + l.w / 2, py = l.h + v * k // v is less than 0 towards the tip
      if (px < 0 || py < 0 || px >= l.w || py >= l.h) continue
      // A few samples, since a leaf is made much smaller.
      let solid = 0, light = 0, warm = 0; const n = Math.min(4, Math.max(1, Math.ceil(k)))
      for (let q = 0; q < n * n; q++) { const o = Math.min(l.h - 1, (py + ((q / n) | 0) * (k / n)) | 0) * l.w + Math.min(l.w - 1, (px + (q % n) * (k / n)) | 0), f = l.solid[o]; solid += f; light += f * l.light[o]; warm += f * l.warm[o] }
      if (!solid) continue
      const o = j * S + i, f = solid / (n * n)
      if (!pass) { this.light[o] *= 1 - 0.34 * f; continue } // the shadow it throws on those below
      const side = 1 + (u > 0 ? 0.05 : -0.05) // the two halves of a leaf are never quite in one plane
      this.light[o] += (Math.min(1.7, (light / solid) * own * side) - this.light[o]) * f; this.warm[o] += (warm / solid - this.warm[o]) * f; if (f > 0.4 || this.solid[o] < 0.4) this.id[o] = id; this.solid[o] = Math.max(this.solid[o], f)
    }
  }
  /** A bit of twig between two points. */
  twig(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5), wide = Math.max(r0, r1) + 1
    for (let q = 0; q <= n; q++) { const t = q / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t; for (let j = Math.floor(y - wide); j <= y + wide; j++) for (let i = Math.floor(x - wide); i <= x + wide; i++) { if (i < 0 || j < 0 || i >= S || j >= S) continue; const d = Math.hypot(i - x, j - y), f = Math.min(1, r + 0.5 - d); if (f <= 0) continue; const o = j * S + i; this.light[o] += (0.9 - (0.35 * (i - x)) / (r + 1) - this.light[o]) * f; if (f > 0.4) { this.id[o] = 0; this.warm[o] = 0 } this.solid[o] = Math.max(this.solid[o], f) } }
  }
  /** Spreads the colour of leaves into the empty dots, so that no halo shows at their edges when the picture is made small. */
  async done(): Promise<{ rgb: Buffer; a: Buffer }> {
    const rgb = Buffer.alloc(S * S * 3), a = Buffer.alloc(S * S), to = (v: number) => Math.min(255, Math.max(0, Math.round(v)))
    let sum = [0, 0, 0, 0]
    for (let i = 0; i < S * S; i++) { a[i] = to(this.solid[i] * 255); rgb[i * 3] = to(this.light[i] * 127); rgb[i * 3 + 1] = to(this.id[i] * 255); rgb[i * 3 + 2] = to(128 + this.warm[i] * 255); if (a[i] > 128) { for (let k = 0; k < 3; k++) sum[k] += rgb[i * 3 + k]; sum[3]++ } }
    sum = sum.map((v) => v / (sum[3] || 1))
    // Each empty dot takes the nearest leaf's colour, found by walking outwards.
    let edge: number[] = []; const own = new Uint8Array(S * S); for (let i = 0; i < S * S; i++) if (a[i] > 110) { own[i] = 1; edge.push(i) }
    for (let ring = 0; ring < 40 && edge.length; ring++) { const next: number[] = []; for (const i of edge) { const x = i % S, y = (i / S) | 0; for (const j of [x ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, y < S - 1 ? i + S : -1]) if (j >= 0 && !own[j]) { own[j] = 1; for (let k = 0; k < 3; k++) rgb[j * 3 + k] = rgb[i * 3 + k]; next.push(j) } } edge = next }
    for (let i = 0; i < S * S; i++) if (!own[i]) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = to(sum[k])
    return { rgb, a }
  }
}
interface Habit { /** Dots from stem to tip of a leaf, and how many leaves on a side twig. */ size: number; each: number; /** Side twigs. */ sides: number; /** How far a leaf stands off its twig, radians. */ off: number; /** How much of its width a leaf shows. */ squeeze?: number }
/** A forked twig with leaves along it. It grows up from the middle of the lower edge. */
function spray(sheet: Sheet, leaves: Leaf[], h: Habit) {
  const { chance } = sheet, at: { x: number; y: number; a: number; tip: boolean }[] = []
  const grow = (x: number, y: number, a: number, long: number, thick: number, n: number, bend: number) => {
    const steps = 14, spots: [number, number, number][] = []
    for (let i = 1; i <= steps; i++) { const b = a + bend * (i / steps), nx = x + (Math.sin(b) * long) / steps, ny = y - (Math.cos(b) * long) / steps; sheet.twig(x, y, nx, ny, thick * (1 - (i - 1) / (steps + 3)), thick * (1 - i / (steps + 3))); x = nx; y = ny; spots.push([x, y, b]) }
    for (let i = 0; i < n; i++) { const [px, py, b] = spots[Math.min(steps - 1, Math.floor(((i + 0.6) / n) * steps))]; at.push({ x: px, y: py, a: i === n - 1 ? b : b + (i % 2 ? 1 : -1) * h.off * (0.7 + chance() * 0.6), tip: i === n - 1 }) }
    return spots
  }
  const main = grow(S / 2, S - 1, (chance() - 0.5) * 0.2, 400, 4.5, h.each, (chance() - 0.5) * 0.5)
  for (let i = 0; i < h.sides; i++) { const t = 0.08 + (0.78 * i) / h.sides, [x, y, a] = main[Math.floor(t * 14)], side = i % 2 ? 1 : -1; grow(x, y, a + side * (0.75 + chance() * 0.35), 235 * (1 - t * 0.5) * (0.85 + chance() * 0.3), 2.6, h.each, -side * chance() * 0.5) }
  // The lowest leaves first, so that each hides a little of the one before it.
  at.sort((p, q) => q.y - p.y + (chance() - 0.5) * 80)
  for (const p of at) sheet.leaf(leaves[Math.floor(chance() * leaves.length)], p.x, p.y, p.a + (chance() - 0.5) * 0.5, h.size * (0.72 + chance() * 0.45), (h.squeeze ?? 1) * (0.55 + chance() * 0.45))
}
/** Leaves of many leaflets on one rib: honey locust, pagoda tree, ash. */
function compound(sheet: Sheet, leaflets: Leaf[], ribs: number, pairs: number, size: number) {
  const { chance } = sheet, main: [number, number, number][] = []; let x = S / 2, y = S - 1; const lean = (chance() - 0.5) * 0.5
  for (let i = 0; i < 14; i++) { const a = lean * (i / 14), nx = x + Math.sin(a) * 25, ny = y - Math.cos(a) * 25; sheet.twig(x, y, nx, ny, 3.6 * (1 - i / 16), 3.6 * (1 - (i + 1) / 16)); x = nx; y = ny; main.push([x, y, a]) }
  for (let r = 0; r < ribs; r++) {
    let [px, py, a] = main[Math.min(13, Math.floor(((r + 0.7) / ribs) * 14))]; const side = r % 2 ? 1 : -1, long = 165 * (0.75 + chance() * 0.5); a += r === ribs - 1 ? 0 : side * (0.7 + chance() * 0.6)
    for (let i = 0; i < pairs; i++) {
      a += side * 0.05; const nx = px + (Math.sin(a) * long) / pairs, ny = py - (Math.cos(a) * long) / pairs; sheet.twig(px, py, nx, ny, 1.1, 1); px = nx; py = ny
      for (const s of i === pairs - 1 ? [0, 1, -1] : [1, -1]) sheet.leaf(leaflets[Math.floor(chance() * leaflets.length)], px, py, a + s * (1.05 + chance() * 0.25), size * (0.8 + chance() * 0.4), 0.75 + chance() * 0.25)
    }
  }
}
export async function build(_rows: Row[]) {
  const [plane, autumn, oak, heart, toothed, evergreen, narrow, sprig, round, yellow, ivy, needles, blades, straps] = await Promise.all([cut('LeafSet010', 0), cut('LeafSet027', 0), cut('LeafSet030', 3), cut('LeafSet023', 3), cut('LeafSet014', 0), cut('LeafSet022', 0), cut('LeafSet013', 0, 700), cut('LeafSet002', 0), cut('LeafSet024', 0), cut('LeafSet009', 0), cut('LeafSet017', 0), cut('PineNeedles001', 3, 600), cut('Foliage001', 0, 700), cut('Foliage008', 3, 1500)])
  const chance = rng(5), fans = Array.from({ length: 6 }, (_, i) => fanned(yellow[i % yellow.length], chance))
  const make: Record<(typeof SPRAYS)[number], (s: Sheet) => void> = {
    plane: (s) => spray(s, plane, { size: 118, each: 5, sides: 5, off: 0.9 }), maple: (s) => spray(s, autumn, { size: 104, each: 5, sides: 6, off: 0.9 }), oak: (s) => spray(s, oak, { size: 100, each: 6, sides: 6, off: 0.8 }),
    heart: (s) => spray(s, heart, { size: 86, each: 6, sides: 6, off: 0.95 }), toothed: (s) => spray(s, toothed, { size: 72, each: 8, sides: 7, off: 0.9 }), evergreen: (s) => spray(s, evergreen, { size: 92, each: 8, sides: 7, off: 0.75 }),
    narrow: (s) => spray(s, narrow, { size: 92, each: 9, sides: 7, off: 0.55 }), locust: (s) => compound(s, round, 13, 11, 21), ginkgo: (s) => spray(s, fans, { size: 72, each: 7, sides: 6, off: 1 }),
    pine: (s) => { for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.3 + (s.chance() - 0.5) * 0.2, r = 120 + s.chance() * 210, x = S / 2 + Math.sin(a) * r, y = S - 1 - Math.cos(a) * r; s.twig(S / 2, S - 1, x, y, 3.5, 2); for (let i = 0; i < 26; i++) { const t = 0.55 + s.chance() * 0.45; s.leaf(needles[Math.floor(s.chance() * needles.length)], S / 2 + (x - S / 2) * t, S - 1 + (y - S + 1) * t, a + (s.chance() - 0.5) * 2.4, 95 + s.chance() * 45, 1) } } },
    spruce: (s) => { const arm = (x: number, y: number, a: number, long: number) => { const nx = x + Math.sin(a) * long, ny = y - Math.cos(a) * long; s.twig(x, y, nx, ny, 3, 1.5); for (let i = 0; i < long / 2.6; i++) { const t = i / (long / 2.6); s.leaf(needles[Math.floor(s.chance() * needles.length)], x + (nx - x) * t, y + (ny - y) * t, a + (i % 2 ? 1 : -1) * (0.55 + s.chance() * 0.5), 34 + s.chance() * 14, 1.5) } }; for (let i = 0; i < 11; i++) { const side = i % 2 ? 1 : -1, y = S - 20 - i * 36; arm(S / 2, y, side * (0.95 - i * 0.02), 215 * (1 - i / 14)) } arm(S / 2, S - 1, 0, 480) },
    small: (s) => { for (let i = 0; i < 26; i++) { const a = (s.chance() - 0.5) * 2, r = 40 + 300 * Math.sqrt(s.chance()), x = S / 2 + Math.sin(a) * r * 0.75, y = S - 1 - Math.cos(a) * r; if (i % 3 === 0) s.twig(S / 2, S - 1, x, y, 2.6, 1.4); s.leaf(sprig[Math.floor(s.chance() * sprig.length)], x, y, a + (s.chance() - 0.5) * 0.7, 150, 1) } },
    ivy: (s) => { for (let i = 0; i < 64; i++) s.leaf(ivy[Math.floor(s.chance() * ivy.length)], 40 + s.chance() * 430, 70 + s.chance() * 430, (s.chance() - 0.5) * 2 + Math.PI * 0, 70 + s.chance() * 36, 0.8 + s.chance() * 0.2) },
    grass: (s) => { for (let i = 0; i < 46; i++) { const a = (s.chance() - 0.5) * 0.75; s.leaf(blades[Math.floor(s.chance() * blades.length)], S / 2 + (s.chance() - 0.5) * 330, S - 1, a, 230 + s.chance() * 250, 0.8) } },
    frond: (s) => { s.twig(S / 2, S - 1, S / 2, 20, 5, 2); for (let i = 0; i < 74; i++) { const t = i / 74, side = i % 2 ? 1 : -1; s.leaf(straps[Math.floor(s.chance() * straps.length)], S / 2, S - 20 - t * 470, side * (1.05 - t * 0.65 + (s.chance() - 0.5) * 0.12), 225 * (0.55 + Math.sin(Math.PI * (0.12 + t * 0.8)) * 0.5), 0.55) } },
    fan: (s) => { s.twig(S / 2, S - 1, S / 2, S * 0.62, 5, 4); for (let i = 0; i < 34; i++) { const a = -2 + (4 * i) / 33; s.leaf(straps[Math.floor(s.chance() * straps.length)], S / 2, S * 0.62, a, 265 * (0.9 + s.chance() * 0.15), 0.75) } },
    litter: (s) => { const all = [...plane, ...oak, ...yellow, ...autumn]; for (let i = 0; i < 30; i++) s.leaf(all[Math.floor(s.chance() * all.length)], 60 + s.chance() * 390, 60 + s.chance() * 390, s.chance() * 6.283, 58 + s.chance() * 34, 0.6 + s.chance() * 0.4) },
  }
  const n = SPRAYS.length * 2, rows = Math.ceil(n / COLS), W = COLS * S, H = rows * S, rgb = Buffer.alloc(W * H * 3), a = Buffer.alloc(W * H)
  for (let k = 0; k < n; k++) {
    const s = new Sheet(31 + k * 7); make[SPRAYS[k >> 1]](s); const one = await s.done(), x = (k % COLS) * S, y = Math.floor(k / COLS) * S
    for (let j = 0; j < S; j++) { one.rgb.copy(rgb, ((y + j) * W + x) * 3, j * S * 3, (j + 1) * S * 3); one.a.copy(a, (y + j) * W + x, j * S, (j + 1) * S) }
  }
  let bytes = write('trees/sprays.avif', await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).avif({ quality: 58, chromaSubsampling: '4:4:4', effort: 3 }).toBuffer())
  bytes += write('trees/sprays-solid.avif', await sharp(a, { raw: { width: W, height: H, channels: 1 } }).avif({ quality: 60, effort: 3 }).toBuffer())
  // Bark: four across and two down, evened out so that a trunk shows no repeats.
  const B = 512, colours: OverlayOptions[] = [], slopes: OverlayOptions[] = []
  for (const [k, id] of BARKS.entries()) {
    const c = await sharp(raw(id, 'colour.jpg')).removeAlpha().resize(B, B).raw().toBuffer(), broad = await sharp(c, { raw: { width: B, height: B, channels: 3 } }).resize(8, 8).blur(1.5).resize(B, B).raw().toBuffer(), mean = [0, 0, 0]
    for (let i = 0; i < c.length; i++) mean[i % 3] += c[i] / (B * B); for (let i = 0; i < c.length; i++) c[i] = Math.min(255, Math.max(0, c[i] + (mean[i % 3] - broad[i]) * 0.7))
    const at = { left: (k % 4) * B, top: Math.floor(k / 4) * B }
    colours.push({ input: c, raw: { width: B, height: B, channels: 3 }, ...at }); slopes.push({ input: await sharp(raw(id, 'normal.jpg')).removeAlpha().resize(B, B).toBuffer(), ...at })
  }
  const sheet = (list: OverlayOptions[]) => sharp({ create: { width: B * 4, height: B * 2, channels: 3, background: '#808080' } }).composite(list)
  bytes += write('trees/bark.avif', await sheet(colours).avif({ quality: 58, chromaSubsampling: '4:4:4', effort: 3 }).toBuffer()); bytes += write('trees/bark-slope.avif', await sheet(slopes).avif({ quality: 55, chromaSubsampling: '4:4:4', effort: 3 }).toBuffer())
  return bytes
}
