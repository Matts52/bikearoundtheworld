// Off the page's thread: opens the photographed surfaces and packs their colours eight to one, as the graphics card reads them (BC1).
// Slopes stay as they are: squeezed so hard, light on them breaks into squares.
export interface Ask { base: string; stack: string; layers: number; size: number; few: number; pack: boolean }
export interface Told { colour: Uint8Array<ArrayBuffer>[]; slope: Uint8Array<ArrayBuffer>; packed: boolean }

export interface Sheet { levels: { data: Uint8Array<ArrayBuffer>; width: number; height: number }[] }

async function dots(url: string) {
  const r = await fetch(url); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${url}`)
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, c.width, c.height).data
}
const near = (x: number, top: number) => Math.round((x * top) / 255)
/** Packs squares of 4 by 4 dots: two end colours, and for each dot which of four steps between them it is nearest to. */
export function pack(rgba: Uint8Array, w: number, h: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array((w * h) / 2), low = [0, 0, 0], high = [0, 0, 0]
  for (let y = 0, o = 0; y < h; y += 4) for (let x = 0; x < w; x += 4, o += 8) {
    for (let c = 0; c < 3; c++) { low[c] = 255; high[c] = 0 }
    let mr = 0, mg = 0, mb = 0
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const at = ((y + j) * w + x + i) * 4, r = rgba[at], g = rgba[at + 1], b = rgba[at + 2]; mr += r; mg += g; mb += b; if (r < low[0]) low[0] = r; if (r > high[0]) high[0] = r; if (g < low[1]) low[1] = g; if (g > high[1]) high[1] = g; if (b < low[2]) low[2] = b; if (b > high[2]) high[2] = b }
    mr /= 16; mg /= 16; mb /= 16
    // Colours that fall while green rises swap ends, or the line between the two would miss them.
    let rg = 0, bg = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const at = ((y + j) * w + x + i) * 4, g = rgba[at + 1] - mg; rg += (rgba[at] - mr) * g; bg += (rgba[at + 2] - mb) * g }
    for (let c = 0; c < 3; c++) { const inset = (high[c] - low[c]) / 16; low[c] += inset; high[c] -= inset }
    if (rg < 0) [low[0], high[0]] = [high[0], low[0]]; if (bg < 0) [low[2], high[2]] = [high[2], low[2]]
    let a = (near(high[0], 31) << 11) | (near(high[1], 63) << 5) | near(high[2], 31), b = (near(low[0], 31) << 11) | (near(low[1], 63) << 5) | near(low[2], 31)
    if (a < b) [a, b] = [b, a]
    out[o] = a & 255; out[o + 1] = a >> 8; out[o + 2] = b & 255; out[o + 3] = b >> 8
    if (a === b) continue
    const ar = ((a >> 11) * 255) / 31, ag = (((a >> 5) & 63) * 255) / 63, ab = ((a & 31) * 255) / 31, dr = ar - ((b >> 11) * 255) / 31, dg = ag - (((b >> 5) & 63) * 255) / 63, db = ab - ((b & 31) * 255) / 31, k = 3 / (dr * dr + dg * dg + db * db)
    for (let j = 0; j < 4; j++) { let row = 0; for (let i = 0; i < 4; i++) { const at = ((y + j) * w + x + i) * 4, t = Math.min(3, Math.max(0, Math.round(((ar - rgba[at]) * dr + (ag - rgba[at + 1]) * dg + (ab - rgba[at + 2]) * db) * k))); row |= (t === 0 ? 0 : t === 3 ? 1 : t + 1) << (i * 2) }; out[o + 4 + j] = row }
  }
  return out
}
/** One picture, packed, with its smaller copies. Its sides are first brought to whole 64s, so that five smaller copies come out in whole squares. */
async function sheet(image: ImageBitmap) {
  const w0 = image.width & ~63, h0 = image.height & ~63, c = new OffscreenCanvas(w0, h0), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(image, 0, 0, w0, h0); image.close()
  let w = w0, h = h0, d: Uint8Array = new Uint8Array(g.getImageData(0, 0, w, h).data.buffer); const levels: Sheet['levels'] = [{ data: pack(d, w, h), width: w, height: h }]
  // The card reads the smaller copies in whole fours too, so go on only while both sides halve into fours.
  while (w % 8 === 0 && h % 8 === 0 && w > 8 && h > 8) { d = halved(d, w, h); w /= 2; h /= 2; levels.push({ data: pack(d, w, h), width: w, height: h }) }
  return { levels }
}
/** Half as wide and half as high. */
function halved(d: Uint8Array, w: number, h: number) {
  const out = new Uint8Array(w * h)
  for (let y = 0, o = 0; y < h; y += 2) for (let x = 0; x < w; x += 2, o += 4) for (let c = 0; c < 3; c++) { const i = (y * w + x) * 4 + c; out[o + c] = (d[i] + d[i + 4] + d[i + w * 4] + d[i + w * 4 + 4] + 2) >> 2 }
  return out
}
async function open({ base, stack, layers, size, few, pack: small }: Ask): Promise<Told> {
  const one = size * size * 4, slope = new Uint8Array(one * layers), sizes = small ? Array.from({ length: Math.log2(size) - 1 }, (_, i) => size >> i) : [size], colour = sizes.map((s) => new Uint8Array(small ? (s * s * layers) / 2 : one * layers))
  for (let part = 0; part * few < layers; part++) {
    const [c, s, h] = await Promise.all(['', '-slope', '-high'].map((x) => dots(`${base}stock/surfaces/${stack}-${part}${x}.avif`)))
    for (let i = 0; i < s.length; i += 4) s[i + 3] = h[i]
    slope.set(s, part * few * one)
    if (!small) colour[0].set(c, part * few * one); else for (let k = part * few, at = 0; at < c.length; k++, at += one) { let d: Uint8Array = new Uint8Array(c.buffer, at, one); sizes.forEach((n, i) => { colour[i].set(pack(d, n, n), (k * n * n) / 2); if (i < sizes.length - 1) d = halved(d, n, n) }) }
  }
  return { colour, slope, packed: small }
}
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = (e: MessageEvent<Ask | ImageBitmap>) => { if (e.data instanceof ImageBitmap) { void sheet(e.data).then((s) => (self as unknown as Worker).postMessage(s, s.levels.map((l) => l.data.buffer))); return } open(e.data).then((t) => (self as unknown as Worker).postMessage(t, [t.slope.buffer, ...t.colour.map((c) => c.buffer)]), (x) => (self as unknown as Worker).postMessage({ error: String(x) })) }
