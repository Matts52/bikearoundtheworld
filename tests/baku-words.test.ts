// The words about facts, for a city with official records and for one without any, and names typed on an English keyboard.
// What San Francisco, Saskatoon and New York said before every fact named its own source is kept in fixtures/words.json, letter for letter.
// Recorded on 2026-12-27 from main at 47a62ca, by its own code and packs, before the two were merged. Recorded again only when a pack or a sentence is meant to change, and then read by a person: WORDS=write node --test tests/baku-words.test.ts
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Game } from '../src/app/game.ts'
import type { Vec } from '../src/geo/coords.ts'
import { projection } from '../src/geo/coords.ts'
import { toGpx } from '../src/route/gpx.ts'
import { type Route, Router } from '../src/route/router.ts'
import { Search } from '../src/route/search.ts'
import { credit, factTable } from '../src/ui/facts.ts'
import { CITIES, type CitySettings, type FactKind, type FactSource } from '../src/world/cities.ts'
import { type City, openCity } from '../src/world/city.ts'
import { evidence, sourceOf } from '../src/world/evidence.ts'
import type { Dir } from '../src/world/graph.ts'
import { PACK_VERSION, type PackCity, type PackEdge, packGrids, type PackInfo, type PackStreets, type StreetName } from '../src/world/pack.ts'
import { findPlaces, type Place } from '../src/world/places.ts'
import { bakuJunction, bakuOsm, JUNCTIONS } from './baku-fixture.ts'
import * as home from './load.ts'
import { newYork, saskatoon } from './load.ts'

// Just enough of a page to read the words off: text of its own for each cell, one line for each row.
class Node_ {
  tag: string; kids: (Node_ | string)[] = []; className = ''; href = ''
  constructor(tag: string) { this.tag = tag }
  setAttribute(k: string, v: string) { if (k === 'href') this.href = v }
  append(...kids: (Node_ | string)[]) { this.kids.push(...kids) }
  text(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.text())).join(this.tag === 'tr' ? ' | ' : this.tag === 'table' ? '\n' : '') + (this.href ? ` <${this.href}>` : '') }
}
Object.assign(globalThis, { document: { createElement: (tag: string) => new Node_(tag) } })
const text = (node: unknown) => (node as Node_).text()

const panel = (city: City, id: number) => ([1, -1] as Dir[]).map((dir) => text(factTable({ city } as Game, city.graph.edges[id], dir)).split('\n'))
const credits = (city: City) => text(credit({ city } as Game))
/** The note in an exported route. The route is made up, so nothing here depends on how one is found. */
const note = (city: City, atLeast: boolean) => toGpx(city, { pts: city.graph.edges[0].line.pts, z0: undefined, watch: [], atLeast } as unknown as Route, 'x').match(/<desc>(.*?)<\/desc>/)![1]
const hash = (s: string) => createHash('sha256').update(s).digest('hex')

