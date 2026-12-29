// What lies on the ground, as numbers. The painter draws with a pen that looks like a canvas and only writes down what it was told;
// a worker (ground-worker.ts) draws it on three sheets and hands back bytes. The page's own thread never fills in a dot.
//   ground: which surface each dot is, by number. marks: how much of a dot is covered by a thin thing, and which. grime: soft dirt, and leaves that the wind left.
import type { GroundName } from './stock.ts'

/** A surface. `photo` is the layer of photographs it shows, `tint` its mean colour and `other` the one it drifts to in broad patches, `rough` added to the photograph's own, `bump` how strongly it leans, `depth` how much of the photograph's light and dark shows. */
export interface Surface { ink: string; photo: GroundName; tint: string; other: string; rough: number; bump: number; depth: number; /** Metres of a slab, where it is laid in slabs with joints. */ joint?: number }
const s = (ink: string, photo: GroundName, tint: string, other: string, rough = 0, bump = 1, depth = 1): Surface => ({ ink, photo, tint, other, rough, bump, depth })
/** `ink` is what the painter calls it: the colour it had when the ground was a picture, still used for the map-like ground far away. Tints are JUDGED BY EYE against the usual albedo of each material: asphalt 0.05 to 0.12, concrete 0.25 to 0.4. */
export const SURFACES = {
  asphalt: s('#5b5d62', 'asphalt', '#575653', '#5e5d5a', 0, 1.7, 1.5), asphaltOld: s('#63656a', 'asphaltOld', '#65625d', '#6d6a64', 0.02, 1.7, 1.45), asphaltNew: s('#43454a', 'asphalt', '#424140', '#484745', -0.05, 1.1, 1.1),
  alley: s('#66686b', 'asphaltOld', '#6a6968', '#7c7974', 0.05, 1.4, 1.2), path: s('#6d6f70', 'asphalt', '#545350', '#5a5956', 0, 1),
  sidewalk: s('#a29e93', 'walk', '#928e86', '#817d76'), kerb: s('#b5b0a4', 'concrete', '#b6b2a9', '#a5a199'), pathside: s('#a5a196', 'gravel', '#7a756e', '#6b6558'), slab: s('#c6beac', 'walk', '#67645d', '#5d5951'), seawall: s('#a39c8f', 'concrete', '#a9a297', '#918b80'), brink: s('#aaa290', 'concrete', '#ada591', '#98907f'),
  paved: s('#96938b', 'concrete', '#98938b', '#827e77', 0.05), yard: s('#8f9a70', 'grass', '#48552c', '#615e34', 0.1, 1.2), bare: s('#a29d90', 'soil', '#e5d6ba', '#fceed3', 0.1), grass: s('#7a9a52', 'grass', '#415427', '#5a622e', 0.1, 1.4, 1.1), dry: s('#84824b', 'grass', '#6d643b', '#585c32', 0.1, 1.4, 1.1),
  floor: s('#69683f', 'leaves', '#5d492f', '#49472a', 0.1, 1.3), bed: s('#79894a', 'soil', '#856f4e', '#938e57', 0.1, 1.3), soil: s('#a88f66', 'soil', '#c3a273', '#a88a61', 0.1, 1.2), gravel: s('#b3a88f', 'gravel', '#827969', '#726b5b', 0.05, 1.2), sand: s('#d9cba6', 'soil', '#efd7a6', '#ffebbc', 0.1, 0.5, 0.5), chips: s('#97774f', 'leaves', '#674b31', '#5b412a', 0.1, 1.2), rock: s('#a2653f', 'gravel', '#7d4c32', '#693e2b', 0, 1.6),
  setts: s('#85817a', 'cobbles', '#78746d', '#68635e', -0.05, 1.5, 1.2), slabs: s('#8f8b83', 'pavers', '#827c72', '#756f66'), quay: s('#a59d8d', 'cobbles', '#a59c88', '#938b78', 0, 1.5),
  bike: s('#4a7c62', 'asphalt', '#3e6e51', '#4c785a', -0.05, 0.7, 0.8), separated: s('#3a8a5f', 'asphalt', '#31764c', '#3f7f58', -0.05, 0.7, 0.8), track: s('#38876b', 'asphalt', '#307258', '#3e785f', -0.05, 0.7, 0.8),
  railbed: s('#51535a', 'concrete', '#64625c', '#55534e'), iron: s('#47474a', 'asphaltOld', '#5a514e', '#47403c', -0.35, 0.8, 0.8), drain: s('#2f3033', 'asphaltOld', '#252322', '#1b1a19', -0.2, 0.6, 0.6), water: s('#16282c', 'asphalt', '#0e1c20', '#142a2c', -0.9, 0, 0),
  courtGreen: s('#54785c', 'asphalt', '#486f52', '#54775a', 0, 0.5, 0.5), courtBlue: s('#41708f', 'asphalt', '#3a6989', '#44718d', 0, 0.5, 0.5), courtRed: s('#9b6a50', 'asphalt', '#935540', '#9b614a', 0, 0.5, 0.5), planks: s('#8a7a62', 'concrete', '#8f7f68', '#796b56', 0.05),
} as const satisfies Record<string, Surface>
export type SurfaceName = keyof typeof SURFACES
export const NAMES = Object.keys(SURFACES) as SurfaceName[]
/** Thin things, in the order of their numbers: road paint, the tar that closes a crack, a rail. */
export const MARKS = { white: '#eceae2', yellow: '#e0b03a', tar: '#1c1c1f', rail: '#8d9196' } as const
const MARK = Object.values(MARKS) as string[], BY_INK = new Map(NAMES.map((n, i) => [SURFACES[n].ink as string, i]))
/** Soft dirt from 0 to 1, and leaves: colours of the pen that no canvas would know. */
export const dirt = (much: number) => `dirt ${much}`, litter = (much: number) => `litter ${much}`

