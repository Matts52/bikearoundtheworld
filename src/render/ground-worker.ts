// Draws the ground off the page's thread and packs it small: two bytes a dot for what lies there, two for a quarter as many dots of dirt, each with its smaller copies.
// It keeps its canvases and lists from one picture to the next: made anew each time, they cost the browser as much again in collecting them and in compiling this file over and over (research 17).
import { codeOf, NAMES, play, type Sheet } from './pen.ts'

export interface Ask { id: number; sheet: Sheet; w: number; h: number; /** Whether the dirt is wanted. */ dirty: boolean; /** Room that an earlier picture no longer needs. Used if it is of the right size. */ room?: ArrayBuffer }
export interface Level { data: Uint8Array<ArrayBuffer>; width: number; height: number }
/** All levels lie in `room`, one after the other. */
export interface Drawn { id: number; what: Level[]; grime: Level[] | null; ms: number; room: ArrayBuffer | null }
const SHRINK = 2, NONE = 255, half = (n: number) => Math.max(1, n >> 1)
/** Bytes of a picture with all its smaller copies, at two a dot. */
const stack = (w: number, h: number) => { let n = w * h; while (w > 1 || h > 1) { w = half(w); h = half(h); n += w * h } return n * 2 }
/** Bytes that a whole answer takes. */
const bytesOf = (w: number, h: number, dirty: boolean) => stack(w, h) + (dirty ? stack(Math.ceil(w / SHRINK), Math.ceil(h / SHRINK)) : 0)

type Ctx = OffscreenCanvasRenderingContext2D
/** What one size of picture needs. `kind` has an empty row before and after, so that no dot need ask whether it has a neighbour. */
interface Desk { sheets: [Ctx, Ctx, Ctx]; which: Uint8Array; kind: Uint8Array; marked: Uint8Array; odd: Uint32Array; picks: Uint8Array }
const desks = new Map<number, Desk>()
const canvas = (w: number, h: number) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
function deskOf(w: number, h: number): Desk {
  const key = w * 65536 + h; let d = desks.get(key)
  if (!d) {
    d = { sheets: [canvas(w, h), canvas(w, h), canvas(Math.ceil(w / SHRINK), Math.ceil(h / SHRINK))], which: new Uint8Array(w * h), kind: new Uint8Array(w * (h + 2)), marked: new Uint8Array(h + 2), odd: new Uint32Array(w * h), picks: new Uint8Array(w * h) }
    // Decks of bridges come in sizes of their own, each once.
    if (w === h) desks.set(key, d)
  }
  return d
}
/** The dots of a canvas, each as one number: red lowest, how solid highest. */
const dots = (c: Ctx) => new Uint32Array(c.getImageData(0, 0, c.canvas.width, c.canvas.height).data.buffer)
const codes = new Map(NAMES.map((_, n) => { const [r, g, b] = codeOf(n); return [r | (g << 8) | (b << 16), n] }))
const near = [-1, 1, 0, 0, -1, 1, -1, 1], beside = [0, 0, -1, 1, -1, -1, 1, 1]