interface Said { streets: Record<string, string[][]>; every: string; notes: string[]; credits: string; searches: Record<string, { first: string[]; all: string }> }
const FILE = new URL('fixtures/words.json', import.meta.url)
const SEARCHES: Record<string, string[]> = {
  'sf-wiggle': ['', 'haight scott', 'scott st & haight st', 'market', 'duboce park', 'cafe', 'church', 'church church', '19th ave', 'golden gate park', 'bike shop', 'lycee francais', 'taqueria', 'suppenkuche', "patricia's green", 'the mill', 'toilets', '三藩市', 'pho phu quoc', 'xq'],
  saskatoon: ['', 'broadway main', 'main & broadway', 'broadway', 'bessborough', 'victoria park', 'cafe', '20th', '2nd ave s', 'five corners', 'oskayak', 'pawatetan', 'thai express', 'mac', 'library', 'bus', 'college dr', 'shop', 'kiwanis', 'xq'],
  'new-york': ['', 'broadway canal', 'canal & broadway', 'broadway', 'delancey', 'brooklyn bridge', 'washington square park', 'cafe', '1st ave', 'e houston st', 'jay st', 'katz', 'tompkins square', 'navy yard', 'pizza', 'bike shop', 'library', 'subway', 'toilets', 'xq'],
}
const said = (city: City, streets: number[]): Said => {
  const start: Vec = projection(city.info.origin).toLocal(...city.settings.ride.stops[0]), search = new Search(city, new Router(city)), whole = createHash('sha256')
  for (const e of city.graph.edges) whole.update(JSON.stringify(panel(city, e.id)))
  return {
    streets: Object.fromEntries(streets.map((id) => [id, panel(city, id)])), every: whole.digest('hex'), notes: [note(city, false), note(city, true)], credits: credits(city),
    searches: Object.fromEntries(SEARCHES[city.info.id].map((t) => { const all = search.find(t, start).map((n) => `${n.name} | ${n.detail} | ${n.p.map((x) => x.toFixed(1))} | ${n.place?.id ?? ''}`); return [t, { first: all.slice(0, 6), all: `${all.length} ${hash(all.join('\n'))}` }] })),
  }
}
/** Twenty streets that between them say as much as twenty can: each adds the most lines nobody said yet. */
const twenty = (city: City): number[] => {
  const lines = city.graph.edges.filter((e) => e.src.kind !== 'freeway').map((e) => ({ id: e.id, say: new Set(panel(city, e.id).flat().map((l) => l.replace(/\d+/g, '0'))) })), heard = new Set<string>(), out: number[] = []
  while (out.length < 20) { const news = (l: (typeof lines)[number]) => [...l.say].filter((s) => !heard.has(s)).length, best = lines.filter((l) => !out.includes(l.id)).map((l) => ({ l, n: news(l) })).sort((a, b) => b.n - a.n || a.l.id - b.l.id)[0].l; out.push(best.id); for (const s of best.say) heard.add(s) }
  return out
}
const packs = { skip: home.skip || saskatoon.skip || newYork.skip }
if (process.env.WORDS === 'write') writeFileSync(FILE, `${JSON.stringify(Object.fromEntries([home.load(), saskatoon.load(), newYork.load()].map((c) => [c.info.id, said(c, twenty(c))])), null, 1)}\n`)

test('San Francisco, Saskatoon and New York say what they said before, letter for letter', packs, () => {
  const was: Record<string, Said> = JSON.parse(readFileSync(FILE, 'utf8'))
  for (const city of [home.load(), saskatoon.load(), newYork.load()]) {
    const before = was[city.info.id], ids = Object.keys(before.streets).map(Number), now = said(city, ids); assert.equal(ids.length, 20); assert.equal(Object.keys(before.searches).length, 20)
    assert.deepEqual(now.streets, before.streets); assert.deepEqual(now.notes, before.notes); assert.equal(now.credits, before.credits); assert.deepEqual(now.searches, before.searches)
    assert.equal(now.every, before.every, 'a street outside the twenty reads differently')
  }
})

