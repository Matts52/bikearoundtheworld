// Draws the ground off the page's thread and packs it small: two bytes a dot for what lies there, two for a quarter as many dots of dirt, each with its smaller copies.
import { codeOf, NAMES, play, type Sheet } from './pen.ts'

export interface Ask { id: number; sheet: Sheet; w: number; h: number; /** Whether the dirt is wanted. */ dirty: boolean }
export interface Level { data: Uint8Array<ArrayBuffer>; width: number; height: number }
export interface Drawn { id: number; what: Level[]; grime: Level[] | null; ms: number }
const SHRINK = 2
const codes = new Map(NAMES.map((_, n) => { const [r, g, b] = codeOf(n); return [(r << 16) | (g << 8) | b, n] }))
let sheets: [OffscreenCanvasRenderingContext2D, OffscreenCanvasRenderingContext2D, OffscreenCanvasRenderingContext2D] | null = null
const near = [-1, 1, 0, 0, -1, 1, -1, 1], beside = [0, 0, -1, 1, -1, -1, 1, 1]

function draw({ id, sheet, w, h, dirty }: Ask): Drawn {
  const t0 = performance.now(), gw = Math.ceil(w / SHRINK), gh = Math.ceil(h / SHRINK)
  sheets ??= [0, 1, 2].map(() => new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!) as never
  const [ground, marks, grime] = sheets!
  // Setting the size also wipes a canvas and forgets its clip.
  for (const c of [ground, marks]) { c.canvas.width = w; c.canvas.height = h } grime.canvas.width = gw; grime.canvas.height = gh
  play(sheet, sheets!, SHRINK)
  const a = ground.getImageData(0, 0, w, h).data, b = marks.getImageData(0, 0, w, h).data, n = w * h, which = new Uint8Array(n), out = new Uint8Array(n * 2), odd: number[] = []
  for (let i = 0, o = 0, was = -1, had = 0; i < n; i++, o += 4) { const c = (a[o] << 16) | (a[o + 1] << 8) | a[o + 2]; if (c !== was) { was = c; had = codes.get(c) ?? 255 } which[i] = had; if (had === 255) odd.push(i) }
  // A dot on an edge is a mixture: it goes to whichever neighbour it is more like.
  for (const i of odd) {
    const x = i % w, y = (i - x) / w, o = i * 4; let best = Infinity, pick = 0
    for (let k = 0; k < 8; k++) { const u = x + near[k], v = y + beside[k]; if (u < 0 || v < 0 || u >= w || v >= h) continue; const j = v * w + u, q = j * 4, s = codes.get((a[q] << 16) | (a[q + 1] << 8) | a[q + 2]); if (s === undefined) continue; const d = Math.abs(a[q] - a[o]) + Math.abs(a[q + 1] - a[o + 1]) + Math.abs(a[q + 2] - a[o + 2]); if (d < best) { best = d; pick = s } }
    which[i] = pick
  }
  const kind = new Uint8Array(n)
  for (let i = 0, o = 0; i < n; i++, o += 4) { const cover = b[o + 3]; out[i * 2] = cover; kind[i] = cover ? (b[o] > 100 ? (b[o + 2] > 100 ? 3 : 0) : b[o + 1] > 100 ? 1 : b[o + 2] > 100 ? 2 : 0) + 1 : 0 }
  // The kind of a mark reaches one dot beyond it, since the edge is drawn between dots.
  for (let i = 0; i < n; i++) { let k = kind[i]; if (!k) k = kind[i - 1] || kind[i + 1] || kind[i - w] || kind[i + w] || 0; out[i * 2 + 1] = which[i] | ((k ? k - 1 : 0) << 6) }
  let soft: Uint8Array<ArrayBuffer> | null = null
  if (dirty) { const c = grime.getImageData(0, 0, gw, gh).data; soft = new Uint8Array(gw * gh * 2); for (let i = 0, o = 0; o < c.length; i += 2, o += 4) { soft[i] = (c[o] * c[o + 3]) / 255; soft[i + 1] = (c[o + 1] * c[o + 3]) / 255 } }
  return { id, what: smaller(out, w, h, true), grime: soft && smaller(soft, gw, gh, false), ms: performance.now() - t0 }
}
/** A picture and its smaller copies. The second byte of `numbers` cannot be averaged: the commonest of four goes on. */
export function smaller(data: Uint8Array<ArrayBuffer>, width: number, height: number, numbers: boolean): Level[] {
  const out: Level[] = [{ data, width, height }]
  while (width > 1 || height > 1) {
    const from = out[out.length - 1].data, W = width, H = height; width = Math.max(1, width >> 1); height = Math.max(1, height >> 1)
    const to = new Uint8Array(width * height * 2)
    for (let y = 0, o = 0; y < height; y++) for (let x = 0; x < width; x++, o += 2) {
      const r = Math.min(y * 2, H - 1) * W, q = Math.min(y * 2 + 1, H - 1) * W, l = Math.min(x * 2, W - 1), m = Math.min(x * 2 + 1, W - 1), a = (r + l) * 2, b = (r + m) * 2, c = (q + l) * 2, d = (q + m) * 2
      to[o] = (from[a] + from[b] + from[c] + from[d] + 2) >> 2
      const [i, j, k, e] = [from[a + 1], from[b + 1], from[c + 1], from[d + 1]]
      to[o + 1] = numbers ? (i === j || i === k || i === e ? i : j === k || j === e ? j : k === e ? k : (x + y) & 1 ? j : k) : (i + j + k + e + 2) >> 2
    }
    out.push({ data: to, width, height })
  }
  return out
}
if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') addEventListener('message', (e: MessageEvent<Ask>) => { const d = draw(e.data); postMessage(d, { transfer: [...d.what, ...(d.grime ?? [])].map((l) => l.data.buffer) }) })
