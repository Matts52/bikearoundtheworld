// Reads a picture of heights from the USGS image service.
import { fromArrayBuffer } from 'geotiff'
import type { Height } from './frame.ts'

/** Height by longitude and latitude. */
export async function openPicture(b: Buffer): Promise<Height> {
  const image = await (await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)).getImage()
  const [W, S, E, N] = image.getBoundingBox(), pw = image.getWidth(), ph = image.getHeight()
  const px = (await image.readRasters({ interleave: true })) as unknown as Float32Array
  return (lon: number, lat: number) => {
    const u = Math.min(pw - 1.001, Math.max(0, ((lon - W) / (E - W)) * pw - 0.5)), v = Math.min(ph - 1.001, Math.max(0, ((N - lat) / (N - S)) * ph - 0.5))
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * pw + i
    const at = (q: number) => (px[q] > -100 && px[q] < 5000 ? px[q] : 0) // No-data over the bay is sea level.
    return (at(k) * (1 - fu) + at(k + 1) * fu) * (1 - fv) + (at(k + pw) * (1 - fu) + at(k + pw + 1) * fu) * fv
  }
}
