// Off the page's thread: opens the pictures of people, vehicles and trees and puts them together as the graphics card reads them, and paints whole trees for far away.
import { FORMS, type FormName, grow } from './grow.ts'
import { portrait, type Sprays } from './portrait.ts'

type Bytes = Uint8Array<ArrayBuffer>
export type Wish = { kind: 'joined'; colour: string; solid: string } | { kind: 'own'; colour: string; slope: string; solid: string; row: number } | { kind: 'trees'; sprays: number; barks: number } | { kind: 'ovals'; data: Uint8Array; n: number } | { kind: 'portrait'; form: FormName; look: number }
export interface Answers { joined: Bytes; own: { colour: Bytes; slope: Bytes; size: number }; trees: { sprays: Bytes; bark: Bytes; slope: Bytes }; ovals: null; portrait: Bytes }

let base = ''
async function dots(name: string) {
  const r = await fetch(base + name); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${name}`)
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); b.close()
  return { data: new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer) as Bytes, w: c.width }
}
/** Sheets lie row by row, some pictures across; a stack wants each picture whole. */
export function stack(s: { data: Uint8Array; w: number }, n: number, layers: number, solid?: { data: Uint8Array }): Bytes {
  const cols = s.w / n, out = new Uint8Array(n * n * 4 * layers)
  for (let k = 0; k < layers; k++) for (let y = 0; y < n; y++) { const from = ((Math.floor(k / cols) * n + y) * s.w + (k % cols) * n) * 4; out.set(s.data.subarray(from, from + n * 4), (k * n + y) * n * 4); if (solid) for (let x = 0; x < n; x++) out[((k * n + y) * n + x) * 4 + 3] = solid.data[from + x * 4] }
  return out
}
let leaves: Sprays | null = null
async function answer(w: Wish): Promise<[Answers[Wish['kind']], ArrayBuffer[]]> {
  if (w.kind === 'joined') { const [c, s] = await Promise.all([dots(w.colour), dots(w.solid)]); for (let k = 3; k < c.data.length; k += 4) c.data[k] = s.data[k - 3]; return [c.data, [c.data.buffer]] }
  if (w.kind === 'own') {
    const [c, l, s] = await Promise.all([dots(w.colour), dots(w.slope), dots(w.solid)]), size = c.w, half = s.w, top = w.row * half
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) c.data[(y * size + x) * 4 + 3] = s.data[((top + (y >> 1)) * half + (x >> 1)) * 4]
    return [{ colour: c.data, slope: l.data, size }, [c.data.buffer, l.data.buffer]]
  }
  if (w.kind === 'trees') {
    const [rgb, solid, bark, slope] = await Promise.all(['sprays', 'sprays-solid', 'bark', 'bark-slope'].map((x) => dots(`trees/${x}.avif`))), out = { sprays: stack(rgb, 512, w.sprays, solid), bark: stack(bark, 512, w.barks), slope: stack(slope, 512, w.barks) }
    leaves = { data: out.sprays.slice(), n: 512, small: new Map() }; return [out, [out.sprays.buffer, out.bark.buffer, out.slope.buffer]]
  }
  if (w.kind === 'ovals') { leaves = { data: w.data, n: w.n, small: new Map() }; return [null, []] }
  if (!leaves) throw new Error('no leaves to paint with')
  const p = portrait(leaves, w.look, grow(w.form, w.look).mid, FORMS[w.form]); return [p, [p.buffer]]
}
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = (e: MessageEvent<Wish & { id: number; base: string }>) => { const { id } = e.data, post = (m: unknown, give: ArrayBuffer[] = []) => (self as unknown as Worker).postMessage(m, give); base = e.data.base; answer(e.data).then(([a, give]) => post({ id, answer: a }, give), (x) => post({ id, error: String(x) })) }