/** Sheet 0: ground, 1: marks, 2: grime. `n` is the number of the surface or mark, or for grime 0 for dirt and 1 for leaves. */
export interface Ink { sheet: 0 | 1 | 2; n: number; much: number }
const known = new Map<string, Ink | null>()
/** What a colour stands for. Parks and courts are painted in colours of their own (parkland.ts, courts.ts): each takes the surface it looks most like. Thin washes of colour are left out, since the surfaces have their own patches. */
export function inkOf(colour: unknown): Ink | null {
  if (typeof colour !== 'string') return null
  let i = known.get(colour); if (i === undefined) known.set(colour, (i = read(colour)))
  return i
}
function read(colour: string): Ink | null {
  const own = BY_INK.get(colour); if (own !== undefined) return { sheet: 0, n: own, much: 1 }
  const m = MARK.indexOf(colour); if (m >= 0) return { sheet: 1, n: m, much: 1 }
  if (colour.startsWith('dirt')) return { sheet: 2, n: 0, much: Number(colour.slice(5)) }
  if (colour.startsWith('litter')) return { sheet: 2, n: 1, much: Number(colour.slice(7)) }
  if (!/^#[0-9a-f]{6}$/i.test(colour)) return null
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(colour.slice(k, k + 2), 16)), name = (n: SurfaceName): Ink => ({ sheet: 0, n: NAMES.indexOf(n), much: 1 }), top = Math.max(r, g, b), low = Math.min(r, g, b), grey = top - low < 26
  if (low > 222) return { sheet: 1, n: 0, much: 1 }
  if (grey) return name(top > 175 ? 'slab' : top > 142 ? 'paved' : top > 100 ? 'path' : 'asphaltNew')
  if (b === top) return name(b > r + 40 ? 'courtBlue' : 'water')
  if (g >= r) return name(g > r + 25 && b > r - 10 ? 'courtGreen' : 'grass')
  if (r - b < 45) return name(top > 175 ? 'slab' : 'gravel')
  if (r - g < 22) return name(top < 115 ? 'floor' : 'dry')
  return name(top > 190 ? 'sand' : r - g > 48 ? 'rock' : top > 140 ? 'soil' : 'floor')
}

