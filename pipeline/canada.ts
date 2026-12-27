// Reads the height windows that pipeline/download.ts cuts from Canada's height models.
import { gunzipSync } from 'node:zlib'
import { fromLambert, toLambert } from './lambert.ts'

export interface Heights {
  nx: number; ny: number
  /** One cell in metres, 0 where the survey has a gap. Rows run from north to south. */
  cell: (i: number, j: number) => number
  lonLat: (i: number, j: number) => [number, number]
  /** Between the four nearest cells. NaN in a gap or outside. */
  at: (lon: number, lat: number) => number
}
export function openHeights(file: Buffer): Heights {
  const all = gunzipSync(file), end = all.indexOf(10), { x, y, step, nx, ny } = JSON.parse(all.subarray(0, end).toString()) as { x: number; y: number; step: number; nx: number; ny: number }
  const cm = new Uint16Array(all.buffer.slice(all.byteOffset + end + 1, all.byteOffset + all.byteLength) as ArrayBuffer)
  return {
    nx, ny, cell: (i, j) => cm[j * nx + i] / 100, lonLat: (i, j) => fromLambert(x + (i + 0.5) * step, y - (j + 0.5) * step),
    at: (lon, lat) => {
      const [px, py] = toLambert(lon, lat), u = (px - x) / step - 0.5, v = (y - py) / step - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j
      if (!(i >= 0 && j >= 0 && i < nx - 1 && j < ny - 1)) return NaN
      const k = j * nx + i, a = cm[k], b = cm[k + 1], c = cm[k + nx], d = cm[k + nx + 1]
      return a && b && c && d ? ((a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv) / 100 : NaN
    },
  }
}
