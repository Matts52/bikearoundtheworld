import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pack } from '../src/render/stock-worker.ts'
import { faults, ledger, type Row } from '../pipeline/stock/ledger.ts'

test('every borrowed thing has an author, a page, a licence we allow and a hash', () => { assert.deepEqual(faults(ledger()), []) })
test('a licence that is not on the list is refused', () => {
  const row = { id: 'x', what: 'x', author: 'x', page: 'https://x', licence: 'CC-BY-NC-4.0', read: '2026-12-28', files: { a: { url: 'https://x', sha256: '0'.repeat(64) } }, changed: 'None', used: 'x' } as unknown as Row
  assert.match(faults({ kind: [row] }).join(), /not on the list/)
})

test('packed colours stay close to the photograph', () => {
  const dots = new Uint8Array(64); for (let i = 0; i < 16; i++) dots.set([140 + i * 4, 70 + i * 3, 60 - i * 2, 255], i * 4)
  const b = pack(dots, 4, 4), end = (v: number) => [((v >> 11) * 255) / 31, (((v >> 5) & 63) * 255) / 63, ((v & 31) * 255) / 31], p = end(b[0] | (b[1] << 8)), q = end(b[2] | (b[3] << 8))
  for (let i = 0; i < 16; i++) { const k = (b[4 + (i >> 2)] >> ((i & 3) * 2)) & 3, t = [0, 1, 1 / 3, 2 / 3][k]; for (let c = 0; c < 3; c++) assert.ok(Math.abs(p[c] + (q[c] - p[c]) * t - dots[i * 4 + c]) < 14, `${i} ${c}`) }
})
