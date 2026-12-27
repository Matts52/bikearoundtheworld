// Baku's ground. No laser survey exists, so hills are ESTIMATED from heights measured from orbit: docs/frq/frq-11-hills-from-rough-heights.md.
// Everything the rest of the build knows about the ground comes from `fitGround`. A better fit replaces what is inside it, and the source named beside it.
import type { Vec } from '../src/geo/coords.ts'
import { clamp } from '../src/geo/polyline.ts'
import type { PackInfo } from '../src/world/pack.ts'
import { openHeights } from './canada.ts'
import type { Height, Records, Report } from './frame.ts'

/** Where the heights come from. `half`: this file's heights belong to points, not to cells, so they lie half a cell further west and north than a cell's middle would. */
export const HEIGHTS = {
  file: 'nasadem.gz', url: 'https://opentopography.s3.sdsc.edu/raster/NASADEM/NASADEM_be/NASADEM_HGT_n40e049.tif', mark: -32768, half: true,
  name: 'NASA, NASADEM', date: '2000-02', licence: 'No restrictions (NASA data use guidance)', page: 'https://doi.org/10.5067/MEASURES/NASADEM/NASADEM_HGT.001',
  credit: 'Ground heights are estimates, fitted by this project to heights measured by radar in February 2000: NASA JPL. (2020). NASADEM Merged DEM Global 1 arc second V001 [Data set]. NASA Land Processes Distributed Active Archive Center. https://doi.org/10.5067/MEASURES/NASADEM/NASADEM_HGT.001',
}
export interface Place { toLonLat: (x: number, y: number) => [number, number]; isSea: (x: number, y: number) => boolean; bounds: [number, number, number, number]; buildings: { ring: Vec[]; h: number }[] }
export interface Fitted extends Pick<Records, 'road' | 'grades'> { surface: Height; far: Height; sea: NonNullable<PackInfo['sea']>; report: Report }

/** CRUDE, until the ground spike of FRQ-11 has a method: the lower readings around each place, because roofs only ever add height, then smoothed. */
export function fitGround(file: Buffer, { toLonLat, isSea, bounds: [w, s, e, n] }: Place): Fitted {
  const seen = openHeights(file), step = seen.lonLat(1, 0)[0] - seen.lonLat(0, 0)[0], shift = HEIGHTS.half ? step / 2 : 0
  const raw = (x: number, y: number) => { const [lon, lat] = toLonLat(x, y), z = seen.at(lon + shift, lat - shift); if (!Number.isFinite(z)) throw new Error('the heights have a gap'); return z }
  // The sea stands as high as this same source saw it, so that shore and water agree.
  const wet: number[] = []
  for (let x = w - 4000; x < e + 4000; x += 200) for (let y = s - 4000; y < n + 4000; y += 200) if (isSea(x, y) && isSea(x + 300, y) && isSea(x - 300, y) && isSea(x, y + 300) && isSea(x, y - 300)) wet.push(raw(x, y))
  const level = Math.round(wet.sort((a, b) => a - b)[wet.length >> 1] * 10) / 10, DRY = 0.5
  const STEP = 15, PAD = 300, NEAR = 45, LOW = 0.25, nx = Math.ceil((e - w + 2 * PAD) / STEP) + 1, ny = Math.ceil((n - s + 2 * PAD) / STEP) + 1
  let z = new Float64Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = w - PAD + i * STEP, y = s - PAD + j * STEP, around: number[] = []
    for (let v = -NEAR; v <= NEAR; v += STEP) for (let u = -NEAR; u <= NEAR; u += STEP) if (u * u + v * v <= NEAR * NEAR) around.push(raw(x + u, y + v))
    z[j * nx + i] = Math.max(level, around.sort((a, b) => a - b)[Math.floor(around.length * LOW)])
  }
  const REACH = 9, kernel = Array.from({ length: 2 * REACH + 1 }, (_, k) => Math.exp(-((k - REACH) ** 2) / 18)), all = kernel.reduce((a, b) => a + b)
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const out = new Float64Array(z.length)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let sum = 0; for (let k = -REACH; k <= REACH; k++) sum += kernel[k + REACH] * z[clamp(j + dy * k, 0, ny - 1) * nx + clamp(i + dx * k, 0, nx - 1)]; out[j * nx + i] = sum / all }
    z = out
  }
  const surface: Height = (x, y) => {
    if (isSea(x, y)) return level
    const u = clamp((x - w + PAD) / STEP, 0, nx - 1.001), v = clamp((y - s + PAD) / STEP, 0, ny - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * nx + i
    return Math.max(level + DRY, (z[k] * (1 - fu) + z[k + 1] * fu) * (1 - fv) + (z[k + nx] * (1 - fu) + z[k + nx + 1] * fu) * fv)
  }
  return {
    surface, far: (x, y) => (isSea(x, y) ? level : Math.max(level + DRY, raw(x, y))),
    sea: { level, source: HEIGHTS.name, date: HEIGHTS.date },
    grades: (graph) => Object.fromEntries(graph.edges.filter((g) => g.src.kind !== 'freeway').map((g) => [g.id, 0.06])),
    report: { 'ground, how': 'CRUDE: low readings of NASADEM, smoothed. Every grade has the same wide band of 6 points, not worked out. To be replaced by the fit of FRQ-11', 'sea level, metres': level },
  }
}
