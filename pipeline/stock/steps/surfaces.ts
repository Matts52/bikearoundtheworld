// Photographed surfaces: evened out so that they repeat without showing it, and joined into two stacks, one for the ground and one for walls.
import sharp from 'sharp'
import type { Row } from '../ledger.ts'
import { raw, unzip, write } from '../tools.ts'

const SIZE = 1024
/** What each surface is, and how many metres one picture of it covers. The order is the order of the layers. */
export const GROUND: [name: string, row: string, metres: number][] = [['asphalt', 'Asphalt015', 3], ['asphaltOld', 'asphalt_04', 3], ['asphaltCracked', 'Asphalt022', 3], ['walk', 'concrete_floor_worn_001', 3], ['concrete', 'Concrete034', 2.5], ['grass', 'Grass004', 2.2], ['soil', 'Ground037', 2.2], ['gravel', 'Gravel022', 1.8], ['leaves', 'ScatteredLeaves001', 1.6], ['cobbles', 'cobblestone_floor_08', 2.5], ['pavers', 'PavingStones115A', 2], ['hexPavers', 'hexagonal_concrete_paving', 2.4]]
export const WALLS: [name: string, row: string, metres: number][] = [['brickRed', 'Bricks051', 1.6], ['brickOld', 'red_brick_03', 2], ['brickDark', 'Bricks059', 1.6], ['brickTan', 'brick_wall_006', 2], ['brickPainted', 'PaintedBricks004', 2], ['stone', 'sandstone_blocks_08', 2.4], ['brownstone', 'scuffed_cement', 2.4], ['plaster', 'PaintedPlaster017', 2.5], ['stucco', 'grey_plaster_03', 2.5], ['concrete', 'concrete_wall_008', 3], ['siding', 'WoodSiding008', 2.4], ['wood', 'PaintedWood009A', 1.5], ['shingles', 'RoofingTiles001', 2], ['metal', 'PaintedMetal006', 1.5], ['marble', 'Marble016', 2]]

async function planes(id: string) {
  const poly = !/^[A-Z]/.test(id), find = (m: Map<string, Buffer>, end: string) => [...m].find(([k]) => k.endsWith(end))?.[1]
  const zip = poly ? null : unzip(raw(id, 'maps.zip')), read = (b: Buffer | undefined, grey: boolean) => b ? (grey ? sharp(b).greyscale() : sharp(b).removeAlpha().toColourspace('srgb')).resize(SIZE, SIZE, { fit: 'fill' }).raw().toBuffer() : null
  const arm = poly ? await read(raw(id, 'arm.jpg'), false) : null
  const colour = (await read(poly ? raw(id, 'colour.jpg') : find(zip!, '_Color.jpg'), false))!, slope = (await read(poly ? raw(id, 'normal.jpg') : find(zip!, '_NormalGL.jpg'), false))!
  const rough = arm ? null : await read(find(zip!, '_Roughness.jpg'), true), high = poly ? await read(raw(id, 'height.jpg'), true) : await read(find(zip!, '_Displacement.jpg'), true)
  return { colour, slope, rough: (i: number) => (arm ? arm[i * 3 + 1] : rough ? rough[i] : 200), high: (i: number) => (high ? high[i] : 128) }
}
/** Takes out broad light and dark, which the eye would find again in every repeat. */
async function even(rgb: Buffer) {
  const small = 64, few = await sharp(rgb, { raw: { width: SIZE, height: SIZE, channels: 3 } }).resize(small, small).raw().toBuffer(), three = Buffer.alloc(small * small * 27)
  for (let y = 0; y < small * 3; y++) for (let x = 0; x < small * 3; x++) few.copy(three, (y * small * 3 + x) * 3, ((y % small) * small + (x % small)) * 3, ((y % small) * small + (x % small)) * 3 + 3)
  const wide = await sharp(three, { raw: { width: small * 3, height: small * 3, channels: 3 } }).blur(9).extract({ left: small, top: small, width: small, height: small }).raw().toBuffer(), broad = await sharp(wide, { raw: { width: small, height: small, channels: 3 } }).resize(SIZE, SIZE).raw().toBuffer()
  const mean = [0, 0, 0]; for (let i = 0; i < few.length; i++) mean[i % 3] += few[i] / (small * small)
  const out = Buffer.alloc(rgb.length); for (let i = 0; i < rgb.length; i++) out[i] = Math.min(255, Math.max(0, rgb[i] + (mean[i % 3] - broad[i]) * 0.85))
  return { out, mean: mean.map((x) => Math.round(x)) }
}
export async function build(_rows: Row[]) {
  let bytes = 0; const about: Record<string, unknown> = { size: SIZE }
  for (const [stack, list] of [['ground', GROUND], ['walls', WALLS]] as const) {
    const colours = Buffer.alloc(SIZE * SIZE * 3 * list.length), others = Buffer.alloc(SIZE * SIZE * 4 * list.length), rows: unknown[] = []
    await Promise.all(list.map(async ([name, id, metres], k) => {
      const p = await planes(id), { out, mean } = await even(p.colour); out.copy(colours, k * SIZE * SIZE * 3)
      for (let i = 0, o = k * SIZE * SIZE * 4; i < SIZE * SIZE; i++, o += 4) { others[o] = p.slope[i * 3]; others[o + 1] = p.slope[i * 3 + 1]; others[o + 2] = p.rough(i); others[o + 3] = p.high(i) }
      rows[k] = { name, metres, mean }
    }))
    // One tall picture for each stack: layers below one another. Slopes keep all their colour detail.
    const tall = { width: SIZE, height: SIZE * list.length }, few = 8
    for (let from = 0, part = 0; from < list.length; from += few, part++) {
      const n = Math.min(few, list.length - from), box = { left: 0, top: from * SIZE, width: SIZE, height: n * SIZE }
      bytes += write(`surfaces/${stack}-${part}.avif`, await sharp(colours, { raw: { ...tall, channels: 3 } }).extract(box).avif({ quality: 62, chromaSubsampling: '4:4:4', effort: 2 }).toBuffer())
      const rest = sharp(others, { raw: { ...tall, channels: 4 } }).extract(box), rgb = await rest.clone().removeAlpha().raw().toBuffer(), a = await rest.clone().extractChannel(3).raw().toBuffer()
      bytes += write(`surfaces/${stack}-${part}-slope.avif`, await sharp(rgb, { raw: { width: SIZE, height: n * SIZE, channels: 3 } }).avif({ quality: 60, chromaSubsampling: '4:4:4', effort: 2 }).toBuffer())
      bytes += write(`surfaces/${stack}-${part}-high.avif`, await sharp(a, { raw: { width: SIZE, height: n * SIZE, channels: 1 } }).avif({ quality: 50, effort: 2 }).toBuffer())
    }
    about[stack] = rows
  }
  bytes += write('surfaces/surfaces.json', JSON.stringify(about)); return bytes
}
