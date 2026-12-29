import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { faults } from '../scripts/deploy.ts'

const PACK = ['LICENCE.txt', 'city.json', 'streets.json', 'ground.bin', 'far.bin', 'overview.bin', 'tiles/0,0.json', 'tiles/-1,0.json']
const STOCK = ['credits.json', 'letters/a', 'people/a', 'props/a', 'skies/a', 'surfaces/a', 'trees/a', 'type/a', 'vehicles/a', 'world/a']

test('a site with something missing is not published', () => {
  const dist = mkdtempSync(join(tmpdir(), 'site-')), put = (f: string, text = 'x') => { mkdirSync(dirname(join(dist, f)), { recursive: true }); writeFileSync(join(dist, f), text) }
  try {
    assert.deepEqual(faults(dist, ['here']), ['no index.html'])
    put('index.html', '<script src="./assets/a.js"></script>')
    for (const f of PACK) put(`here/${f}`)
    for (const f of STOCK) put(`stock/${f}`)
    put('here/pack.json', JSON.stringify({ tiles: { have: ['0,0', '-1,0'] } }))
    assert.deepEqual(faults(dist, ['here']), [])
    assert.deepEqual(faults(dist, ['here', 'there']), ['no there/pack.json'])
    rmSync(join(dist, 'here/tiles/-1,0.json')); rmSync(join(dist, 'stock/trees'), { recursive: true })
    assert.deepEqual(faults(dist, ['here']), ['no here/tiles/-1,0.json', 'no stock/trees'])
    put('here/tiles/-1,0.json'); put('stock/trees/a'); put('index.html', '<script src="/assets/a.js"></script>')
    assert.match(faults(dist, ['here']).join(), /root of the domain/)
  } finally { rmSync(dist, { recursive: true, force: true }) }
})