/** Which surface each dot is. A dot on an edge is a mixture: it goes to whichever neighbour it is more like. */
function surfaces(a: Uint32Array, w: number, h: number, { which, odd, picks }: Desk) {
  let many = 0
  for (let i = 0, was = -1, had = 0; i < a.length; i++) { const c = a[i] & 0xffffff; if (c !== was) { was = c; had = codes.get(c) ?? NONE } which[i] = had; if (had === NONE) odd[many++] = i }
  for (let n = 0; n < many; n++) {
    const i = odd[n], x = i % w, y = (i - x) / w, c = a[i], r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; let best = Infinity, pick = 0
    for (let k = 0; k < 8; k++) {
      const u = x + near[k], v = y + beside[k]; if (u < 0 || v < 0 || u >= w || v >= h) continue
      const j = v * w + u, s = which[j]; if (s === NONE) continue
      const o = a[j], d = Math.abs((o & 255) - r) + Math.abs(((o >> 8) & 255) - g) + Math.abs(((o >> 16) & 255) - b); if (d < best) { best = d; pick = s }
    }
    picks[n] = pick
  }
  for (let n = 0; n < many; n++) which[odd[n]] = picks[n]
}
/** Low byte: how much of a dot a thin thing covers. High byte: the surface, and which thin thing. */
function what(b: Uint32Array, w: number, h: number, { which, kind, marked }: Desk, out: Uint16Array) {
  for (let y = 0, i = 0; y < h; y++) {
    let any = 0
    for (const end = i + w; i < end; i++) {
      const c = b[i], cover = c >>> 24; out[i] = cover
      if (cover === 0) { kind[i + w] = 0; continue }
      any = 1; kind[i + w] = ((c & 255) > 100 ? (((c >> 16) & 255) > 100 ? 3 : 0) : ((c >> 8) & 255) > 100 ? 1 : ((c >> 16) & 255) > 100 ? 2 : 0) + 1
    }
    marked[y + 1] = any
  }
  for (let y = 0, i = 0; y < h; y++) {
    const end = i + w
    if (!marked[y] && !marked[y + 1] && !marked[y + 2]) { for (; i < end; i++) out[i] = which[i] << 8; continue }
    // The kind of a mark reaches one dot beyond it, since the edge is drawn between dots.
    for (; i < end; i++) { const o = i + w, k = kind[o] || kind[o - 1] || kind[o + 1] || kind[o - w] || kind[o + w]; out[i] |= (which[i] | (k ? (k - 1) << 6 : 0)) << 8 }
  }
}
function soft(c: Uint32Array, out: Uint16Array) {
  for (let i = 0; i < c.length; i++) { const v = c[i]; if (v === 0) { out[i] = 0; continue } const a = v >>> 24; out[i] = (((v & 255) * a) / 255 | 0) | (((((v >> 8) & 255) * a) / 255 | 0) << 8) }
}
/** One smaller copy. With `numbers` the high byte cannot be averaged: the commonest of four goes on. */
function shrink(from: Uint16Array, W: number, H: number, to: Uint16Array, w: number, h: number, numbers: boolean) {
  for (let y = 0, o = 0; y < h; y++) {
    const r = Math.min(y * 2, H - 1) * W, q = Math.min(y * 2 + 1, H - 1) * W
    for (let x = 0; x < w; x++, o++) {
      const l = Math.min(x * 2, W - 1), m = Math.min(x * 2 + 1, W - 1), a = from[r + l], b = from[r + m], c = from[q + l], d = from[q + m]
      if (a === b && a === c && a === d) { to[o] = a; continue }
      const i = a >> 8, j = b >> 8, k = c >> 8, e = d >> 8, low = ((a & 255) + (b & 255) + (c & 255) + (d & 255) + 2) >> 2
      to[o] = low | ((numbers ? (i === j || i === k || i === e ? i : j === k || j === e ? j : k === e ? k : (x + y) & 1 ? j : k) : (i + j + k + e + 2) >> 2) << 8)
    }
  }
}
/** Lays a picture and its smaller copies into the room, from a byte on. `fill` writes the picture itself. */
function levels(room: ArrayBuffer, at: number, w: number, h: number, numbers: boolean, fill: (out: Uint16Array) => void): Level[] {
  const out: Level[] = [], take = (width: number, height: number) => { const n = width * height, to = new Uint16Array(room, at, n); out.push({ data: new Uint8Array(room, at, n * 2), width, height }); at += n * 2; return to }
  let from = take(w, h); fill(from)
  while (w > 1 || h > 1) { const W = w, H = h; w = half(w); h = half(h); const to = take(w, h); shrink(from, W, H, to, w, h, numbers); from = to }
  return out
}
export function draw({ id, sheet, w, h, dirty, room }: Ask): Drawn {
  const t0 = performance.now(), desk = deskOf(w, h), [ground, marks, grime] = desk.sheets, bytes = bytesOf(w, h, dirty)
  play(sheet, desk.sheets, SHRINK)
  const own = room?.byteLength === bytes ? room : new ArrayBuffer(bytes)
  surfaces(dots(ground), w, h, desk)
  const lies = levels(own, 0, w, h, true, (out) => what(dots(marks), w, h, desk, out))
  return { id, what: lies, grime: dirty ? levels(own, stack(w, h), grime.canvas.width, grime.canvas.height, false, (out) => soft(dots(grime), out)) : null, ms: performance.now() - t0, room: own }
}
if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') addEventListener('message', (e: MessageEvent<Ask>) => { const d = draw(e.data); postMessage(d, { transfer: [d.room!] }) })
