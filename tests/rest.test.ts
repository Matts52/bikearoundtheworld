// How often a picture is made: the rate the player chose, and next to none on a screen where nothing changes.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Rate, type RateChoice, Rest, type Scene } from '../src/app/rest.ts'
import { Store } from '../src/app/save.ts'
import { Pace } from '../src/render/presets.ts'

/** Pictures a second on a screen of so many turns a second, whose turns come up to `shake` ms early or late, after a second to find out. */
const rate = (hertz: number, choice: RateChoice, shake = 0) => {
  const r = new Rate(); let n = 0
  for (let i = 0; i < hertz * 11; i++) if (r.due(1000 + (i * 1000) / hertz + shake * Math.sin(i * 7.3), choice) && i >= hertz) n++
  return n / 10
}
test('the frame rate is the one chosen, on any screen', () => {
  for (const shake of [0, 1]) {
    for (const hz of [50, 60, 75, 120, 144]) assert.equal(rate(hz, 'screen', shake), hz)
    for (const hz of [75, 90, 120, 144, 240]) assert.ok(Math.abs(rate(hz, '60', shake) - 60) < 1, `60 on ${hz}: ${rate(hz, '60', shake)}`)
    for (const hz of [60, 90, 120, 144]) assert.ok(Math.abs(rate(hz, 'half', shake) - hz / 2) < 1, `half of ${hz}: ${rate(hz, 'half', shake)}`)
  }
  for (const hz of [50, 59.94, 60, 60.5]) assert.ok(rate(hz, '60', 1) >= hz - 0.2, `sixty leaves out no turn of a ${hz} Hz screen`)
})
test('half the rate is not taken for a slow machine, and the picture stays sharp', () => {
  const p = new Pace(); p.share = 1
  for (let i = 0; i < 1000; i++) p.add(33.3, 5, 33.3)
  assert.equal(p.share, 1)
  for (let i = 0; i < 1000; i++) p.add(50, 5, 33.3)
  assert.ok(p.share < 1, 'a machine too slow for half still draws smaller')
})

const drawn = (r: Rest, turns: number, scene: Scene, sign = '', fresh = false, more = false) => { let n = 0; for (let i = 0; i < turns; i++) if (r.due(scene, sign, fresh, more)) n++; return n }
test('a still screen settles, then is not drawn until something changes', () => {
  const r = new Rest()
  assert.equal(drawn(r, 120, 'live'), 120)
  assert.equal(drawn(r, 6000, 'still'), 60, 'it settles and rests')
  assert.equal(drawn(r, 600, 'still', 'dusk'), 60, 'a setting changed')
  assert.equal(drawn(r, 300, 'still', 'dusk', true), 300, 'as long as something fades'); assert.equal(drawn(r, 600, 'still', 'dusk'), 59, 'and settles after it')
  assert.equal(drawn(r, 1, 'still', 'dusk', true, true), 1); assert.equal(drawn(r, 600, 'still', 'dusk'), 11, 'less after a tile with others to come')
  r.wake(); assert.equal(r.due('still', 'dusk', false), true)
  assert.equal(r.due('live', '', false), true, 'riding on, the first turn is drawn')
})
test('a covered city is drawn only for what is new, and is there at once when uncovered', () => {
  const r = new Rest(); drawn(r, 60, 'live')
  assert.equal(drawn(r, 1200, 'covered'), 0); assert.equal(drawn(r, 6, 'covered', '', true), 6, 'a tile that has just been built'); assert.equal(drawn(r, 300, 'covered'), 0)
  assert.equal(r.due('still', '', false), true)
})
test('the choice of frame rate is kept, and anything else becomes the screen\'s own', () => {
  const kept = (rate: unknown) => new Store({ getItem: () => JSON.stringify({ version: 2, settings: { rate } }), setItem() {} } as unknown as Storage).data.settings.rate
  assert.equal(kept('half'), 'half'); assert.equal(kept('60'), '60'); assert.equal(kept(undefined), 'screen'); assert.equal(kept(500), 'screen')
})
