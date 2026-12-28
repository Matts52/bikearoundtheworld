// Letters for shop signs and street signs: every letter of some twenty typefaces on one small picture that holds distances to the edge, not ink.
// So a sign is sharp from half a metre and costs two triangles a letter, and all signs of a city share one picture.
import { createRequire } from 'node:module'
import { readdirSync, readFileSync } from 'node:fs'
import sharp from 'sharp'
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'

const opentype = createRequire(import.meta.url)('opentype.js') as any
/** Dots from the foot of a line to the next, room round each letter over which the distance runs, and how much finer the ink is drawn first. */
const EM = 56, ROOM = 7, FINE = 4, WIDTH = 4096
/** Short names of the typefaces. The first two stand in for letters the others lack, the last for Chinese and Japanese. */
export const FACES = { street: 'barlowsemicondensed', plain: 'firasanscondensed', anton: 'anton', bebas: 'bebasneue', archivo: 'archivoblack', abril: 'abrilfatface', lobster: 'lobster', pacifico: 'pacifico', slab: 'alfaslabone', righteous: 'righteous', poppins: 'poppins', sacramento: 'sacramento', limelight: 'limelight', dmserif: 'dmserifdisplay', passion: 'passionone', yeseva: 'yesevaone', han: 'zcoolxiaowei' }
const BASIC = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '’‘“”–—•·°®éèêëÉÈÊíìîïóòôöÓÖúùûüÚÜñÑçÇáàâäãåÁÄÅøØæœâāōūşŞğĞıİəƏ¡¿¢ßýž'
const CYRILLIC = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюяёЁҮүӘәҖҗ₼ộạăÀÁÒởốờếềảẩ'
/** Signs without words, in our own drawing, on a square of 100. */
const ICONS: Record<string, string> = {
  arrow: 'M2 38H62V16L98 50L62 84V62H2Z',
  hand: 'M30 96V70L12 48Q8 42 14 39Q19 37 23 42L32 53V18Q32 12 37 12Q42 12 42 18V44H45V10Q45 4 50 4Q55 4 55 10V44H58V14Q58 8 63 8Q68 8 68 14V46H71V24Q71 18 76 18Q81 18 81 24V64Q81 78 72 86V96Z',
  walk: 'M50 4A9 9 0 1 1 49.9 4ZM42 26H56L64 42L78 48L75 56L58 50L54 44L52 60L66 72L74 94L64 97L56 78L42 66L36 82L20 96L13 89L27 76L34 58L36 42L30 47L26 62L17 60L22 41Z',
  bike: 'M24 48A20 20 0 1 0 24.1 48ZM24 55A13 13 0 1 1 23.9 55ZM76 48A20 20 0 1 0 76.1 48ZM76 55A13 13 0 1 1 75.9 55ZM22 66L36 36L32 31H25V26H42V31H39L42 36H62L59 26V21H72V27H66L79 66L73 69L67 52L53 70H45L28 45L27 69ZM42 42L50 62L62 42Z',
  disc: 'M50 2A48 48 0 1 1 49.9 2Z', cross: 'M36 4H64V36H96V64H64V96H36V64H4V36H36Z', square: 'M2 2H98V98H2Z',
}