const OP = { set: 1, begin: 2, move: 3, line: 4, close: 5, arc: 6, oval: 7, rect: 8, fill: 9, stroke: 10, save: 11, restore: 12, clip: 13, shift: 14, turn: 15, scale: 16, dash: 17, text: 18 } as const
export interface Sheet { ops: Float32Array; words: string[] }
type Style = string | CanvasPattern | CanvasGradient | null
/** Writes down what a canvas would draw. Only what the painters of this game use. */
export class Pen {
  fillStyle: Style = ''; strokeStyle: Style = ''; lineWidth = 1; lineCap: CanvasLineCap = 'butt'; lineJoin: CanvasLineJoin = 'miter'; font = ''; textAlign = ''
  private ops: number[] = []; private words: string[] = []; private kept: [Style, Style, number, CanvasLineCap, CanvasLineJoin][] = []
  done(): Sheet { return { ops: Float32Array.from(this.ops), words: this.words } }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) { this.ops.push(OP.set, a, b, c, d, e, f) }
  beginPath() { this.ops.push(OP.begin) } moveTo(x: number, y: number) { this.ops.push(OP.move, x, y) } lineTo(x: number, y: number) { this.ops.push(OP.line, x, y) } closePath() { this.ops.push(OP.close) }
  arc(x: number, y: number, r: number, a: number, b: number) { this.ops.push(OP.arc, x, y, r, a, b) }
  ellipse(x: number, y: number, r: number, q: number, turn: number, a: number, b: number) { this.ops.push(OP.oval, x, y, r, q, turn, a, b) }
  rect(x: number, y: number, w: number, h: number) { this.ops.push(OP.rect, x, y, w, h) }
  fill(rule?: CanvasFillRule) { const i = inkOf(this.fillStyle); if (i) this.ops.push(OP.fill, i.sheet, i.n, i.much, rule === 'evenodd' ? 1 : 0) }
  stroke() { const i = inkOf(this.strokeStyle); if (i) this.ops.push(OP.stroke, i.sheet, i.n, i.much, this.lineWidth, this.lineCap === 'round' ? 1 : 0, this.lineJoin === 'round' ? 1 : 0) }
  fillRect(x: number, y: number, w: number, h: number) { if (inkOf(this.fillStyle)) { this.beginPath(); this.rect(x, y, w, h); this.fill() } }
  strokeRect(x: number, y: number, w: number, h: number) { this.beginPath(); this.rect(x, y, w, h); this.stroke() }
  save() { this.ops.push(OP.save); this.kept.push([this.fillStyle, this.strokeStyle, this.lineWidth, this.lineCap, this.lineJoin]) }
  restore() { const k = this.kept.pop(); if (!k) return; [this.fillStyle, this.strokeStyle, this.lineWidth, this.lineCap, this.lineJoin] = k; this.ops.push(OP.restore) }
  clip(rule?: CanvasFillRule) { this.ops.push(OP.clip, rule === 'evenodd' ? 1 : 0) }
  translate(x: number, y: number) { this.ops.push(OP.shift, x, y) } rotate(a: number) { this.ops.push(OP.turn, a) } scale(x: number, y: number) { this.ops.push(OP.scale, x, y) }
  setLineDash(list: number[]) { this.ops.push(OP.dash, list.length, ...list) }
  fillText(text: string, x: number, y: number, wide: number) { const i = inkOf(this.fillStyle); if (!i) return; this.ops.push(OP.text, i.sheet, i.n, i.much, this.words.length, x, y, wide); this.words.push(this.font, text) }
  /** Soft spots and repeating pictures belong to a canvas. The surfaces have photographs. */
  createRadialGradient() { return { addColorStop() {} } }
  createPattern() { return null }
}

