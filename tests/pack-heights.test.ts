// Heights go into a pack and come out the same, to the last centimetre.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rng } from '../src/geo/random.ts'
import { packGrids, unpackGrids } from '../src/world/pack.ts'

test('two grids of heights come back as they were, the deepest and highest too', () => {
  const chance = rng(5), grid = (nx: number, ny: number) => ({ nx, ny, z: Int16Array.from({ length: nx * ny }, (_, k) => (k % 17 === 0 ? 32767 : k % 19 === 0 ? -32768 : Math.round((chance() - 0.5) * 6000))) }), grids = [grid(31, 7), grid(5, 40)]
  const back = unpackGrids(packGrids(grids), grids.map(({ nx, ny }) => ({ x: 0, y: 0, step: 2, nx, ny })))
  grids.forEach((g, i) => assert.deepEqual(back[i], g.z))
})
