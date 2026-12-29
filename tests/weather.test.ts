// The weather: each city's own, what the player chooses, and that none of it hides what a rider must see in time.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import { DEFAULTS, Store } from '../src/app/save.ts'
import { DIM, NEAR_BANK, seen, skyAt, weathered } from '../src/render/presets.ts'
import { EVERGREEN } from '../src/render/season.ts'
import { dry, holds } from '../src/render/snow.ts'
import { vents, Weather } from '../src/render/weather.ts'
import { CITIES } from '../src/world/cities.ts'
import { LEAST, ownWeather, OWN, shownIn, type Sort, steams, WEATHERS } from '../src/world/weather.ts'
import { load, newYork, skip } from './load.ts'

const SORTS: Sort[] = [...WEATHERS, 'hills'], HOURS = [0, 6.5, 9, 14.5, 18.5, 22]
const box = (settings?: object) => { const m = new Map(settings ? [['bike-game', JSON.stringify({ version: 2, settings })]] : []); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } as unknown as Storage }

test('every city has weather of its own, and only New York has steam', () => {
  assert.deepEqual(CITIES.map((c) => c.id).filter((id) => !OWN[id]), [])
  assert.deepEqual(CITIES.map((c) => ownWeather(c.id).sort), ['hills', 'snow', 'clear', 'dust'])
  for (const c of CITIES) assert.equal(shownIn(c.id, undefined, 1, true).steam, c.id === 'new-york')
  assert.equal(shownIn('new-york', undefined, 1, false).steam, false); assert.equal(shownIn('new-york', 'snow', 1, true).steam, true)
  assert.equal(shownIn('sf-wiggle', 'clear', 1, true).sort, 'clear')
})
test('no weather hides the street a rider needs, however strong and at any hour', () => {
  for (const sort of SORTS) for (const much of [LEAST, 0.6, 1]) for (const h of HOURS) {
    const s = weathered(skyAt(h, 40), { sort, much }), { bank } = s.weather ?? {}, left = (m: number) => seen(s, m) * Math.exp(-Math.max(0, m - NEAR_BANK) * (bank?.thick ?? 0))
    // From 25 mph a rider needs about 30 m to stop on a dry street, with time to react.
    assert.ok(left(60) > 0.95 && left(100) > 0.75 && left(200) > 0.35, `${sort} ${much} at ${h}: ${left(60)} ${left(100)} ${left(200)}`)
    for (const v of [s.gain, s.exposure, s.sunPower, s.clear, s.hidden, s.night]) assert.ok(Number.isFinite(v) && v >= 0)
    assert.ok(s.hidden > s.clear && s.night <= 1)
    assert.equal(s.night > DIM, skyAt(h, 40).night > DIM, `${sort} at ${h} would switch the bike's lamp, and with it every program`)
  }
})
test('a clear day is the day it was, and more of a weather is never less of it', () => {
  const s = skyAt(14.5, 52); assert.equal(weathered(s, { sort: 'clear', much: 1 }), s)
  for (const sort of SORTS.slice(1)) { const [a, b] = [0.3, 0.9].map((much) => weathered(s, { sort, much })); assert.ok(b.hidden <= a.hidden && b.sunPower <= a.sunPower, sort); assert.ok((b.weather?.white ?? 0) >= (a.weather?.white ?? 0) && (b.weather?.bank?.thick ?? 0) >= (a.weather?.bank?.thick ?? 0), sort) }
})
test('weather is kept for each city by itself, and nonsense in a save is left out', () => {
  assert.deepEqual(new Store(box({ hour: 9 })).data.settings.weatherIn, {}); assert.equal(new Store(box({ hour: 9 })).data.settings.steam, true)
  const s = new Store(box({ weatherIn: { saskatoon: 'clear', baku: 'frogs', atlantis: 'fog' }, much: 7, steam: false })).data.settings
  assert.deepEqual(s.weatherIn, { saskatoon: 'clear' }); assert.equal(s.much, 1); assert.equal(s.steam, false)
  const keep = box(), a = new Store(keep); a.data.settings.weatherIn['new-york'] = 'snow'; a.write()
  assert.deepEqual(new Store(keep).data.settings.weatherIn, { 'new-york': 'snow' }); assert.deepEqual(DEFAULTS.weatherIn, {}, 'the defaults are not written to')
})
test('snow reaches every lit material through one hook, and what stays dry has a program of its own', () => {
  const make = () => new THREE.MeshStandardNodeMaterial(), hook = (THREE.MeshStandardNodeMaterial.prototype as unknown as { setupDiffuseColor: object }).setupDiffuseColor
  for (const M of [THREE.MeshPhysicalNodeMaterial, THREE.MeshSSSNodeMaterial]) assert.equal((new M() as unknown as { setupDiffuseColor: object }).setupDiffuseColor, hook)
  assert.notEqual(dry(make()).customProgramCacheKey(), make().customProgramCacheKey()); assert.notEqual(dry(make()).customProgramCacheKey(), holds(make(), 0.5).customProgramCacheKey())
  assert.ok(EVERGREEN.has('spruce') && EVERGREEN.has('pine') && !EVERGREEN.has('elm') && !EVERGREEN.has('plum'))
})
test('steam rises from streets of Manhattan only, never on a bridge, and always from the same places', { skip: newYork.skip }, () => {
  const city = newYork.load(), all = vents(city), { graph, ground } = city
  assert.ok(all.length > 40, `${all.length} vents`); assert.deepEqual(vents(city), all)
  for (const at of [[-73.9612, 40.7149], [-73.9893, 40.7031], [-73.96658, 40.71512], [-73.9750, 40.6980]] as [number, number][]) assert.equal(steams('new-york', at), false, 'Brooklyn')
  for (const at of [[-73.9845, 40.7272], [-73.9983, 40.7167], [-73.9934, 40.7199]] as [number, number][]) assert.equal(steams('new-york', at), true, 'Manhattan')
  for (const v of all) {
    assert.ok(Math.abs(v.z - ground.height(v.p[0], v.p[1], v.z)) < 1)
    assert.ok([...graph.around(v.p, 20)].some((e) => e.src.kind === 'street' && !e.src.bridge && e.line.nearest(v.p).d < Math.max(e.section.left, e.section.right)), `${v.p} is on a roadway`)
  }
})
test('flakes and steam are two draws within their allowance, and gone when not wanted', { skip: newYork.skip }, () => {
  const w = new Weather(newYork.load()), shown = () => (w.group.children as THREE.Mesh<THREE.InstancedBufferGeometry>[]).filter((m) => m.visible), v = vents(newYork.load())[0]
  w.update(v.p, 0, 0); assert.equal(shown().length, 0)
  w.update(v.p, 1, 1); assert.equal(shown().length, 2); assert.ok(shown().reduce((t, m) => t + m.geometry.instanceCount * 2, 0) <= 9000)
  w.update([v.p[0] + 1e5, v.p[1]], 0, 1); assert.equal(shown().length, 0, 'far from any vent')
})
test('no steam in San Francisco', { skip }, () => assert.equal(vents(load()).length, 0))
