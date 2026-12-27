// What the player sees and hears of what nobody knows: dots, "about", "not known", names in two languages and streets for walking (docs/design/baku-unknown-and-estimated.md, "Tests").
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Names } from '../src/app/names.ts'
import { DEFAULTS, Store } from '../src/app/save.ts'
import { goesRound, walkingOf } from '../src/app/walking.ts'
import type { Vec } from '../src/geo/coords.ts'
import { fromGpx } from '../src/route/gpx.ts'
import { MODES, type Route, Router } from '../src/route/router.ts'
import { isOpen } from '../src/route/stress.ts'
import type { City } from '../src/world/city.ts'
import type { GradeKnown } from '../src/world/evidence.ts'
import type { Dir } from '../src/world/graph.ts'
import * as home from './load.ts'
import { pack, saskatoon } from './load.ts'
import { made, type Street } from './made-city.ts'

// Just enough of a page to build a screen and read its words. A space between pieces, as a reader hears them.
const ink = (): CanvasRenderingContext2D => new Proxy({} as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => ({ width: 0 })), set: (o, k: string, v) => { o[k] = v; return true } }) as unknown as CanvasRenderingContext2D
class El {
  tag: string; kids: (El | string)[] = []; className = ''; at: Record<string, string> = {}; style = {}; dataset = {}; scrollTop = 0; clientWidth = 1280; clientHeight = 800; offsetWidth = 300; offsetHeight = 300; value = ''; [k: string]: unknown
  constructor(tag: string) { this.tag = tag }
  setAttribute(k: string, v: string) { this.at[k] = v } removeAttribute(k: string) { delete this.at[k] }
  append(...kids: (El | string)[]) { this.kids.push(...kids) } replaceChildren(...kids: (El | string)[]) { this.kids = kids }
  get children() { return this.kids.filter((k): k is El => typeof k !== 'string') } get firstElementChild() { return this.children[0] ?? null }
  set textContent(s: string) { this.kids = [s] } get textContent() { return this.words() }
  words(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.className || ['b', 'div', 'p', 'td', 'th', 'li', 'button', 'h3', 'small'].includes(k.tag) ? ` ${k.words()} ` : k.words())).join('').replace(/\s+/g, ' ').trim() }
  all(): El[] { return [this, ...this.children.flatMap((c) => c.all())] }
  one(cls: string) { return this.all().find((e) => e.className.split(' ').includes(cls)) }
  getContext() { return ink() } querySelector(q: string) { return this.all().find((e) => e.tag === q) ?? null } contains() { return false } focus() {} matches() { return false } addEventListener() {}
  getBoundingClientRect() { return { left: 0, right: 300, top: 0, bottom: 0, width: 300, height: 0 } }
}
Object.assign(globalThis, { document: { createElement: (t: string) => new El(t), createElementNS: (_: string, t: string) => new El(t), activeElement: null }, addEventListener() {}, window: { addEventListener() {} }, devicePixelRatio: 1 })
const { Scout, partly } = await import('../src/ui/scout.ts'), { badge, levelName, levels, unchecked, unknowns } = await import('../src/ui/facts.ts'), { drawMap, OPEN } = await import('../src/ui/map.ts'), { blockGrade, climbed, slope, Steady, steepest } = await import('../src/ui/grade.ts'), { home: title } = await import('../src/ui/home.ts'), { settingsPanel } = await import('../src/ui/settings.ts').then((m) => ({ settingsPanel: (m as Record<string, unknown>).settings as (s: unknown) => void }))
const say = (e: unknown) => (e as El).words()

