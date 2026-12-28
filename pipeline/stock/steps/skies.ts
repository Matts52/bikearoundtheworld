// Photographed skies that light the city. The makers' wide-range pictures are 20 MB each. The game gets, for each:
// `<id>.avif`, the half above the horizon to look at; `<id>-light.webp`, a small one without the sun, which lights the streets;
// and a row in skies.json that says where the sun stands in the picture and how strong it is, so that the lamp for the sun agrees with it.
import sharp from 'sharp'
import { FloatType } from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'

/** Degrees below the horizon that are kept, so that nothing is missing at the edge. The game reads the same number from skies.json. */
const UNDER = 4
/** Brightest dot of the light picture, where 1 is the mean of the sky: what is above this is the sun, and the lamp gives it. */
const CAP = 6
const W = 4096, LW = 512
/** Brightness from none to very bright squeezed into 0 to 1, with most of the steps in the dark. src/render/air.ts undoes it. */
const squeeze = (x: number) => Math.round(255 * (x / (1 + x)) ** (1 / 2.2))

export async function build(rows: Row[]) {
  let bytes = 0; const about: Record<string, unknown> = {}
  for (const r of rows) {
    const b = raw(r.id, 'sky-4k.hdr'), pic = new HDRLoader().setDataType(FloatType).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer) as unknown as { data: Float32Array; width: number; height: number }
    const { width: w, height: h, data } = pic, rows2 = Math.round(h * (0.5 + UNDER / 180)), area = (y: number) => ((2 * Math.PI) / w) * (Math.PI / h) * Math.cos((0.5 - (y + 0.5) / h) * Math.PI), light = (i: number) => data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722
    // What falls on level ground from the sky without its few brightest dots, over pi: the brightness of an even sky that gives as much light.
    let mean = 0; for (let y = 0; y < h / 2; y++) { const k = (area(y) * Math.sin((0.5 - (y + 0.5) / h) * Math.PI)) / Math.PI; for (let x = 0; x < w; x++) mean += Math.min(light((y * w + x) * 4), 40) * k }
    // The brightest place, by the light of its dots, is where the sun or the moon is.
    let top = 0; for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) top = Math.max(top, light((y * w + x) * 4))
    const sum = [0, 0, 0], sun = [0, 0, 0]
    for (let y = 0; y < h / 2; y++) { const el = (0.5 - (y + 0.5) / h) * Math.PI, k = area(y); for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, l = light(i) / mean
      if (l > CAP) for (let c = 0; c < 3; c++) sum[c] += (data[i + c] / mean) * (1 - CAP / l) * k
      if (light(i) > top * 0.7) { const a = ((x + 0.5) / w) * 2 * Math.PI, p = light(i) * k; sun[0] += Math.cos(a) * Math.cos(el) * p; sun[1] += Math.sin(a) * Math.cos(el) * p; sun[2] += Math.sin(el) * p }
    } }
    const turn = Math.atan2(sun[1], sun[0]) / (2 * Math.PI), up = Math.atan2(sun[2], Math.hypot(sun[0], sun[1])) * 180 / Math.PI
    const out = Buffer.alloc(w * rows2 * 3); for (let i = 0, o = 0; o < out.length; i += 4, o += 3) for (let c = 0; c < 3; c++) out[o + c] = squeeze(data[i + c] / mean)
    bytes += write(`skies/${r.id}.avif`, await sharp(out, { raw: { width: w, height: rows2, channels: 3 } }).resize(W).avif({ quality: 82, chromaSubsampling: '4:4:4', effort: 4 }).toBuffer())
    // The small one is averaged in true brightness, sun left out.
    const n = w / LW, lh = Math.floor(rows2 / n), small = Buffer.alloc(LW * lh * 3)
    for (let y = 0; y < lh; y++) for (let x = 0; x < LW; x++) { const t = [0, 0, 0]; for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const i = ((y * n + j) * w + x * n + k) * 4, s = Math.min(1, (CAP * mean) / Math.max(1e-9, light(i))); for (let c = 0; c < 3; c++) t[c] += data[i + c] * s }; for (let c = 0; c < 3; c++) small[(y * LW + x) * 3 + c] = squeeze(t[c] / (n * n * mean)) }
    bytes += write(`skies/${r.id}-light.webp`, await sharp(small, { raw: { width: LW, height: lh, channels: 3 } }).webp({ lossless: true }).toBuffer())
    about[r.id] = { /** Share of the way round the picture. */ turn: +((turn + 1) % 1).toFixed(4), /** Degrees above the horizon. */ up: +up.toFixed(2), /** What the sun adds, where an even sky as bright as this one gives pi. */ sun: sum.map((x) => +x.toFixed(4)) }
    console.log(r.id, 'mean', mean.toFixed(4), 'top', (top / mean).toFixed(0), JSON.stringify(about[r.id]))
  }
  return bytes + write('skies/skies.json', JSON.stringify({ under: UNDER, skies: about }))
}
