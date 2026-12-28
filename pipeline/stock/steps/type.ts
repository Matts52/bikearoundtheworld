// The typeface of the menus: two small files, plain letters first and the rest only when a name needs them. The licence travels with it, as it asks.
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'
export async function build(rows: Row[]) { let bytes = 0; for (const r of rows) for (const f of Object.keys(r.files)) bytes += write(`type/${f === 'LICENSE' ? `${r.id}-licence.txt` : `${r.id}-${f}`}`, raw(r.id, f)); return bytes }