const box = (was: Record<string, string> = {}) => ({ getItem: (k: string) => was[k] ?? null, setItem: (k: string, v: string) => { was[k] = v } }) as unknown as Storage
const baku = pack('baku')
const open = (from: typeof baku, store = new Store(box())) => { const g = new Game(from.load(), store, 1, from.tile); g.view = { settle: async () => {}, setRoute() {}, setMarkers() {}, setLabels() {}, setNames() {}, cut() {}, raise() {}, raze() {}, draw() {} } as unknown as Game['view']; return g }
const planned = (g: Game) => { const s = new Scout(g) as unknown as { show(r: Route): void; render(): void; pick(p: Vec, x: number, y: number): void; about: El; side: El; legend: El; cam: { k: number } }, r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!; s.show(r); return { s, r } }
/** A made-up city as far as the screens need one. */
const play = (city: City, names: 'both' | 'own' | 'english' = 'both') => { Object.assign(city.info, { id: 'made-up', sources: { streets: { name: '© OpenStreetMap contributors', licence: '', taken: '2026-12-27', url: '' }, ground: { name: 'made up', licence: '', taken: '2026-12-27', url: '' } } }); return { city, router: new Router(city), names: new Names(city, () => names), units: 'km/h', settings: { ...DEFAULTS, names }, store: { data: { pins: [], routes: [] } }, auto: true, ride: null, wasRidden: () => false } as unknown as Game }