// Baku, from the fixture. Its streets, limits, lights and signs are the map's; the settings are made up for this test and name no city record. pipeline/build.ts does not run here.
const TAKEN = '2026-12-27', map: FactSource = { name: 'OpenStreetMap', kind: 'map', silence: 'unknown' }, LAW: FactSource = { name: 'Law on Road Traffic, No. 517-IQ', kind: 'law', date: '1998-07-03', silence: 'unknown' }
const FACTS: CitySettings['facts'] = { ground: { name: 'a radar model', kind: 'model', date: '2015', silence: 'unknown' }, bikeways: map, speeds: map, usual: LAW, signals: map, signs: map, buildings: map, trees: map }
/** `more` changes the settings. The city is in the list only while it is opened. */
function baku(more: Partial<CitySettings> = {}, names?: Record<string, StreetName>, places: Place[] = []): City {
  const { toLocal } = projection({ lon: 49.845, lat: 40.374 }), ways = bakuOsm().filter((w) => w.type === 'way' && w.tags!.highway && !['steps', 'footway', 'pedestrian'].includes(w.tags!.highway)), uses = new Map<number, number>()
  for (const w of ways) w.nodes!.forEach((n, i) => uses.set(n, (uses.get(n) ?? 0) + (i === 0 || i === w.nodes!.length - 1 ? 2 : 1)))
  const nodes: Vec[] = [], at = new Map<number, number>(), edges: PackEdge[] = [], speed: PackCity['speed'] = {}, bike: PackCity['bike'] = {}, node = (id: number, p: Vec) => { let n = at.get(id); if (n === undefined) { n = nodes.push(p) - 1; at.set(id, n) } return n }
  for (const w of ways) {
    const t = w.tags!, pts = w.geometry!.map((g): Vec => toLocal(g.lon, g.lat)), path = t.highway === 'cycleway', one = t.oneway === 'yes'
    for (let i = 0, j = 1; j < pts.length; j++) if (uses.get(w.nodes![j])! > 1) {
      const id = edges.length, lanes = Number(t.lanes ?? 0)
      edges.push({ a: node(w.nodes![i], pts[i]), b: node(w.nodes![j], pts[j]), way: w.id, name: t.name ?? '', kind: path ? 'path' : 'street', cls: t.highway, pts: pts.slice(i, j + 1), fwd: lanes || 1, back: one ? 0 : 1, mid: 0, busF: 0, busB: 0, lanesKnown: lanes > 0, oneway: one, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: null, parkR: null, roomL: 12, roomR: 12, bridge: false, crossF: false, crossB: false })
      if (t.maxspeed) speed[id] = { mph: Number(t.maxspeed) / 1.609344, assumedDefault: false, date: w.timestamp?.slice(0, 10) ?? TAKEN }
      if (Object.entries(t).some(([k, v]) => /^cycleway(:right)?$/.test(k) && v === 'track')) bike[id] = { f: { type: 'separated', parkingBarrier: false, barrier: '', year: 0, disputed: false, date: '' }, b: null }
      i = j
    }
  }
  const signal = bakuJunction('signal').lonLat, stop = at.get(JUNCTIONS.stop)!, xs = nodes.map((p) => p[0]), ys = nodes.map((p) => p[1]), bounds: PackInfo['bounds'] = [Math.min(...xs) - 50, Math.min(...ys) - 50, Math.max(...xs) + 50, Math.max(...ys) + 50]
  const ground = { x: bounds[0], y: bounds[1], step: 50, nx: Math.ceil((bounds[2] - bounds[0]) / 50) + 2, ny: Math.ceil((bounds[3] - bounds[1]) / 50) + 2 }
  const info = { version: PACK_VERSION, id: 'baku-words', origin: { lon: 49.845, lat: 40.374 }, bounds, boxes: [bounds], ground: [ground], tiles: { size: 200, have: [] }, sources: { streets: { name: 'OpenStreetMap', licence: 'ODbL 1.0', taken: TAKEN, url: '' }, ground: { name: 'a radar model', licence: '', taken: TAKEN, url: '' } } } as unknown as PackInfo
  const data: PackCity = { bike, speed, signals: [toLocal(...signal)], stops: [{ node: stop, edge: edges.findIndex((e) => e.b === stop) }], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }
  const streets: PackStreets = { nodes, edges, ...(names ? { names } : {}), tracks: [], areas: [], walks: [], places }
  CITIES.push({ ...CITIES[0], id: 'baku-words', name: 'Baku', units: 'km/h', speed: 60 / 1.609344, facts: FACTS, ...more })
  try { return openCity(info, streets, data, packGrids([{ z: new Int16Array(ground.nx * ground.ny).fill(-2000), nx: ground.nx }]).buffer as ArrayBuffer, new ArrayBuffer(0)) } finally { CITIES.pop() }
}
const facts = (city: City) => city.graph.edges.filter((e) => e.src.kind !== 'freeway').flatMap((e) => ([1, -1] as Dir[]).flatMap((dir) => evidence(city, e, dir).map((f) => ({ ...f, on: `${city.info.id} ${e.id} ${dir}: ${f.what}`, dir, e }))))
const sources = (city: City, all = facts(city)) => { for (const f of all) if (f.how !== 'unknown') assert.ok(f.source && /\d{4}/.test(f.date), `${f.on}, ${f.how}: ${f.source}, ${f.date}`); return all }

