// What does the city pack weigh, and what would other ways of writing it weigh? Sizes only: nothing in the pack is changed.
// Usage: node scripts/probes/pack.mjs [city id]
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { brotliCompressSync, constants, gunzipSync, gzipSync } from 'node:zlib'

const id = process.argv[2] ?? 'sf-wiggle', DIR = new URL(`../../data/packs/${id}/`, import.meta.url), mb = (n) => (n / 1e6).toFixed(2)
const gz = (b) => gzipSync(b, { level: 9 }).length, br = (b) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24 } }).length
const info = JSON.parse(readFileSync(new URL('pack.json', DIR), 'utf8'))

console.log(`== ${id}, pack ${info.hash}: MB as written, with gzip, with brotli`)
for (const f of readdirSync(DIR)) { const p = new URL(f, DIR); if (statSync(p).isDirectory()) continue; const b = readFileSync(p); console.log(`  ${f.padEnd(14)} ${mb(b.length).padStart(7)} ${mb(gz(b)).padStart(7)} ${mb(br(b)).padStart(7)}`) }
const tiles = readdirSync(new URL('tiles/', DIR)).map((f) => ({ f, b: readFileSync(new URL(`tiles/${f}`, DIR)) })), sizes = tiles.map((t) => t.b.length).sort((a, b) => a - b)
console.log(`  ${`${tiles.length} tiles`.padEnd(14)} ${mb(sizes.reduce((a, b) => a + b, 0)).padStart(7)} ${mb(tiles.reduce((a, t) => a + gz(t.b), 0)).padStart(7)} ${mb(tiles.reduce((a, t) => a + br(t.b), 0)).padStart(7)}   middle tile ${Math.round(sizes[sizes.length >> 1] / 1e3)} KB, largest ${Math.round(sizes.at(-1) / 1e3)} KB`)

// ---- Ground: heights back from the stored differences, then written other ways.
const { nx, ny, step } = info.ground, raw = gunzipSync(readFileSync(new URL('ground.bin', DIR))), d = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2), z = new Int16Array(d.length)
for (let k = 0; k < d.length; k++) { const i = k % nx, w = i ? z[k - 1] : 0, s = k >= nx ? z[k - nx] : 0, c = i && k >= nx ? z[k - nx - 1] : 0; z[k] = d[k] + w + s - c }
const differences = (q, w) => { const out = new Int32Array(q.length); for (let k = 0; k < q.length; k++) { const i = k % w, a = i ? q[k - 1] : 0, b = k >= w ? q[k - w] : 0, c = i && k >= w ? q[k - w - 1] : 0; out[k] = q[k] - (a + b - c) } return out }
// Small numbers first, low bytes and high bytes apart: the high bytes are nearly all zero and squeeze to almost nothing.
const planes = (res) => { const lo = Buffer.alloc(res.length), hi = Buffer.alloc(res.length); for (let k = 0; k < res.length; k++) { const u = (res[k] << 1) ^ (res[k] >> 31); lo[k] = u & 255; hi[k] = Math.min(255, u >> 8) } return Buffer.concat([lo, hi]) }
console.log(`\nGround: ${nx} by ${ny} heights every ${step} m, ${mb(raw.length)} MB unpacked, ${mb(statSync(new URL('ground.bin', DIR)).size)} MB as shipped`)
for (const [label, every, cm] of [['every 2 m, 1 cm steps: the same heights', 1, 1], ['every 2 m, 2 cm steps', 1, 2], ['every 2 m, 5 cm steps', 1, 5], ['every 4 m, 1 cm steps', 2, 1], ['every 8 m, 5 cm steps', 4, 5], ['every 16 m, 10 cm steps', 8, 10]]) {
  const w = Math.ceil(nx / every), h = Math.ceil(ny / every), q = new Int32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) q[j * w + i] = Math.round(z[j * every * nx + i * every] / cm)
  const bytes = planes(differences(q, w))
  console.log(`  ${label.padEnd(40)} gzip ${mb(gz(bytes))} MB, brotli ${mb(br(bytes))} MB`)
}

// ---- Streets by part.
const streets = JSON.parse(gunzipSync(readFileSync(new URL('streets.json', DIR))))
console.log('\nstreets.json by part: items, MB as written, MB with gzip')
for (const k of Object.keys(streets)) { const b = Buffer.from(JSON.stringify(streets[k])); console.log(`  ${k.padEnd(8)} ${String(streets[k].length ?? '').padStart(6)} ${mb(b.length).padStart(6)} ${mb(gz(b)).padStart(6)}`) }

// ---- Tiles by part, and buildings and trees written as whole centimetres from the tile's corner, each number as its difference from the last, in as few bytes as it needs.
const part = {}, count = { buildings: 0, corners: 0, trees: 0, parkTrees: 0 }, packed = []
const put = (out, v) => { let u = (v << 1) ^ (v >> 31); while (u > 127) { out.push((u & 127) | 128); u >>>= 7 } out.push(u) }
for (const { f, b } of tiles) {
  const t = JSON.parse(b), [ti, tj] = f.replace('.json', '').split(',').map(Number), ox = ti * info.tiles.size, oy = tj * info.tiles.size, out = []
  for (const [k, v] of Object.entries(t)) part[k] = (part[k] ?? 0) + Buffer.byteLength(JSON.stringify(v))
  const ring = (r) => { put(out, r.length); let px = Math.round(ox * 100), py = Math.round(oy * 100); for (const p of r) { const x = Math.round(p[0] * 100), y = Math.round(p[1] * 100); put(out, x - px); put(out, y - py); px = x; py = y } }
  for (const h of t.buildings) { count.buildings++; count.corners += h.ring.length + (h.holes ?? []).reduce((a, r) => a + r.length, 0); put(out, h.id); put(out, Math.round(h.h * 10)); ring(h.ring); put(out, (h.holes ?? []).length); for (const r of h.holes ?? []) ring(r) }
  for (const tr of t.trees) { count.trees++; put(out, Math.round((tr[0] - ox) * 100)); put(out, Math.round((tr[1] - oy) * 100)); put(out, Math.round(tr[2] * 10)); put(out, tr[3]); put(out, Math.round((tr[4] ?? 0) * 10)) }
  for (const tr of t.parkTrees ?? []) { count.parkTrees++; put(out, Math.round((tr[0] - ox) * 100)); put(out, Math.round((tr[1] - oy) * 100)); put(out, Math.round(tr[2] * 10)); put(out, Math.round(tr[3] * 10)); out.push(1) }
  packed.push(Buffer.concat([Buffer.from(out), Buffer.from(JSON.stringify({ signs: t.signs, things: t.things, barriers: t.barriers }))]))
}
console.log('\nTiles by part, MB of JSON:', Object.fromEntries(Object.entries(part).map(([k, v]) => [k, +mb(v)])), count)
console.log(`  buildings and trees as whole centimetres in short numbers, the rest left as JSON: ${mb(packed.reduce((a, b) => a + b.length, 0))} MB as written, ${mb(packed.reduce((a, b) => a + gz(b), 0))} MB with gzip, ${mb(packed.reduce((a, b) => a + br(b), 0))} MB with brotli`)
