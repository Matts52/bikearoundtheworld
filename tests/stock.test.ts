import assert from 'node:assert/strict'
import { test } from 'node:test'
import { faults, ledger, type Row } from '../pipeline/stock/ledger.ts'

test('every borrowed thing has an author, a page, a licence we allow and a hash', () => { assert.deepEqual(faults(ledger()), []) })
test('a licence that is not on the list is refused', () => {
  const row = { id: 'x', what: 'x', author: 'x', page: 'https://x', licence: 'CC-BY-NC-4.0', read: '2026-12-28', files: { a: { url: 'https://x', sha256: '0'.repeat(64) } }, changed: 'None', used: 'x' } as unknown as Row
  assert.match(faults({ kind: [row] }).join(), /not on the list/)
})
