// What the player sees and hears of what nobody knows: dots, "about", "not known", names in two languages and streets for walking (docs/design/baku-unknown-and-estimated.md, "Tests").
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aloud, Game, inUnits, upFor } from '../src/app/game.ts'
import { Names } from '../src/app/names.ts'
import { DEFAULTS, Store } from '../src/app/save.ts'
import { goesRound, goesUnder, walkingOf } from '../src/app/walking.ts'
import type { Vec } from '../src/geo/coords.ts'
import { angleDiff, dist, Line } from '../src/geo/polyline.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import { Search } from '../src/route/search.ts'
import { MODES, type Route, Router } from '../src/route/router.ts'
import { crossingStress, isOpen } from '../src/route/stress.ts'
import { type Bike, type Input, REST } from '../src/sim/bike.ts'
import { light } from '../src/sim/signals.ts'
import type { City } from '../src/world/city.ts'
import type { GradeKnown } from '../src/world/evidence.ts'
import type { Dir, Edge } from '../src/world/graph.ts'
import { gatePlan, gatesOf, masonryOf } from '../src/world/masonry.ts'
import { mouthsOn } from '../src/world/mouths.ts'
import { Solid } from '../src/world/solid.ts'
import * as home from './load.ts'
import { pack, saskatoon } from './load.ts'
import { made, type Street } from './made-city.ts'

