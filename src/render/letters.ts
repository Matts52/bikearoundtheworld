// Writing in the street: panels and letters gathered into two meshes, whatever a tile has of shop signs, name blades and road signs.
// Letters are quads that read one shared picture of distances (pipeline/stock/steps/letters.ts), so they are sharp from near by and every sign in the city shares two materials.
// Until that picture has come, signs hang without words; `written` fills them in when it does.
import * as THREE from 'three/webgpu'
import { attribute, float, fwidth, mix, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl'
import { air, clearOfRider } from './air.ts'
import { arrived, leaning, stockUrl, surface, wallLayer, type WallName } from './stock.ts'

type N = any
type V3 = [number, number, number]
export type Face = 'street' | 'plain' | 'anton' | 'bebas' | 'archivo' | 'abril' | 'lobster' | 'pacifico' | 'slab' | 'righteous' | 'poppins' | 'sacramento' | 'limelight' | 'dmserif' | 'passion' | 'yeseva' | 'han'
export type Icon = 'arrow' | 'hand' | 'walk' | 'bike' | 'disc' | 'cross' | 'square'
type Glyph = [x: number, y: number, w: number, h: number, dx: number, dy: number, on: number]
interface Book { em: number; room: number; width: number; height: number; faces: Record<string, { up: number; glyphs: Record<string, Glyph>; pairs: Record<string, number> }>; icons: Record<string, Glyph> }

/** How letters are made: painted, raised with a bevel, a glass tube of light, or the shadow that raised ones throw on their board. */
export const MADE = { paint: 0, raised: 1, neon: 2, shadow: 3 } as const

let book: Book | null = null, asked = false
const waiting = new Set<() => void>(), size = new THREE.Vector2(4096, 1536)
const page = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); page.needsUpdate = true
/** Gives the letters by hand, for tests. */
export const setBook = (b: Book | null) => { book = b }
/** Fetches the letters, once. */
export async function openLetters() {
  if (asked) return
  asked = true
  const b = (await (await fetch(stockUrl('letters/letters.json'))).json()) as Book, r = await fetch(stockUrl('letters/letters.webp')), bits = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(bits, 0, 0); bits.close(); const rgba = g.getImageData(0, 0, b.width, b.height).data, one = new Uint8Array(b.width * b.height); for (let i = 0; i < one.length; i++) one[i] = rgba[i * 4]
  page.dispose(); page.image = { data: one, width: b.width, height: b.height } as never; page.minFilter = THREE.LinearMipmapLinearFilter; page.magFilter = THREE.LinearFilter; page.generateMipmaps = true; page.anisotropy = 8; page.needsUpdate = true
  size.set(b.width, b.height); book = b
  for (const again of [...waiting]) { again(); await new Promise((ok) => setTimeout(ok)) }
  waiting.clear(); arrived()
}

let made: { panels: THREE.Material; letters: THREE.Material } | null = null
/** The two materials every sign shares. */
function materials() {
  if (made) return made
  const own: N = attribute('color', 'vec3'), look: N = attribute('look', 'vec3'), place: N = attribute('uv', 'vec2')
  // Panels: photographed paint, wood or cloth under the board's own colour. look: layer, light of its own, shine.
  const panels = new THREE.MeshStandardNodeMaterial(), s = surface('walls', look.x.add(0.5), place), grey = (c: N): N => c.dot(vec3(0.3, 0.59, 0.11)), wear: N = grey(s.colour).div(grey(s.mean).max(0.02)).clamp(0.55, 1.4)
  panels.colorNode = own.mul(mix(vec3(1), wear, float(0.8).sub(look.y.min(1).mul(0.7)))); panels.roughnessNode = mix(s.rough, float(0.28), look.z); panels.normalNode = leaning(s.lean, place, float(0.7))
  panels.emissiveNode = own.mul(look.y).mul(air.night.mul(2.2).add(0.12)); panels.maskNode = clearOfRider(0.12) as N; panels.maskShadowNode = float(1).greaterThan(0) as N
  const letters = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), at: N = attribute('uv', 'vec2'), d: N = (texture(page, at) as N).r, dots: N = vec2(size.x, size.y)
  // How many dots of the picture one dot of the screen covers, and so how steep the edge must be.
  const span: N = fwidth(at.mul(dots)), sharp: N = float(14).div(span.x.max(span.y).max(1e-4)).max(1), ink: N = d.sub(0.5).mul(sharp).add(0.5).clamp(0, 1), is = (k: number): N => look.x.sub(k).abs().lessThan(0.5).select(float(1), float(0))
  const step: N = vec2(1.3).div(dots), read = (x: number, y: number): N => (texture(page, at.add(step.mul(vec2(x, y)))) as N).r, lean: N = vec2(read(-1, 0).sub(read(1, 0)), read(0, 1).sub(read(0, -1))).mul(3).clamp(-0.8, 0.8)
  const shade: N = smoothstep(0.12, 0.62, d).mul(0.5), halo: N = smoothstep(0, 0.5, d).pow(2).mul(air.night.mul(0.5).add(0.12))
  letters.colorNode = vec4(own.mul(is(MADE.shadow).oneMinus()), mix(mix(ink, shade, is(MADE.shadow)), ink.max(halo), is(MADE.neon)))
  letters.normalNode = leaning(lean.mul(is(MADE.raised)), vec2(at.x, at.y.negate()), float(1)); letters.roughnessNode = mix(float(0.62), float(0.34), look.z); letters.metalnessNode = look.z.mul(0.75)
  letters.emissiveNode = mix(own, vec3(1), smoothstep(0.52, 0.72, d).mul(is(MADE.neon)).mul(0.6)).mul(look.y).mul(air.night.mul(2.6).add(is(MADE.neon).mul(0.9)).add(0.1))
  return (made = { panels, letters })
}

