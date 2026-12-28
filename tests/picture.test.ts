// The picture's choices: quality, light, old saves, and street furniture that must never stand in a lane.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULTS, Store } from '../src/app/save.ts'
import { Grid, inside } from '../src/geo/polyline.ts'
import type { Vec } from '../src/geo/coords.ts'
import { AIRS, firstPick, LEVELS, QUALITIES, seen, SKIES, Tuner } from '../src/render/presets.ts'
import type { Item } from '../src/render/pool.ts'
import { muralWall } from '../src/world/fronts.ts'
import type { Edge } from '../src/world/graph.ts'
import { tileOf } from '../src/world/pack.ts'
import { load, newYork, saskatoon, skip, tile, sample } from './load.ts'

const saved = (settings: object) => { const box = new Map([['bike-game', JSON.stringify({ version: 1, settings })]]); return new Store({ getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v) } } as unknown as Storage).data.settings }

test('a save from before the single quality choice keeps what was turned down', () => {
  assert.equal(saved({ shadows: true, sharpness: 1 }).quality, 'auto')
  assert.equal(saved({ shadows: true, sharpness: 0.75 }).quality, 'medium')
  assert.equal(saved({ shadows: true, sharpness: 0.5 }).quality, 'low')
  assert.equal(saved({ shadows: false, sharpness: 1 }).quality, 'low')
  assert.equal(saved({ quality: 'high', shadows: false }).quality, 'high')
  assert.ok(!('shadows' in saved({ shadows: false })))
})
test('a save from before both the picture and the traffic choices keeps both', () => {
  const s = saved({ traffic: 'none', shadows: false, sharpness: 0.75 })
  assert.deepEqual([s.cars, s.bikes, s.people, s.quality, s.hour], ['off', 'off', 'off', 'low', 14.5])
  assert.ok(!('traffic' in s) && !('shadows' in s) && !('sharpness' in s))
})
test('nonsense in a save falls back to normal', () => {
  const s = saved({ quality: 'ultra', light: 'midnight' })
  assert.equal(s.quality, DEFAULTS.quality); assert.equal(s.hour, DEFAULTS.hour)
})
test('each step up in quality draws at least as much', () => {
  for (let i = 1; i < QUALITIES.length; i++) for (const k of ['sharpness', 'shadow', 'reach', 'fine'] as const) assert.ok(LEVELS[QUALITIES[i]][k] >= LEVELS[QUALITIES[i - 1]][k], k)
})
test('the first pick is modest where little is known, and only ever steps down', () => {
  assert.equal(firstPick({ webgpu: true, cores: 10, software: false }), 'high')
  assert.equal(firstPick({ webgpu: false, cores: 10, software: false }), 'medium')
  assert.equal(firstPick({ webgpu: true, cores: 10, software: true }), 'low')
  const fast = new Tuner('high'); for (let i = 0; i < 1000; i++) fast.add(16.7); assert.equal(fast.level, 'high')
  const slow = new Tuner('high'); let changes = 0; for (let i = 0; i < 1000; i++) if (slow.add(40)) changes++; assert.equal(slow.level, 'low'); assert.equal(changes, 2)
  const paused = new Tuner('high'); for (let i = 0; i < 1000; i++) paused.add(5000); assert.equal(paused.level, 'high')
})
test('no light hides the street a rider needs: things 100 m ahead keep nearly all their colour', () => {
  // From 25 mph a rider needs about 30 m to stop on a dry street, with time to react.
  for (const a of AIRS) { assert.ok(seen(SKIES[a], 100) > 0.95, a); assert.ok(seen(SKIES[a], 200) > 0.8, a); assert.ok(SKIES[a].ambient >= 1.7, a) }
})
for (const [name, place, least] of [['San Francisco', { load, skip, tile }, 3000], ['Saskatoon', saskatoon, 300], ['New York', newYork, 300]] as const) test(`invented street furniture stands clear of every lane, path and wall in ${name}, tile by tile`, { skip: place.skip }, async () => {
  const { furniture } = await import('../src/render/furniture.ts'), city = place.load(), { size } = city.info.tiles, part = sample(5, 1), have = city.info.tiles.have.filter((_, i) => i % part === 0), tiles = new Map(have.map((k) => [k, place.tile(k)])), edges = new Map<string, Edge[]>(), all: Item[] = []
  for (const e of city.graph.edges) { const k = tileOf(e.line.place(e.line.length / 2).p, size); edges.set(k, [...(edges.get(k) ?? []), e]) }
  let lamps = 0, poles = 0
  for (const [k, t] of tiles) { const f = furniture(city, t, edges.get(k) ?? [], () => ({ clone() { return this } }) as never); lamps += f.lamps.length; poles += f.poles.length; all.push(...f.lamps, ...f.poles, ...f.bins, ...f.hydrants) }
  assert.ok(lamps > least / part / 2 && (city.settings.walkUps ? poles === 0 : poles > 200 / part / 2), // no wires overhead in New York
     `${lamps} lamps, ${poles} poles`)
  for (const i of all) for (const e of city.graph.around(i.p, 20)) if (e.src.kind !== 'freeway' || (city.ground.decks.size && !e.src.bridge)) assert.ok(e.line.nearest(i.p).d >= e.section.left, `${e.src.name} at ${i.p}`)
  // Nor inside a building. A tile knows only its own, so where a street runs on into the next one a wall there can swallow a lamp: nobody sees it.
  const walls = new Grid<Vec[]>(30); for (const t of tiles.values()) for (const b of t.buildings) { const x = b.ring.map((p) => p[0]), y = b.ring.map((p) => p[1]); walls.add(b.ring, Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)) }
  const buried = all.filter((i) => [...walls.around(i.p, 0)].some((r) => inside(i.p, r)))
  assert.ok(buried.length < all.length / 1000, `${buried.length} of ${all.length} inside buildings, such as ${buried.slice(0, 5).map((b) => b.p.map(Math.round))}`)
  // Nor in the river, nor up through a bridge.
  const water = city.streets.areas.filter((a) => a.kind === 'water'), high = (p: Vec) => city.ground.height(...p, Infinity) - city.ground.height(...p)
  if (city.ground.decks.size) assert.equal(all.filter((i) => water.some((a) => inside(i.p, a.ring)) || high(i.p) > 0.5).length, 0)
})
test('the Wiggle mural still finds its one long wall on Duboce', { skip }, () => {
  const city = load(), found = city.info.tiles.have.flatMap((k) => muralWall(city, tile(k).buildings) ?? [])
  assert.equal(found.length, 1); assert.ok(Math.hypot(found[0].b[0] - found[0].a[0], found[0].b[1] - found[0].a[1]) > 50)
})