// Just enough of a page to build a screen and read its words. A space between pieces, as a reader hears them.
const ink = (): CanvasRenderingContext2D => new Proxy({} as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => ({ width: 0 })), set: (o, k: string, v) => { o[k] = v; return true } }) as unknown as CanvasRenderingContext2D
class El {
  tag: string; kids: (El | string)[] = []; className = ''; at: Record<string, string> = {}; style = {}; dataset = {}; scrollTop = 0; clientWidth = 1280; clientHeight = 800; offsetWidth = 300; offsetHeight = 300; value = ''; [k: string]: unknown
  constructor(tag: string) { this.tag = tag }
  classList = { add: (...c: string[]) => { this.className = [this.className, ...c].join(' ') }, toggle() {} }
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
Object.assign(globalThis, { ResizeObserver: class { observe() {} }, document: { createElement: (t: string) => new El(t), createElementNS: (_: string, t: string) => new El(t), activeElement: null }, addEventListener() {}, window: { addEventListener() {} }, devicePixelRatio: 1 })
const { Scout, partly } = await import('../src/ui/scout.ts'), { badge, credit, levelName, levels, notices, unchecked, unknowns } = await import('../src/ui/facts.ts'), { drawMap, OPEN } = await import('../src/ui/map.ts'), { blockGrade, climbed, slope, Steady, steepest } = await import('../src/ui/grade.ts'), { toldAtEnd } = await import('../src/ui/ride.ts'), { home: title } = await import('../src/ui/home.ts'), { settingsPanel } = await import('../src/ui/settings.ts').then((m) => ({ settingsPanel: (m as Record<string, unknown>).settings as (s: unknown) => void }))
const { HudView } = await import('../src/ui/hud.ts'), { controls } = await import('../src/ui/controls.ts')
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
  assert.equal(blockGrade(0.06, about(2)), 'About 6% on average over this block, probably between 4 and 8'); assert.equal(blockGrade(0.06, { how: 'measured' }), '6% on average over this block'); assert.equal(blockGrade(0.002, { how: 'measured' }), 'Flat'); assert.equal(blockGrade(0.06, { how: 'unknown' }), 'Grade not known')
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
  const p = page(open(baku)), all = p.all().filter((x) => x.className.split(' ').includes('unchecked')), note = all[0]; assert.match(note.words(), /^Not checked on the street\. Map of \d+ [A-Z][a-z]+ \d{4}\.$/); assert.equal(`Not checked on the street. ${all[1].words()}`, words, 'the rest of the words, and no sentence twice'); assert.equal(all.length, 2); assert.ok(p.words().indexOf(note.words()) < p.words().indexOf('Ride to'), 'above the choices'); assert.ok(!note.className.includes('small')); assert.equal(note.at['aria-hidden'], undefined); assert.match(p.words(), /% of the streets cannot be scored/)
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
  for (let i = 0; i < 700 && pairs < 3; i++) { const r = g.plan([0, 1].map(() => [p[0] + chance() * (p[2] - p[0]), p[1] + chance() * (p[3] - p[1])] as Vec), MODES[i % 3]); if (!r) continue
    const two = r.watch.filter((w) => w.at > 150 && w.kind !== 'stress' && r.watch.some((o) => o !== w && o.at === w.at && o.kind === w.kind)); if (!two.length) continue
    pairs++; const heard = await ridden(g, r); for (const w of two) assert.ok(heard.some((x) => x.text === inUnits(aloud(w), g.units) || x.text === w.short), `never told: ${w.text}`) }
  assert.ok(pairs > 2, `${pairs} rides have such a place`)
})
test('no note comes up once its place is behind, at three speeds, and one that matters is always told', { skip: baku.skip }, async () => {
  const g = open(baku), [w0, s0, e0, n0] = g.city.info.bounds, chance = rng(5); let notes = 0
  for (let i = 0; i < 40; i++) { const r = g.plan([0, 1].map(() => [w0 + chance() * (e0 - w0), s0 + chance() * (n0 - s0)] as Vec), 'calm'); if (!r) continue
    const v = [4, 6, 8][i % 3], said = await ridden(g, r, v)
    for (const x of said) { notes++; assert.ok(r.watch.some((w) => (inUnits(aloud(w), g.units) === x.text || w.short === x.text) && (w.at >= x.from - 1 || (w.at < 5 && w.kind !== 'crossing' && x.from < 30)) && w.at < x.from + Math.max(60, v * 20) + 1), `at ${x.from.toFixed(0)} m, behind its place or far too early: ${x.text}`) }
    for (const w of r.watch) if ((w.kind === 'law' || w.kind === 'crossing') && w.at > 100 && !nobody(w) && !w.once) assert.ok(said.some((x) => (inUnits(aloud(w), g.units) === x.text || w.short === x.text) && x.from <= w.at - v * 2), `not told in time: ${w.at.toFixed(0)} ${w.text}`) }
  assert.ok(notes > 60, `${notes} notes`)
})
test('in Saskatoon too: of two notes at one place the second is told when the first has been read, and nothing else is new', { skip: saskatoon.skip }, async () => {
  const g = open(saskatoon as unknown as typeof baku), [w0, s0, e0, n0] = g.city.info.bounds, chance = rng(5), inside = g as unknown as { locate(): void; traffic: { time: number } }; let pairs = 0
  for (let i = 0; i < 9; i++) { const r = g.plan([0, 1].map(() => [w0 + chance() * (e0 - w0), s0 + chance() * (n0 - s0)] as Vec), MODES[i % 3]); if (!r) continue
    const two = r.watch.filter((w, k) => r.watch.findIndex((o) => o.at === w.at && o.kind === w.kind) < k), line = new Line(r.pts), z = g.city.ground.follow(Array.from({ length: Math.ceil(r.length / 4) + 1 }, (_, k) => line.place(Math.min(k * 4, line.length)).p), r.z0), said = new Map<string, number>()
    await g.begin(r, 'x'); const begun = inside.traffic.time
    for (let s = 0; s < r.length; s += 0.6) { const at = line.place(s); Object.assign(g.bike, { p: at.p, heading: at.heading, v: 6, z: z[Math.min(z.length - 1, Math.round(s / 4))] }); inside.traffic.time += 0.1; inside.locate(); for (const n of g.notes) if (n.kind === 'watch' && !said.has(n.text)) said.set(n.text, inside.traffic.time - begun) }
    for (const w of two) { pairs++; const when = said.get(`Ahead: ${inUnits(aloud(w), g.units)}`); assert.ok(when !== undefined, `never told: ${w.text}`); assert.ok(when > 5, `after ${when.toFixed(1)} s, on top of the first`) }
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
  // One stretch of the ride is calm, a long one and then a short one, and the next street after it is as hard as the first.
  let from = 0; const all = own.runs.map((r) => { const long = Math.abs(r.s1 - r.s0), x = { from, long, once: own.runs.filter((o) => o.edge === r.edge).length === 1 }; from += long; return x }), calm = (ok: (long: number) => boolean) => all.find((x) => x.once && x.from > 110 && ok(x.long) && x.from + x.long < own.length - 60)!
  for (const [x, told] of [[calm((l) => l > 130), ['A hard', 'B hard']], [calm((l) => l > 2 && l < 90), ['A hard']]] as const) { assert.ok(x, 'the ride has such a stretch'); assert.deepEqual(await ride([stress(100, 'A hard', 4), stress(x.from + x.long + 5, 'B hard', 4)], (at) => at === x.from), told, `after ${x.long.toFixed(0)} m of calm`) }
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
  const g = open(baku), r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, cross = r.watch.find((w) => w.kind === 'crossing' && w.held && w.at > 60)!; assert.ok(cross, 'the ride crosses a road at a signal')
  await g.begin(r, 'x'); const seen = new Map<string, [number, number]>(), inside = g as unknown as { tell(r: Route, s: number): void; traffic: { time: number } }
  // Along the line at 26 km/h, ten times a second.
  for (let s = 0; s < r.length; s += 0.72) { inside.traffic.time += 0.1; inside.tell(r, s); const n = g.notes.find((x) => x.kind === 'watch'); if (n) seen.set(n.text, [seen.get(n.text)?.[0] ?? s, s])
    if (s > cross.at - 40 && s < cross.at) assert.ok([cross.text, cross.short].some((x) => g.notes.find((o) => o.id === g.holding)?.text === `Ahead: ${x}`), 'held on screen, however long the light is red')
  }
  assert.equal(g.holding, null, 'and let go')
  const [from, to] = (seen.get(`Ahead: ${cross.text}`) ?? seen.get(`Ahead: ${cross.short}`))!; assert.ok(from <= cross.at - 40 && to >= cross.at, `shown from ${from.toFixed(0)} to ${to.toFixed(0)} m, crossing at ${cross.at.toFixed(0)}`)
  for (const w of r.watch) if (!/does not say who must stop/.test(w.text)) assert.ok([...seen.keys()].some((t) => t.endsWith(aloud(w)) || (w.held && t.endsWith(w.short!))), `never said: ${w.text}`)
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

// ---------- Getting off and pushing
type Inside = { step(i: Input): void; guide: { line: Line; s: number }; pilot: { input(b: Bike, t: unknown, dt: number): Input } | null; act(a: 'foot'): void }
/** Steers along the route by the player's own controls, and lets `each` press keys, until `to` metres or for ten minutes. */
const steered = (g: Game, to: number, each: (s: number) => void = () => {}, top = 5) => {
  const inside = g as unknown as Inside
  for (let i = 0; i < 36000 && g.state === 'riding' && inside.guide.s < to; i++) {
    const b = g.bike, q = inside.guide.line.place(Math.min(inside.guide.line.length, inside.guide.s + 2.5 + b.v * 0.7)).p, off = angleDiff(Math.atan2(q[1] - b.p[1], q[0] - b.p[0]), b.heading)
    each(inside.guide.s); inside.step(inside.pilot?.input(b, g.traffic, 1 / 60) ?? { pedal: b.v > top || (Math.abs(off) > 0.6 && b.v > 2) ? 0 : 1, brake: 0, steer: Math.max(-1, Math.min(1, off * 2)), push: false })
  }
}
/** A route with a place to push, clear of others, and that place. */
const pushed = (g: Game, seed = 4) => {
  const chance = rng(seed), [w, s, e, n] = g.city.info.bounds
  for (let i = 0; i < 300; i++) { const r = g.plan([0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), 'calm'), p = r?.steps.find((x) => x.push === 'yes'); if (r && p?.over && p.at > 60 && p.at < 400 && p.over.to < r.length - 60 && !r.steps.some((x) => x !== p && (x.push || x.walk) && Math.abs(x.at - p.at) < 90) && !r.watch.some((w) => w.over && w.over.from < p.over!.to + 60)) return { r, p, over: p.over } }
  throw new Error('no such route')
}
const calmly = (g: Game) => Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
test('a push: the card asks for it, the key gets the rider off and on, on foot at walking pace and without the legs', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const { r, over } = pushed(g), hud = new HudView(g) as unknown as { update(t: number): void; turn: El }; await g.begin(r, 'x'); const seen: string[] = []; let fastest = 0, asked = 0
  g.bike.legs = 0.5
  steered(g, over.to + 25, (s) => {
    if (g.hud.foot && seen.at(-1) !== g.hud.foot) { seen.push(g.hud.foot); hud.update(s * 1000); assert.match(say(hud.turn), g.hud.foot === 'off' ? /Press F to get off/ : /Press F to get back on/); if (g.hud.foot === 'off') asked = over.from - s }
    if (s > over.from - 10 && s < over.from && !g.bike.walking && !(g as unknown as { asks: boolean }).asks) g.act('foot')
    if (g.bike.walking) { fastest = Math.max(fastest, s > over.from + 2 ? g.bike.v : 0); assert.equal(g.bike.watts, 0) }
    if (g.bike.walking && g.hud.foot === 'on') g.act('foot')
  })
  assert.deepEqual(seen, ['off', 'on']); assert.ok(asked > 15 && asked < 31, `asked ${asked.toFixed(0)} m before`); assert.ok(fastest > 0.8 && fastest < 1.45, `${fastest.toFixed(2)} m/s on foot`); assert.ok(!g.bike.walking); assert.equal(g.route, r)
  assert.ok(Math.abs(g.ride!.pushed! - (over.to - over.from)) < 14, `${g.ride!.pushed!.toFixed(0)} m pushed of ${(over.to - over.from).toFixed(0)}`); assert.ok(!g.notes.some((n) => /get off and push the bike|sidewalk/.test(n.text)))
  const sum = g.ride!.byLevel.reduce((a, b) => a + b) + (g.ride!.open ?? 0) + g.ride!.pushed!; assert.ok(Math.abs(sum - g.ride!.metres) < 3, 'metres on foot are in no level')
  // Back in time, the rider is as they were.
  await g.begin(r, 'x'); steered(g, over.from - 6); g.act('foot'); steered(g, over.from + 5); assert.ok(g.bike.walking); g.rewind(1); assert.ok(g.bike.walking); g.rewind(12); assert.ok(!g.bike.walking); assert.equal(g.ride!.pushed, undefined)
})
test('a note that has the rider push along a street asks on the card too, with the length, and once where a step asks already', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const chance = rng(77), [w, s, e, n] = g.city.info.bounds; let found: { r: Route; over: { from: number; to: number } } | null = null
  for (let i = 0; i < 500 && !found; i++) { const r = g.plan([0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), 'calm'), over = r?.watch.find((x) => x.over)?.over; if (r && over && over.from > 80 && over.from < 700 && !r.steps.some((x) => x.over && x.over.to > over.from - 60 && x.over.from < over.to + 60)) found = { r, over } }
  assert.ok(found, 'a ride with such a note'); const { r, over } = found, inside = g as unknown as Inside, hud = new HudView(g) as unknown as { update(t: number): void; turn: El }; await g.begin(r, 'x'); steered(g, over.from - 100); while (!g.hud.foot && inside.guide.s < over.from) steered(g, inside.guide.s + 1); hud.update(0)
  assert.equal(g.hud.foot, 'off'); assert.match(say(hud.turn), /Press F to get off and push \d+ m/); assert.ok(Math.abs(g.hud.pushFor! - (over.to - over.from)) < 1); g.act('foot'); steered(g, over.from + 6); assert.ok(g.bike.walking)
  const list = (g as unknown as { pushes: { from: number; to: number }[] }).pushes; assert.ok(list.every((p, i) => !i || p.from >= list[i - 1].from)); assert.equal(new Set(list.map((p) => `${p.from} ${p.to}`)).size, list.length)
})
test('who rides where the bike is to be pushed is told once, without blame, and loses nothing', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const { r, over } = pushed(g); await g.begin(r, 'x'); let told = 0, last = 0
  steered(g, over.to + 25, () => { for (const n of g.notes) if (n.id > last) { last = n.id; if (/get off and push the bike/.test(n.text)) { told++; assert.equal(n.kind, 'info'); assert.doesNotMatch(n.text, /should|must|wrong|not allowed|law/i) } } })
  assert.equal(told, 1); assert.equal(g.route, r); assert.deepEqual(g.ride!.notes.filter((n) => /push/.test(n)), []); assert.equal(g.ride!.pushed, undefined)
})
test('the pilot pushes where the route says so and rides on', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const { r, over } = pushed(g); await g.begin(r, 'x'); g.ridePilot(); const at: number[] = []; steered(g, over.to + 25, (s) => { if (g.bike.walking) at.push(s) })
  assert.ok(at[0] > over.from - 5 && at[0] < over.from + 3 && at.at(-1)! < over.to + 3, `on foot from ${at[0]} to ${at.at(-1)}, to push ${over.from} to ${over.to}`)
})
test('on a sidewalk in Baku the rider gets off alone, and back on when they pedal on the road; no other city has the key', { skip: baku.skip || saskatoon.skip }, async () => {
  const g = open(baku); calmly(g); const { r } = pushed(g), inside = g as unknown as Inside & { surface(p: Vec): string }; await g.begin(r, 'x'); let on = 'off'; inside.surface = () => on
  const go = (seconds: number, pedal: number) => { for (let i = 0; i < seconds * 60; i++) inside.step({ pedal, brake: 0, steer: 0, push: false }) }
  go(4, 1); assert.ok(g.bike.walking); assert.ok(g.notes.some((n) => /Off the road you walk the bike/.test(n.text))); g.act('foot'); assert.ok(g.bike.walking, 'not back on there'); on = 'road'; go(1, 0); assert.ok(g.bike.walking, 'not before they pedal'); go(2, 1); assert.ok(!g.bike.walking)
  g.act('foot'); go(0.6, 0); g.bike.v = 0; go(0.1, 0); if (!g.bike.walking) g.act('foot'); assert.ok(g.bike.walking); go(2, 1); assert.ok(g.bike.walking, 'who got off by the key gets on by the key')
  const other = open(saskatoon as unknown as typeof baku), names = (x: Game) => { let all = ''; controls({ game: x, shell: { panel: (_: string, __: string, kids: unknown[]) => { all = kids.map((k) => (k ? say(k) : '')).join(' ') }, button: (s: string) => s } } as never); return all }
  assert.match(names(g), /Get off, or back on/); assert.doesNotMatch(names(other), /Get off/); await other.begin(other.plan(other.city.settings.ride.stops.map((p) => other.local(p)), 'calm')!, 'x'); other.act('foot' as never); assert.ok(!other.bike.walking); assert.equal(other.hud.foot, null)
})

