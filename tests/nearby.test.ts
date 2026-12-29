// Tiles that come late, fail, or are left behind, and starts that overtake each other.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Nearby } from '../src/app/nearby.ts'
import { Store } from '../src/app/save.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import type { PackTile } from '../src/world/pack.ts'
import { load, skip, tile } from './load.ts'

const at = (lon: number, lat: number): Vec => projection(load().info.origin).toLocal(lon, lat), turn = () => new Promise((ok) => setTimeout(ok, 0))
test('tiles near the rider open once, far ones close, and a failed one is asked for again later', { skip }, async () => {
  const open = new Set<string>(), asked: string[] = []
  let broken = true
  const n = new Nearby(load(), async (key) => { asked.push(key); if (broken) throw new Error('no line'); return tile(key) }, (k) => { assert.ok(!open.has(k), `${k} opened twice`); open.add(k) }, (k) => { assert.ok(open.delete(k)) })
  const here = at(-122.4331, 37.7694), there = at(-122.49, 37.7625)
  n.update(here, 0); await turn(); assert.ok(n.trouble); assert.ok(!n.ready(here))
  const before = asked.length; n.update(here, 0.1); await turn(); assert.ok(!asked.slice(before).some((k) => asked.slice(0, before).includes(k)), 'not at once')
  broken = false
  for (let i = 1; i < 60; i++) { n.update(here, i * 5); await turn() }
  assert.ok(n.ready(here)); assert.ok(!n.trouble)
  for (let i = 60; i < 120; i++) { n.update(there, i * 5); await turn() }
  assert.ok(n.ready(there)); assert.ok(!n.ready(here), 'what is far behind is closed'); assert.ok(open.size < 80, `${open.size}`)
})
test('a start that is overtaken by a later one changes nothing, and nothing moves while streets are fetched', { skip }, async () => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const slow = new Map<string, () => void>(), far = at(-122.49, 37.7625), hold = { on: true }
  const kept = new Map<string, string>(), box = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } as unknown as Storage
  const g = new Game(load(), new Store(box), 1, (key) => (hold.on ? new Promise<PackTile>((ok) => slow.set(key, () => ok(tile(key)))) : tile(key))); Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { settle: async () => {}, rehearse: async () => {}, callCast() {}, raise() {}, raze() {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {}, draw() {} } as unknown as Game['view']
  const first = g.begin(far, 'first', true)
  await turn(); const ticks = g.traffic.time; g.frame(1000); g.frame(1100); assert.equal(g.traffic.time, ticks, 'traffic waits too')
  hold.on = false
  await g.begin(at(-122.4331, 37.7694), 'second'); assert.equal(g.state, 'riding')
  for (const go of slow.values()) go()
  await first; assert.equal(g.state, 'riding'); assert.equal(g.ride?.name, 'second'); assert.ok(!g.auto)
})
