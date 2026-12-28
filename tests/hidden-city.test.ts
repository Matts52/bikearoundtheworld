// A city hidden by its one mark: no pin on the world map, still open from the address bar, and nothing saved in it is lost.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Store } from '../src/app/save.ts'
import { CITIES, cityOf, HOME, listed } from '../src/world/cities.ts'

const FAR = 'saskatoon', city = cityOf(FAR)
test('a hidden city has no pin, opens by its address, and keeps what was saved in it', () => {
  assert.ok(listed().includes(city)); city.hidden = true
  try {
    assert.deepEqual(listed().map((c) => c.id), CITIES.map((c) => c.id).filter((id) => id !== FAR)); assert.ok(listed(FAR).includes(city))
    const kept = new Map([['bike-game', JSON.stringify({ version: 2, city: FAR, settings: {}, rides: [{ id: '1', name: 'x', made: '2026-12-20', metres: 90, climb: 0, seconds: 9, path: [], city: FAR }] })]])
    const s = new Store({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) } } as unknown as Storage)
    assert.equal(s.data.city, HOME); assert.equal(s.data.rides[0].city, FAR); s.write(); assert.match(kept.get('bike-game')!, /"city":"saskatoon"/)
  } finally { delete city.hidden }
})
