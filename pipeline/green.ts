// Where things grow, seen from orbit: for a city whose map has few of its trees. A dated Sentinel-2 picture says THAT something green covers a square of ten metres, and nothing more.
// So a tree planted here stands where the picture is green, and everything else of it is INVENTED: its exact place, its kind, its height and width, and that it is a tree and not a lawn.
import { gunzipSync, gzipSync } from 'node:zlib'
import { fromArrayBuffer } from 'geotiff'
import type { Vec } from '../src/geo/coords.ts'
import { dist, Grid } from '../src/geo/polyline.ts'
import { hash, rng } from '../src/geo/random.ts'
import type { LaneGraph } from '../src/world/graph.ts'
import type { ParkTree, TreeKind } from '../src/world/pack.ts'
import type { Standing } from '../src/world/standing.ts'

/** The picture, by its number in the Copernicus archive. The city from above (overview.ts) is made from the same one. */
export const BAKU_FROM_ORBIT = 'S2B_MSIL2A_20260723T072619_R049_T39TUE_20260723T094118'
export const dayOf = (item: string) => `${item.slice(11, 15)}-${item.slice(15, 17)}-${item.slice(17, 19)}`
export interface Box { west: number; south: number; east: number; north: number }
interface Head extends Box { nx: number; ny: number; item: string }
/** Red and near infrared over a box, about ten metres to a dot, as the picture has them. */
export function greenUrl(item: string, b: Box): { url: string; nx: number; ny: number } {
  const lat = ((b.south + b.north) / 2) * (Math.PI / 180), nx = Math.round(((b.east - b.west) * 111_320 * Math.cos(lat)) / 10), ny = Math.round(((b.north - b.south) * 111_320) / 10)
  return { nx, ny, url: `https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/${[b.west, b.south, b.east, b.north].map((v) => v.toFixed(6)).join(',')}/${nx}x${ny}.tif?collection=sentinel-2-l2a&item=${item}&assets=B04&assets=B08&asset_as_band=true&nodata=0&resampling=bilinear` }
}
/** Since 2022 the archive adds 1000 to every count, so that dark ground does not go below nought. Left in, everything looks less green than it is. */
const ADDED = 1000
/** How green a dot is, from -1 to 1: leaves throw back near infrared and swallow red. */
export const greenness = (red: number, infrared: number) => { const r = Math.max(1, red - ADDED), i = Math.max(1, infrared - ADDED); return (i - r) / (i + r) }
export async function readPicture(tif: Buffer, b: Box, item: string): Promise<Buffer> {
  const image = await (await fromArrayBuffer(tif.buffer.slice(tif.byteOffset, tif.byteOffset + tif.byteLength) as ArrayBuffer)).getImage(), [red, infrared] = (await image.readRasters()) as unknown as Uint16Array[]
  return packGreen({ ...b, nx: image.getWidth(), ny: image.getHeight(), item }, Float32Array.from(red, (r, k) => greenness(r, infrared[k])))
}
/** One line that says where it lies, then a byte a dot in rows from north to south, zipped. */
export const packGreen = (head: Head, share: ArrayLike<number>) => gzipSync(Buffer.concat([Buffer.from(`${JSON.stringify(head)}\n`), Buffer.from(Int8Array.from(share, (v) => Math.round(v * 100)).buffer)]))
/** How green a place is, between the four nearest dots; -1 outside the picture. */
export function openGreen(file: Buffer): Head & { at: (lon: number, lat: number) => number } {
  const all = gunzipSync(file), end = all.indexOf(10), head = JSON.parse(all.subarray(0, end).toString()) as Head, { nx, ny, west, south, east, north } = head, v = Int8Array.from(all.subarray(end + 1), (b) => (b << 24) >> 24)
  return { ...head, at: (lon, lat) => {
    const x = ((lon - west) / (east - west)) * nx - 0.5, y = ((north - lat) / (north - south)) * ny - 0.5; if (x < 0 || y < 0 || x > nx - 1 || y > ny - 1) return -1
    const i = Math.min(nx - 2, Math.floor(x)), j = Math.min(ny - 2, Math.floor(y)), f = x - i, g = y - j, k = j * nx + i
    return ((v[k] * (1 - f) + v[k + 1] * f) * (1 - g) + (v[k + nx] * (1 - f) + v[k + nx + 1] * f) * g) / 100
  } }
}

