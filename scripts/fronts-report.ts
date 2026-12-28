// What the fronts of a city cost and which kinds they are: node scripts/fronts-report.ts <city> [tiles]. Script time on this machine, without a browser.
import { performance } from 'node:perf_hooks'
import type { Material, Mesh } from 'three/webgpu'
import { raise } from '../src/render/buildings.ts'
import { Solids } from '../src/render/facade.ts'
import { planOf, trimmings } from '../src/render/facade-plan.ts'
import * as from from '../tests/load.ts'
import { bakuCase } from '../tests/baku-fixture.ts'
void bakuCase
const [id = 'new-york', many = '40'] = process.argv.slice(2), place = (id === 'sf-wiggle' ? from : (from as never)[id === 'new-york' ? 'newYork' : id]) as { load: typeof from.load; tile: typeof from.tile }
const city = place.load(), keys = city.info.tiles.have.filter((k) => place.tile(k).buildings.length > 20).filter((_, i, l) => i % Math.max(1, Math.floor(l.length / Number(many))) === 0), kinds = new Map<string, number>(), look = {} as Material
let houses = 0, triangles = 0, bytes = 0, ms = 0, longest = 0, fine = 0, fineMs = 0
for (const k of keys) {
  const tile = place.tile(k), t0 = performance.now(), work = raise(city, tile, { walls: look, solid: look }, 1, new Set()); let was = t0, s = work.next()
  for (;;) { const now = performance.now(); longest = Math.max(longest, now - was); was = now; if (s.done) break; s = work.next() }
  ms += performance.now() - t0; for (const m of s.value as Mesh[]) { triangles += (m.geometry.index?.count ?? 0) / 3; for (const a of [...Object.values(m.geometry.attributes), m.geometry.index]) if (a) bytes += a.array.byteLength }
  const t1 = performance.now(), solid = new Solids(), named = new Set((tile.signs ?? []).map((x) => x.wall)); for (const b of tile.buildings) { const p = planOf(city, b, named); kinds.set(p.style.name, (kinds.get(p.style.name) ?? 0) + 1); if (!b.lift) trimmings(p, solid) }
  fine += solid.count / 3; fineMs += performance.now() - t1; houses += tile.buildings.length
}
const n = keys.length
console.log(`${id}: ${n} tiles, ${houses} buildings. For a tile: ${(ms / n).toFixed(1)} ms (longest step ${longest.toFixed(1)}), ${Math.round(triangles / n)} triangles, ${(bytes / n / 1e6).toFixed(2)} MB. Small parts for a building: ${(fineMs / houses).toFixed(2)} ms, ${Math.round(fine / houses)} triangles.`)
console.log([...kinds].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${((100 * v) / houses).toFixed(1)}% ${k}`).join('\n'))