test('every fact is unknown or has a source and a date', packs, () => { for (const c of [home.load(), saskatoon.load(), baku()]) assert.ok(sources(c).length > 300) })
test('without a city record nothing is called one, and what the map does not show is not known', () => {
  const city = baku(), all = sources(city), of = (what: string) => all.filter((f) => f.what === what), said = [...new Set(all.map((f) => `${f.value} ${f.source} ${f.date}`))]
  assert.ok(all.every((f) => f.how !== 'recorded')); assert.deepEqual(said.filter((s) => /city|record/i.test(s)), []); assert.ok(city.graph.edges.every((e) => !/city|record/i.test(JSON.stringify(panel(city, e.id)))))
  for (const f of all) if (f.how === 'mapped') assert.deepEqual([f.source, f.date], ['OpenStreetMap', TAKEN], f.on)
  for (const kind of Object.keys(FACTS) as FactKind[]) assert.match(sourceOf(city, kind).date, /^\d{4}/, kind)
  const next = of('Next junction'); for (const v of ['Traffic light', 'You have a stop sign', 'Not known who must stop: the map shows no sign or light for you. Be ready to']) assert.ok(next.some((f) => f.value === v), v)
  assert.ok(!next.some((f) => /^No sign/.test(f.value))); assert.ok(next.filter((f) => /^Not known/.test(f.value)).every((f) => f.how === 'unknown' && f.source === 'OpenStreetMap' && f.date === TAKEN))
  const way = of('Bikeway, your way'); assert.ok(way.some((f) => f.value === 'Separated bikeway' && f.how === 'mapped')); assert.ok(way.some((f) => f.value === 'Not known: the map shows none' && f.how === 'unknown')); assert.ok(!way.some((f) => /^None/.test(f.value)))
})
test('the limit where none is posted names its law and its number, and does not pass for a posted one', () => {
  const law = '60 km/h by law where none is posted (Law on Road Traffic, No. 517-IQ, 1998-07-03)', limits = facts(baku()).filter((f) => f.what === 'Speed limit'), open = limits.filter((f) => f.how === 'unknown')
  assert.ok(open.length > 4 && open.length < limits.length); for (const f of open) assert.ok(f.value.startsWith(`Not known: none on the map here. ${law}`), f.value)
  assert.ok(limits.some((f) => f.value === '30 km/h' && f.how === 'mapped')); assert.ok(!open.some((f) => /is assumed/.test(f.value)), 'and names no other number: the score is a range')
  // A pack that writes the default down as an assumed limit says the same.
  const city = baku(), e = city.graph.edges.find((x) => x.speed)!; e.speed = { mph: 60 / 1.609344, assumedDefault: true, date: TAKEN }; const f = evidence(city, e, 1).find((x) => x.what === 'Speed limit')!; assert.equal(f.how, 'unknown'); assert.ok(f.value.includes(law))
})
test('an exported route and the credits name who said what', () => {
  const city = baku()
  assert.equal(note(city, false), 'Planned in a game. Streets from OpenStreetMap, downloaded 2026-12-27; bikeways, speeds, signals and stop signs from OpenStreetMap too, which does not show them all. Speed limit: 60 km/h by law where none is posted (Law on Road Traffic, No. 517-IQ, 1998-07-03). Heights are estimates, fitted to the streets from measurements made from orbit. Do not plan a hard climb on them. Streets change: check signs and conditions as you ride. Stress levels are estimates, not a promise. Turn bans come from the map and may be incomplete.')
  assert.equal(credits(city), '\u00a9 OpenStreetMap contributors <https://www.openstreetmap.org/copyright>. Ground, estimated: a radar model.')
  assert.match(credits(baku({ facts: { ...FACTS, trees: { name: 'a canopy map', kind: 'model', date: '2020', silence: 'unknown' } } })), /Ground, estimated: a radar model\. Trees: a canopy map\.$/)
  // Each kind keeps its own source where a city and the map share the work.
  const mixed = baku({ facts: { ...FACTS, signals: { name: 'City of X', kind: 'city record', date: '2024', silence: 'none' } } }); assert.match(note(mixed, false), /; bikeways, speeds and stop signs from OpenStreetMap too, which does not show them all; signals from City of X, records of 2024\./); assert.match(credits(mixed), /City data: City of X\./)
})