// ---------- A bikeway's green that is also the green of the cars it crosses
test('where a bikeway crosses at lights the card tells of the cars, never of a light for bikes, and nobody is told that it was red', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const chance = rng(2), [w, s, e, n] = g.city.info.bounds, inside = g as unknown as Inside & { locate(): void; traffic: { time: number } }, hud = new HudView(g) as unknown as { update(t: number): void; signal: El }
  let r: Route | null = null, m: ReturnType<typeof mouthsOn>[number] | undefined
  for (let i = 0; i < 200 && !m; i++) { r = g.plan([0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), 'calm'); m = r ? mouthsOn(g.city.graph, r.pts).find((x) => x.groups.length === 1 && x.from > 30 && x.to < r!.length - 30) : undefined }
  assert.ok(r && m, 'a way over such a crossing'); await g.begin(r, 'x')
  const line = inside.guide.line, put = (at: number, v = 0) => { const q = line.place(at); Object.assign(g.bike, { p: [...q.p], heading: q.heading, v }); inside.guide.s = at }, seen = new Map<string, string>()
  put(m.from - 3); for (let t = 0; t < 1200; t++) {
    inside.traffic.time += 0.1; inside.locate(); const cars = g.hud.cars; assert.ok(cars, 'told all the time'); assert.equal(g.hud.signal, null, 'no light of its own')
    const red: boolean = m.arms.every((a) => light(m!.junction, a.group, inside.traffic.time).light === 'red'); if (cars !== 'go') assert.ok(red, 'held only while they have red')
    hud.update(t * 100); seen.set(cars, say(hud.signal))
  }
  assert.deepEqual(Object.fromEntries(seen), { go: 'Wait: cars have green', soon: 'Wait: cars go soon', held: 'Cars held: look, then cross' })
  // Over it while they have green: no word about a red light, before or after.
  for (let k = 0; k < 40; k++) { inside.traffic.time += 3.1; for (let at = m.from - 6; at < m.to + 6; at += 0.5) { put(at, 5); inside.locate(); if (at < m.from - 2) assert.ok(g.hud.cars) } }
  assert.ok(!g.ride!.notes.some((x) => /light was red/.test(x)))
  assert.equal(open(saskatoon as unknown as typeof baku).hud.cars, null)
})

