// The start of a ride: its work is cut into slices and moved off the page's thread, and must come to the same as before.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { nobody } from '../src/render/crew.ts'
import { FAR, portrait } from '../src/render/portrait.ts'
import { FORMS, grow } from '../src/render/grow.ts'
import { stack } from '../src/render/sheet-worker.ts'
import { projection, type Vec } from '../src/geo/coords.ts'
import { Traffic } from '../src/sim/traffic.ts'
import { pavementOf } from '../src/world/pavement.ts'
import { load, skip, somewhere, tile } from './load.ts'

const at = (lon: number, lat: number): Vec => projection(load().info.origin).toLocal(lon, lat)
const game = () => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const box = { getItem: () => null, setItem() {}, removeItem() {} } as unknown as Storage, g = new Game(load(), new Store(box), 1, async (key) => tile(key))
  g.view = { settle: async () => {}, raise() {}, raze() {}, setRoute() {}, setMarkers() {}, setLabels() {}, cut() {}, draw() {} } as unknown as Game['view']
  return g
}
test('traffic that is warmed up in slices stands exactly where it stands when warmed up at once', { skip }, async () => {
  const g = game(); await g.begin(at(-122.4331, 37.7694), 'one')
  const whole = new Traffic(g.city.graph, 1, 0, 0, 0, g.city.ground), had = g.traffic; g.traffic = whole; (g as unknown as { crowd(): void }).crowd(); whole.fill(g.bike)
  for (let i = 0; i < 90; i++) whole.step(1 / 30, { ...g.bike, v: 0 })
  assert.ok(had.vehicles.length > 5); assert.equal(had.time, whole.time)
  assert.deepEqual(had.vehicles.map((v) => [v.id, v.p]), whole.vehicles.map((v) => [v.id, v.p]))
})
test('the quick look at a sidewalk says the same as the whole answer', { skip }, () => {
  const city = load(), walk = pavementOf(city); for (const k of city.info.tiles.have.slice(0, 40)) walk.open(k, tile(k))
  let seed = 7; const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  for (let i = 0; i < 4000; i++) { const [x, y] = somewhere(chance), a = walk.at(x, y), b = walk.look(x, y); assert.deepEqual(a === null ? null : { ...a }, b === null ? null : { ...b }) }
})
test('a sheet of pictures becomes a stack, each picture whole, solid where the other sheet says so', () => {
  // Two across, two down, each 2 dots wide; every dot holds the number of its picture.
  const w = 4, data = new Uint8Array(w * 4 * 4), solid = new Uint8Array(w * 4 * 4); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { data[(y * w + x) * 4] = (y >> 1) * 2 + (x >> 1); solid[(y * w + x) * 4] = 100 + (y >> 1) * 2 + (x >> 1) }
  const s = stack({ data, w }, 2, 4, { data: solid }); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { assert.equal(s[(k * 4 + i) * 4], k); assert.equal(s[(k * 4 + i) * 4 + 3], 100 + k) }
})
test('the flat picture of a tree has a crown and is the same each time', () => {
  const n = 32, data = new Uint8Array(n * n * 4 * 64).fill(200), sprays = () => ({ data, n, small: new Map() }), tree = grow('elm', 0).mid, form = FORMS.elm
  const a = portrait(sprays(), 0, tree, form); assert.equal(a.length, FAR.wide * FAR.high * 4); let full = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 128) full++
  assert.ok(full > 1000, `${full} dots`); assert.deepEqual(a, portrait(sprays(), 0, tree, form))
})
test('the nobodies that stand in for people while programs are made have no empty picture: WebGL 2 refuses those', () => {
  const c = nobody(); for (const t of [c.corners, c.ids, c.poses, c.skins]) { const { width, height, data } = t.image as unknown as { width: number; height: number; data: ArrayLike<number> }; assert.ok(width > 0 && height > 0 && data.length > 0, `${width} by ${height}`) }
})
