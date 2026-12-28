// The city from above: every building of the pack and, where a city lists them, those around it, in one small file, with a picture of the ground from the air.
// Usage: npm run data:overview [-- --city new-york]. Reads the built pack, so run it after data:build. Pictures are fetched once and kept in data/raw/overview.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fromArrayBuffer } from 'geotiff'
import sharp from 'sharp'
import { projection, type Vec } from '../src/geo/coords.ts'
import { area, simplify } from '../src/geo/polyline.ts'
import { shoreOf } from '../src/world/ground.ts'
import type { PackInfo, PackStreets, PackTile } from '../src/world/pack.ts'
import { type Box, type Overview, packOverview, type Tower, WALLS } from '../src/world/overview.ts'
import { openCity } from '../src/world/city.ts'
import { roofOf } from '../src/world/fronts.ts'
import { gunzipSync } from 'node:zlib'
import { AREAS, chosen } from './pilot-area.ts'

type Source = Overview['sources'][string]
/** Pictures by city. United States: aerial photographs of the farm service, public domain. Elsewhere: the Sentinel-2 satellites, ten metres to a dot. */
const NAIP: Source = { name: 'USDA National Agriculture Imagery Program, from the USGS National Map', licence: 'Public domain', taken: '', url: 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer' }
const SENTINEL = (item: string): Source => ({ name: `Copernicus Sentinel-2, picture of ${item.slice(11, 15)}-${item.slice(15, 17)}-${item.slice(17, 19)}`, licence: 'Copernicus Sentinel data, free, full and open', taken: '', url: `https://planetarycomputer.microsoft.com/api/stac/v1/collections/sentinel-2-l2a/items/${item}`, notice: 'Contains modified Copernicus Sentinel data' })
const SKY: Record<string, { item?: string; /** Beyond the riding area, from the city's own list. */ around?: 'new-york' }> = {
  'new-york': { around: 'new-york' }, 'sf-wiggle': {}, saskatoon: { item: 'S2C_MSIL2A_20260730T180921_R084_T13UCT_20260730T231210' }, baku: { item: 'S2B_MSIL2A_20260723T072619_R049_T39TUE_20260723T094118' },
}
const RAW = new URL('../data/raw/overview/', import.meta.url)
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')

/** A file by its address, fetched once and pinned by its hash. */
async function pull(city: string, name: string, url: string): Promise<{ data: Buffer; taken: string }> {
  const dir = new URL(`${city}/`, RAW), list = new URL('manifest.json', dir), at = new URL(name, dir); mkdirSync(dir, { recursive: true })
  const all: Record<string, { url: string; taken: string; sha256: string }> = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : {}
  if (all[name]?.url === url && existsSync(at)) { const data = readFileSync(at); if (sha(data) !== all[name].sha256) throw new Error(`${city}/${name} does not match its hash`); return { data, taken: all[name].taken } }
  for (let i = 0; ; i++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout(60_000), headers: { 'user-agent': 'city-pack-builder' } }); if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const data = Buffer.from(await r.arrayBuffer()), now = JSON.parse(existsSync(list) ? readFileSync(list, 'utf8') : '{}'); if (data.length < 5000) throw new Error(`only ${data.length} bytes`)
    writeFileSync(at, data); now[name] = { url, taken: new Date().toISOString().slice(0, 10), sha256: sha(data) }; writeFileSync(list, JSON.stringify(now, null, 1)); console.log(`got  overview/${city}/${name}  ${(data.length / 1e6).toFixed(1)} MB`)
    return { data, taken: now[name].taken }
  } catch (e) { if (i >= 2) throw new Error(`${city}/${name} could not be fetched in three tries: ${(e as Error).message}`); await new Promise((ok) => setTimeout(ok, 3000 * 2 ** i)) }
}
/** Red, green, blue and near infrared, a byte each, rows from north to south. */
interface Picture { w: number; h: number; px: Uint8Array }

