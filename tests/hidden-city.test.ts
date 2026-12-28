// A city hidden by its one mark: no button on the title screen, still open from the address bar, and nothing saved in it is lost. Also what the title says about its sources, and the sea on its map.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { madeIn, Store } from '../src/app/save.ts'
import { cityOf, HOME } from '../src/world/cities.ts'
import * as sf from './load.ts'
import { saskatoon } from './load.ts'

const FAR = 'saskatoon', both = sf.skip || saskatoon.skip
const box = (was: Record<string, string> = {}) => ({ was, getItem: (k: string) => was[k] ?? null, setItem: (k: string, v: string) => { was[k] = v } }) as unknown as Storage & { was: Record<string, string> }
/** Puts the mark on Saskatoon, and takes it off again whatever happens. */
async function hiding(f: () => void | Promise<void>) { const c = cityOf(FAR); c.hidden = true; try { await f() } finally { delete c.hidden } }
const open = (store: Store, city = saskatoon.load()) => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const g = new Game(city, store, 1, city.info.id === HOME ? sf.tile : saskatoon.tile); Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { raise() {}, raze() {}, settle: async () => {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {} } as unknown as Game['view']
  return g
}

test('what was saved in a city that is hidden now opens without an error, in it and outside it, and the plain address goes to a city on offer', { skip: both }, async () => {
  const disk = box(), store = new Store(disk), g = open(store), start = g.local(g.city.settings.ride.stops[0])
  store.data.city = FAR; store.setUnits(FAR, 'mph')
  await g.begin(start, 'Over the river'); g.ride!.metres = 500; g.keepRide(); store.write()
  assert.equal(new Store(disk).data.city, FAR, 'on offer, it is the city played last')
  await hiding(() => {
    const s = new Store(disk); assert.equal(s.problem + s.notice, ''); assert.equal(s.data.city, HOME); assert.equal(s.units(FAR), 'mph')
    assert.equal(s.data.rides.length, 1); assert.ok(madeIn(s.data.rides[0], FAR))
    s.data.city = FAR; s.write(); assert.equal(new Store(disk).data.city, HOME, 'playing it does not make it the city of the plain address'); assert.equal(new Store(disk).data.rides.length, 1)
  })
  const after = new Store(disk); assert.equal(after.data.city, FAR)
})
