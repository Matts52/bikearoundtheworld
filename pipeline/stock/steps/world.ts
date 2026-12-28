// The world map a city is chosen from: the earth by day, its lights by night, its clouds, and three closer pictures of each city to fly down through.
// Every box is centred on its city and as wide in kilometres as it is high. src/ui/world/places.ts knows their sizes.
import sharp from 'sharp'
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'

const clamp = (v: number) => Math.max(0, Math.min(255, v))
/** Applies `f` to every dot. */
async function dots(id: string, name: string, w: number, h: number, f: (rgb: [number, number, number]) => [number, number, number]) {
  const { data, info } = await sharp(raw(id, name)).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 3) data.set(f([data[i], data[i + 1], data[i + 2]]).map(clamp), i)
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } })
}
/** The sea in the Blue Marble is a drawing of its floor in strong blue: quieter and more even, as water looks from above. The land is dark: lifted. */
const earth = ([r, g, b]: [number, number, number]): [number, number, number] => {
  const sea = Math.max(0, Math.min(1, (b - Math.max(r, g) - 8) / 28)), lift = (v: number) => 255 * (v / 255) ** 0.8
  return [[r, 10 + b * 0.1], [g, 30 + b * 0.27], [b, 50 + b * 0.36]].map(([land, water], i) => lift(land) * (1 - sea) * [1, 0.98, 0.94][i] + water * sea) as [number, number, number]
}
/** Landsat's colours as served are flat, its water green: a little more contrast, and blue put back where it is dark. */
const orbit = ([r, g, b]: [number, number, number]): [number, number, number] => {
  const water = Math.max(0, Math.min(1, (Math.max(g, b) - r - 6) / 22)), deep = (r + g + b) / 3
  if (r + g + b < 5) return [0, 0, 0] // no picture there: the map looks through
  return [[r * 1.12 - 6, 10 + deep * 0.3], [g * 1.08 - 6, 30 + deep * 0.62], [b * 1.08 - 2, 44 + deep * 0.85]].map(([land, sea]) => land * (1 - water) + sea * water) as [number, number, number]
}
export async function build(rows: Row[]) {
  let bytes = 0; const put = async (name: string, s: ReturnType<typeof sharp>, quality: number) => { bytes += write(`world/${name}.webp`, await s.webp({ quality, effort: 6, smartSubsample: true }).toBuffer()) }
  const files = (id: string) => Object.keys(rows.find((r) => r.id === id)!.files)
  await put('earth', await dots('nasa-blue-marble', 'world.jpg', 2048, 1024, earth), 72)
  await put('earth-sharp', await dots('nasa-blue-marble', 'world.jpg', 4096, 2048, earth), 74)
  for (const f of files('nasa-blue-marble')) if (f !== 'world.jpg') await put(f.replace('.jpg', ''), await dots('nasa-blue-marble', f, 1024, 1024, earth), 76)
  for (const f of files('nasa-hls-landsat')) await put(f.replace('.jpg', '-close'), await dots('nasa-hls-landsat', f, 1536, 1536, orbit), 74)
  // Lights and clouds are two pictures: in one, the edges of clouds leaked into the lights when it was made small.
  const W = 2048, H = 1024, grey = (id: string, f: string) => sharp(raw(id, f)).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer(), [night, a, b, ground] = await Promise.all([grey('nasa-black-marble', 'lights.jpg'), grey('nasa-viirs-clouds', 'snpp.jpg'), grey('nasa-viirs-clouds', 'noaa20.jpg'), grey('nasa-blue-marble', 'world.jpg')])
  const lights = Buffer.alloc(W * H), clouds = Buffer.alloc(W * H), least = (d: Buffer, i: number) => Math.min(d[i], d[i + 1], d[i + 2])
  for (let k = 0; k < W * H; k++) {
    const i = k * 3; lights[k] = clamp((night[i] - 42) * 1.5)
    // A cloud is white: bright in its darkest colour, and brighter than the ground there ever is.
    clouds[k] = 255 * Math.max(0, Math.min(1, (Math.min(least(a, i), least(b, i)) - Math.max(62, least(ground, i) * 0.8 + 50)) / 170)) ** 0.85
  }
  for (const [name, d] of [['lights', lights], ['clouds', clouds]] as const) await put(name, sharp(d, { raw: { width: W, height: H, channels: 1 } }).blur(0.5), 30)
  return bytes
}