/** Squared distance to the nearest dot that is set, by rows and then by columns (Felzenszwalb and Huttenlocher). */
function near(f: Float64Array, w: number, h: number) {
  const line = (n: number, get: (i: number) => number, set: (i: number, v: number) => void) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1), g = Float64Array.from({ length: n }, (_, i) => get(i)); let k = 0; z[0] = -Infinity; z[1] = Infinity
    for (let q = 1; q < n; q++) { let s; do s = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (s <= z[k] && --k >= 0); v[++k] = q; z[k] = s; z[k + 1] = Infinity }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + g[v[k]]) }
  }
  for (let y = 0; y < h; y++) line(w, (x) => f[y * w + x], (x, v) => { f[y * w + x] = v })
  for (let x = 0; x < w; x++) line(h, (y) => f[y * w + x], (y, v) => { f[y * w + x] = v })
  return f
}
interface Glyph { w: number; h: number; dots: Uint8Array; /** From the pen to the picture's lower left corner, and how far the pen moves on, in ems. */ x: number; y: number; on: number }
/** Draws a shape, given in ems with y down from the pen's line, as distances. */
async function draw(d: string, box: [number, number, number, number], on: number): Promise<Glyph | null> {
  const [x0, y0, x1, y1] = box; if (!(x1 > x0) || !(y1 > y0)) return null
  const w = Math.ceil((x1 - x0) * EM) + 2 * ROOM, h = Math.ceil((y1 - y0) * EM) + 2 * ROOM, W = w * FINE, H = h * FINE, k = EM * FINE
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path fill="#fff" transform="translate(${(ROOM / EM - x0) * k} ${(ROOM / EM - y0) * k}) scale(${k / 1000})" d="${d}"/></svg>`
  const ink = await sharp({ create: { width: W, height: H, channels: 3, background: '#000' } }).composite([{ input: Buffer.from(svg) }]).extractChannel(0).raw().toBuffer(), far = 1e12
  const outside = near(Float64Array.from(ink, (v) => (v > 127 ? 0 : far)), W, H), inner = near(Float64Array.from(ink, (v) => (v > 127 ? far : 0)), W, H), dots = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let t = 0; for (const [a, b] of [[1, 1], [2, 1], [1, 2], [2, 2]]) { const i = (y * FINE + b) * W + x * FINE + a; t += Math.sqrt(inner[i]) - Math.sqrt(outside[i]) }
    dots[y * w + x] = Math.max(0, Math.min(255, Math.round(127.5 + (t / 4 / FINE / ROOM) * 127.5)))
  }
  return { w, h, dots, x: x0 - ROOM / EM, y: -(y1 + ROOM / EM), on }
}
/** Chinese and Japanese letters in the names on our maps. */
function han(): string {
  const all = new Set<string>(), root = new URL('../../../data/packs/', import.meta.url)
  for (const city of readdirSync(root)) try { for (const p of JSON.parse(readFileSync(new URL(`${city}/streets.json`, root), 'utf8')).places) for (const c of p.name as string) if (c > '\u2e7f' && c < '\uff00') all.add(c) } catch { /* not a city */ }
  return [...all].sort().join('')
}
export async function build(_rows: Row[]) {
  const faces: Record<string, { up: number; glyphs: Record<string, number[]>; pairs: Record<string, number> }> = {}, list: { g: Glyph; to: number[] }[] = []
  for (const [face, row] of Object.entries(FACES)) {
    const b = raw(`font_${row}`, 'font.ttf'), font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), u = font.unitsPerEm, want = [...new Set(face === 'han' ? han() : BASIC + (face === 'plain' ? CYRILLIC : ''))], glyphs: Record<string, number[]> = {}, pairs: Record<string, number> = {}
    for (const c of want) {
      const g = font.charToGlyph(c); if (!g || g.index === 0) continue
      const p = g.getPath(0, 0, 1000), box = p.getBoundingBox(), made = c === ' ' ? null : await draw(p.toPathData(2), [box.x1 / 1000, box.y1 / 1000, box.x2 / 1000, box.y2 / 1000], g.advanceWidth / u)
      const to = [0, 0, 0, 0, 0, 0, +(g.advanceWidth / u).toFixed(4)]; glyphs[c] = to; if (made) list.push({ g: made, to })
    }
    const letters = want.filter((c) => /[A-Za-z'.,]/.test(c) && glyphs[c]).map((c) => [c, font.charToGlyph(c)] as const)
    if (face !== 'han') for (const [a, ga] of letters) for (const [c, gc] of letters) { const k = font.getKerningValue(ga, gc) / u; if (Math.abs(k) > 0.025) pairs[a + c] = +k.toFixed(3) }
    faces[face] = { up: font.charToGlyph('H').getPath(0, 0, 1000).getBoundingBox().y1 / -1000, glyphs, pairs }
  }
  const icons: Record<string, number[]> = {}
  for (const [name, d] of Object.entries(ICONS)) { const made = (await draw(d.replace(/-?\d*\.?\d+/g, (n) => String(+n * 10)), [0, 0, 1, 1], 1))!, to = [0, 0, 0, 0, 0, 0, 1]; icons[name] = to; list.push({ g: made, to }) }
  // Rows from the tallest down.
  list.sort((a, b) => b.g.h - a.g.h); let x = 0, y = 0, row = 0
  for (const { g, to } of list) { if (x + g.w > WIDTH) { x = 0; y += row; row = 0 } to.splice(0, 6, x, y, g.w, g.h, +g.x.toFixed(4), +g.y.toFixed(4)); x += g.w; row = Math.max(row, g.h) }
  const high = Math.ceil((y + row) / 256) * 256, page = Buffer.alloc(WIDTH * high)
  for (const { g, to } of list) for (let r = 0; r < g.h; r++) page.set(g.dots.subarray(r * g.w, (r + 1) * g.w), (to[1] + r) * WIDTH + to[0])
  console.log(`  ${list.length} letters on ${WIDTH} by ${high}`)
  let bytes = write('letters/letters.webp', await sharp(page, { raw: { width: WIDTH, height: high, channels: 1 } }).webp({ quality: 90 }).toBuffer())
  bytes += write('letters/letters.json', JSON.stringify({ em: EM, room: ROOM, width: WIDTH, height: high, faces, icons }))
  bytes += write('letters/OFL.txt', Object.values(FACES).map((f) => raw(`font_${f}`, 'OFL.txt').toString()).join('\n\n----------\n\n')); return bytes
}
