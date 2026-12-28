// What every step that makes game files from borrowed ones needs: fetching by address and hash, opening zips, writing the result.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'
import { ledger, type Row } from './ledger.ts'

export const RAW = new URL('../../data/raw/stock/', import.meta.url), OUT = new URL('../../data/packs/stock/', import.meta.url)
export const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
const LEDGER = new URL('./ledger/', import.meta.url)

/** Fetches one row's files into data/raw/stock, once. With `pin`, a hash that is not known yet is taken down; otherwise a file that differs from its hash stops the work. */
export async function fetchRow(kind: string, row: Row, pin = false) {
  for (const [name, f] of Object.entries(row.files)) {
    const to = new URL(`${row.id}/${name}`, RAW); let data: Uint8Array | null = existsSync(to) ? readFileSync(to) : null
    if (!data) {
      for (let i = 0; !data; i++) try { const r = await fetch(f.url, { signal: AbortSignal.timeout(300_000), headers: { 'user-agent': 'city-pack-builder' } }); if (!r.ok) throw new Error(`HTTP ${r.status}`); data = new Uint8Array(await r.arrayBuffer()) } catch (e) { if (i > 3) throw new Error(`${row.id}/${name}: ${(e as Error).message}`); await new Promise((ok) => setTimeout(ok, 2000 * 2 ** i)) }
      console.log(`got  stock/${row.id}/${name}  ${(data.length / 1e6).toFixed(2)} MB`)
    }
    const hash = sha(data)
    if (!f.sha256 && pin) { f.sha256 = hash; const all = ledger()[kind]; all.find((r) => r.id === row.id)!.files[name].sha256 = hash; writeFileSync(new URL(`${kind}.json`, LEDGER), JSON.stringify(all, null, 1) + '\n') } else if (hash !== f.sha256) throw new Error(`${row.id}/${name} is not the file in the ledger`)
    mkdirSync(new URL('.', to), { recursive: true }); if (!existsSync(to)) writeFileSync(to, data)
  }
}
export const raw = (id: string, name: string) => readFileSync(new URL(`${id}/${name}`, RAW))
/** The files in a zip, by name. */
export function unzip(b: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>(); let end = b.length - 22
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--
  for (let i = 0, p = b.readUInt32LE(end + 16), n = b.readUInt16LE(end + 10); i < n; i++) {
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), long = b.readUInt16LE(p + 28), extra = b.readUInt16LE(p + 30), note = b.readUInt16LE(p + 32), at = b.readUInt32LE(p + 42), name = b.toString('utf8', p + 46, p + 46 + long)
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), body = b.subarray(from, from + size)
    out.set(name, how ? inflateRawSync(body) : body); p += 46 + long + extra + note
  }
  return out
}
export function write(name: string, data: Uint8Array | string) { const to = new URL(name, OUT); mkdirSync(dirname(fileURLToPath(to)), { recursive: true }); writeFileSync(to, data); return data.length }