/** Enough streets with a low limit, far away, that one without a limit could be calm or not. */
const SLOW: Street = { pts: [[5000, 0], [5700, 0]], kmh: 20 }
test('1: an open street is dots in no level\'s colour, its badge asks, and its words name both ends', () => {
  const c = made([{ pts: [[0, 0], [300, 0]] }, { pts: [[0, 200], [300, 200]], kmh: 60 }, SLOW]), g = play(c), s = g.router.stressOf(c.graph.edges[0], 1); assert.ok(isOpen(s))
  const drawn: string[] = [], ctx = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => k === 'stroke' ? () => drawn.push(`${o.strokeStyle} ${(o.lineWidth as number).toFixed(1)}`) : o[k] ?? (() => ({ width: 0 })), set: (o, k: string, v) => { o[k] = v; return true } })
  ctx.canvas = { width: 400 }
  drawMap(ctx as unknown as CanvasRenderingContext2D, g, 400, 400, { x: 150, y: 100, k: 1, turn: 0 })
  const three = [`${OPEN.kerb} 6.4`, '#ffffff 4.4', `${OPEN.ink} 2.8`], from = drawn.indexOf(three[0]); assert.deepEqual(drawn.slice(from, from + 3), three, 'kerbs, white, dots, in this order')
  assert.equal(drawn.slice(0, from).filter((d) => d.startsWith('#b5303a')).length, 1, 'only the street whose limit is known has a colour'); assert.equal(drawn.slice(from).filter((d) => d.startsWith('#b5303a')).length, 0, 'dots come last')
  const mark = badge(s) as unknown as El; assert.equal(mark.words(), '?'); assert.match(mark.className, /open/); assert.match(levelName(s), /^Not known: \w+ (to|or) \w+$/)
  assert.equal((levels({ byLevel: { 1: 520, 2: 0, 3: 0, 4: 0 }, length: 1000, open: 480 }) as unknown as El).at['aria-label'], 'Calm 52%, Easy 0%, Busy 0%, Hard 0%, not known 48%')
})
const about = (b: number): GradeKnown => ({ how: 'estimate', band: b / 100 }), read = (g: number, k: GradeKnown) => { const s = slope(g / 100, k); return `${s.word} ${s.text}`.trim() }
test('3: a grade in words, row by row and at the edges', () => {
  assert.equal(read(6, about(2)), 'about 6% up'); assert.equal(read(-6, about(2)), 'about 6% down'); assert.equal(read(1, about(1)), 'about flat'); assert.equal(read(1, about(3)), 'under 4%'); assert.equal(read(4, about(6)), 'under 10%')
  assert.equal(read(6, about(6.1)), 'grade not known'); assert.equal(read(6, { how: 'unknown' }), 'grade not known'); assert.equal(read(0.4, about(0.1)), 'about 2% up', 'never "about 0%"')
  assert.equal(read(5.4, { how: 'measured' }), '5% up'); assert.equal(read(0.2, { how: 'measured' }), 'flat'); assert.equal(slope(0.06, about(2)).line, 'wavy'); assert.equal(slope(0.06, { how: 'unknown' }).line, 'dots')
  assert.equal(blockGrade(0.06, about(2)), 'About 6% on average over this block, between 4 and 8'); assert.equal(blockGrade(0.06, { how: 'measured' }), '6% on average over this block'); assert.equal(blockGrade(0.002, { how: 'measured' }), 'Flat'); assert.equal(blockGrade(0.06, { how: 'unknown' }), 'Grade not known')
  assert.equal(climbed(14, 'km/h', true), 'about 15 m'); assert.equal(climbed(3, 'km/h', true), 'under 5 m'); assert.equal(climbed(14, 'mph', true), 'about 40 ft'); assert.equal(climbed(14, 'km/h', false), '14 m')
  assert.equal(steepest(0.061, true), 'about 6%'); assert.equal(steepest(0.004, true), 'under 2%'); assert.equal(steepest(0, true, 500, 500), 'not known'); assert.equal(steepest(0.061, false), '6%')
})
test('4: a grade that swings between 4.9 and 5.1 stands still', () => {
  const s = new Steady(), seen = new Set<string>(); for (let i = 0; i < 200; i++) seen.add(s.read(i % 2 ? 0.049 : 0.051, about(2), i / 10).text); assert.equal(seen.size, 1)
  assert.equal(s.read(0.09, about(2), 100).text, '10% up', 'and moves when the hill does'); const quick = new Steady(); quick.read(0.05, about(2), 0); assert.equal(quick.read(0.12, about(2), 0.3).text, quick.read(0.05, about(2), 0.4).text, 'not twice within 0.8 s')
})
test('5 and 11: no card, panel or legend in Baku shows a bare grade or climb, calls anything safe or gives the rider priority', { skip: baku.skip }, () => {
  const g = open(baku), { s, r } = planned(g), text: string[] = [say(s.side), say(s.legend)]
  assert.match(text[0], /Hills are estimates: no street here was surveyed/); assert.match(text[0], /Map of 27 December 2026/); assert.match(text[0], /known speed limit/); assert.match(text[1], /Estimated from OpenStreetMap, as it was on 27 December 2026/); assert.match(text[1], /Dots: not known/)
  s.cam.k = 2; for (const e of g.city.graph.edges.filter((x) => x.src.bikeOk && !x.inner).filter((_, i) => i % 7 === 0)) { s.pick(e.line.place(e.line.length / 2).p, 0, 0); text.push(say(s.about)) }
  for (const w of walkingOf(g.city)!.all.filter((_, i) => i % 9 === 0)) { s.pick(w.line.place(w.line.length / 2).p, 0, 0); text.push(say(s.about)) }
  for (const t of text.slice(0, 1).concat(text.slice(2))) for (const m of t.matchAll(/(\S+ )?\d+%/g)) assert.match(m[0], /^(about|About|under|Under|to|and|between) |^(up to )/, `"${m[0]}" in: ${t}`)
  for (const t of text) { assert.doesNotMatch(t, /\bsafe/i); assert.doesNotMatch(t, /you have priority|right of way/i); assert.doesNotMatch(t, /(?<!(about|under) )(?<!\d)\d+ m climb/) }
  assert.ok(r.length > 1000)
})
test('7: what a route does not know, counted by hand; known and open metres make its length', () => {
  // Three blocks in a line with a side street at each joint: the first has a limit, the others have none. Nobody knows who must stop at either joint.
  const side = (x: number): Street => ({ pts: [[x, 0], [x, 200]] }), c = made([{ pts: [[0, 0], [200, 0]], kmh: 30 }, { pts: [[200, 0], [500, 0]] }, { pts: [[500, 0], [900, 0]] }, side(200), side(500), SLOW]), g = play(c), r = g.router.find([[5, 0], [895, 0]], 'shortest')!
  assert.equal(r.missing.junctions, 2); assert.equal(r.missing.nobodyKnows, 2); assert.ok(Math.abs(r.missing.noLimit - 695) < 6, `${r.missing.noLimit}`)
  assert.ok(Math.abs(r.missing.open - r.missing.noLimit) < 6, `${r.missing.open} m open`)
  assert.ok(Math.abs(Object.values(r.byLevel).reduce((a, b) => a + b, 0) + r.missing.open - r.length) < 0.01)
  assert.match(unknowns(g, r), /^(690|700) m of 890 m have no known speed limit\. At 2 of 2 junctions the map does not say who must stop\.$|^(690|700) of 890 m have no known speed limit\. At 2 of 2 junctions the map does not say who must stop\.$/)
  const known = made([{ pts: [[0, 0], [200, 0]], kmh: 30 }]), k = play(known); assert.equal(unknowns(k, k.router.find([[5, 0], [195, 0]], 'calm')!), 'Every street on this way has a known speed limit.')
})
const TWO = { 'Nizami küçəsi': { en: 'Nizami Street', alt: 'Torgovaya; улица Низами' }, 'Bülbül prospekti': { en: 'Bulbul Avenue' }, 'Kiçik küçə': {} }
test('8: the names setting changes every form at once, and only where the map has second names', () => {
  const c = made([{ pts: [[0, 0], [300, 0]] }]); c.streets.names = TWO; Object.assign(c.graph.edges[0].src, { name: 'Nizami küçəsi' }); c.streets.walks.push({ pts: [[0, 50], [90, 50]], kind: 'paved', name: 'Bülbül prospekti', bikes: 'unsaid', shape: 'street' }); c.settings.language = 'az'
  let how: 'both' | 'own' | 'english' = 'both'; const n = new Names(c, () => how), turn = 'Turn left on Nizami küçəsi'
  assert.equal(n.line(turn), turn); assert.equal(n.under('Nizami küçəsi'), 'Nizami Street'); assert.equal(n.full(turn), 'Turn left on Nizami küçəsi (Nizami Street)'); assert.deepEqual(n.pieces(turn).at(-1), { text: 'Nizami küçəsi', lang: 'az' }); assert.equal(n.beside('Nizami küçəsi', 'torgovaya'), 'Nizami Street, also Torgovaya'); assert.equal(n.beside('Nizami küçəsi', 'nizami'), 'Nizami Street')
  how = 'own'; assert.equal(n.full(turn), turn); assert.equal(n.under('Nizami küçəsi'), ''); assert.equal(n.beside('Nizami küçəsi', 'nizami'), '')
  how = 'english'; assert.equal(n.line(turn), 'Turn left on Nizami Street'); assert.equal(n.under('Nizami küçəsi'), ''); assert.equal(n.beside('Nizami küçəsi', 'nizami'), 'Nizami küçəsi'); assert.equal(n.line('Kiçik küçə'), 'Kiçik küçə', 'never our own translation')
})
test('8: the setting is offered in Baku alone, and is kept', { skip: baku.skip || home.skip || saskatoon.skip }, () => {
  const panel = (g: Game) => { let out = ''; settingsPanel({ game: g, shell: { panel: (_: string, __: string, kids: unknown[]) => { out = kids.map((k) => (k ? say(k) : '')).join(' ') }, button: (t: string) => { const b = new El('button'); b.append(t); return b } }, refresh() {} }); return out }
  assert.match(panel(open(baku)), /Azerbaijani is what signs in Baku say\. English names come from the map\./); for (const c of [{ ...home }, saskatoon]) assert.doesNotMatch(panel(open(c as typeof baku)), /Azerbaijani|English names/)
  const was: Record<string, string> = {}, s = new Store(box(was)); s.data.settings.names = 'english'; s.write(); assert.equal(new Store(box(was)).data.settings.names, 'english')
})
test('9: a street for walking has one of three answers, each with its source and date', { skip: baku.skip }, () => {
  const g = open(baku), s = new Scout(g) as unknown as { pick(p: Vec, x: number, y: number): void; about: El; cam: { k: number } }; s.cam.k = 2
  const ask = (p: Vec) => { s.pick(p, 0, 0); return say(s.about) }, mid = (w: { line: { place(s: number): { p: Vec }; length: number } }) => w.line.place(w.line.length / 2).p, walks = walkingOf(g.city)!.all.filter((w) => w.kind === 'street')
  const no = ask(mid(walks.find((w) => w.walk.bikes === 'no')!)), unsaid = ask(mid(walks.find((w) => w.walk.bikes === 'unsaid' && w.walk.name === 'Nizami küçəsi')!)), path = ask(mid(g.city.graph.edges.find((e) => e.src.kind === 'path' && e.src.cls === 'cycleway' && e.line.length > 80)!))
  assert.match(no, /A street for walking\. No bikes, says the map\./); assert.match(unsaid, /A street for walking\. The map does not say whether bikes may ride here\. Routes go round it\./); assert.match(path, /Bike path on the map/)
  for (const t of [no, unsaid]) { assert.match(t, /OpenStreetMap, 27 December 2026/); assert.match(t, /Your ride would end on/); assert.match(t, /You may push your bike here/) }
})
test('10: a route round a long street for walking says so, and one beside it does not', () => {
  const c = made([{ pts: [[0, 0], [0, 200]], kmh: 30 }, { pts: [[0, 200], [300, 200]], kmh: 30 }, { pts: [[300, 200], [300, 0]], kmh: 30 }, { pts: [[0, 0], [0, -10], [300, -10], [300, 0]], kmh: 30 }])
  c.streets.walks.push({ pts: [[0, 0], [150, 0]], kind: 'paved', name: 'Nizami', bikes: 'unsaid', shape: 'street' }, { pts: [[300, 0], [150, 0]], kind: 'paved', name: 'Nizami', bikes: 'unsaid', shape: 'street' })
  const round = goesRound(c, { pts: [[0, 0], [0, 200], [300, 200], [300, 0]] }); assert.equal(round.length, 1); assert.equal(round[0].name, 'Nizami'); assert.ok(Math.abs(round[0].metres - 400) < 1); assert.equal(round[0].no, false)
  assert.deepEqual(goesRound(c, { pts: [[0, 0], [0, -10], [300, -10], [300, 0]] }), [])
})
test('13: the other cities have no dots, no marks, no "about" and no names to choose', { skip: home.skip || saskatoon.skip }, () => {
  for (const c of [home as unknown as typeof baku, saskatoon]) {
    const g = open(c), { s, r } = planned(g), t = say(s.side) + say(s.legend); assert.doesNotMatch(t, /not known|about \d|under \d|Map of|Dots/i, c === saskatoon ? 'Saskatoon' : 'San Francisco'); assert.match(t, /Estimated from public records downloaded/)
    assert.equal(walkingOf(g.city), null); assert.equal(g.names.two, false); assert.equal(g.names.line('Haight Street'), 'Haight Street'); assert.equal(r.missing.open, 0)
  }
})
test('BUG-8: a card in Saskatoon says metres before anything was chosen, in San Francisco feet', { skip: home.skip || saskatoon.skip }, () => {
  const g = open(saskatoon), stops = [[-106.670, 52.1335], [-106.655, 52.118]].map((p) => g.local(p as [number, number])), s = new Scout(g) as unknown as { option(m: string, r: Route): El }
  for (const m of MODES) { const t = say(s.option(m, g.plan(stops, m)!)); assert.doesNotMatch(t, /\d (ft|mi)\b/); assert.match(t, /\d k?m\b/) }
  assert.match(say(planned(open(home as unknown as typeof baku)).s.side), /\d ft\b/)
})
test('a ride keeps metres nobody can score apart, and a save from before opens', { skip: baku.skip }, async () => {
  const g = open(baku), e = g.city.graph.edges.find((x) => x.src.bikeOk && !x.inner && x.line.length > 120 && ([1, -1] as Dir[]).every((d) => g.city.graph.bikeMay(x, d) && isOpen(g.router.stressOf(x, d))))!
  await g.begin(g.router.find([e.line.place(5).p, e.line.place(e.line.length - 5).p], 'shortest')!, 'x'); for (let i = 0; i < 60 * 15; i++) (g as unknown as { step(i: unknown): void }).step({ pedal: 1, brake: 0, steer: 0, push: false })
  const ride = g.ride!, sum = ride.byLevel.reduce((a, b) => a + b, 0); assert.ok((ride.open ?? 0) > 20, `${ride.open} m open of ${ride.metres}`); assert.ok(sum + ride.open! <= ride.metres + 0.01)
  const old = { version: 1, routes: [], pins: [], ridden: [], found: [], rodeBefore: true, rides: [{ id: '2', name: 'old', made: '2026-12-21T10:00:00Z', metres: 900, climb: 9, seconds: 200, byLevel: [300, 500, 100, 0], path: [[-122.42723, 37.76935], [-122.43, 37.76935]], notes: [], done: true }], settings: { traffic: 'light', units: 'mph' } }
  const s = new Store(box({ 'bike-game': JSON.stringify(old) })); assert.equal(s.data.rides.length, 1); assert.equal(s.data.rides[0].open, undefined); assert.equal(s.data.settings.names, 'both')
})
test('a file that cannot be followed to its end, or leaves the map, says which part and how much', () => {
  const none = { missed: 0, before: 0, after: 0, outside: 0 }; assert.equal(partly('a.gpx', 'km/h', none), 'Matched a.gpx to these streets.'); assert.equal(partly('a.gpx', 'km/h', { ...none, missed: 300 }), 'Matched a.gpx, except about 300 m that could not be followed here.')
  assert.equal(partly('a.gpx', 'km/h', { ...none, missed: 1100, after: 1100 }), 'Matched a.gpx, but the last 1.1 km of this file could not be followed here.'); assert.equal(partly('a.gpx', 'mph', { ...none, before: 1609, after: 1609 }), 'Matched a.gpx, but the first 1.0 mi and the last 1.0 mi of this file could not be followed here.')
  assert.equal(partly('a.gpx', 'km/h', { ...none, outside: 1500 }), 'Matched a.gpx to these streets. About 1.5 km of it lies off this map.'); assert.equal(typeof fromGpx, 'function')
})
test('a city nobody could check says so on the title and beside how we know, and no other city does', { skip: baku.skip || home.skip || saskatoon.skip }, () => {
  const words = 'Not checked on the street. Baku here is what the map says; almost none of it could be compared with recent photos. Do not plan a real ride on it alone.'
  const page = (g: Game) => { let out: El | null = null; title({ game: g, suggested: g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, shell: { put: (_: string, e: El) => { out = e }, button: (t: string) => { const b = new El('button'); b.append(t); return b }, focus() {} } } as never); return out! as El }
  const p = page(open(baku)), note = p.one('unchecked')!; assert.equal(note.words(), words); assert.ok(!note.className.includes('small')); assert.equal(note.at['aria-hidden'], undefined); assert.match(p.words(), /% of the streets cannot be scored/)
  const g = open(baku), s = new Scout(g) as unknown as { pick(p: Vec, x: number, y: number): void; about: El }, e = g.city.graph.edges.find((x) => x.src.bikeOk && x.line.length > 60)!; s.pick(e.line.place(30).p, 0, 0)
  const how = s.about.all().find((b) => b.tag === 'button' && b.words() === 'How do we know?')!; (how.onclick as (e: unknown) => void)({ target: { remove() {} } }); assert.ok(say(s.about).includes(words))
  for (const c of [home as unknown as typeof baku, saskatoon]) { assert.equal(unchecked(c.load()), null); assert.equal(page(open(c)).one('unchecked'), undefined) }
})
