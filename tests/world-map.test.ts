import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { around, BOXES, flight, held, MIDDLES, seen, stand, sunAt, xOf, yOf } from '../src/ui/world/chart.ts'
import { told } from '../src/ui/about.ts'
import { clock } from '../src/ui/settings.ts'
import { CITIES, listed } from '../src/world/cities.ts'

const at = CITIES.map((c) => MIDDLES[c.id] ?? c.wander.at)
test('every city stands on the first view of the map, clear of its edges, in wide and square windows', () => {
  for (const tall of [9 / 16, 3 / 4, 1]) { const c = around(at, tall); for (const p of at) { const [u, v] = seen(c, tall, ...p); assert.ok(u > 0.06 && u < 0.94 && v > 0.1 && v < 0.85, `${p} at ${u}, ${v}`) } }
})
test('a new city needs no change to the map: its pin comes from where wandering starts', () => { for (const c of listed()) { const m = MIDDLES[c.id]; if (m) assert.ok(Math.hypot(m[0] - c.wander.at[0], m[1] - c.wander.at[1]) < 0.1, c.id) } })
test('the earth always covers the window, however far one drags or zooms', () => {
  for (const tall of [0.5, 1, 2.2]) for (const c of [{ x: 5.3, y: -3, w: 9 }, { x: -0.2, y: 4, w: 0.0001 }]) { const h = held(c, tall); assert.ok(h.w <= 1 && h.y - (h.w * tall) / 2 >= yOf(80) - 1e-9 && h.y + (h.w * tall) / 2 <= yOf(-62) + 1e-9 && h.x >= 0 && h.x < 1) }
})
test('every city can be pressed on a phone, wherever the map is dragged: one out of view waits at the edge, clear of the others', () => {
  const W = 390, H = 844, tall = H / W, room: [number, number, number, number] = [24, 100, W - 24, H - 36]
  for (const w of [0.03, 0.2, 1]) for (let x = 0; x < 1; x += 0.05) for (const y of [0.2, 0.35, 0.6]) {
    const c = held({ x, y, w }, tall), pins = stand(at.map((p) => { const [u, v] = seen(c, tall, ...p); return { x: u * W, y: v * H } }), room)
    pins.forEach((p, i) => {
      assert.ok(p.x >= room[0] && p.x <= room[2] && p.y >= room[1] && p.y <= room[3], `${CITIES[i].id} outside at ${x}, ${y}, ${w}`)
      if (p.away) for (const o of pins) assert.ok(o === p || Math.hypot(o.x - p.x, o.y - p.y) > 43, `${CITIES[i].id} covered at ${x}, ${y}, ${w}`)
    })
  }
})
test('a flight starts where the map is, only goes down, and ends over the city', () => {
  const from = around(at, 0.56), [lon, lat] = MIDDLES['new-york'], first = flight(from, lon, lat, 0); assert.ok(Math.abs(first.x - from.x) < 1e-9 && Math.abs(first.w - from.w) < 1e-9)
  let w = Infinity; for (let t = 0; t < 40; t += 0.25) { const f = flight(from, lon, lat, t); assert.ok(f.w <= w); w = f.w }
  const last = flight(from, lon, lat, 40); assert.ok(Math.abs(last.x - xOf(lon)) < 1e-9 && last.w * 360 < BOXES[2][1])
})
test('the closer pictures are asked for where the map draws them', () => {
  const rows = JSON.parse(readFileSync(new URL('../pipeline/stock/ledger/world.json', import.meta.url), 'utf8')) as { files: Record<string, { url: string }> }[], files = Object.assign({}, ...rows.map((r) => r.files)) as Record<string, { url: string }>
  for (const [id, [lon, lat]] of Object.entries(MIDDLES)) for (const [name, wide] of BOXES) {
    const [s, w, n, e] = new URL(files[name === 'close' ? `${id}.jpg` : `${id}-${name}.jpg`].url).searchParams.get('BBOX')!.split(',').map(Number), high = wide * Math.cos((lat * Math.PI) / 180)
    for (const [is, want] of [[(w + e) / 2, lon], [(s + n) / 2, lat], [e - w, wide], [n - s, high]]) assert.ok(Math.abs(is - want) < wide / 250, `${id} ${name}: ${is}, not ${want}`)
  }
})
test('noon puts the sun over the city, and the evening to the west of it', () => { assert.equal(sunAt(-74, 12), -74); assert.equal(sunAt(-74, 18), -164); assert.equal(sunAt(-122, 20), 118) })
test('the clock', () => { assert.deepEqual([0, 0.25, 12, 14.5, 23.75].map((x) => clock(x, true)), ['12:00 am', '12:15 am', '12:00 pm', '2:30 pm', '11:45 pm']); assert.equal(clock(9.5, false), '9:30') })
test('About says what is estimated and what nobody checked, city by city', () => {
  const baku = CITIES.find((c) => c.id === 'baku')!; assert.match(told(baku).real.join(' '), /Hills, estimated and not measured: Copernicus/); assert.ok(told(baku).made.includes(baku.drawn!))
  assert.match(told(CITIES[0]).real.join(' '), /Hills, from a survey: USGS/); for (const c of CITIES) assert.match(told(c).made.join(' '), /Traffic, parked cars and everyone/)
})