const cm = (v: number) => Math.round(v * 100) / 100, tenth = (v: number) => Math.round(v * 10) / 10
/** Below the first nothing is planted, above the second it is full. JUDGED BY EYE against the parks the map does have: lawns with trees lie between, the Upland Park above. */
const FROM = 0.3, FULL = 0.62
const share = (v: number) => Math.min(1, Math.max(0, (v - FROM) / (FULL - FROM)))
/** ASSUMED for the whole city, after dated photos on Wikimedia Commons (docs/research/07-baku-photos.md): dark pines and cypresses on the hill, broad leaves in the squares, palms only by the sea. Metres: height from and to, and the crown's radius as a share of it. */
const KINDS: Record<'inland' | 'shore', [TreeKind, number, number, number, number][]> = {
  inland: [['broadleaf', 0.44, 5, 10, 0.32], ['pine', 0.27, 6, 11, 0.27], ['cypress', 0.13, 6, 11, 0.13], ['bush', 0.16, 1.2, 2.4, 0.6]],
  shore: [['broadleaf', 0.4, 4.5, 8.5, 0.33], ['palm', 0.2, 5, 8.5, 0.24], ['pine', 0.18, 5, 9, 0.28], ['bush', 0.22, 1, 2, 0.65]],
}
const CELL = 6.4
/** Trees where the picture is green and the map leaves room: never on a street, a walk, a court, in a building or in the water. `standing` are the trees the map does have. */
export function plantGreen(green: (p: Vec) => number, [x0, y0, x1, y1]: [number, number, number, number], stand: Pick<Standing, 'open'>, standing: Vec[], shore: (p: Vec) => boolean): { trees: ParkTree[]; left: Record<string, number> } {
  const taken = new Grid<Vec>(8), trees: ParkTree[] = [], left = { 'green, but no room': 0 }; for (const p of standing) taken.add(p, ...p, ...p)
  for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++) for (let j = Math.floor(y0 / CELL); j * CELL < y1; j++) {
    const chance = rng(hash(`green${i},${j}`)), p: Vec = [cm((i + 0.1 + chance() * 0.8) * CELL), cm((j + 0.1 + chance() * 0.8) * CELL)]; if (p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1) continue
    if (chance() > share(green(p))) continue
    if (!stand.open(p, 1.1) || [...taken.around(p, 3.2)].some((q) => dist(p, q) < 3.2)) { left['green, but no room']++; continue }
    const list = KINDS[shore(p) ? 'shore' : 'inland']; let roll = chance(), k = list[0]; for (const one of list) { k = one; if ((roll -= one[1]) < 0) break }
    const high = k[2] + (k[3] - k[2]) * chance(); taken.add(p, ...p, ...p); trees.push([p[0], p[1], tenth(high), tenth(Math.max(0.7, high * k[4] * (0.85 + chance() * 0.3))), k[0]])
  }
  return { trees, left }
}
/** Trees at the kerb where the picture shows a street with green over it. The places are INVENTED: every `APART` metres, just inside the sidewalk. */
const APART = 9, KERB = 0.38
export function lineStreets(green: (p: Vec) => number, graph: LaneGraph): Vec[] {
  const out: Vec[] = []
  for (const e of graph.edges) {
    if (e.src.kind !== 'street' || e.inner || e.src.bridge || e.src.cls === 'service') continue
    for (const side of [1, -1]) {
      if ((side > 0 ? e.section.sidewalkL : e.section.sidewalkR) < 2) continue
      const off = side * ((side > 0 ? e.section.left : e.section.right) + 0.75)
      for (let s = e.trimA + 8; s < e.line.length - e.trimB - 8; s += APART) { const { p } = e.line.place(s, off); if (green(p) >= KERB) out.push([cm(p[0]), cm(p[1])]) }
    }
  }
  return out
}
