// BUG-53: the ground kept its flat stand-in colours when its shader was built before the photographs came.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

test('every read of a photographed stack can be swapped when the photographs arrive', () => {
  const dir = new URL('../src/render/', import.meta.url), users = readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'stock.ts').map((f) => [f, readFileSync(new URL(f, dir), 'utf8')] as const).filter(([, s]) => /\bstacks\b/.test(s))
  assert.ok(users.length > 0)
  for (const [f, s] of users) assert.doesNotMatch(s, /\btexture\((colour|slope|stacks\.)/, `${f} must read its photographs through reading()`)
})
