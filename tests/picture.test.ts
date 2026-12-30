// The picture's choices: quality, light, old saves, and street furniture that must never stand in a lane.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULTS, Store } from '../src/app/save.ts'
import { Grid, inside } from '../src/geo/polyline.ts'
import type { Vec } from '../src/geo/coords.ts'
import { AIRS, firstPick, LEVELS, Pace, QUALITIES, seen, SKIES, skyAt, Struggle, sunAt, Tuner } from '../src/render/presets.ts'
import type { Placed } from '../src/world/furniture.ts'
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
  for (let i = 1; i < QUALITIES.length; i++) { const [a, b] = [LEVELS[QUALITIES[i - 1]], LEVELS[QUALITIES[i]]]; for (const k of ['reach', 'fine'] as const) assert.ok(b[k] >= a[k], k); assert.ok(b.rings.length >= a.rings.length); if (a.rings.length) assert.ok(b.rings.at(-1)!.half >= a.rings.at(-1)!.half && b.rings[0].half / b.rings[0].dots <= a.rings[0].half / a.rings[0].dots) }
})
test('the first pick is modest where little is known, and only ever steps down', () => {
  assert.equal(firstPick({ webgpu: true, cores: 10, software: false }), 'high')
  assert.equal(firstPick({ webgpu: false, cores: 10, software: false }), 'medium')
  assert.equal(firstPick({ webgpu: true, cores: 10, software: true }), 'low')
  const fast = new Tuner('high'); for (let i = 0; i < 1000; i++) fast.add(16.7); assert.equal(fast.level, 'high')
  const slow = new Tuner('high'); let changes = 0; for (let i = 0; i < 1000; i++) if (slow.add(40)) changes++; assert.equal(slow.level, 'low'); assert.equal(changes, 2)
  const paused = new Tuner('high'); for (let i = 0; i < 1000; i++) paused.add(5000); assert.equal(paused.level, 'high')
})
test('graphics built into a processor, and little memory, start with less', () => {
  const pick = (more: object) => firstPick({ webgpu: true, cores: 8, software: false, ...more })
  assert.deepEqual([pick({ vendor: 'intel', architecture: 'gen-9' }), pick({ vendor: 'intel', architecture: 'gen-12lp' }), pick({ vendor: 'amd', architecture: 'gcn-5' }), pick({ vendor: 'intel', architecture: 'gen-9', memory: 4 })], ['medium', 'medium', 'medium', 'low'])
  assert.deepEqual([pick({ vendor: 'nvidia', architecture: 'turing', memory: 8 }), pick({ vendor: 'intel', architecture: 'gen-12hp' }), pick({ vendor: 'apple', architecture: 'metal-3' }), pick({})], ['high', 'high', 'high', 'high'])
})
test('a ride that cannot keep up is noticed after some seconds, and a short stall, a held rate or a hidden tab is not', () => {
  const after = (n: number, gap: (i: number) => number, script: number) => { const s = new Struggle(); let t = 0; for (let i = 0; i < n; i++) { t += gap(i); if (s.add(gap(i), script)) return t / 1000 } return null }
  const slow = after(3000, () => 50, 45)!, card = after(3000, () => 50, 6)!, script = after(3000, () => 33.3, 27)!; for (const t of [slow, card, script]) assert.ok(t > 8 && t < 25, `${t}`)
  assert.equal(after(3000, () => 33.3, 8), null, 'a battery saver holds 30 a second'); assert.equal(after(3000, () => 16.7, 10), null); assert.equal(after(3000, () => 5000, 5), null)
  assert.equal(after(3000, (i) => (i % 900 < 250 ? 60 : 16.7), 10), null, 'four seconds of loading now and then')
})
test('the picture is drawn smaller to hold the frame rate, larger again when there is time, and does not swing', () => {
  const p = new Pace(), run = (n: number, gap: (share: number) => number, script = 5) => { let changes = 0; for (let i = 0; i < n; i++) if (p.add(gap(p.share), script)) changes++; return changes }
  p.set(LEVELS.high); run(600, () => 25); assert.equal(p.share, LEVELS.high.least); run(3000, () => 16.7); assert.equal(p.share, LEVELS.high.drawn)
  p.set(LEVELS.high); run(600, () => 30, 28); assert.equal(p.share, LEVELS.high.drawn, 'a slow script is not mended by fewer dots')
  // A machine that can hold one step and not the next: after a minute it stays.
  p.set(LEVELS.high); const slow = (s: number) => (s > 0.7 ? 22 : 16.7); run(3600, slow); assert.ok(run(3600, slow) <= 4)
})
test('no light hides the street a rider needs: things 100 m ahead keep nearly all their colour', () => {
  // From 25 mph a rider needs about 30 m to stop on a dry street, with time to react.
  for (const a of AIRS) { assert.ok(seen(SKIES[a], 100) > 0.95, a); assert.ok(seen(SKIES[a], 200) > 0.8, a) }
})
test('one time of day: the sun comes up in the east, stands in the south and goes down in the west, and lamps come on by themselves', () => {
  for (const lat of [37.8, 40.7, 52.1, 40.4]) {
    const am = sunAt(8, lat), noon = sunAt(12.8, lat), pm = sunAt(17, lat)
    assert.ok(am.way[0] > 0.5 && pm.way[0] < -0.5 && noon.way[2] > 0.5 && noon.up > am.up && noon.up > pm.up && pm.up > 0)
    assert.equal(skyAt(13, lat).night, 0); assert.equal(skyAt(23, lat).night, 1); assert.equal(skyAt(2, lat).sunPower > 0, true)
    // Nothing jumps from one minute to the next, but for the lamp, which turns from sun to moon while both are dark.
    for (let h = 0; h < 24; h += 1 / 60) { const a = skyAt(h, lat), b = skyAt(h + 1 / 60, lat); assert.ok(Math.abs(Math.log(a.gain / b.gain)) < 0.08 && Math.abs(a.exposure - b.exposure) < 0.03 && Math.abs(a.night - b.night) < 0.06 && Math.abs(a.sunPower - b.sunPower) < 0.06, `${lat} ${h}`); if (Math.hypot(...a.sun.map((x, i) => x - b.sun[i])) > 0.02) assert.ok(a.sunPower < 0.03 && b.sunPower < 0.03, `${lat} ${h} sun jumps`) }
  }
})
for (const [name, place, least] of [['San Francisco', { load, skip, tile }, 3000], ['Saskatoon', saskatoon, 300], ['New York', newYork, 300]] as const) test(`invented street furniture stands clear of every lane, path and wall in ${name}, tile by tile`, { skip: place.skip }, async () => {
  const { furniture } = await import('../src/world/furniture.ts'), city = place.load(), { size } = city.info.tiles, part = sample(5, 1), have = city.info.tiles.have.filter((_, i) => i % part === 0), tiles = new Map(have.map((k) => [k, place.tile(k)])), edges = new Map<string, Edge[]>(), all: Placed[] = []
  for (const e of city.graph.edges) { const k = tileOf(e.line.place(e.line.length / 2).p, size); edges.set(k, [...(edges.get(k) ?? []), e]) }
  let lamps = 0, poles = 0
  for (const [k, t] of tiles) { const f = furniture(city, t, edges.get(k) ?? []); lamps += f.lamps.length; poles += f.poles.length; for (const [kind, items] of Object.entries(f)) if (kind !== 'wires') all.push(...(items as Placed[])) }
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