test('who pushes over a street whose cars share the green of their own street is told of those cars, and never of a green light', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const chance = rng(31), [w, s, e, n] = g.city.info.bounds, inside = g as unknown as Inside & { locate(): void; traffic: { time: number }; roads: (ReturnType<typeof mouthsOn>[number])[] }, c = g.local([49.83825, 40.36697]); let foot = 0, shared = 0
  const check = async (r: Route) => { await g.begin(r, 'x'); const line = inside.guide.line, own = mouthsOn(g.city.graph, r.pts)
    for (const m of inside.roads) { if (m.from < 6 || own.some((o) => o.id === m.id && o.from === m.from)) continue; foot++
      for (let k = 0; k < 24; k++) { inside.traffic.time += 3.7; for (const d of [-4, -1.5]) { const p = line.place(m.from + d); Object.assign(g.bike, { p: [...p.p], heading: p.heading, v: 0, walking: true }); inside.guide.s = m.from + d; inside.locate()
        if (!m.arms.some((a) => light(m.junction, a.group, inside.traffic.time).light === 'green')) continue
        assert.ok(g.hud.cars === 'go' || inside.roads.some((o) => o.from < m.from && o.to > m.from + d - 1), `${m.street} at ${p.p.map(Math.round)}, ${d} m: ${g.hud.cars}`); assert.equal(g.hud.signal, null, 'no light beside it'); shared++ } } } }
  // The critic's place first, along and over the street there.
  for (const [dx, dy] of [[300, 0], [0, 300], [300, 300], [300, -300]]) for (const f of [1, -1]) { const r = g.plan([[c[0] - dx * f, c[1] - dy * f], [c[0] + dx * f, c[1] + dy * f]], 'calm'); if (r) await check(r) }
  for (let i = 0; i < 70 && foot < 16; i++) { const r = g.plan([0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), i % 2 ? 'calm' : 'direct'); if (r) await check(r) }
  assert.ok(foot >= 5 && shared > 50, `${foot} pushed over from a street, ${shared} moments with green for the cars`)
  assert.equal((open(saskatoon as unknown as typeof baku) as unknown as { roads?: unknown }).roads, undefined)
})