/** A flat place to draw on: its middle, which way is right for someone reading it, and which way is up. All in the drawing's axes. */
export interface Frame { o: V3; r: V3; u: V3 }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Upright, facing `heading` (radians, 0 east, 90 degrees north). */
export const facing = (p: readonly [number, number], z: number, heading: number): Frame => ({ o: [p[0], z, -p[1]], r: [-Math.sin(heading), 0, -Math.cos(heading)], u: [0, 1, 0] })
/** The same frame moved right, up and outward. */
export const moved = (f: Frame, x: number, y: number, out = 0): Frame => { const n = cross(f.r, f.u); return { ...f, o: [0, 1, 2].map((k) => f.o[k] + f.r[k] * x + f.u[k] * y + n[k] * out) as V3 } }
/** The same place seen from behind. */
export const behind = (f: Frame): Frame => ({ ...f, r: [-f.r[0], -f.r[1], -f.r[2]] })

const C = new THREE.Color()
const rgb = (hex: string) => { C.set(hex); return [C.r, C.g, C.b] as V3 }
export interface Ink { face?: Face; align?: 'left' | 'middle'; /** Widest it may be: letters are drawn closer, then smaller, then the name is cut short. */ width?: number; made?: number; glow?: number; metal?: number; out?: number }
export interface Skin { layer?: WallName; glow?: number; gloss?: number }
class Gather {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; look: number[] = []
  quad(p: V3[], n: V3, t: [number, number][], c: V3, look: V3) { for (const i of [0, 1, 2, 0, 2, 3]) { this.pos.push(...p[i]); this.nor.push(...n); this.uv.push(...t[i]); this.col.push(...c); this.look.push(...look) } }
  geometry() {
    const g = new THREE.BufferGeometry()
    if (!this.pos.length) this.quad([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], [0, 0, 0], [0, 0, 0])
    for (const [k, a, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3], ['look', this.look, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n))
    g.computeBoundingSphere(); return g
  }
}
/** Gathers the signs of one tile. */
export class Writer {
  private flat = new Gather()
  private words = new Gather()
  private at(f: Frame, x: number, y: number, out: number): V3 { const n = cross(f.r, f.u); return [0, 1, 2].map((k) => f.o[k] + f.r[k] * x + f.u[k] * y + n[k] * out) as V3 }
  /** A panel from corner to corner of a frame, `out` metres in front of it. */
  panel(f: Frame, x0: number, y0: number, x1: number, y1: number, out: number, colour: string, s: Skin = {}) {
    this.flat.quad([this.at(f, x0, y0, out), this.at(f, x1, y0, out), this.at(f, x1, y1, out), this.at(f, x0, y1, out)], cross(f.r, f.u), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], rgb(colour), [wallLayer(s.layer ?? 'metal'), s.glow ?? 0, s.gloss ?? 0])
  }
  /** A panel with sides, from `from` to `to` metres in front of the frame. */
  box(f: Frame, x0: number, y0: number, x1: number, y1: number, from: number, to: number, colour: string, s: Skin = {}) {
    this.panel(f, x0, y0, x1, y1, to, colour, s); const n = cross(f.r, f.u), mid = (a: number, b: number) => (a + b) / 2, d = mid(from, to), h = (to - from) / 2, side = { ...s, glow: 0 }, back: V3 = [-n[0], -n[1], -n[2]]
    const about = (x: number, y: number): V3 => this.at(f, x, y, d), w = (x1 - x0) / 2, t = (y1 - y0) / 2
    this.panel({ o: about(mid(x0, x1), y1), r: f.r, u: back }, -w, -h, w, h, 0, colour, side); this.panel({ o: about(mid(x0, x1), y0), r: f.r, u: n }, -w, -h, w, h, 0, colour, side)
    this.panel({ o: about(x1, mid(y0, y1)), r: back, u: f.u }, -h, -t, h, t, 0, colour, side); this.panel({ o: about(x0, mid(y0, y1)), r: n, u: f.u }, -h, -t, h, t, 0, colour, side)
  }
  /** A flat shape with any number of corners, bulging outward. */
  shape(f: Frame, pts: [number, number][], out: number, colour: string, s: Skin = {}) {
    for (let i = 1; i + 1 < pts.length; i += 2) { const q = [pts[0], pts[i], pts[i + 1], pts[Math.min(i + 2, pts.length - 1)]]; this.flat.quad(q.map(([x, y]) => this.at(f, x, y, out)), cross(f.r, f.u), q, rgb(colour), [wallLayer(s.layer ?? 'metal'), s.glow ?? 0, s.gloss ?? 0]) }
  }
  private glyph(f: Frame, g: Glyph, x: number, y: number, k: number, sx: number, c: V3, look: V3, out: number) {
    if (!g[2] || !book) return
    let x0 = x + g[4] * k * sx, x1 = x0 + (g[2] / book.em) * k * sx, u0 = g[0] / book.width, u1 = (g[0] + g[2]) / book.width
    if (sx < 0) { [x0, x1] = [x1, x0]; [u0, u1] = [u1, u0] } // mirrored, and still facing the reader
    const y0 = y + g[5] * k, y1 = y0 + (g[3] / book.em) * k, v0 = g[1] / book.height, v1 = (g[1] + g[3]) / book.height
    this.words.quad([this.at(f, x0, y0, out), this.at(f, x1, y0, out), this.at(f, x1, y1, out), this.at(f, x0, y1, out)], cross(f.r, f.u), [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], c, look)
  }
  /** Letters with their capitals `high` metres tall, their foot at y. Returns how wide they came out. */
  text(f: Frame, what: string, x: number, y: number, high: number, colour: string, o: Ink = {}): number {
    if (!book) return 0
    const face = book.faces[o.face ?? 'plain'], wide = o.width ?? Infinity; let text = what, line = spell(book, face, text), k = high / face.up, sx = 1
    if (line.wide * k > wide) { sx = Math.max(0.78, wide / (line.wide * k)); if (line.wide * k * sx > wide) { k = Math.max(k * 0.6, wide / (line.wide * sx)); while (line.wide * k * sx > wide && text.length > 3) { text = text.replace(/…$/, '').slice(0, -1).trimEnd() + '…'; line = spell(book, face, text) } } }
    const all = line.wide * k * sx, x0 = o.align === 'left' ? x : x - all / 2, c = rgb(colour), up = y + (high - k * face.up) / 2
    for (const { g, at, k: own } of line.list) this.glyph(f, g, x0 + at * k * sx, up, k * own, sx, c, [o.made ?? MADE.paint, o.glow ?? 0, o.metal ?? 0], o.out ?? 0)
    return all
  }
  icon(f: Frame, what: Icon, x: number, y: number, high: number, colour: string, o: Ink & { flip?: boolean } = {}) {
    const g = book?.icons[what]; if (g) this.glyph(f, g, x - ((o.flip ? -1 : 1) * high) / 2, y + high / 2, high, o.flip ? -1 : 1, rgb(colour), [o.made ?? MADE.paint, o.glow ?? 0, o.metal ?? 0], o.out ?? 0)
  }
  geometry() { return [this.flat.geometry(), this.words.geometry()] }
}
type Line = { wide: number; list: { g: Glyph; at: number; k: number }[] }
function spell(b: Book, face: Book['faces'][string], text: string): Line {
  let at = 0, was = ''; const list: Line['list'] = []
  for (const c of text) {
    // A letter the typeface lacks comes from the plain one, as tall as its neighbours, or from the Chinese one.
    const from = [face, b.faces.plain, b.faces.han].find((q) => q?.glyphs[c]); if (!from) continue
    const k = from === face ? 1 : face.up / from.up, g = from.glyphs[c]; at += face.pairs[was + c] ?? 0; list.push({ g, at, k }); at += g[6] * k; was = c
  }
  return { wide: at, list }
}
/** Two meshes that hold what `draw` writes, now or as soon as the letters are here. */
export function written(draw: (w: Writer) => void): THREE.Mesh[] {
  const m = materials(), work = () => { const w = new Writer(); draw(w); return w.geometry() }, [panels, words] = work()
  const out = [new THREE.Mesh(panels, m.panels), new THREE.Mesh(words, m.letters)]; out[1].renderOrder = 1
  for (const x of out) { x.matrixAutoUpdate = false; x.receiveShadow = true } out[0].castShadow = true
  if (!book) { const again = () => { const now = work(); out.forEach((x, i) => { const was = x.geometry; x.geometry = now[i]; was.removeEventListener('dispose', drop); was.dispose() }) }, drop = () => { waiting.delete(again) }; panels.addEventListener('dispose', drop); waiting.add(again) }
  return out
}
/** Writes two such meshes again. */
export function rewrite(meshes: THREE.Mesh[], draw: (w: Writer) => void) { const w = new Writer(); draw(w); const now = w.geometry(); meshes.forEach((x, i) => { const was = x.geometry; x.geometry = now[i]; was.dispose() }) }
