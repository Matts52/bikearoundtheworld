// How high the trees reach: the top of whatever the laser survey met in each square metre of a park. USGS 3D Elevation Program, San Francisco 2023, public domain.
// Another city can name its own survey: New York reads its bridges this way.
// The survey is a tree of files, coarse to fine. We read down to about 1 m between points and keep only heights, so the pinned file is small.
import { gunzipSync, gzipSync } from 'node:zlib'
import { type Origin, projection } from '../src/geo/coords.ts'
import { ORIGIN } from './pilot-area.ts'

export const SURVEY = 'https://usgs-lidar-public.s3.amazonaws.com/CA_SanFrancisco_1_B23'
/** How deep to read: 7 for about 1 m between points, for trees; 6 for about 1.4 m, which is enough for roofs. */
export const TREES = 7, ROOFS = 6
const EARTH = 20037508.342789244, NONE = -32768
export type Box = [number, number, number, number]
export interface Area { south: number; west: number; north: number; east: number }
/** `z` holds centimetres above sea level, rows from south to north. */
export interface Canopy { x: number; y: number; nx: number; ny: number; z: Int16Array; observed: [string, string] }

/** Boxes are longitude and latitude: west, south, east, north. */
export async function surveyCanopy(area: Area, boxes: Box[], get: (url: string) => Promise<Buffer>, { survey, origin, depth }: { survey: string; origin: Origin; depth: number } = { survey: SURVEY, origin: ORIGIN, depth: TREES }): Promise<Buffer> {
  const { createLazPerf } = await import('laz-perf'), laz = await createLazPerf()
  const { toLocal } = projection(origin)
  const east = (lon: number) => (lon * EARTH) / 180, north = (lat: number) => (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / Math.PI) * EARTH
  const flat = boxes.map(([w, s, e, n]) => [east(w), north(s), east(e), north(n)]), local = boxes.map(([w, s, e, n]) => [...toLocal(w, s), ...toLocal(e, n)])
  const info = JSON.parse((await get(`${survey}/ept.json`)).toString()), [X, Y] = info.bounds, size = info.bounds[3] - X
  const touches = (key: string) => { const [d, i, j] = key.split('-').map(Number), s = size / 2 ** d, x = X + i * s, y = Y + j * s; return d <= depth && flat.some((b) => x < b[2] && x + s > b[0] && y < b[3] && y + s > b[1]) }
  const files: string[] = []
  const walk = async (key: string): Promise<void> => {
    const more: string[] = []
    for (const [k, n] of Object.entries<number>(JSON.parse((await get(`${survey}/ept-hierarchy/${key}.json`)).toString()))) if (touches(k)) { if (n === -1) more.push(k); else if (n > 0) files.push(k) }
    await Promise.all(more.map(walk))
  }
  await walk('0-0-0-0'); files.sort()
  const [w, s] = toLocal(area.west, area.south), [e, n] = toLocal(area.east, area.north), x0 = Math.floor(w - 200), y0 = Math.floor(s - 200), nx = Math.ceil(e + 200) - x0, ny = Math.ceil(n + 200) - y0
  const z = new Int16Array(nx * ny).fill(NONE), wanted = new Uint8Array(nx * ny)
  for (const [a, b, c, d] of local) for (let j = Math.max(0, Math.floor(b - y0)); j < Math.min(ny, d - y0); j++) for (let i = Math.max(0, Math.floor(a - x0)); i < Math.min(nx, c - x0); i++) wanted[j * nx + i] = 1
  let first = Infinity, last = 0
  const read = (file: Buffer) => {
    const stride = file.readUInt16LE(105), scale = [131, 139, 147].map((o) => file.readDoubleLE(o)), from = [155, 163, 171].map((o) => file.readDoubleLE(o)), modern = (file[104] & 63) >= 6
    const at = laz._malloc(file.length), one = laz._malloc(stride), zip = new laz.LASZip()
    laz.HEAPU8.set(file, at); zip.open(at, file.length)
    let view = new DataView(laz.HEAPU8.buffer, one, stride)
    for (let k = zip.getCount(); k > 0; k--) {
      zip.getPoint(one)
      if (view.buffer !== laz.HEAPU8.buffer) view = new DataView(laz.HEAPU8.buffer, one, stride) // the decoder's memory grew and moved
      const kind = modern ? view.getUint8(16) : view.getUint8(15) & 31
      if (kind === 7 || kind === 18) continue // noise, by the survey's own mark
      const [x, y] = toLocal(((view.getInt32(0, true) * scale[0] + from[0]) / EARTH) * 180, (Math.atan(Math.exp(((view.getInt32(4, true) * scale[1] + from[1]) / EARTH) * Math.PI)) * 360) / Math.PI - 90)
      const i = Math.floor(x) - x0, j = Math.floor(y) - y0, c = j * nx + i
      if (i < 0 || j < 0 || i >= nx || j >= ny || !wanted[c]) continue
      z[c] = Math.max(z[c], Math.round((view.getInt32(8, true) * scale[2] + from[2]) * 100))
      const t = view.getFloat64(modern ? 22 : 20, true); if (t < first) first = t; if (t > last) last = t
    }
    zip.delete(); laz._free(at); laz._free(one)
  }
  // A batch is fetched first and decoded after: decoding in between holds up the other downloads until they fail. Batches keep memory small.
  const BATCH = 240
  console.log(`     ${files.length} survey files to fetch, about ${Math.round(files.length * 0.4)} MB`)
  for (let from = 0; from < files.length; from += BATCH) {
    const batch = files.slice(from, from + BATCH), bodies: Buffer[] = []
    let next = 0
    await Promise.all(Array.from({ length: 12 }, async () => { while (next < batch.length) { const i = next++; bodies[i] = await get(`${survey}/ept-data/${batch[i]}.laz`) } }))
    for (const body of bodies) read(body)
    console.log(`     ${Math.min(files.length, from + BATCH)} of ${files.length}`)
  }
  if (!last) throw new Error('the survey has no points here')
  const day = (t: number) => new Date((t + 1e9 + 315964800 - 18) * 1000).toISOString().slice(0, 10) // GPS time, less a thousand million seconds
  return gzipSync(Buffer.concat([Buffer.from(`${JSON.stringify({ x: x0, y: y0, nx, ny, observed: [day(first), day(last)] })}\n`), Buffer.from(z.buffer)]))
}
export function readCanopy(file: Buffer): Canopy {
  const b = gunzipSync(file), end = b.indexOf(10), body = b.subarray(end + 1)
  return { ...JSON.parse(b.subarray(0, end).toString()), z: new Int16Array(body.buffer.slice(body.byteOffset, body.byteOffset + body.length)) }
}
/** The outlines worth surveying: green places in the map download, a few metres wider than they are. */
export function parkBoxes(records: { type: string; tags?: Record<string, string>; geometry?: ({ lat: number; lon: number } | null)[]; members?: { geometry?: ({ lat: number; lon: number } | null)[] }[] }[], pad = 0.00008): Box[] {
  const out: Box[] = []
  for (const o of records) {
    const t = o.tags ?? {}
    if (!/^(park|garden|dog_park)$/.test(t.leisure ?? '') && !/^(wood|scrub)$/.test(t.natural ?? '') && t.landuse !== 'cemetery') continue
    const pts = [...(o.geometry ?? []), ...(o.members ?? []).flatMap((m) => m.geometry ?? [])].filter((p) => p !== null)
    if (pts.length < 3) continue
    const lon = pts.map((p) => p.lon), lat = pts.map((p) => p.lat)
    out.push([Math.min(...lon) - pad, Math.min(...lat) - pad, Math.max(...lon) + pad, Math.max(...lat) + pad])
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1])
}