// ---------- One note at a time
test('in Baku one note shows at a time: a mistake first, then the crossing, and what waits comes after it or not at all', { skip: baku.skip || saskatoon.skip }, async () => {
  const g = open(baku), r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!; await g.begin(r, 'x')
  const hud = new HudView(g) as unknown as { update(t: number): void; notes: El }, shows = (t: number) => { hud.update(t); return hud.notes.children.map(say) }, inside = g as unknown as { noteId: number }
  g.notes = []; g.holding = null; g.say('Cross here', 'watch', 'a', 0); g.holding = inside.noteId; g.say('Found: a park', 'found', 'b', 0); assert.deepEqual(shows(0), ['Cross here']); assert.deepEqual(shows(9000), ['Cross here'], 'for as long as it takes')
  g.say('You touched', 'teach', 'c', 0); assert.deepEqual(shows(9100), ['You touched']); assert.deepEqual(shows(9100 + upFor('You touched') + 1), ['Cross here']); g.holding = null; assert.deepEqual(shows(20_000), [], 'news of a place long passed is not told')
  g.notes = []; g.say('Cross there', 'watch', 'd', 0); g.holding = inside.noteId; g.say('Off the road', 'info', 'e', 0); shows(30_000); g.holding = null; const after = 30_000 + upFor('Cross there') + 1; assert.deepEqual(shows(after), ['Off the road']); assert.deepEqual(shows(after + upFor('Off the road') - 50), ['Off the road'], 'with all its time')
  g.notes = []; g.say('The water', 'info', 'f', 0); assert.deepEqual(shows(60_000), ['The water']); g.say('Off the road', 'info', 'g', 0); assert.deepEqual(shows(60_700), ['The water'], 'read to its end'); assert.deepEqual(shows(60_000 + upFor('The water') + 1), ['Off the road'])
  const other = open(saskatoon as unknown as typeof baku); await other.begin(other.plan(other.city.settings.ride.stops.map((p) => other.local(p)), 'calm')!, 'x'); other.notes = []; other.say('One', 'watch', 'a', 0); other.say('Two', 'info', 'b', 0); const theirs = new HudView(other) as unknown as typeof hud; theirs.update(0); assert.equal(theirs.notes.children.length, 2, 'elsewhere as before')
})
test('what is said at a crossing is short, and leaves out no word on what to do', { skip: baku.skip }, () => {
  const g = baku.load().graph; let n = 0
  for (const e of g.edges) for (const d of [1, -1] as Dir[]) { const x = crossingStress(g, e, d); if (!x?.short) continue; n++
    const said = aloud({ kind: 'crossing', text: x.reason, short: x.short, once: x.once }), words = said.replace(new RegExp(x.street.replace(/[.()]/g, '.'), 'g'), 'X').split(' ').length; assert.ok(words <= 40, `${words} words: ${said}`); assert.ok(said.includes(x.street)); assert.match(said, /ready to stop|look both ways/); assert.ok(said.length < x.reason.length) }
  assert.ok(n > 100); assert.equal(aloud({ kind: 'law', text: 'A, with no signal on the map. B' }), 'A, with no signal on the map. B')
})

