// A city hidden by its one mark: no button on the title screen, still open from the address bar, and nothing saved in it is lost. Also what the title says about its sources, and the sea on its map.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { madeIn, Store } from '../src/app/save.ts'
import type { Vec } from '../src/geo/coords.ts'
import { inside } from '../src/geo/polyline.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import { home, origins } from '../src/ui/home.ts'
import { drawMap } from '../src/ui/map.ts'
import type { Screens } from '../src/ui/shell.ts'
import { CITIES, cityOf, type FactSource, HOME } from '../src/world/cities.ts'
import type { City } from '../src/world/city.ts'
import { Ground, type Sea } from '../src/world/ground.ts'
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
/** Just enough of a page for the title screen to be built on. */
class Tag {
  kids: (Tag | string)[] = []; at: Record<string, string> = {}; className = ''; onclick = () => {}
  setAttribute(k: string, v: string) { this.at[k] = v }
  append(...k: (Tag | string)[]) { this.kids.push(...k) }
  get text(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.text)).join(' ') }
  all(cls: string): Tag[] { return this.kids.flatMap((k) => (typeof k === 'string' ? [] : [...(k.className === cls ? [k] : []), ...k.all(cls)])) }
}
/** The title screen of a game: its city buttons, all its words, and where the buttons led. */
function title(game: Game) {
  const was = (globalThis as { document?: unknown }).document, moves: string[] = [], put: Tag[] = []
  Object.assign(globalThis, { document: { createElement: () => new Tag() } })
  try {
    const suggested = game.plan(game.city.settings.ride.stops.map((p) => game.local(p)), 'calm')!, button = (s: string) => { const t = new Tag(); t.append(s); return t }
    home({ game, suggested, move: (id: string) => moves.push(id), shell: { put: (_: string, t: Tag) => put.push(t), button, focus() {} } } as unknown as Screens)
  } finally { Object.assign(globalThis, { document: was }) }
  const buttons = put[0].all('cities')[0].kids as Tag[]
  return { buttons, names: buttons.map((b) => b.text), on: buttons.filter((b) => b.at['aria-pressed'] === 'true').map((b) => b.text), text: put[0].text, moves }
}

