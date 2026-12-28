// Everything in the game that other people made, one row each: no row, no file (docs/adr/0005-photographed-materials-and-models.md).
// Rows live in ledger/*.json, one file for each kind, so that two people can add to them at once.
import { existsSync, readdirSync, readFileSync } from 'node:fs'

export const LICENCES = { 'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC-BY-3.0': 'https://creativecommons.org/licenses/by/3.0/', MIT: 'https://opensource.org/license/mit', 'OFL-1.1': 'https://openfontlicense.org/', 'Apache-2.0': 'https://www.apache.org/licenses/LICENSE-2.0', 'public-domain': 'https://creativecommons.org/publicdomain/mark/1.0/' } as const
export type Licence = keyof typeof LICENCES
export interface Row {
  /** Our name for it. */ id: string; what: string; author: string; /** Its page at the maker's. */ page: string; licence: Licence
  /** The day the licence was read there. */ read: string
  /** What is fetched, by the name it is kept under, and the hash it must have. */ files: Record<string, { url: string; sha256: string }>
  /** What we did to it. */ changed: string; used: string
}
const HERE = new URL('./ledger/', import.meta.url)
export const ledger = (from: URL = HERE): Record<string, Row[]> => Object.fromEntries(!existsSync(from) ? [] : readdirSync(from).filter((f) => f.endsWith('.json')).sort().map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, from), 'utf8')) as Row[]]))
/** What is wrong with the rows, in words. */
export function faults(all: Record<string, Row[]>): string[] {
  const out: string[] = [], seen = new Set<string>()
  for (const [kind, rows] of Object.entries(all)) for (const r of rows) {
    const at = `${kind}/${r.id}`
    if (seen.has(r.id)) out.push(`${at}: twice in the ledger`); seen.add(r.id)
    for (const k of ['id', 'what', 'author', 'page', 'licence', 'read', 'changed', 'used'] as const) if (!r[k]) out.push(`${at}: no ${k}`)
    if (!(r.licence in LICENCES)) out.push(`${at}: licence ${r.licence} is not on the list`)
    if (!Object.keys(r.files ?? {}).length) out.push(`${at}: no files`)
    for (const [name, f] of Object.entries(r.files ?? {})) if (!/^https:/.test(f.url) || !/^[0-9a-f]{64}$/.test(f.sha256)) out.push(`${at}: ${name} has no address or no hash`)
  }
  return out
}