// ---------- The sea
test('in Baku nobody rides into the sea, the game says why, and a saved stop out on the water starts on land', { skip: baku.skip }, async () => {
  const g = open(baku), { ground } = g.city, wet = () => ground.sea(g.bike.p[0], g.bike.p[1], g.bike.z) !== false
  Object.assign(g.store.data.settings, { cars: 'off', bikes: 'off', people: 'off' })
  // From dry ground twelve metres inside the mapped shore, all along it, straight at the water on the pedals.
  const { shore } = ground; assert.ok(shore && 'rings' in shore); const [west, south, east, north] = g.city.info.bounds, by: { p: Vec; a: number }[] = []
  for (const r of shore.rings) { const l = new Line(r); for (let s = 0; s < l.length; s += 40) { const q = l.place(s); for (const side of [1, -1]) { const at = (d: number): Vec => [q.p[0] - Math.sin(q.heading) * side * d, q.p[1] + Math.cos(q.heading) * side * d], p = at(12); if (p[0] > west + 60 && p[0] < east - 60 && p[1] > south + 60 && p[1] < north - 60 && !ground.isSea(...p) && ground.isSea(...at(-6))) by.push({ p, a: q.heading - (side * Math.PI) / 2 }) } } }
  assert.ok(by.length > 40, `${by.length} places by the water`); let told = 0, n = 0
  await g.begin(g.local(g.city.settings.ride.stops[0]), 'x')
  for (const { p, a } of by.filter((_, i) => i % Math.ceil(by.length / 30) === 0)) {
    n++; g.bike = { ...g.bike, p: [...p] as Vec, z: ground.height(...p), heading: a, v: 4 }; g.notes = []; (g as unknown as { told: Map<string, number> }).told.clear(); let said = false
    for (let i = 0; i < 600; i++) { g.bike.heading = a; g.bike.v = Math.max(g.bike.v, 4); g.step({ ...REST, pedal: 1 }); assert.equal(wet(), false, `in the sea at ${g.bike.p.map(Math.round)}`); said ||= g.notes.some((x) => /That is the water/.test(x.text)) }
    if (said) told++
  }
  assert.ok(told > n / 2, `${told} of ${n} riders were told about the water`)
  // A save holds no place of the rider, only the stops of routes. One out on the water leads to a street on land, or to no route where none is near, as anywhere on the map.
  const goal = g.local(g.city.settings.ride.stops[1]); let near = 0, none = 0
  for (const e of g.city.graph.edges) for (let s = 0; s < e.line.length; s += 20) for (const side of [1, -1]) for (const d of [10, 30, 60]) {
    const q = e.line.place(s), out: Vec = [q.p[0] - Math.sin(q.heading) * side * d, q.p[1] + Math.cos(q.heading) * side * d]; if (near > 4 || none > 25 || !ground.isSea(...out)) continue
    const r = g.again({ id: 'a', name: 'Old', mode: 'calm', stops: [g.world(out), g.world(goal)], made: '2026-12-20T10:00:00Z', city: 'baku' }); if (!r) { none++; assert.ok(g.router.trouble([out, goal]), 'and the planner can say why'); continue }
    near++; await g.begin(r, 'x'); assert.equal(wet(), false)
  }
  assert.ok(near > 0, `${near} routes, ${none} without`)
})