test('a marked city has no button on the title screen, and without the mark the button is back', { skip: both }, async () => {
  const home_ = () => title(open(new Store(box()), sf.load())), every = CITIES.filter((c) => !c.hidden).map((c) => c.name), without = every.filter((n) => n !== 'Saskatoon')
  assert.ok(every.includes('Saskatoon')); assert.deepEqual(home_().names, every)
  await hiding(() => {
    const t = home_(); assert.deepEqual(t.names, without); assert.deepEqual(t.on, ['San Francisco'])
  })
  const t = home_(); assert.deepEqual(t.names, every); t.buttons.find((b) => b.text === 'Saskatoon')!.onclick(); assert.deepEqual(t.moves, [FAR])
})
test('a marked city opened by its id shows its own button, pressed, and the way out', { skip: both }, () => hiding(() => {
  assert.equal(cityOf(FAR).id, FAR); const t = title(open(new Store(box())))
  assert.deepEqual(t.on, ['Saskatoon']); assert.ok(t.names.includes('San Francisco')); t.buttons.find((b) => b.text === 'San Francisco')!.onclick(); assert.deepEqual(t.moves, [HOME])
}))
test('what was saved in a city that is hidden now opens without an error, in it and outside it, and the plain address goes to a city on offer', { skip: both }, async () => {
  const disk = box(), store = new Store(disk), g = open(store), stops = g.city.settings.ride.stops, r = g.plan(stops.map((p) => g.local(p)), 'calm')!
  store.data.routes.push({ id: 'r', name: 'Home', ...g.wish(r, null), made: '2026-12-27T10:00:00Z', city: FAR }); store.data.city = FAR; store.setUnits(FAR, 'mph')
  await g.begin(r, 'Over the river'); g.ride!.metres = 500; g.finish(true); store.write()
  assert.equal(new Store(disk).data.city, FAR, 'on offer, it is the city played last')
  await hiding(() => {
    const s = new Store(disk); assert.equal(s.problem + s.notice, ''); assert.equal(s.data.city, HOME); assert.equal(s.units(FAR), 'mph')
    assert.equal(s.data.routes.length, 1); assert.equal(s.data.rides.length, 1); assert.ok(madeIn(s.data.rides[0], FAR))
    // By its address: the same lists, and both can be ridden again.
    const there = open(s); assert.ok(Math.abs(there.again(s.data.routes[0])!.length - r.length) < 10); assert.ok(there.again(s.data.rides[0])); assert.match(title(there).text, /1 saved route, 1 past ride/)
    // In another city they stay out of the way.
    assert.doesNotMatch(title(open(s, sf.load())).text, /saved route|past ride/)
    s.data.city = FAR; s.write(); assert.equal(new Store(disk).data.city, HOME, 'playing it does not make it the city of the plain address'); assert.equal(new Store(disk).data.rides.length, 1)
  })
  const after = new Store(disk); assert.equal(after.data.city, FAR); assert.equal(after.data.routes.length, 1)
})
test('a route file made in a hidden city opens there, and elsewhere says plainly that it is outside', { skip: both }, () => hiding(() => {
  // The shortest way: read back, the lower-stress one of this ride loses most of itself after the riverbank path, hidden or not. That is the matching's fault, in src/route.
  const g = open(new Store(box())), r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'shortest')!, file = toGpx(g.city, r, 'Over the river')
  const back = fromGpx(g.city, g.router, file); assert.ok(Math.abs(back.route.length - r.length) < r.length * 0.05, `${back.route.length} of ${r.length} m`); assert.ok(back.missed < 40)
  const other = open(new Store(box()), sf.load()); assert.throws(() => fromGpx(other.city, other.router, file), /outside the area the game covers/)
}))
test('the title says what it said in the two cities with records, and in one without them names the map, its date and the estimate', { skip: both }, () => {
  const start = 'Streets, hills and bikeways come from public records; some are old or incomplete. '
  assert.equal(origins(sf.load()), `${start}Street trees stand where the city records them, at sizes estimated from their trunks.`)
  assert.equal(origins(saskatoon.load()), `${start}Trees stand where a height survey found them; their kinds are not known.`)
  const c = sf.load(), map: FactSource = { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' }, facts = { ...Object.fromEntries(Object.keys(c.settings.facts).map((k) => [k, map])), ground: { name: 'a model', kind: 'model', date: '2015', silence: 'unknown' } } as City['settings']['facts']
  const said = origins({ ...c, settings: { ...c.settings, facts } })
  assert.equal(said, `Streets and bikeways come from OpenStreetMap, as it was on ${c.info.sources.streets.taken}; some are old or incomplete. Hills are estimated from a model, not measured. Trees stand where OpenStreetMap shows them, at assumed sizes.`)
})
test('on the scout map low land is land and the bay is sea, by the mapped shore and not by height', () => {
  const G = { x: -200, y: -200, step: 2, nx: 201, ny: 201 }, bay: Vec[] = [[50, -300], [300, -300], [300, 300], [50, 300]]
  /** Which places on the map are painted as water, for ground at one height. */
  const map = (z: number, sea?: Sea) => {
    const wet: [number, number, number, number][] = [], filled: Vec[][] = [], none = () => {}; let rings: Vec[][] = []
    const ctx = { canvas: { width: 400 }, fillStyle: '', setTransform: none, translate: none, rotate: none, scale: none, fillRect(x: number, y: number, w: number, h: number) { if (this.fillStyle === '#b5cfdc') wet.push([x, y, w, h]) },
      beginPath() { rings = [] }, moveTo(x: number, y: number) { rings.push([[x, y]]) }, lineTo(x: number, y: number) { rings.at(-1)!.push([x, y]) }, closePath: none, fill(rule: string) { if (this.fillStyle === '#b5cfdc') { assert.equal(rule, 'evenodd'); filled.push(...rings) } } }
    const city = { info: { bounds: [-200, -200, 200, 200], boxes: [[-200, -200, 200, 200]] }, streets: { areas: [], tracks: [] }, graph: { near: () => [] }, ground: new Ground([{ z: new Int16Array(G.nx * G.ny).fill(z * 100), g: G }], 0, [], undefined, sea) }
    drawMap(ctx as unknown as CanvasRenderingContext2D, { city, router: {}, store: { data: { pins: [] } }, auto: true, ride: null } as unknown as Game, 400, 400, { x: 0, y: 0, k: 1, turn: 0 })
    return (x: number, y: number) => wet.some(([l, b, w, h]) => x >= l && x < l + w && y >= b && y < b + h) || filled.filter((r) => inside([x, y], r)).length % 2 === 1
  }
  const low = map(-20, { rings: [bay], level: -28 }); assert.ok(!low(-100, 0), 'land at -20 m is land'); assert.ok(low(120, 0), 'the bay is sea')
  assert.ok(!map(-20)(0, 0), 'no sea, no water'); assert.ok(map(0, { below: 0.7 })(0, 0)); assert.ok(!map(1, { below: 0.7 })(0, 0))
})