export async function overview(id: string) {
  const PACK = new URL(`../data/packs/${id}/`, import.meta.url), file = (n: string) => { const b = readFileSync(new URL(n, PACK)); return b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b } /* most of a pack is kept compressed */, json = (n: string) => JSON.parse(file(n).toString('utf8')), info = json('pack.json') as PackInfo, streets = json('streets.json') as PackStreets, how = SKY[id] ?? {}
  const own = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
  const city = openCity(info, streets, json('city.json'), own(file('ground.bin')), own(file('far.bin'))), { ground } = city, geo = projection(info.origin), sources: Overview['sources'] = {}
  const f = info.far, wide: Box = [f.x, f.y, f.x + (f.nx - 1) * f.stepX, f.y + (f.ny - 1) * f.stepY], b = info.bounds, near: Box = [Math.max(wide[0], b[0] - 160), Math.max(wide[1], b[1] - 160), Math.min(wide[2], b[2] + 160), Math.min(wide[3], b[3] + 160)]

  // ---------- Pictures
  let dated = ''
  async function piece(name: string, box: Box, w: number, h: number): Promise<Picture> {
    const [x0, y0] = geo.toLonLat(box[0], box[1]), [x1, y1] = geo.toLonLat(box[2], box[3]), at = [x0, y0, x1, y1].map((v) => v.toFixed(6)).join(',')
    const url = how.item ? `https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/${at}/${w}x${h}.tif?collection=sentinel-2-l2a&item=${how.item}&assets=B04&assets=B03&assets=B02&assets=B08&asset_as_band=true&nodata=0&resampling=cubic`
      : `${NAIP.url}/exportImage?bbox=${at}&bboxSR=4326&imageSR=4326&size=${w},${h}&adjustAspectRatio=false&format=tiff&pixelType=U8&interpolation=RSP_BilinearInterpolation&f=image`
    const { data, taken } = await pull(id, name, url); dated = taken
    const image = await (await fromArrayBuffer(own(data))).getImage(), rows = (await image.readRasters({ interleave: true })) as unknown as Uint8Array | Uint16Array, n = image.getSamplesPerPixel(), px = new Uint8Array(w * h * 4)
    if (image.getWidth() !== w || image.getHeight() !== h) throw new Error(`${name} is ${image.getWidth()} by ${image.getHeight()}`)
    // A satellite counts light; the darkest and the brightest of a city become the ends of a photograph.
    if (how.item) {
      const ends = [0, 1, 2, 3].map((c) => { const some = Array.from({ length: 20000 }, (_, k) => rows[Math.floor((k / 20000) * w * h) * n + c]).sort((p, q) => p - q); return [some[200], some[19300]] }), lo = Math.min(ends[0][0], ends[1][0]), hi = Math.max(ends[0][1], ends[1][1], ends[2][1])
      for (let k = 0; k < w * h; k++) for (let c = 0; c < 4; c++) px[k * 4 + c] = 255 * Math.min(1, Math.max(0, (rows[k * n + c] - (c === 2 ? ends[2][0] : lo)) / (hi - lo))) ** 0.62
    } else for (let k = 0; k < w * h; k++) for (let c = 0; c < 4; c++) px[k * 4 + c] = rows[k * n + c]
    return { w, h, px }
  }
  /** A picture of a box, put together from as many pieces as the server needs. */
  async function picture(name: string, box: Box, w: number, h: number): Promise<Picture> {
    const MOST = how.item ? 2000 : 1100, nx = Math.ceil(w / MOST), ny = Math.ceil(h / MOST), px = new Uint8Array(w * h * 4)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c0 = Math.floor((w * i) / nx), c1 = Math.floor((w * (i + 1)) / nx), r0 = Math.floor((h * j) / ny), r1 = Math.floor((h * (j + 1)) / ny), X = (c: number) => box[0] + ((box[2] - box[0]) * c) / w, Y = (r: number) => box[3] - ((box[3] - box[1]) * r) / h
      const p = await piece(`${name}-${i}-${j}.tif`, [X(c0), Y(r1), X(c1), Y(r0)], c1 - c0, r1 - r0)
      for (let r = 0; r < p.h; r++) px.set(p.px.subarray(r * p.w * 4, (r + 1) * p.w * 4), ((r0 + r) * w + c0) * 4)
    }
    return { w, h, px }
  }
  const fit = (box: Box, most: number, metres: number): [number, number] => { const W = box[2] - box[0], H = box[3] - box[1], m = Math.max(metres, W / most, H / most); return [Math.round(W / m), Math.round(H / m)] }
  const [ww, wh] = fit(wide, 2048, 5), [nw, nh] = fit(near, 3200, 1.4), names = ['above-wide.avif', 'above-near.avif', 'above-wet.webp']
  // Without the pictures the last ones stay, and where there are none the ground is plain, with the streets drawn on it.
  let outer: Picture, inner: Picture | null = null, keep = false, from = true
  try { outer = await picture('wide', wide, ww, wh); if (!how.item) inner = await picture('near', near, nw, nh) } catch (e) {
    keep = names.every((n) => existsSync(new URL(n, PACK))); from = keep; inner = null; console.warn(`${(e as Error).message}. ${keep ? 'The pictures of the last build stay.' : 'The ground is plain.'}`)
    outer = { w: ww, h: wh, px: new Uint8Array(ww * wh * 4).map((_, k) => [122, 120, 113, 100][k % 4]) }
  }
  if (from) sources[how.item ? 'sentinel' : 'naip'] = { ...(how.item ? SENTINEL(how.item) : NAIP), taken: dated }
  let bytes = 0
  if (!keep) {

  // ---------- Water: what takes in near infrared, low and flat, in patches too large for a shadow. A mapped shore or lake wins.
  /** Beside the sea the survey is as good a witness as the picture: ground at sea level is water unless something grows or shines there. */
  const lowWet = (z: number, n: number, g: number, all: number) => +(z < 0.4 ? n < 110 : z < 2.2 && n < 95 && (g > n * 1.02 || all < 80))
  const wet = new Float32Array(ww * wh), rings = streets.sea ? shoreOf(streets.sea) : null, cell = (wide[2] - wide[0]) / ww
  for (let k = 0; k < ww * wh; k++) {
    const i = k % ww, j = (k / ww) | 0, x = wide[0] + (i + 0.5) * cell, y = wide[3] - (j + 0.5) * cell, g = outer.px[k * 4 + 1], n = outer.px[k * 4 + 3]
    wet[k] = rings ? +rings(x, y) : info.base ? +(n < 60 && g > n * 1.15) : lowWet(ground.height(x, y), n, g, outer.px[k * 4] + g + outer.px[k * 4 + 2])
  }
  const soft = (a: Float32Array, w: number, h: number, r: number) => { const pass = (from: Float32Array, step: number, along: number, across: number, jump: number) => { const out = new Float32Array(from.length); for (let q = 0; q < across; q++) { let sum = 0; const at = (t: number) => from[q * jump + Math.min(along - 1, Math.max(0, t)) * step]; for (let t = -r; t <= r; t++) sum += at(t); for (let t = 0; t < along; t++) { out[q * jump + t * step] = sum / (2 * r + 1); sum += at(t + r + 1) - at(t - r) } } return out }; return pass(pass(a, 1, w, h, w), w, h, w, 1) }
  if (!rings) {
    const calm = soft(wet, ww, wh, 2), seen = new Uint8Array(ww * wh)
    for (let k = 0; k < wet.length; k++) wet[k] = +(calm[k] > 0.5)
    for (let k = 0; k < wet.length; k++) if (!seen[k]) {
      const mine = [k], of = wet[k]; seen[k] = 1
      for (let q = 0; q < mine.length; q++) { const c = mine[q], i = c % ww; for (const d of [i ? c - 1 : -1, i < ww - 1 ? c + 1 : -1, c - ww, c + ww]) if (d >= 0 && d < wet.length && !seen[d] && wet[d] === of) { seen[d] = 1; mine.push(d) } }
      if (mine.length * cell * cell < (of ? 25_000 : 1500)) for (const c of mine) wet[c] = 1 - of
    }
  }
  const mask = Uint8Array.from(soft(wet, ww, wh, 1), (v) => v * 255)
  // Where only a satellite has looked, streets are drawn in from the map: ten metres to a dot is too coarse for them.
  const lines = (box: Box, w: number, h: number) => {
    const s = w / (box[2] - box[0]), at = (p: Vec) => `${((p[0] - box[0]) * s).toFixed(1)} ${((box[3] - p[1]) * s).toFixed(1)}`, wide: Record<string, number> = { motorway: 12, trunk: 14, primary: 15, secondary: 13, tertiary: 11 }
    const way = (pts: Vec[], m: number, c: string) => `<path d="M${pts.map(at).join('L')}" stroke="${c}" stroke-width="${(m * s).toFixed(1)}"/>`
    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${streets.edges.filter((e) => e.kind !== 'path').map((e) => way(e.pts, (wide[e.cls] ?? 9) + 5, '#a29c92')).join('')}${streets.edges.map((e) => way(e.pts, e.kind === 'path' ? 3 : (wide[e.cls] ?? 9), e.kind === 'path' ? '#a8a197' : '#63636a')).join('')}</g></svg>`)
  }
  const save = async (name: string, p: Picture, quality: number, over?: Buffer) => { const rgb = new Uint8Array(p.w * p.h * 3); for (let k = 0; k < p.w * p.h; k++) rgb.set(p.px.subarray(k * 4, k * 4 + 3), k * 3); let s = sharp(rgb, { raw: { width: p.w, height: p.h, channels: 3 } }); if (over) s = sharp(await s.composite([{ input: over }]).png().toBuffer()).removeAlpha(); const data = await s.avif({ quality, effort: 5 }).toBuffer(); writeFileSync(new URL(name, PACK), data); return data.length }
  bytes += await save('above-wide.avif', outer, 44)
  if (inner) bytes += await save('above-near.avif', inner, 40)
  else { // the same picture, enlarged, with streets on it
    const x = Math.round((near[0] - wide[0]) / cell), y = Math.round((wide[3] - near[3]) / cell), w = Math.round((near[2] - near[0]) / cell), h = Math.round((near[3] - near[1]) / cell), rgba = Buffer.from(outer.px); for (let k = 3; k < rgba.length; k += 4) rgba[k] = 255
    const big = await sharp(rgba, { raw: { width: ww, height: wh, channels: 4 } }).extract({ left: x, top: y, width: w, height: h }).resize(nw, nh, { kernel: 'cubic', fit: 'fill' }).raw().toBuffer()
    bytes += await save('above-near.avif', { w: nw, h: nh, px: big }, 40, lines(near, nw, nh))
  }
  const water = await sharp(mask, { raw: { width: ww, height: wh, channels: 1 } }).webp({ quality: 60 }).toBuffer(); writeFileSync(new URL('above-wet.webp', PACK), water); bytes += water.length

  }

  // ---------- Buildings
  const towers: Tower[] = [], index = new Map(info.tiles.have.map((k, i) => [k, i])), trees: { p: Vec; high: number; wide: number }[] = []
  const plain = (ring: Vec[], tol: number): Vec[] => {
    let out = ring, t = tol
    do { // A closed outline is thinned in two halves, so that no corner is where it happens to begin.
      let far = 0; ring.forEach((p, i) => { if (Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) > Math.hypot(ring[far][0] - ring[0][0], ring[far][1] - ring[0][1])) far = i })
      out = [...simplify(ring.slice(0, far + 1), t).slice(0, -1), ...simplify([...ring.slice(far), ring[0]], t).slice(0, -1)]; t *= 1.6
    } while (out.length > 200)
    return out.length < 3 ? ring.slice(0, 200) : area(out) > 0 ? out : out.reverse()
  }
  const files = readdirSync(new URL('tiles/', PACK)).filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).sort((p, q) => { const [a, b] = p.split(',').map(Number), [c, d] = q.split(',').map(Number); return a - c || b - d })
  const crowd = id === 'sf-wiggle' ? 2 : 1 // of two trees that a survey found in a park, one is kept: they stand for the wood
  for (const key of files) {
    const t = json(`tiles/${key}.json`) as PackTile, tile = index.get(key) ?? -1, sorted = [...t.buildings].sort((p, q) => p.ring[0][1] - q.ring[0][1])
    for (const b of sorted) {
      const { low, top } = roofOf(ground, b.ring, b.h), wall = Math.max(0, WALLS.indexOf((b.facts?.walls ?? (b.look === 'glass' ? 'glass' : b.look ? 'stone' : 'unknown')) as never)), seed = (b.id * 2654435761 >>> 24) & 255, size = Math.abs(area(b.ring))
      if (size < 12) continue
      towers.push({ ring: plain(b.ring, 0.7), foot: low - 1, top, tile, wall, seed })
      let base = top; for (const s of [...(b.tiers ?? [])].sort((p, q) => p.h - q.h)) { const up = top - b.h + s.h; towers.push({ ring: plain(s.ring, 0.7), foot: Math.min(base, up) - 0.5, top: up, tile, wall, seed }); base = Math.min(base, up) }
    }
    for (const [x, y, size] of t.trees) { const high = city.data.treeHeights ? size : 4 + Math.min(16, (size || 6) * 0.75); trees.push({ p: [x, y], high, wide: Math.min(7, high * 0.34) }) }
    for (const [i, [x, y, high, wide]] of (t.parkTrees ?? []).entries()) if (i % crowd === 0) trees.push({ p: [x, y], high, wide: wide * (crowd > 1 ? 1.25 : 1) })
  }
  const inside = towers.length
  if (how.around === 'new-york') {
    const FOOT = 0.3048, [w0, s0] = geo.toLonLat(wide[0], wide[1]), [e0, n0] = geo.toLonLat(wide[2], wide[3]), found: { t: Tower; key: number }[] = []
    try { for (let page = 0; ; page++) {
      const q = new URLSearchParams({ $select: 'bin,height_roof,feature_code,simplify_preserve_topology(the_geom,0.000012) as g', $where: `within_box(the_geom,${n0.toFixed(5)},${w0.toFixed(5)},${s0.toFixed(5)},${e0.toFixed(5)}) AND height_roof > 27`, $order: 'bin', $limit: '25000', $offset: String(page * 25000) })
      const { data, taken } = await pull(id, `around-${page}.json`, `https://data.cityofnewyork.us/resource/5zhs-2jue.json?${q}`), rows = JSON.parse(data.toString()) as { bin: string; height_roof: string; feature_code: string; g?: { coordinates: [number, number][][][] } }[]
      sources.around = { name: 'NYC Open Data, Building Footprints', licence: 'NYC Open Data, no restrictions on use', taken, url: 'https://data.cityofnewyork.us/d/5zhs-2jue' }
      for (const r of rows) for (const poly of r.g?.coordinates ?? []) {
        const ring = poly[0].slice(0, -1).map(([lon, lat]) => geo.toLocal(lon, lat)), [x, y] = ring[0], h = Number(r.height_roof) * FOOT, size = Math.abs(area(ring))
        if (ring.length < 3 || size < 70 || info.boxes.some((b) => x > b[0] && y > b[1] && x < b[2] && y < b[3]) || x < wide[0] + 300 || y < wide[1] + 300 || x > wide[2] - 300 || y > wide[3] - 300) continue
        const z = ground.height(x, y); found.push({ t: { ring: plain(ring, h > 45 ? 0.8 : 1.8).slice(0, h > 45 ? 200 : 60), foot: z - 2, top: z + h, tile: -1, wall: 0, seed: (Number(r.bin) * 2654435761 >>> 24) & 255 }, key: Math.floor(x / 512) * 1000 + Math.floor(y / 512) })
      }
      if (rows.length < 25000) break
    } } catch (e) { console.warn(`${(e as Error).message}. Some buildings beyond the riding area are left out.`) }
    found.sort((p, q) => p.key - q.key || p.t.ring[0][1] - q.t.ring[0][1]); for (const { t } of found) towers.push(t)
  }
  const head: Overview = { wide, near, tiles: info.tiles.have, sources }, data = gzipSync(packOverview(head, towers, trees), { level: 9 })
  writeFileSync(new URL('overview.bin', PACK), data); bytes += data.length
  console.log(`Overview ${id}: ${inside} parts of buildings, ${towers.length - inside} around, ${trees.length} trees. overview.bin ${(data.length / 1e6).toFixed(2)} MB, all ${(bytes / 1e6).toFixed(2)} MB; ${ww}x${wh} and ${nw}x${nh} dots`)
}
if (import.meta.main) for (const a of chosen(AREAS)) await overview(a.id)