// ---------- Small things a playtest found
test('a route that comes in a file says as much as one planned here: its ends, how much is busy, its hardest part', { skip: baku.skip || saskatoon.skip }, async () => {
  for (const from of [baku, saskatoon as unknown as typeof baku]) {
    const g = open(from), [w, s, e, n] = g.city.info.bounds, chance = rng(3); let r: Route | null = null
    for (let i = 0; i < 80 && !r; i++) { const x = g.plan([0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), 'shortest'); if (x && x.worst && x.byLevel[3] + x.byLevel[4] > 200) r = x }
    assert.ok(r); const scout = new Scout(g) as unknown as { read(f: { name: string; text(): Promise<string> }): Promise<void>; side: El; option(m: string, r: Route): El; imported: Route }
    await scout.read({ name: 'a.gpx', text: async () => toGpx(g.city, r!, 'x') }); const card = say(scout.side), own = scout.imported
    assert.match(card, /This ride: /); assert.ok(card.includes(g.names.line(own.steps[0].street))); assert.match(card, /on busy or hard streets/); assert.match(card, /Hardest (known )?part: /)
    const facts = say(scout.option('shortest', own)); assert.ok(facts.includes(card.match(/Hardest (known )?part: .*?, (busy|hard)/)![0]), 'word for word as on a planned one')
  }
})
test('the names people use find the place itself, and "train station" finds stations one can ride to', { skip: baku.skip }, () => {
  const g = open(baku), s = new Search(g.city, g.router), first = (q: string) => s.find(q)[0]
  assert.equal(first('old city').place?.what, 'neighbourhood'); assert.equal(first('maiden tower').name, 'Qız Qalası')
  for (const q of ['train station', 'the metro station', 'subway stations']) { const all = s.find(q); assert.ok(all.slice(0, 6).some((x) => x.name === '28 May'), q); assert.ok(all[0].place!.door, q) }
  assert.ok(s.find('train station').slice(0, 2).some((x) => x.name === '28 May'), 'beside the railway station'); assert.deepEqual(s.find('train set'), []); assert.match(first('railway station').name, /Dəmiryol/)
})
test('the first place to find is not behind the rider where another is near, and far from the end nothing says that one has arrived', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const inside = g as unknown as { wander(): void; progress(): void; target: unknown; guide: { s: number; lost: number }; on: unknown; places: { p: Vec; door?: Vec }[] }
  const from = g.local(g.city.settings.ride.stops[0]); await g.begin(from, 'Wander'); let other = 0
  for (let a = 0; a < 6.28; a += 0.5) { inside.target = null; g.bike.heading = a; inside.wander(); if (!/behind you/.test(g.hud.next?.text ?? '')) other++ } assert.ok(other >= 10, `${other} of 13 headings`)
  const r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!; await g.begin(r, 'x'); const l = new Line(r.pts), at = (back: number) => { const q = l.place(l.length - back); g.bike.p = [...q.p] as Vec; g.bike.heading = q.heading; inside.guide.s = l.length - back; inside.progress(); return g.hud.next?.text }
  const last = r.steps.filter((x) => x.turn !== 'end').at(-1)!; const far = Math.min(200, l.length - last.at - 5); if (far > 30) assert.equal(at(far), 'Ride on to the end of your route'); assert.equal(at(12), 'You have arrived')
})
test('off the line and off the streets the card asks for a street, and promises no new line that cannot come', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!, inside = g as unknown as { progress(): void; on: unknown; guide: { lost: number } }; await g.begin(r, 'x')
  const hud = new HudView(g) as unknown as { update(t: number): void; turn: El }, spot = g.bike.p; g.bike.p = [spot[0] + 60, spot[1] + 60]; inside.guide.lost = 3
  const kept = inside.on; inside.on = null; inside.progress(); hud.update(0); assert.match(say(hud.turn), /Ride to a street/); inside.on = kept
  g.router.find = () => null; inside.guide.lost = 6; inside.progress(); inside.progress(); hud.update(1); assert.match(say(hud.turn), /No way back to it from here/); assert.ok(g.hud.offRoute, 'and it does not blink')
})
test('a rider across the street or at a corner is not said to ride against the traffic', { skip: baku.skip }, () => {
  const g = open(baku), e = g.city.graph.edges.find((x) => x.src.kind === 'street' && x.src.oneway && !x.inner && !g.city.graph.bikeMay(x, -1) && x.line.length > 120)!; assert.ok(e); const q = e.line.place(e.line.length / 2), hit = (turn: number) => {
    g.notes = []; g.bike = { ...g.bike, p: [...q.p] as Vec, z: g.city.ground.on(e.id, q.p), heading: q.heading + turn, v: 3, walking: false }; const inside = g as unknown as { on: unknown; dir: Dir; cool: number; meet(): boolean; rewind(s: number): void; lastHit: number }; inside.rewind = () => {}; inside.cool = 0; inside.lastHit = -99; inside.on = { edge: e, s: e.line.length / 2 }; inside.dir = Math.cos(turn) > 0 ? 1 : -1
    Object.assign(g.traffic, { vehicles: [{ id: 1, kind: 'car', p: [...q.p], heading: q.heading, z: g.bike.z, len: 4.4, width: 1.8, v: 6, lat: 0, blink: 0, passing: null, leg: {} }] }); inside.meet(); return g.notes.map((n) => n.text).join(' ') }
  assert.match(hit(Math.PI), /against the traffic/); assert.match(hit(Math.PI * 0.56), /touched/); assert.doesNotMatch(hit(Math.PI * 0.56), /against the traffic/)
})
test('the title screen says how old the map of Baku is, by the day in the pack, and says nothing of it where the city was checked', { skip: baku.skip || saskatoon.skip }, () => {
  const front = (from: typeof baku, taken?: string) => { const g = open(from), r = g.plan(g.city.settings.ride.stops.map((p) => g.local(p)), 'calm')!; if (taken) g.city.info.sources.streets.taken = taken; let page = ''; title({ game: g, suggested: r, shell: { put: (_: string, e: unknown) => { page = say(e) }, focus() {}, button: (s: string) => s } } as never); return page }
  const { taken } = baku.load().info.sources.streets; assert.match(front(baku), /street\. Map of \d+ [A-Z][a-z]+ \d{4}\./); assert.match(front(baku, '2027-03-05'), /Not checked on the street\. Map of 5 March 2027\./); baku.load().info.sources.streets.taken = taken; assert.doesNotMatch(front(saskatoon as unknown as typeof baku), /Map of \d/)
})
test('where Direct is the same way as Lower stress, the card of Baku says why, by the rule Direct is found by, and claims no more', { skip: baku.skip || saskatoon.skip }, () => {
  let told = 0; for (const from of [baku, saskatoon as unknown as typeof baku]) { const g = open(from), [w, s, e, n] = g.city.info.bounds, chance = rng(8), mine = from === baku; let same = 0
    for (let i = 0; i < 60 && same < 12; i++) { const pts = [0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), scout = new Scout(g) as unknown as { stops: Vec[]; search(): void; found: Partial<Record<string, Route>>; option(m: string, r: Route): El }; scout.stops = pts; scout.search(); const { direct, shortest } = scout.found; if (!direct || !shortest) continue
      const text = say(scout.option('direct', direct)); if (!text.includes('The same way as Lower stress here')) continue; same++; if (!mine) { assert.ok(!/the shortest/i.test(text)); continue }
      if (/at most 10% longer than the shortest/.test(text)) { told++; assert.ok(direct.length <= shortest.length * 1.1 && direct.length > shortest.length - 1, `${direct.length} and ${shortest.length}`) } else if (!/, and the shortest/.test(text)) assert.ok(direct.length > shortest.length * 1.1)
      assert.doesNotMatch(text, /no other way|less stress/i) }
    assert.ok(same > 2, `${same} the same`) }
  assert.ok(told > 0)
})
test('a route that keeps to a busy street beside a calmer bikeway says why on its card, planned or from a file', { skip: baku.skip }, async () => {
  const g = open(baku), [w, s, e, n] = g.city.info.bounds, chance = rng(21), scout = new Scout(g) as unknown as { option(m: string, r: Route): El; read(f: unknown): Promise<void>; side: El; imported: Route }; let found: Route | null = null, without = 0
  for (let i = 0; i < 200 && (!found || !without); i++) { const r = g.plan([0, 1].map(() => [w + chance() * (e - w), s + chance() * (n - s)] as Vec), 'calm'); if (!r) continue; if (r.why) found ??= r; else { without++; assert.doesNotMatch(say(scout.option('calm', r)), /lower-stress bikeway/) } }
  assert.ok(found?.why && without, 'one with and one without'); assert.ok(say(scout.option('calm', found)).includes(`${g.names.line(found.why)}.`))
  await scout.read({ name: 'a.gpx', text: async () => toGpx(g.city, found!, 'x') }); if (scout.imported.why) assert.ok(say(scout.side).includes(g.names.line(scout.imported.why)))
})
test('whoever pushes a bike stays out of the walls too, and gets through every gate of the Old City both ways, as a rider does', { skip: baku.skip }, async () => {
  const g = open(baku); calmly(g); const { city } = g, solid = new Solid(city.graph, city.info.tiles.size, 0, city.ground, city.streets.areas, masonryOf(city)); for (const key of city.info.tiles.have) solid.open(key, baku.tile(key))
  await g.begin(g.local(city.settings.ride.stops[1]), 'x'); g.route = null; Object.assign(g, { solid, watch() {}, meet: () => false }); const inside = g as unknown as Inside & { aside: boolean }; let ways = 0, most = 0
  /** Steers from a to b by the player's own controls. How far from b they end, and how deep the walker was ever in a wall. */
  const through = (line: Vec[], walking: boolean) => { const l = new Line(line), q = l.place(0); g.bike = { ...g.bike, p: [...q.p] as Vec, z: city.ground.height(...q.p), heading: l.place(0.5).heading, v: 1, yaw: 0, walking }; let s = 0
    for (let i = 0; i < 60 * 25 && s < l.length - 0.4; i++) { inside.aside = false; const b = g.bike; s = Math.max(s, l.nearest(b.p).s); const to = l.place(Math.min(l.length, s + 1.2)).p, off = angleDiff(Math.atan2(to[1] - b.p[1], to[0] - b.p[0]), b.heading)
      inside.step({ pedal: b.v < 1.3 ? 1 : 0, brake: 0, steer: Math.max(-1, Math.min(1, off * 2)), push: false }); g.bike.walking = walking
      if (walking) { const at: Vec = [g.bike.p[0] - Math.sin(g.bike.heading) * 0.42, g.bike.p[1] + Math.cos(g.bike.heading) * 0.42], hit = solid.push(at, 0.25, g.bike.z); if (hit) most = Math.max(most, dist(hit.p, at)) } }
    ways++; return dist(g.bike.p, l.place(l.length).p) }
  for (const gate of gatesOf(city)) { const { doors, put, back } = gatePlan(city, gate), lines: Vec[][] = doors.map((x) => [put(x, -back - 1.5), put(x, gate.deep - back + 1.5)]), mid = put(doors[0], 0), across = (p: Vec) => (gate.to[0] - gate.from[0]) * (p[1] - gate.from[1]) - (gate.to[1] - gate.from[1]) * (p[0] - gate.from[0])
    // And whatever the map leads through it, six metres to each side.
    for (const l of [...city.streets.walks.filter((w) => !w.shape).map((w) => new Line(w.pts)), ...city.graph.edges.map((e) => e.line)]) { const h = l.nearest(mid); if (h.d > gate.half + 0.5) continue; const at = Array.from({ length: 25 }, (_, k) => Math.max(0, Math.min(l.length, h.s - 6 + k / 2))).filter((s, k, all) => !k || s > all[k - 1]).map((s) => l.place(s).p); if (at.length > 4 && across(at[0]) * across(at.at(-1)!) < 0) lines.push(at) }
    for (const line of lines.flatMap((l) => [l, [...l].reverse()])) for (const walking of [false, true]) { const left = through(line, walking); assert.ok(left < 0.8, `${walking ? 'pushing' : 'riding'} through the gate at ${gate.from.map(Math.round)}, from ${line[0].map(Math.round)}: stopped ${left.toFixed(1)} m short`) } }
  assert.ok(ways >= 20, `${ways} ways`); assert.ok(most < 0.05, `the walker was ${most.toFixed(2)} m inside a wall`)
  // Close along a wall on their left: the bike has room, the walker would not.
  const walker = (b: Bike) => { const at: Vec = [b.p[0] - Math.sin(b.heading) * 0.42, b.p[1] + Math.cos(b.heading) * 0.42], hit = solid.push(at, 0.25, b.z); return hit ? dist(hit.p, at) : 0 }; let tried = 0
  for (const gate of gatesOf(city)) for (let i = 0; i < 400 && tried < 40; i++) { const turn = i * 0.7, p: Vec = [gate.from[0] + Math.cos(i * 2.4) * (i % 20) * 0.4, gate.from[1] + Math.sin(i * 2.4) * (i % 20) * 0.4], b = { ...g.bike, p, z: city.ground.height(...p), heading: turn, v: 1, yaw: 0, walking: true }
    if ([0.45, -0.45].some((r) => solid.push([p[0] + Math.cos(turn) * r, p[1] + Math.sin(turn) * r], 0.32, b.z)) || walker(b) < 0.15) continue; tried++; g.bike = b
    for (let k = 0; k < 30; k++) { inside.aside = false; inside.step({ ...REST, pedal: 0.2 }); g.bike.walking = true } assert.ok(walker(g.bike) < 0.1, `${walker(g.bike).toFixed(2)} m inside a wall at ${p.map((v) => v.toFixed(1))}`) }
  assert.ok(tried > 5, `${tried} places along a wall`)
})
