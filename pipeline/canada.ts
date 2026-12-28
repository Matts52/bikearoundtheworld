// Windows of height models: cut from a survey's file by pipeline/download.ts, read by each city's file. Made for Canada's surveys, and good for any other in longitude and latitude.
// A window is one line of JSON that says where it lies, then whole centimetres in rows from north to south, zipped. A gap is known by a mark of its own, `none`, named in that line.
import { gunzipSync, gzipSync } from 'node:zlib'
import type { GeoTIFF, GeoTIFFImage } from 'geotiff'
import { fromLambert, toLambert } from './lambert.ts'

/** Canada's own projection in metres, or plain longitude and latitude. */
export type Plane = 'lambert' | 'degrees'
/** Where a window lies: its west and north edge and the size of a cell, in the units of its plane. */
export interface Place { x: number; y: number; step: number; nx: number; ny: number; plane?: Plane }
/** No height in centimetres comes near this. */
const NONE = -(2 ** 31)
const same = (a: number, b: number): [number, number] => [a, b], PLANES = { lambert: { to: toLambert, from: fromLambert, margin: 40 }, degrees: { to: same, from: same, margin: 0.0005 } }

/** `mark` is what the source writes where it has no height, null if it has no such value. A height is never taken for a gap because it is low. */
export function packWindow(place: Place, metres: ArrayLike<number>, mark: number | null): { file: Buffer; gaps: number } {
  const gap = mark === null ? NaN : Math.fround(mark)
  const cm = Int32Array.from(metres, (v) => {
    if (Number.isNaN(v) || Math.fround(v) === gap) return NONE
    if (v < -500 || v > 9000) throw new Error(`${v} m is no height on land: is it this source's mark for a gap?`)
    return Math.round(v * 100)
  })
  return { file: gzipSync(Buffer.concat([Buffer.from(`${JSON.stringify({ ...place, none: NONE })}\n`), Buffer.from(cm.buffer)])), gaps: cm.filter((v) => v === NONE).length / cm.length }
}

/** The part of a height model that covers a box of longitude and latitude. `size` is how large a cell may be, `most` the share of cells without a height to put up with. */
export async function cutWindow(tiff: GeoTIFF, name: string, [w, s, e, n]: [number, number, number, number], size: number, { mark, plane, most = 0.02 }: { mark: number | null; plane: Plane; most?: number }, again = <T>(once: () => Promise<T>) => once()): Promise<Buffer> {
  const full = await tiff.getImage(0), [W, , E, N] = full.getBoundingBox(), own = full.getGDALNoData()
  // Our note of the source's mark is checked against the file. AW3D30 has one and its files do not say so.
  if (own !== null && !Object.is(own, mark)) throw new Error(`${name} marks a gap with ${own}, not with ${mark}`)
  let image: GeoTIFFImage = full
  for (let i = 1; i < await tiff.getImageCount(); i++) { const smaller = await tiff.getImage(i); if ((E - W) / smaller.getWidth() < size * 1.01) image = smaller }
  const { to, margin } = PLANES[plane], step = (E - W) / image.getWidth(), corners = [[w, s], [w, n], [e, s], [e, n]].map(([lon, lat]) => to(lon, lat)), xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1])
  // The edges of a box of longitude and latitude bulge a little in Canada's projection, hence the margin.
  const x0 = Math.floor((Math.min(...xs) - margin - W) / step), x1 = Math.ceil((Math.max(...xs) + margin - W) / step), y0 = Math.floor((N - Math.max(...ys) - margin) / step), y1 = Math.ceil((N - Math.min(...ys) + margin) / step)
  if (x0 < 0 || y0 < 0 || x1 > image.getWidth() || y1 > image.getHeight()) throw new Error(`this area reaches past ${name}`)
  // A strip at a time: the whole window at once opens more connections than the server accepts.
  const nx = x1 - x0, ny = y1 - y0, metres = new Float32Array(nx * ny)
  for (let y = 0; y < ny; y += 512) metres.set((await again(() => image.readRasters({ interleave: true, window: [x0, y0 + y, x1, Math.min(y1, y0 + y + 512)] }))) as unknown as Float32Array, y * nx)
  const { file, gaps } = packWindow({ x: W + x0 * step, y: N - y0 * step, step, nx, ny, ...(plane === 'lambert' ? {} : { plane }) }, metres, mark)
  if (gaps > most) throw new Error(`${(gaps * 100).toFixed(1)}% of the window of ${name} has no height`)
  return file
}

export interface Heights {
  nx: number; ny: number
  /** One cell in metres, NaN where the source has a gap. Rows run from north to south. */
  cell: (i: number, j: number) => number
  lonLat: (i: number, j: number) => [number, number]
  /** Between the four nearest cells. NaN beside a gap or outside. */
  at: (lon: number, lat: number) => number
}
export function openHeights(file: Buffer): Heights {
  const all = gunzipSync(file), end = all.indexOf(10), { x, y, step, nx, ny, plane = 'lambert', none } = JSON.parse(all.subarray(0, end).toString()) as Place & { none?: number }
  const body = all.buffer.slice(all.byteOffset + end + 1, all.byteOffset + all.byteLength) as ArrayBuffer
  // Windows cut before 2026-12-27 name no mark: unsigned numbers, where 0 is a gap.
  const cm = none === undefined ? new Uint16Array(body) : new Int32Array(body), gap = none ?? 0, { to, from } = PLANES[plane]
  return {
    nx, ny, cell: (i, j) => { const v = cm[j * nx + i]; return v === gap ? NaN : v / 100 }, lonLat: (i, j) => from(x + (i + 0.5) * step, y - (j + 0.5) * step),
    at: (lon, lat) => {
      const [px, py] = to(lon, lat), u = (px - x) / step - 0.5, v = (y - py) / step - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j
      if (!(i >= 0 && j >= 0 && i < nx - 1 && j < ny - 1)) return NaN
      const k = j * nx + i, a = cm[k], b = cm[k + 1], c = cm[k + nx], d = cm[k + nx + 1]
      return a !== gap && b !== gap && c !== gap && d !== gap ? ((a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv) / 100 : NaN
    },
  }
}
