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
const hex = ([r, g, b]: number[]) => `rgb(${r},${g},${b})`, GROUND_INK = NAMES.map((_, n) => hex(codeOf(n))), MARK_INK = ['#ff0000', '#00ff00', '#0000ff', '#ff00ff']
/** What is drawn next, and how. Kept out here and not in functions made for each picture: the browser would compile those again for every one (research 17). */
const FILL = 0, STROKE = 1, TEXT = 2, now = { how: FILL as 0 | 1 | 2, path: null as Path2D | null, rule: 'nonzero' as CanvasFillRule, width: 1, cap: 'butt' as CanvasLineCap, join: 'miter' as CanvasLineJoin, font: '', text: '', x: 0, y: 0, wide: 0 }
function mark(c: Ctx, colour: string, mix: GlobalCompositeOperation) {
  c.globalCompositeOperation = mix; c.fillStyle = c.strokeStyle = colour
  if (now.how === FILL) c.fill(now.path!, now.rule)
  else if (now.how === STROKE) { c.lineWidth = now.width; c.lineCap = now.cap; c.lineJoin = now.join; c.stroke(now.path!) }
  else { c.font = now.font; c.textAlign = 'center'; c.fillText(now.text, now.x, now.y, now.wide) }
  c.globalCompositeOperation = 'source-over'
}
const used = [false, false, false]
function ink(sheets: [Ctx, Ctx, Ctx], sheet: number, n: number, much: number) {
  if (sheet === 0) { mark(sheets[0], GROUND_INK[n], 'source-over'); for (let k = 1; k < 3; k++) if (used[k]) mark(sheets[k], '#000', 'destination-out'); return } // new ground buries the marks and the dirt under it
  used[sheet] = true
  // Dirt is red and leaves are green, and each adds to its own.
  if (sheet === 1) mark(sheets[1], MARK_INK[n], 'source-over'); else mark(sheets[2], n ? `rgba(0,255,0,${much})` : `rgba(255,0,0,${much})`, 'lighter')
}
/** Wipes three canvases and draws on them what a pen wrote. `shrink`: how much smaller the grime sheet is than the others. They are left as they were found but for the picture. */
export function play({ ops, words }: Sheet, sheets: [Ctx, Ctx, Ctx], shrink: number) {
  used[1] = used[2] = false; now.path = new Path2D(); let deep = 0
  for (const c of sheets) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height) }
  for (let i = 0; i < ops.length;) {
    const a = ops[i + 1], b = ops[i + 2], d = ops[i + 3], e = ops[i + 4]
    switch (ops[i]) {
      case OP.set: for (let k = 0; k < 3; k++) { const f = k === 2 ? 1 / shrink : 1; sheets[k].setTransform(a * f, b * f, d * f, e * f, ops[i + 5] * f, ops[i + 6] * f) } i += 7; break
      case OP.begin: now.path = new Path2D(); i += 1; break
      case OP.move: now.path.moveTo(a, b); i += 3; break
      case OP.line: now.path.lineTo(a, b); i += 3; break
      case OP.close: now.path.closePath(); i += 1; break
      case OP.arc: now.path.arc(a, b, d, e, ops[i + 5]); i += 6; break
      case OP.oval: now.path.ellipse(a, b, d, e, ops[i + 5], ops[i + 6], ops[i + 7]); i += 8; break
      case OP.rect: now.path.rect(a, b, d, e); i += 5; break
      case OP.fill: now.how = FILL; now.rule = e ? 'evenodd' : 'nonzero'; ink(sheets, a, b, d); i += 5; break
      case OP.stroke: now.how = STROKE; now.width = e; now.cap = ops[i + 5] ? 'round' : 'butt'; now.join = ops[i + 6] ? 'round' : 'miter'; ink(sheets, a, b, d); i += 7; break
      case OP.save: deep++; for (const c of sheets) c.save(); i += 1; break
      case OP.restore: if (deep > 0) { deep--; for (const c of sheets) c.restore() } i += 1; break
      case OP.clip: { const rule = a ? 'evenodd' : 'nonzero'; for (const c of sheets) c.clip(now.path, rule); i += 2; break }
      case OP.shift: for (const c of sheets) c.translate(a, b); i += 3; break
      case OP.turn: for (const c of sheets) c.rotate(a); i += 2; break
      case OP.scale: for (const c of sheets) c.scale(a, b); i += 3; break
      case OP.dash: { const list = Array.from(ops.subarray(i + 2, i + 2 + a)); for (const c of sheets) c.setLineDash(list); i += 2 + a; break }
      case OP.text: now.how = TEXT; now.font = words[e]; now.text = words[e + 1]; now.x = ops[i + 5]; now.y = ops[i + 6]; now.wide = ops[i + 7]; ink(sheets, a, b, d); i += 8; break
      default: throw new Error(`pen: ${ops[i]}`)
    }
  }
  // Also what a picture left open, or its clip would hold for every picture after it.
  for (const c of sheets) for (let k = 0; k <= deep; k++) c.restore()
}