type Ctx = OffscreenCanvasRenderingContext2D
/** Surfaces are drawn in colours far apart, so that a dot on the edge between two can be told from either. */
export const codeOf = (n: number): [number, number, number] => [(n * 5 + 3) & 255, (n * 91 + 40) & 255, (n * 37 + 200) & 255]
const MARK_RGB = ['#ff0000', '#00ff00', '#0000ff', '#ff00ff'], hex = ([r, g, b]: number[]) => `rgb(${r},${g},${b})`
/** Draws what a pen wrote on three canvases. `shrink`: how much smaller the grime sheet is than the others. */
export function play({ ops, words }: Sheet, sheets: [Ctx, Ctx, Ctx], shrink: number) {
  let path = new Path2D(), used = [false, false, false]
  for (const c of sheets) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1 }
  const all = (f: (c: Ctx) => void) => { for (const c of sheets) f(c) }
  const ink = (sheet: number, n: number, much: number, draw: (c: Ctx) => void) => {
    const c = sheets[sheet]
    if (sheet === 0) { c.fillStyle = c.strokeStyle = hex(codeOf(n)); draw(c); for (const k of [1, 2]) if (used[k]) { sheets[k].globalCompositeOperation = 'destination-out'; sheets[k].fillStyle = sheets[k].strokeStyle = '#000'; draw(sheets[k]); sheets[k].globalCompositeOperation = 'source-over' } return } // new ground buries the marks and the dirt under it
    used[sheet] = true
    if (sheet === 1) { c.fillStyle = c.strokeStyle = MARK_RGB[n]; draw(c); return }
    // Dirt is red and leaves are green, and each adds to its own.
    c.globalCompositeOperation = 'lighter'; c.fillStyle = c.strokeStyle = n ? `rgba(0,255,0,${much})` : `rgba(255,0,0,${much})`; draw(c); c.globalCompositeOperation = 'source-over'
  }
  for (let i = 0; i < ops.length;) {
    const o = (k: number) => ops[i + k]
    switch (ops[i]) {
      case OP.set: sheets.forEach((c, k) => { const f = k === 2 ? 1 / shrink : 1; c.setTransform(o(1) * f, o(2) * f, o(3) * f, o(4) * f, o(5) * f, o(6) * f) }); i += 7; break
      case OP.begin: path = new Path2D(); i += 1; break
      case OP.move: path.moveTo(o(1), o(2)); i += 3; break
      case OP.line: path.lineTo(o(1), o(2)); i += 3; break
      case OP.close: path.closePath(); i += 1; break
      case OP.arc: path.arc(o(1), o(2), o(3), o(4), o(5)); i += 6; break
      case OP.oval: path.ellipse(o(1), o(2), o(3), o(4), o(5), o(6), o(7)); i += 8; break
      case OP.rect: path.rect(o(1), o(2), o(3), o(4)); i += 5; break
      case OP.fill: { const rule = o(4) ? 'evenodd' : 'nonzero'; ink(o(1), o(2), o(3), (c) => c.fill(path, rule)); i += 5; break }
      case OP.stroke: { const w = o(4), cap = o(5) ? 'round' : 'butt', join = o(6) ? 'round' : 'miter'; ink(o(1), o(2), o(3), (c) => { c.lineWidth = w; c.lineCap = cap; c.lineJoin = join; c.stroke(path) }); i += 7; break }
      case OP.save: all((c) => c.save()); i += 1; break
      case OP.restore: all((c) => c.restore()); i += 1; break
      case OP.clip: { const rule = o(1) ? 'evenodd' : 'nonzero'; all((c) => c.clip(path, rule)); i += 2; break }
      case OP.shift: all((c) => c.translate(o(1), o(2))); i += 3; break
      case OP.turn: all((c) => c.rotate(o(1))); i += 2; break
      case OP.scale: all((c) => c.scale(o(1), o(2))); i += 3; break
      case OP.dash: { const list = [...ops.subarray(i + 2, i + 2 + o(1))]; all((c) => c.setLineDash(list)); i += 2 + o(1); break }
      case OP.text: { const [font, text] = [words[o(4)], words[o(4) + 1]], x = o(5), y = o(6), w = o(7); ink(o(1), o(2), o(3), (c) => { c.font = font; c.textAlign = 'center'; c.fillText(text, x, y, w) }); i += 8; break }
      default: throw new Error(`pen: ${ops[i]}`)
    }
  }
}
