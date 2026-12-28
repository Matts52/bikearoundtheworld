// Photographed skies that light the city. Kept as the makers' wide-range pictures.
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'
export async function build(rows: Row[]) { let bytes = 0; for (const r of rows) bytes += write(`skies/${r.id}.hdr`, raw(r.id, 'sky.hdr')); return bytes }
