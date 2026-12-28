// What the player sees and hears of what nobody knows: dots, "about", "not known", names in two languages and streets for walking (docs/design/baku-unknown-and-estimated.md, "Tests").
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game, inUnits } from '../src/app/game.ts'
import { Names } from '../src/app/names.ts'
import { DEFAULTS, Store } from '../src/app/save.ts'
import { goesRound, goesUnder, walkingOf } from '../src/app/walking.ts'
import type { Vec } from '../src/geo/coords.ts'
import { dist, Line } from '../src/geo/polyline.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx } from '../src/route/gpx.ts'
import { MODES, type Route, Router } from '../src/route/router.ts'
import { isOpen } from '../src/route/stress.ts'
import type { City } from '../src/world/city.ts'
import type { GradeKnown } from '../src/world/evidence.ts'
import type { Dir, Edge } from '../src/world/graph.ts'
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
const { Scout, partly } = await import('../src/ui/scout.ts'), { badge, credit, levelName, levels, notices, unchecked, unknowns } = await import('../src/ui/facts.ts'), { drawMap, OPEN } = await import('../src/ui/map.ts'), { blockGrade, climbed, slope, Steady, steepest } = await import('../src/ui/grade.ts'), { toldAtEnd } = await import('../src/ui/ride.ts'), { home: title } = await import('../src/ui/home.ts'), { settingsPanel } = await import('../src/ui/settings.ts').then((m) => ({ settingsPanel: (m as Record<string, unknown>).settings as (s: unknown) => void }))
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
test('a mapped shore is drawn along its own line with its islands left out, and a sea known by its height in squares as before', { skip: home.skip }, () => {
  /** What the sea's colour fills: how, and the points of the path. */
  const drawn = (g: Game, cam: { x: number; y: number }) => { const out: { how: string; pts: Vec[] }[] = []; let pts: Vec[] = []; const ctx = new Proxy({} as Record<string, unknown>, { set: (o, k: string, v) => { o[k] = v; return true }, get: (o, k: string) => k === 'beginPath' ? () => { pts = [] } : k === 'moveTo' || k === 'lineTo' ? (x: number, y: number) => pts.push([x, y]) : k === 'fill' ? (rule = 'nonzero') => o.fillStyle === '#b5cfdc' && out.push({ how: rule as string, pts }) : k === 'fillRect' ? (x: number, y: number) => o.fillStyle === '#b5cfdc' && out.push({ how: 'square', pts: [[x, y]] }) : o[k] ?? (() => ({ width: 0 })) }); ctx.canvas = { width: 400 }
    drawMap(ctx as unknown as CanvasRenderingContext2D, g, 400, 400, { ...cam, k: 1, turn: 0 }); return out }
  const c = made([{ pts: [[0, 0], [300, 0]] }]), shore: Vec[] = [[0, -50], [300, -73], [300, -400], [0, -400]], island: Vec[] = [[100, -200], [150, -210], [120, -260]]; Object.assign(c.ground, { shore: { rings: [shore, island] } })
  assert.deepEqual(drawn(play(c), { x: 150, y: 0 }), [{ how: 'evenodd', pts: [...shore, ...island] }])
  const sf = open(home as unknown as typeof baku), [w, s, , n] = sf.city.info.bounds, seen = drawn(sf, { x: w + 100, y: (s + n) / 2 }).filter((x) => x.how !== 'nonzero'); assert.ok(seen.length > 5); assert.ok(seen.every((x) => x.how === 'square'))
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
  assert.match(text[0], /Hills are estimates: no street here was surveyed/); assert.match(text[0], /Map of 27 December 2026/); assert.ok(text[0].includes(g.city.settings.unchecked!), 'the planner says nobody checked it'); assert.match(text[1], /Estimated from OpenStreetMap, as it was on 27 December 2026/); assert.match(text[1], /Dots: not known/)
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
  const known = made([{ pts: [[0, 0], [200, 0]], kmh: 30 }]), k = play(known); assert.equal(unknowns(k, k.router.find([[5, 0], [195, 0]], 'calm')!), '', 'all known is not praise')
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
test('BUG-32: a card in Saskatoon says metres before anything was chosen, in San Francisco feet', { skip: home.skip || saskatoon.skip }, () => {
  const g = open(saskatoon), stops = [[-106.670, 52.1335], [-106.655, 52.118]].map((p) => g.local(p as [number, number])), s = new Scout(g) as unknown as { option(m: string, r: Route): El }
  for (const m of MODES) { const t = say(s.option(m, g.plan(stops, m)!)); assert.doesNotMatch(t, /\d (ft|mi)\b/); assert.match(t, /\d k?m\b/) }
  assert.match(say(planned(open(home as unknown as typeof baku)).s.side), /\d ft\b/)
  // The card of a park too.
  const card = (from: typeof baku) => { const c = open(from), park = c.city.streets.areas.find((a) => a.kind === 'park' && a.name)!, x = new Scout(c) as unknown as { pickPark(p: { name: string }, at: Vec, x: number, y: number): void; about: El }; x.pickPark(park, park.ring[0], 0, 0); return say(x.about) }
  assert.match(card(saskatoon as unknown as typeof baku), /, \d+ m from here\./); assert.match(card(home as unknown as typeof baku), /, \d+ ft from here\./)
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
test('a file that runs off the map says so on screen when it is read, and one that cannot be read says that', { skip: saskatoon.skip }, async () => {
  const g = open(saskatoon as unknown as typeof baku), s = new Scout(g) as unknown as { read(f: unknown): Promise<void>; side: El }, r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, [w, , , n] = g.city.info.bounds
  const file = (name: string, pts: Vec[]) => ({ name, text: async () => `<gpx version="1.1"><trk><trkseg>${pts.map((p) => g.world(p)).map(([lon, lat]) => `<trkpt lat="${lat}" lon="${lon}"/>`).join('')}</trkseg></trk></gpx>` })
  const away = Array.from({ length: 60 }, (_, i): Vec => [w - 1675 + i * 25, n + 200]), message = () => say(s.side.all().find((e) => e.at.role === 'status' && e.tag === 'p')!)
  await s.read(file('home.gpx', [...away, ...r.pts])); assert.match(message(), /home\.gpx[\s\S]*lies off this map\./); const km = Number(message().match(/About ([\d.]+) km/)![1]); assert.ok(km >= 1.5 && km < 1.6 + dist(away[59], r.pts[0]) / 1000, `${km} km off the map`)
  await s.read(file('here.gpx', r.pts)); assert.equal(message(), 'Matched here.gpx to these streets.')
  await s.read({ name: 'bad.gpx', text: async () => 'not a route' }); assert.ok(message().length > 10); assert.doesNotMatch(message(), /Matched/)
})
/** A straight street whose middle is an underpass the map leaves out, and one that just ends. */
const cut = () => { const c = made([{ pts: [[0, 0], [200, 0]], name: 'Under' }, { pts: [[260, 0], [460, 0]], name: 'Under' }, { pts: [[0, 100], [200, 100]], name: 'Ends' }]); c.streets.underpasses = [{ name: 'Under', kind: 'street', ends: [[200, 0], [260, 0]] }]; return c }
test('a street that stops where its underpass is left out says so on its card, and no other street does', () => {
  const c = cut(), s = new Scout(play(c)) as unknown as { pick(p: Vec, x: number, y: number): void; about: El; cam: { k: number } }, words = 'The street goes on through an underpass that this map leaves out.'; s.cam.k = 2
  const card = (p: Vec) => { s.pick(p, 0, 0); return say(s.about) }; assert.ok(card([100, 0]).includes(words)); assert.ok(card([400, 0]).includes(words)); assert.ok(!card([100, 100]).includes('underpass'))
  assert.equal(goesUnder(c, c.graph.edges[2]), null); assert.equal(goesUnder(made([{ pts: [[0, 0], [200, 0]] }]), c.graph.edges[0]), null, 'a city that leaves none out')
})
test('both underpasses left out of Baku are told to a rider who gets there, riding towards them and not away', { skip: baku.skip }, async () => {
  const g = open(baku), list = (g.city.streets.underpasses ?? []).filter((u) => u.kind === 'street'); assert.deepEqual(list.map((u) => u.name).sort(), ['Füzuli küçəsi', 'Mirzəağa Əliyev küçəsi'].sort())
  for (const u of list) for (const q of u.ends) { const e = g.city.graph.edges.find((x) => goesUnder(g.city, x)?.ends.some((p) => dist(p, q) < 3))!, last = dist(e.line.place(e.line.length).p, q) < 3
    for (const towards of [true, false]) { await g.begin(g.router.find([e.line.place(5).p, e.line.place(e.line.length - 5).p], 'calm') ?? g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, 'x'); g.route = null; g.notes = []
      const at = e.line.place(last ? e.line.length - 25 : 25); Object.assign(g.bike, { p: [...at.p], heading: at.heading + (last === towards ? 0 : Math.PI), v: 2, z: NaN })
      for (let i = 0; i < 30; i++) (g as unknown as { step(i: unknown): void }).step({ pedal: 1, brake: 0, steer: 0, push: false })
      assert.equal(g.notes.some((n) => /goes on through an underpass that this map leaves out/.test(n.text)), towards, `${u.name}, ${towards ? 'towards' : 'away'}`) } }
})
test('how we know: Baku says what of its drawing is our own, and the other cities have nothing to say', { skip: baku.skip || home.skip || saskatoon.skip }, () => {
  const card = (from: typeof baku) => { const g = open(from), { s } = planned(g), e = g.city.graph.edges.find((x) => x.src.bikeOk && !x.inner && x.line.length > 80)!; s.cam.k = 2; s.pick(e.line.place(40).p, 0, 0); (s.about.all().find((b) => b.tag === 'button' && /How do we know/.test(b.words())) as unknown as { onclick(e: unknown): void }).onclick({ target: { remove() {} } }); return { words: say(s.about), drawn: g.city.settings.drawn } }
  const b = card(baku); assert.match(b.drawn!, /height/i); assert.match(b.drawn!, /wall/); assert.ok(b.words.includes(b.drawn!)); for (const c of [home, saskatoon]) assert.equal(card(c as unknown as typeof baku).drawn, undefined)
})
test('a city nobody could check says so on the title and beside how we know, and no other city does', { skip: baku.skip || home.skip || saskatoon.skip }, () => {
  const words = 'Not checked on the street. Baku here is what the map says; almost none of it could be compared with recent photos. Do not plan a real ride on it alone.'
  const page = (g: Game) => { let out: El | null = null; title({ game: g, suggested: g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, shell: { put: (_: string, e: El) => { out = e }, button: (t: string) => { const b = new El('button'); b.append(t); return b }, focus() {} } } as never); return out! as El }
  const p = page(open(baku)), note = p.one('unchecked')!; assert.equal(note.words(), words); assert.ok(!note.className.includes('small')); assert.equal(note.at['aria-hidden'], undefined); assert.match(p.words(), /% of the streets cannot be scored/)
  const g = open(baku), s = new Scout(g) as unknown as { pick(p: Vec, x: number, y: number): void; about: El }, e = g.city.graph.edges.find((x) => x.src.bikeOk && x.line.length > 60)!; s.pick(e.line.place(30).p, 0, 0)
  const how = s.about.all().find((b) => b.tag === 'button' && b.words() === 'How do we know?')!; (how.onclick as (e: unknown) => void)({ target: { remove() {} } }); assert.ok(say(s.about).includes(words))
  for (const c of [home as unknown as typeof baku, saskatoon]) { assert.equal(unchecked(c.load()), null); assert.equal(page(open(c)).one('unchecked'), undefined) }
})
test('the words a height licence asks for are shown in full, as the pack has them, and only where a pack has some', { skip: baku.skip || home.skip || saskatoon.skip }, () => {
  const g = open(baku), { name, notice } = g.city.info.sources.ground; assert.ok(notice && notice.length > 100, 'the pack carries a notice')
  const line = credit(g) as unknown as El, more = line.all().find((e) => e.tag === 'details')!, short = new El('div'); short.append(...line.kids.filter((k) => k !== more)); assert.ok(short.words().includes(name)); assert.ok(!short.words().includes(notice), 'the corner line stays short')
  assert.equal(more.one('notice')!.kids.join(''), notice, 'word for word'); assert.ok(more.children.some((c) => c.tag === 'summary'), 'opened by keys too')
  const s = new Scout(g) as unknown as { pick(p: Vec, x: number, y: number): void; about: El }, e = g.city.graph.edges.find((x) => x.src.bikeOk && x.line.length > 60)!; s.pick(e.line.place(30).p, 0, 0); assert.equal(s.about.one('notice'), undefined)
  const how = s.about.all().find((b) => b.tag === 'button' && b.words() === 'How do we know?')!; (how.onclick as (e: unknown) => void)({ target: { remove() {} } }); assert.equal(s.about.one('notice')!.kids.join(''), notice)
  for (const c of [home as unknown as typeof baku, saskatoon]) { const other = credit(open(c)) as unknown as El; assert.ok(!other.all().some((e) => e.tag === 'details')); assert.equal(notices(c.load()).length, 0) }
})
test('lengths inside a note follow the player\'s units', () => {
  const said = 'The law says to use it. Get off and push 126 m'; assert.equal(inUnits(said, 'km/h'), said); assert.equal(inUnits(said, 'mph'), 'The law says to use it. Get off and push 410 ft'); assert.equal(inUnits('Easy at 30 km/h', 'mph'), 'Easy at 30 km/h')
})
test('rolling onto a street for walking: get off and push, without blame', { skip: baku.skip }, async () => {
  const g = open(baku), walk = walkingOf(g.city)!.all.filter((w) => w.kind === 'street' && w.walk.name === 'Nizami küçəsi').sort((a, b) => b.line.length - a.line.length)[0], e = g.city.graph.edges.find((x) => x.src.bikeOk && x.line.length > 60)!
  await g.begin(g.router.find([e.line.place(5).p, e.line.place(50).p], 'calm')!, 'x'); g.route = null
  const at = walk.line.place(walk.line.length / 2); Object.assign(g.bike, { p: [...at.p], heading: at.heading, v: 3, z: NaN })
  for (let i = 0; i < 60; i++) (g as unknown as { step(i: unknown): void }).step({ pedal: 1, brake: 0, steer: 0, push: false })
  const said = g.notes.find((n) => /street for walking/.test(n.text)); assert.equal(said?.text, 'Nizami küçəsi is a street for walking. Get off and push.', g.notes.map((n) => n.text).join(' / ')); assert.equal(said!.kind, 'info'); assert.deepEqual(g.ride?.notes ?? [], [])
})
test('a bikeway nobody can score is dots too, and the first note about dots does not send its rider to a speed sign', { skip: baku.skip }, async () => {
  const g = open(baku), way = (x: Edge) => g.router.find([x.line.place(5).p, x.line.place(x.line.length - 5).p], 'shortest'), paths = g.city.graph.edges.filter((x) => x.src.kind === 'path' && x.src.bikeOk && !x.inner && x.line.length > 120 && ([1, -1] as Dir[]).every((d) => g.city.graph.bikeMay(x, d) && isOpen(g.router.stressOf(x, d))))
  const r = paths.map(way).find((x) => x && x.length < 400 && x.missing.open > 100)!; assert.ok(r, `one of ${paths.length} can be ridden`); assert.ok(r.missing.open > 100, `${r.missing.open} m open`); assert.match(say((new Scout(g) as unknown as { option(m: string, r: Route): El }).option('shortest', r)), /m not known, and could be Busy/)
  await g.begin(r, 'x'); const seen: string[] = []; for (let i = 0; i < 60 * 10; i++) { (g as unknown as { step(i: unknown): void }).step({ pedal: 1, brake: 0, steer: 0, push: false }); for (const n of g.notes) if (!seen.includes(n.text)) seen.push(n.text) }
  assert.ok(seen.includes('Dots mean the map does not say. What parts you from the cars decides how it feels.'), seen.join(' / ')); assert.ok((g.ride!.open ?? 0) > 10)
})
/** Every note of a ride, from its first moment as the game starts it, then played along the line ten times a second: what was said, from where to where. `v` in m/s. */
type Told = { text: string; from: number; to: number }
const ridden = async (g: Game, r: Route, v = 7.2, each = (_s: number) => {}) => {
  await g.begin(r, 'x'); const inside = g as unknown as { tell(r: Route, s: number): void; traffic: { time: number }; bike: { v: number }; guide: { s: number } }, said = new Map<number, Told>(), first = inside.guide.s
  for (const n of g.notes) if (n.kind === 'watch') said.set(n.id, { text: n.text.replace(/^Ahead: /, ''), from: first, to: first })
  inside.bike.v = v
  for (let s = first; s < r.length; s += v / 10) { inside.traffic.time += 0.1; inside.tell(r, s); for (const n of g.notes) if (n.kind === 'watch') said.set(n.id, { text: n.text.replace(/^Ahead: /, ''), from: said.get(n.id)?.from ?? s, to: s }); each(s) }
  return [...said.values()]
}
const nobody = (w: { text: string }) => w.text.startsWith('The map does not say who must stop')
/** A route with these notes and nothing else. */
const noted = (length: number, watch: Partial<Route['watch'][number]>[]) => ({ length, watch: watch.map((w) => ({ p: [0, 0], ...w })), pts: [[0, 0], [length, 0]], steps: [], stops: [[0, 0], [length, 0]], z0: 0 }) as unknown as Route
test('two notes of one kind at one place are both told, before it, and the way over the road stays last', { skip: baku.skip }, async () => {
  const g = open(baku), own = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, at = 400
  const watch = [{ at, kind: 'crossing', text: 'Crossing A' }, { at, kind: 'bikeway', text: 'The map does not say which way it runs' }, { at, kind: 'bikeway', text: 'Cross at the crossing to join it' }, { at, kind: 'stress', text: 'A: Busy' }] as const, said = await ridden(g, { ...own, ...noted(own.length, [...watch]), pts: own.pts, steps: own.steps, stops: own.stops })
  assert.deepEqual(said.map((x) => x.text).filter((x) => x !== 'A: Busy'), ['The map does not say which way it runs', 'Cross at the crossing to join it', 'Crossing A'])
  for (const x of said) assert.ok(x.from < at, `${x.text} came at ${x.from.toFixed(0)}, for ${at}`)
  // And in the real city: every street whose bikeway has two notes at one place.
  const p = g.city.info.bounds, chance = rng(11); let pairs = 0
  for (let i = 0; i < 240 && pairs < 3; i++) { const r = g.plan([0, 1].map(() => [p[0] + chance() * (p[2] - p[0]), p[1] + chance() * (p[3] - p[1])] as Vec), MODES[i % 3]); if (!r) continue
    const two = r.watch.filter((w) => w.at > 150 && w.kind !== 'stress' && r.watch.some((o) => o !== w && o.at === w.at && o.kind === w.kind)); if (!two.length) continue
    pairs++; const heard = await ridden(g, r); for (const w of two) assert.ok(heard.some((x) => x.text === inUnits(w.text, g.units) || x.text === w.short), `never told: ${w.text}`) }
  assert.ok(pairs > 2, `${pairs} rides have such a place`)
})
test('no note comes up once its place is behind, at three speeds, and one that matters is always told', { skip: baku.skip }, async () => {
  const g = open(baku), [w0, s0, e0, n0] = g.city.info.bounds, chance = rng(5); let notes = 0
  for (let i = 0; i < 40; i++) { const r = g.plan([0, 1].map(() => [w0 + chance() * (e0 - w0), s0 + chance() * (n0 - s0)] as Vec), 'calm'); if (!r) continue
    const v = [4, 6, 8][i % 3], said = await ridden(g, r, v)
    for (const x of said) { notes++; assert.ok(r.watch.some((w) => (inUnits(w.text, g.units) === x.text || w.short === x.text) && (w.at >= x.from - 1 || (w.at < 5 && w.kind !== 'crossing' && x.from < 30)) && w.at < x.from + Math.max(60, v * 20) + 1), `at ${x.from.toFixed(0)} m, behind its place or far too early: ${x.text}`) }
    for (const w of r.watch) if ((w.kind === 'law' || w.kind === 'crossing') && w.at > 100 && !nobody(w) && !w.once) assert.ok(said.some((x) => (inUnits(w.text, g.units) === x.text || w.short === x.text) && x.from <= w.at - v * 2), `not told in time: ${w.at.toFixed(0)} ${w.text}`) }
  assert.ok(notes > 60, `${notes} notes`)
})
test('in Saskatoon too: of two notes at one place the second is told when the first has been read, and nothing else is new', { skip: saskatoon.skip }, async () => {
  const g = open(saskatoon as unknown as typeof baku), [w0, s0, e0, n0] = g.city.info.bounds, chance = rng(5), inside = g as unknown as { locate(): void; traffic: { time: number } }; let pairs = 0
  for (let i = 0; i < 9; i++) { const r = g.plan([0, 1].map(() => [w0 + chance() * (e0 - w0), s0 + chance() * (n0 - s0)] as Vec), MODES[i % 3]); if (!r) continue
    const two = r.watch.filter((w, k) => r.watch.findIndex((o) => o.at === w.at && o.kind === w.kind) < k), line = new Line(r.pts), z = g.city.ground.follow(Array.from({ length: Math.ceil(r.length / 4) + 1 }, (_, k) => line.place(Math.min(k * 4, line.length)).p), r.z0), said = new Map<string, number>()
    await g.begin(r, 'x'); const begun = inside.traffic.time
    for (let s = 0; s < r.length; s += 0.6) { const at = line.place(s); Object.assign(g.bike, { p: at.p, heading: at.heading, v: 6, z: z[Math.min(z.length - 1, Math.round(s / 4))] }); inside.traffic.time += 0.1; inside.locate(); for (const n of g.notes) if (n.kind === 'watch' && !said.has(n.text)) said.set(n.text, inside.traffic.time - begun) }
    for (const w of two) { pairs++; const when = said.get(`Ahead: ${inUnits(w.text, g.units)}`); assert.ok(when !== undefined, `never told: ${w.text}`); assert.ok(when > 5, `after ${when.toFixed(1)} s, on top of the first`) }
    assert.ok(said.size <= r.watch.length) }
  assert.ok(pairs > 0, 'the case is there')
})
test('who must stop is told in full twice in a ride, then in short', { skip: baku.skip }, async () => {
  const g = open(baku), own = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, full = (n: number) => `Crossing ${n}. The whole text`, brief = (n: number) => `Crossing ${n}. Not known who must stop`
  const said = await ridden(g, { ...own, watch: [1, 2, 3, 4].map((n) => ({ at: n * 200, p: [0, 0] as Vec, kind: 'crossing' as const, text: full(n), short: brief(n) })) })
  assert.deepEqual(said.map((x) => x.text), [full(1), full(2), brief(3), brief(4)])
  const again = await ridden(g, { ...own, watch: [{ at: 200, p: [0, 0], kind: 'crossing', text: full(1), short: brief(1) }] }); assert.equal(again[0].text, full(1), 'a new ride hears it in full')
  // The whole game, moved along real rides: the sentence at the junction and the notes on crossing count as one.
  const [w0, s0, e0, n0] = g.city.info.bounds, chance = rng(3), inside = g as unknown as { locate(): void; traffic: { time: number } }; let rides = 0
  for (let i = 0; i < 12; i++) { const r = g.plan([0, 1].map(() => [w0 + chance() * (e0 - w0), s0 + chance() * (n0 - s0)] as Vec), 'calm'); if (!r || r.missing.nobodyKnows < 5) continue
    rides++; await g.begin(r, 'x'); const line = new Line(r.pts), z = g.city.ground.follow(Array.from({ length: Math.ceil(r.length / 4) + 1 }, (_, k) => line.place(Math.min(k * 4, line.length)).p), r.z0), said = new Map<number, string>(); for (const n of g.notes) said.set(n.id, n.text)
    for (let s = 0; s < r.length; s += 0.6) { const at = line.place(s); Object.assign(g.bike, { p: at.p, heading: at.heading, v: 6, z: z[Math.min(z.length - 1, Math.round(s / 4))] }); inside.traffic.time += 0.1; inside.locate(); for (const n of g.notes) said.set(n.id, n.text) }
    assert.equal([...said.values()].filter((x) => /Slow down, look both ways, be ready to stop/.test(x)).length, 2, `ride ${i}, ${r.missing.nobodyKnows} junctions nobody knows`) }
  assert.ok(rides > 2)
})
test('a stress level is told when it changes, not again when the next street has the same; a small crossing nobody knows is not told after two', { skip: baku.skip }, async () => {
  const g = open(baku), own = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, stress = (at: number, text: string, level: 3 | 4, low?: 1 | 2) => ({ at, p: [0, 0] as Vec, kind: 'stress' as const, text, level, ...(low ? { low } : {}) }), ride = (watch: Route['watch'], calm: (from: number, metres: number) => boolean = () => false) => {
    // Each street is as its note says, up to the next note, but for the part that is calm.
    const at = new Map<string, { mid: number; calm: boolean }>(); let s = 0; for (const r of own.runs) { const long = Math.abs(r.s1 - r.s0); at.set(`${r.edge}/${r.dir}`, { mid: s + long / 2, calm: calm(s, long) }); s += long }
    g.router.stressOf = (e, dir) => { const p = at.get(`${e.id}/${dir}`), w = watch.findLast((w) => w.level && w.at <= (p?.mid ?? 0)) ?? watch.find((w) => w.level); return { level: 1, reason: '', atLeast: false, ...(w && !p?.calm ? { level: w.level, low: w.low } : {}) } as ReturnType<typeof g.router.stressOf> }
    return ridden(g, { ...own, watch }).then((l) => l.map((x) => x.text))
  }
  assert.deepEqual(await ride([stress(100, 'A hard', 4), stress(300, 'B hard', 4), stress(500, 'C busy', 3), stress(700, 'D easy to hard', 4, 2), stress(900, 'E easy to hard', 4, 2), stress(1100, 'F hard', 4)]), ['A hard', 'C busy', 'D easy to hard', 'F hard'])
  const lane = { ...stress(300, 'The bikeway on B is on the left', 4, 1), kind: 'bikeway' as const }
  assert.deepEqual(await ride([stress(100, 'A easy to hard', 4, 1), lane, stress(500, 'C easy to hard', 4, 1)]), ['A easy to hard', 'The bikeway on B is on the left'], 'a note that says more than its level is always told')
  assert.deepEqual(await ride([lane, stress(500, 'C easy to hard', 4, 1), stress(700, 'D hard', 4)]), ['The bikeway on B is on the left', 'D hard'], 'and its level counts as told')
  assert.deepEqual(await ride([stress(100, 'A hard', 4), stress(140, 'B hard', 4), stress(150, 'C busy', 3)]), ['A hard', 'C busy'], 'one passed over does not come up later')
  const twice = [stress(100, 'A hard', 4), stress(680, 'B hard', 4)], long = own.runs.map((r) => Math.abs(r.s1 - r.s0)); assert.ok(long.some((l) => l > 250 && l < 350) && long.some((l) => l > 2 && l < 10), 'the ride has a stretch of each length')
  assert.deepEqual(await ride(twice, (from, long) => from > 101 && from < 600 && long > 250 && long < 350), ['A hard', 'B hard'], 'after a long calm stretch the same level is news again')
  assert.deepEqual(await ride(twice, (from, long) => from > 101 && from < 600 && long < 10), ['A hard'], 'after a short one it is not')
  const road = (at: number, n: number, more: object) => ({ at, p: [0, 0] as Vec, kind: 'crossing' as const, text: `Crossing ${n}. All of it`, short: `Crossing ${n}. Not known who must stop`, ...more })
  assert.deepEqual(await ride([1, 2, 3, 4, 5].map((n) => road(n * 200, n, n === 4 ? {} : { once: true }))), ['Crossing 1. All of it', 'Crossing 2. All of it', 'Crossing 4. Not known who must stop'])
})
test('a steep way down and which way a bikeway runs are told where not everything can be, and so is a law note right after', { skip: baku.skip }, async () => {
  const g = open(baku), own = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, note = (at: number, kind: Route['watch'][number]['kind'], text: string, more: object = {}) => ({ at, p: [0, 0] as Vec, kind, text, ...more }), ride = (watch: Route['watch'], v: number) => ridden(g, { ...own, watch }, v).then((l) => l.map((x) => x.text))
  for (const [kind, text] of [['hill', 'A steep way down'], ['bikeway', 'Which way it runs']] as const) assert.equal((await ride([note(18, 'surface', 'Stone'), note(20, 'hill', 'A climb'), note(22, kind, text, { must: true })], 6))[0], text)
  assert.deepEqual(await ride([note(16, 'hill', 'A steep way down', { must: true }), note(40, 'crossing', 'Cross here'), note(40, 'law', 'Get off and push 64 m')], 3.4), ['A steep way down', 'Get off and push 64 m', 'Cross here'])
  // The route marks them, and only there.
  const [w, s, e, n] = g.city.info.bounds, chance = rng(8), all = Array.from({ length: 60 }, () => g.plan([0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), 'calm')).flatMap((r) => r?.watch ?? []), down = all.filter((x) => /way down/.test(x.text)), arrows = all.filter((x) => /does not say which way/.test(x.text))
  assert.ok(down.length && arrows.length); assert.ok([...down, ...arrows].every((x) => x.must)); assert.ok(!all.some((x) => x.must && /climb:|Stone paving on/.test(x.text)))
})
test('what the street a ride starts on asks of the rider is told at the start, and not as something ahead', { skip: baku.skip }, async () => {
  const g = open(baku), own = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, watch = [{ at: 0, kind: 'stress', level: 4, text: 'A: Hard' }, { at: 0, kind: 'law', text: 'Bus lane on A. Get off and push' }].map((w) => ({ p: [0, 0] as Vec, ...w })) as Route['watch']
  await g.begin({ ...own, watch }, 'x'); assert.ok((g as unknown as { guide: { s: number } }).guide.s > 1, 'a ride starts a little way along'); assert.equal(g.notes.find((n) => n.kind === 'watch')?.text, 'Bus lane on A. Get off and push')
  assert.deepEqual((await ridden(g, { ...own, watch }, 3)).map((x) => x.text), ['Bus lane on A. Get off and push', 'A: Hard']); assert.ok((await ridden(g, { ...own, watch }, 8)).every((x) => x.from < 30))
  // The seafront, where Baku's own ride starts.
  const at0 = own.watch.find((w) => w.at < 1)!; assert.match(at0.text, /People may be walking on it/); assert.ok((await ridden(g, own)).some((x) => x.text === at0.text))
})
test('a crossing just after the start is told, also when the rider starts from rest', { skip: baku.skip }, async () => {
  const g = open(baku), own = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, inside = g as unknown as { locate(): void; traffic: { time: number } }
  for (const at of [3, 12, 20, 33]) { const r = { ...own, watch: [{ at: 0, p: [0, 0] as Vec, kind: 'stress' as const, level: 4 as const, text: 'A street' }, { at, p: [0, 0] as Vec, kind: 'crossing' as const, text: 'Crossing the road' }] }, line = new Line(r.pts); await g.begin(r, 'x')
    let first: number | null = g.notes.some((n) => /Crossing the road/.test(n.text)) ? 0 : null
    // From rest, 1 m/s faster each second.
    for (let t = 0; first === null && t < 12; t += 0.1) { const s = (t * t) / 2, p = line.place(s); Object.assign(g.bike, { p: p.p, heading: p.heading, v: t }); inside.traffic.time += 0.1; inside.locate(); if (g.notes.some((n) => /Crossing the road/.test(n.text))) first = s }
    assert.ok(first !== null && first <= Math.max(0, at - 8), `the crossing at ${at} m was told at ${first} m`) }
})
test('a ride on paths alone gets no word about speed limits, and no way is praised for what is known', { skip: baku.skip }, () => {
  const g = open(baku), { s, r } = planned(g); assert.ok(r.missing.noLimit < 5, 'the suggested ride has no street without a limit'); assert.doesNotMatch(unknowns(g, r), /speed limit|It is known|[Ee]very street|every junction/); assert.doesNotMatch(say(s.side), /has a known speed limit|It is known who/)
})
test('on Baku\'s own ride the note about crossing at the lights stays until the rider is over, and every note gets its time', { skip: baku.skip }, async () => {
  const g = open(baku), r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, cross = r.watch.find((w) => w.kind === 'crossing' && /at the lights/.test(w.text))!; assert.ok(cross, 'the ride crosses a road at a signal')
  await g.begin(r, 'x'); const seen = new Map<string, [number, number]>(), inside = g as unknown as { tell(r: Route, s: number): void; traffic: { time: number } }
  // Along the line at 26 km/h, ten times a second.
  for (let s = 0; s < r.length; s += 0.72) { inside.traffic.time += 0.1; inside.tell(r, s); const n = g.notes.find((x) => x.kind === 'watch'); if (n) seen.set(n.text, [seen.get(n.text)?.[0] ?? s, s])
    if (s > cross.at - 40 && s < cross.at) assert.equal(g.notes.find((x) => x.id === g.holding)?.text, `Ahead: ${cross.text}`, 'held on screen, however long the light is red')
  }
  assert.equal(g.holding, null, 'and let go')
  const [from, to] = seen.get(`Ahead: ${cross.text}`)!; assert.ok(from <= cross.at - 40 && to >= cross.at, `shown from ${from.toFixed(0)} to ${to.toFixed(0)} m, crossing at ${cross.at.toFixed(0)}`)
  for (const w of r.watch) if (!/does not say who must stop/.test(w.text)) assert.ok([...seen.keys()].some((t) => t.endsWith(w.text)), `never said: ${w.text}`)
})
test('the city\'s words on arrival come after its own ride and after no other', () => {
  const stops: Vec[] = [[0, 0], [900, 0]], city = { settings: { ride: { arrive: 'Get off and push.', name: 'The sea', stops } } } as unknown as City, end = (name: string, done: boolean, last: Vec) => toldAtEnd({ city, ride: { name, done } as Game['ride'], planned: { stops: [[0, 0], last] } as Route, local: (p) => p as Vec })
  assert.equal(end('The sea', true, [905, 0]), 'Get off and push.'); assert.equal(end('The sea', false, [900, 0]), null, 'not finished'); assert.equal(end('Wander', true, [900, 0]), null); assert.equal(end('The sea', true, [300, 0]), null, 'changed on the way')
  assert.equal(toldAtEnd({ city: { settings: { ride: { name: 'The Wiggle', stops } } } as unknown as City, ride: { name: 'The Wiggle', done: true } as Game['ride'], planned: { stops } as Route, local: (p) => p as Vec }), null)
})
test('a rider who gets off and pushes at a turn, or where it may be right to, is followed, not sent back and not told off', { skip: baku.skip }, async () => {
  const g = open(baku), chance = rng(3), [w, s, e, n] = g.city.info.bounds, some = (): Vec => [w + chance() * (e - w), s + chance() * (n - s)], inside = g as unknown as { step(i: unknown): void; watch(on: 'road'): void; guide: { s: number; line: Line } }
  for (const mark of ['push', 'walk'] as const) {
    let r: Route | null = null, at = 0
    for (let i = 0; i < 150 && !at; i++) { r = g.router.find([some(), some()], 'direct'); at = r?.steps.find((x) => x[mark] && x.at > 60 && x.at < r!.length - 80)?.at ?? 0 }
    assert.ok(r && at, `a trip with a ${mark} step`); await g.begin(r, 'x'); g.notes = []
    // On foot across the junction: at 1.2 m/s, 9 m to the side of the line, for 25 seconds.
    for (let i = 0; i < 250; i++) {
      const s = at - 15 + i * 0.12, q = inside.guide.line.place(s, -9); Object.assign(g.bike, { p: [...q.p], heading: q.heading, v: 1.2 }); g.traffic.vehicles.length = 0
      ;(g as unknown as { locate(): void }).locate(); inside.watch('road')
    }
    assert.equal(g.route, r, `${mark}: the same route`); assert.equal(g.hud.offRoute, false); assert.ok(inside.guide.s > at, `${mark}: the line went on, ${inside.guide.s.toFixed(0)} of ${at.toFixed(0)} m`)
    assert.deepEqual(g.notes.filter((x) => x.kind === 'teach' || /New line/.test(x.text)).map((x) => x.text), [])
  }
})