// Names as they are on the map, apart from İçərişəhər, which the fixture does not hold.
const place = (id: string, name: string, more: Partial<Place> = {}): Place => ({ id, name, kind: 'sight', what: 'historic place', p: [0, 0], door: [0, 0], street: '', date: TAKEN, ...more })
const PLACES = [place('n1', 'İçərişəhər', { kind: 'stop', what: 'station' }), place('w299418016', 'Qız Qalası', { alt: 'Maiden Tower' }), place('w222091561', 'Bakı Slavyan Universiteti', { alt: 'Baku Slavic University' }), place('n2', '28 May', { kind: 'stop', what: 'station' }), place('n3', 'Şəhidlər Xiyabanı'), place('n4', 'Kafe', { kind: 'food', what: 'cafe', street: 'Nizami küçəsi' })]
test('BUG-4: an English keyboard finds Azerbaijani names, as they are written and as English spells them', () => {
  const first = (typed: string) => findPlaces(PLACES, typed, [0, 0])[0]?.name
  for (const [typed, name] of [['icerisheher', 'İçərişəhər'], ['icherisheher', 'İçərişəhər'], ['iceriseher', 'İçərişəhər'], ['icheri', 'İçərişəhər'], ['içərişəhər', 'İçərişəhər'], ['İÇƏRİŞƏHƏR'.normalize('NFD'), 'İçərişəhər'], ['qiz qalasi', 'Qız Qalası'], ['giz galasi', 'Qız Qalası'], ['maiden tower', 'Qız Qalası'], ['baki', 'Bakı Slavyan Universiteti'], ['baku', 'Bakı Slavyan Universiteti'], ['28 may', '28 May'], ['sehidler xiyabani', 'Şəhidlər Xiyabanı'], ['shahidlar khiyabani', 'Şəhidlər Xiyabanı'], ['cafe nizami kucesi', 'Kafe']]) assert.equal(first(typed), name, typed)
  assert.equal(first('church'), undefined); assert.deepEqual(findPlaces(PLACES, ' ', [0, 0]), [])
  // Only for names that need it: a church does not sound like a curc, nor a shop like a sop.
  assert.deepEqual(findPlaces([place('a', 'Church'), place('b', 'Quince')], 'curc', [0, 0]), []); assert.deepEqual(findPlaces([place('b', 'Quince')], 'guince', [0, 0]), [])
})
test('BUG-4: crossings are found by the same rule, and by the other names of a street', () => {
  const open = (names?: Record<string, StreetName>) => { const c = baku({}, names, PLACES); return new Search(c, new Router(c)) }, crossing = (s: Search, typed: string) => s.find(typed).filter((n) => /^Crossing/.test(n.detail)).map((n) => n.name)
  const one = open(), nizami = crossing(one, 'nizami küçəsi'); assert.ok(nizami.length > 0 && nizami.every((n) => n.includes('Nizami küçəsi')), `${nizami}`)
  for (const typed of ['nizami kucesi', 'nizami kuchesi', 'NIZAMI KUCESI']) assert.deepEqual(crossing(one, typed), nizami, typed)
  assert.equal(one.find('icherisheher')[0].name, 'İçərişəhər'); assert.equal(one.find('28 may')[0].name, '28 May')
  assert.deepEqual(crossing(one, 'nizami street'), []); assert.deepEqual(crossing(one, 'torgovaya'), [])
  const both = open({ 'Nizami küçəsi': { en: 'Nizami Street', alt: 'Torgovaya; Торговая улица' } }); for (const typed of ['nizami street', 'nizami st', 'torgovaya', 'торговая', 'nizami kucesi']) { const found = crossing(both, typed); assert.ok(found.length === nizami.length && found.every((n) => n.includes('Nizami küçəsi')), `${typed}: ${found}`) } // one word alone does not turn a crossing round, as before
})
