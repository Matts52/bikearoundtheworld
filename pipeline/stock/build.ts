// Fetches what other people made (ledger/*.json) and turns it into small game files in data/packs/stock.
// Usage: npm run stock [-- --only surfaces,skies] [-- --pin]   --pin takes down the hashes of rows that have none yet.
// Each file in steps/ makes one kind and exports `build(rows)`. A step has the name of its ledger file.
import { existsSync } from 'node:fs'
import { faults, ledger, type Row } from './ledger.ts'
import { fetchRow, write } from './tools.ts'

const at = process.argv.indexOf('--only'), only = at < 0 ? null : process.argv[at + 1].split(','), pin = process.argv.includes('--pin')
for (const [kind, rows] of Object.entries(ledger())) {
  if (only && !only.includes(kind)) continue
  const queue = [...rows]; await Promise.all(Array.from({ length: 6 }, async () => { for (let r; (r = queue.shift()); ) await fetchRow(kind, r, pin) }))
  const step = new URL(`./steps/${kind}.ts`, import.meta.url)
  if (existsSync(step)) { const began = Date.now(), { build } = (await import(step.href)) as { build: (rows: Row[]) => Promise<number> }, bytes = await build(rows); console.log(`made stock/${kind}  ${(bytes / 1e6).toFixed(2)} MB in ${((Date.now() - began) / 1000).toFixed(1)} s`) }
}
const all = ledger(), wrong = faults(all)
if (wrong.length) { console.error(wrong.join('\n')); process.exit(1) }
// The credits page is made from this.
write('credits.json', JSON.stringify(Object.fromEntries(Object.entries(all).map(([k, rows]) => [k, rows.map(({ what, author, page, licence, changed }) => ({ what, author, page, licence, changed }))]))))
