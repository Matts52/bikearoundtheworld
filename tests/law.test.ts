// What the traffic law asks of a rider, each rule switched on by a city's dated settings and doing nothing without them. docs/design/baku-safety-ruling.md, amendment 1.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { lanesYourWay, PUSH, WALK } from '../src/route/law.ts'
import { type Mode, MODES, Router } from '../src/route/router.ts'
import { chances, crossingStress, streetStress, stressName, unstated } from '../src/route/stress.ts'
import { CITIES, type CityLaw, type LawRule } from '../src/world/cities.ts'
import { evidence } from '../src/world/evidence.ts'
import type { PackBike, PackEdge } from '../src/world/pack.ts'
import { rng } from '../src/geo/random.ts'
import { pack } from './load.ts'
import { made, type Street } from './made-city.ts'

const law = (...rules: LawRule[]): CityLaw => ({ name: 'A made-up law', asOf: '2026-10-26', rules: Object.fromEntries(rules.map((r) => [r, { article: '1', since: '2024-07-24' }])) })
const ride = (list: Street[], from: Vec, to: Vec, mode: Mode = 'shortest', ...rules: LawRule[]) => new Router(made(list, { law: law(...rules) })).find([from, to], mode)
const words = (r: ReturnType<typeof ride>) => r!.watch.map((w) => w.text).join(' | ')

/** East along Main, then left onto Side, at a crossing of four arms. */
const corner = (more: Partial<Street> = {}): Street[] => [{ pts: [[-200, 0], [0, 0]], name: 'Main', fwd: 2, back: 2, ...more }, { pts: [[0, 0], [200, 0]], name: 'Main', fwd: 2, back: 2, ...more }, { pts: [[0, 0], [0, 200]], name: 'Side' }, { pts: [[0, -200], [0, 0]], name: 'Side' }]
test('a left turn off two lanes is pushed over, in every mode, and never forbidden', () => {
  for (const mode of MODES) {
    const free = ride(corner(), [-150, 0], [0, 150], mode)!, bound = ride(corner(), [-150, 0], [0, 150], mode, 'pushLeft')!, step = bound.steps.find((s) => s.push)!
    assert.equal(step.text, 'Get off and push across, then left on Side'); assert.deepEqual([step.push, step.turn], ['yes', 'left']); assert.ok(Math.abs(bound.seconds - free.seconds - PUSH) < 1e-6); assert.ok(bound.watch.some((w) => w.kind === 'law' && w.text === 'The law bans this left turn from the saddle'))
    assert.match(words(free), /Move over early/); assert.doesNotMatch(words(bound), /Move over early|far side/); assert.ok(!free.steps.some((s) => 'push' in s))
  }
  assert.ok(!ride(corner(), [-150, 0], [0, -150], 'calm', 'pushLeft')!.steps.some((s) => s.push), 'a right turn is ridden'); assert.ok(!ride(corner(), [-150, 0], [150, 0], 'calm', 'pushLeft')!.steps.some((s) => s.push))
  assert.ok(!ride(corner({ fwd: 1, back: 1 }), [-150, 0], [0, 150], 'calm', 'pushLeft')!.steps.some((s) => s.push), 'one lane your way: ridden')
})
test('lanes nobody counted: two on main roads and one-way streets, one on small two-way streets; bus lanes count', () => {
  const n = (more: Partial<PackEdge>, dir: 1 | -1 = 1) => lanesYourWay(made([{ pts: [[0, 0], [100, 0]], lanesKnown: false, ...more }]).graph.edges[0], dir).lanes
  assert.deepEqual([n({ cls: 'primary' }), n({ cls: 'primary' }, -1), n({ oneway: true }), n({}), n({}, -1)], [2, 2, 2, 1, 1]); assert.equal(n({ oneway: true, bikeBack: true }, -1), 0, 'no lane runs against the cars'); assert.equal(n({ lanesKnown: true, busF: 1 }), 2); assert.equal(n({ kind: 'path' }), 0); assert.equal(n({ lanesKnown: true, oneway: true }), 1)
  const r = ride(corner({ fwd: 1, back: 1, cls: 'primary', lanesKnown: false }), [-150, 0], [0, 150], 'calm', 'pushLeft')!; assert.equal(r.steps.find((s) => s.push)!.push, 'maybe'); assert.match(words(r), /The map does not count the lanes here\. A main road probably has two your way, and then the law bans this left from the saddle/); assert.doesNotMatch(words(r), /The law bans/)
})
test('turning back is pushed too, and a bend or a roundabout is no turn', () => {
  const back = new Router(made(corner(), { law: law('pushLeft') })).find([[-150, 0], [-60, 0], [-150, 0]], 'shortest')!, step = back.steps.find((s) => s.push)!; assert.equal(step.text, 'Get off and push across, then back along Main'); assert.match(words(back), /The law bans this U-turn from the saddle/); assert.doesNotMatch(words(back), /Look for traffic from every side/)
  const bent: Street[] = [{ pts: [[-200, 0], [0, 0]], name: 'Main', fwd: 2, back: 2 }, { pts: [[0, 0], [0, 200]], name: 'Bend', fwd: 2, back: 2 }]; assert.ok(!ride(bent, [-150, 0], [0, 150], 'calm', 'pushLeft')!.steps.some((s) => s.push), 'no junction, no turn')
  // Round a ring of one-way pieces, with a street at each joint.
  const R = 40, p = (k: number, r = R): Vec => [r * Math.cos((k * Math.PI) / 3), r * Math.sin((k * Math.PI) / 3)], ring: Street[] = [0, 1, 2, 3, 4, 5].flatMap((k): Street[] => [{ pts: [p(k), p(k + 1)], name: 'Ring', oneway: true, fwd: 3 }, { pts: [p(k), p(k, 200)], name: `Arm ${k}` }])
  const round = ride(ring, p(0, 150), p(4, 150), 'shortest', 'pushLeft')!; assert.ok(round.runs.length > 4); assert.ok(!round.steps.some((s) => s.push), round.steps.map((s) => s.text).join(' | '))
})
test('a way round is taken when it costs less than pushing over', () => {
  // Left at once off the wide street, or on a little and left by way of a small one.
  const list = (wide: number): Street[] => [{ pts: [[-100, 0], [0, 0]], name: 'Start' }, { pts: [[0, 0], [100, 0]], name: 'Wide', fwd: wide, back: wide }, { pts: [[100, 0], [200, 0]], name: 'Wide', fwd: wide, back: wide }, { pts: [[100, 0], [100, 100]], name: 'Up' }, { pts: [[0, 0], [0, 110]], name: 'Early' }, { pts: [[0, 110], [100, 100]], name: 'Over' }, { pts: [[100, 100], [100, 200]], name: 'Up' }, { pts: [[0, 0], [0, -80]], name: 'Early' }]
  const early = (wide: number, ...rules: LawRule[]) => ride(list(wide), [-80, 0], [100, 180], 'shortest', ...rules)!.steps.some((s) => s.street === 'Early')
  assert.ok(!early(2), 'the wide street is shorter'); assert.ok(early(2, 'pushLeft')); assert.ok(!early(1, 'pushLeft'), 'one lane your way: no reason to go round')
})

/** A street with a cycleway drawn apart, ten metres to its side, and a link at each end. */
const twin = (path: Partial<Street> = {}, far = -10): Street[] => [{ pts: [[-100, 0], [0, 0]], name: 'In' }, { pts: [[0, 0], [150, 0]], name: 'Road' }, { pts: [[150, 0], [300, 0]], name: 'Road' }, { pts: [[300, 0], [400, 0]], name: 'Out' }, { pts: [[0, 0], [0, far]], kind: 'path', cls: 'cycleway', name: '' }, { pts: [[0, far], [300, far]], kind: 'path', cls: 'cycleway', name: 'Track', ...path }, { pts: [[300, far], [300, 0]], kind: 'path', cls: 'cycleway', name: '' }]
const on = (r: ReturnType<typeof ride>, street: string) => r!.steps.some((s) => s.street === street)
test('where a cycleway runs beside a street, all three modes take the cycleway', () => {
  for (const mode of MODES) { const r = ride(twin(), [-50, 0], [350, 0], mode, 'useBikeway'); assert.ok(on(r, 'Track') && !on(r, 'Road'), mode) }
  assert.ok(on(ride(twin(), [-50, 0], [350, 0], 'shortest'), 'Road'), 'without the law the shortest way is the street')
  assert.ok(on(ride(twin({}, -30), [-50, 0], [350, 0], 'shortest', 'useBikeway'), 'Road'), 'thirty metres off is not beside'); assert.ok(on(ride(twin({ cls: 'footway' }), [-50, 0], [350, 0], 'shortest', 'useBikeway'), 'Road'), 'a footway binds nobody')
  const other = twin({ oneway: true, pts: [[300, -10], [0, -10]] }); const past = ride(other, [-50, 0], [350, 0], 'shortest', 'useBikeway'); assert.ok(on(past, 'Road')); assert.doesNotMatch(words(past), /A bikeway runs beside/, 'one that runs only the other way binds nobody')
  const own = twin(); for (const s of own) if (s.name === 'Road') s.bike = ['lane', 'lane']; assert.ok(on(ride(own, [-50, 0], [350, 0], 'shortest', 'useBikeway'), 'Road'), 'a lane on the street is a bikeway too')
})
/** The cycleway joins the street nowhere on the map. */
const cut = (far: number, length = 300): Street[] => [{ pts: [[-300, 0], [0, 0]], name: 'In' }, { pts: [[0, 0], [length, 0]], name: 'Road' }, { pts: [[length, 0], [length + 300, 0]], name: 'Out' }, { pts: [[0, far], [length, far]], kind: 'path', cls: 'cycleway', name: 'Track' }]
const over = (list: Street[], mode: Mode, crossings: Vec[] = [], to: Vec = [500, 0]) => { const c = made(list, { law: law('useBikeway') }); c.data.crosswalks = crossings; return new Router(c).find([[-250, 0], to], mode)! }
test('a cycleway on the right, or at a mapped crossing, is joined by pushing over, and left the same way', () => {
  for (const mode of MODES) {
    const free = new Router(made(cut(-12))).find([[-250, 0], [500, 0]], mode)!, r = over(cut(-12), mode), steps = r.steps.filter((s) => s.push); assert.deepEqual(steps.map((s) => [s.text, s.turn]), [], mode); assert.deepEqual(r.steps.filter((s) => s.walk).map((s) => [s.text, s.turn]), [['Move right onto the bikeway. The map shows no way onto it here: get off if there is a kerb', 'right'], ['Leave the bikeway for the street. Give way to traffic, and get off if there is a kerb', 'left']], mode); assert.ok(on(r, 'Track') && !on(r, 'Road'))
    assert.ok(Math.abs(r.length - free.length) < 30, 'the metres pushed are in the line'); assert.ok(r.seconds > free.seconds + 2 * (PUSH + 12 / WALK) - 5 && r.seconds < free.seconds + 2 * (PUSH + 12 / WALK) + 10, `${r.seconds - free.seconds} s more`)
    const left = over(cut(12), mode); assert.ok(on(left, 'Road'), 'on the left, a lane would have to be crossed'); const marked = over(cut(12), mode, [[0, 5], [300, 5]]); assert.ok(on(marked, 'Track')); assert.deepEqual(marked.steps.filter((s) => s.push).map((s) => [s.text, s.turn]), [['Get off and push across to the bikeway', 'left'], ['Get off and push across to the street', 'right']]); assert.ok(!marked.steps.some((s) => s.walk))
  }
  assert.ok(on(over(cut(12), 'calm', [[-20.5, 4], [320.5, 4]]), 'Road'), 'a crossing further than 20 m from the street does not count'); assert.ok(!ride(cut(-12), [-250, 0], [500, 0], 'calm')!.steps.some((s) => s.push), 'without the law nobody pushes')
  const c = made(cut(-12), { law: law('useBikeway') }), r = new Router(c) as unknown as { snap(p: Vec): unknown; leg(...a: unknown[]): { edge: number }[] }, way = (use: string) => r.leg(r.snap([-250, 0]), r.snap([500, 0]), 1, 4, undefined, use).map((u) => c.graph.edges[u.edge].src.name); assert.ok(way('join').includes('Track')); assert.ok(!way('off').includes('Track'), 'the way without the rule, which the cap is measured by, pushes nowhere')
})
test('a few metres of a side street, one-way against the rider, are pushed to reach the bikeway', () => {
  const list: Street[] = [...cut(-12), { pts: [[0, -12], [0, 0]], name: 'Side', oneway: true }, { pts: [[0, -200], [0, -12]], name: 'Side', oneway: true }]; for (const mode of MODES) { const r = over(list, mode); assert.ok(on(r, 'Track'), mode); assert.ok(r.steps.some((s) => s.walk && !s.push && s.text.startsWith('Move right onto the bikeway'))) }
})
test('what is left beside a bikeway is pushed where it is short, and told where it is long, with the side it lies on', () => {
  const said = (r: ReturnType<typeof over>) => r.watch.filter((w) => w.kind === 'law').map((w) => w.text), short = over(cut(12, 120), 'calm', [], [350, 0]), quick = new Router(made(cut(12, 120))).find([[-250, 0], [350, 0]], 'calm')!
  assert.deepEqual(said(short), ['A bikeway runs beside this street. The law says to use it. Get off and push 120 m']); assert.ok(short.seconds > quick.seconds + 50, 'at walking speed')
  assert.deepEqual(said(over(cut(12), 'calm')), ['The bikeway is on your left. Cross to it on foot at the next crossing. The map shows no way onto it here'])
  // On the right, and nowhere to join: its ends are too far from the ends of the street.
  const far = cut(-12); far[3].pts = [[30, -12], [270, -12]]; assert.match(said(over(far, 'calm')).join(), /^The bikeway is on your right, about (9|10|11) m away\. The map shows no way onto it here\. Push across where you can, and ride it for 300 m$/)
  const pieces = cut(12, 120); pieces.splice(1, 1, { pts: [[0, 0], [60, 0]], name: 'Road' }, { pts: [[60, 0], [120, 0]], name: 'Road' }); assert.deepEqual(said(over(pieces, 'calm', [], [350, 0])), said(short), 'two pieces are one stretch')
})
test('the law\'s bikeway never makes a way more than 1.25 times as long', () => {
  // The bikeway beside Road is on the left and joins nothing. A lane round it is a fifth longer, or half.
  const round = (extra: number) => ([...cut(12, 400), { pts: [[0, 0], [0, -extra], [400, -extra], [400, 0]], name: 'Round' }, { pts: [[0, -600], [400, -600]], name: 'Far off' }] as Street[]).map((s): Street => ({ kmh: 30, ...s })), length = (extra: number, mode: Mode) => { const c = round(extra), free = new Router(made(c)).find([[-250, 0], [600, 0]], mode)!, r = over(c, mode, [], [600, 0]); assert.ok(r.length <= 1.25 * free.length + 1, `${mode}: ${r.length} for ${free.length}`); return on(r, 'Round') }
  for (const mode of ['calm', 'shortest'] as Mode[]) { assert.ok(length(60, mode), 'a fifth is worth it'); assert.ok(!length(200, mode), 'half is not') }
})
test('the first and last street are free, and nothing is said without the law', () => {
  const start = ride(twin(), [75, 0], [350, 0], 'calm', 'useBikeway'); assert.ok(start); assert.ok(on(start, 'Road')); assert.ok(!start!.watch.some((w) => /runs beside/.test(w.text))); assert.doesNotMatch(words(ride(cut(12), [-50, 0], [350, 0])), /The law|bikeway/)
  const left: Street[] = [{ pts: [[0, 0], [200, 0]], name: 'Far', oneway: true, bikeLeft: true, bike: ['lane', null], kmh: 30 }]; assert.match(words(ride(left, [10, 0], [190, 0], 'calm', 'useBikeway')), /The bikeway on Far is on the left\. Cross at the crossing to join it\. Watch for cars/); assert.doesNotMatch(words(ride(left, [10, 0], [190, 0])), /Cross at the crossing/)
})
test('against a one-way street only on a bikeway that runs that way', () => {
  const street = (b: NonNullable<Street['bike']>[1]): Street[] => [{ pts: [[0, 0], [200, 0]], name: 'One', oneway: true, bikeBack: true, bike: ['lane', b] }], may = (b: NonNullable<Street['bike']>[1], ...rules: LawRule[]) => ride(street(b), [190, 0], [10, 0], 'shortest', ...rules) !== null
  assert.ok(may(null), 'without the law the map\'s word for bikes is enough'); assert.ok(!may(null, 'againstByBikeway')); assert.ok(!may('shared', 'againstByBikeway'), 'a mark on the lane of the cars is no bikeway'); for (const b of ['lane', 'buffered', 'separated'] as const) assert.ok(may(b, 'againstByBikeway'))
  assert.ok(ride(street(null), [10, 0], [190, 0], 'shortest', 'againstByBikeway'), 'with the cars as always')
  const g = made(street(null), { law: law('againstByBikeway') }).graph; assert.equal(g.against([100, 0], Math.PI)?.src.name, 'One', 'the game says so on the road too'); assert.equal(made(street(null)).graph.against([100, 0], Math.PI), null)
})
test('an unsigned junction: the map does not say, then what the law asks, and never that cars from the left wait', () => {
  const said = (...rules: LawRule[]) => words(ride(corner({ kmh: 30 }), [0, -150], [0, 150], 'shortest', ...rules)); assert.match(said('rightFirst'), /The map does not say who must stop here\. If there is no sign, traffic from the right goes first\. Slow down, look both ways, be ready to stop/); assert.match(said(), /The map does not say who must stop here\. Slow down/); assert.doesNotMatch(said('rightFirst'), /priority|from the left|nobody knows/i)
  const c = made(corner({ kmh: 30 }), { law: law('rightFirst') }); assert.match(crossingStress(c.graph, c.graph.edges[3], 1)!.reason, /If there is no sign, traffic from the right goes first/)
})
test('a bus lane is closed to bikes, and where it lies at the kerb nobody is told that another lane is right', () => {
  const street = (bike?: Street['bike']): Street[] => [{ pts: [[0, 0], [200, 0]], name: 'Bus', oneway: true, fwd: 2, busF: 1, bike }], line = /Bus lane on Bus: closed to bikes by law\. The law does not say where to ride instead\. Get off and push, or go another way/
  assert.match(words(ride(street(), [10, 0], [190, 0], 'calm', 'busLanesClosed')), line); assert.doesNotMatch(words(ride(street(), [10, 0], [190, 0])), /Bus lane/); assert.doesNotMatch(words(ride(street(['lane', null]), [10, 0], [190, 0], 'calm', 'busLanesClosed')), line)
  const lanes = (...rules: LawRule[]) => { const c = made(street(), { law: law(...rules) }); c.info.sources = { streets: { name: '', licence: '', taken: '2026-12-27', url: '' } }; return evidence(c, c.graph.edges[0], 1).find((f) => f.what === 'Lanes')!.value }
  assert.match(lanes('busLanesClosed'), /1 for buses, closed to bikes by law/); assert.doesNotMatch(lanes('busLanesClosed'), /taxis/); assert.match(lanes(), /taxis may use some/)
  // The rider is drawn in the nearest open lane.
  const { graph: g } = made(street()), e = g.edges[0], bus = e.section.strips.find((s) => s.kind === 'bus')!; assert.ok(g.rideSide(e, 1) > bus.to)
})
test('a bikeway whose direction the map leaves out is our reading, and the other way is not known', () => {
  const said = (oneway: boolean, dir: 1 | -1, bike: Street['bike']) => { const c = made([{ pts: [[0, 0], [200, 0]], oneway, bike }]); c.info.sources = { streets: { name: '', licence: '', taken: '2026-12-27', url: '' } }; c.data.bikeInferred = [0]; return evidence(c, c.graph.edges[0], dir).find((f) => f.what === 'Bikeway, your way')! }
  const along = said(true, 1, ['lane', null]), back = said(true, -1, ['lane', null]); assert.equal(along.value, 'Painted bike lane. The map does not say which way it runs: we take it as going with the cars'); assert.equal(along.how, 'assumed'); assert.equal(back.value, 'Not known: the map shows a bikeway and does not say which way it runs: we take it as going with the cars'); assert.equal(back.how, 'unknown')
  assert.match(said(true, -1, ['separated', 'separated']).value, /we take it as running your way$/); assert.match(said(false, 1, [null, 'lane']).value, /^Not known: .*running the other way$/)
})
test('a bikeway whose direction the map leaves out: scored as read, with a note where it matters, and a range where the same street says otherwise', () => {
  const city = (list: Street[], ...unsaid: number[]) => { const c = made(list); (c.graph as { unstated: ReadonlySet<number> }).unstated = new Set(unsaid); return c }, left: Street = { pts: [[0, 0], [100, 0]], name: 'A', oneway: true, bikeLeft: true, bike: ['lane', null], kmh: 30, fwd: 3 }, score = (c: ReturnType<typeof made>, dir: 1 | -1 = 1) => streetStress(c.graph, c.graph.edges[0], dir)
  const told = score(city([left])), read = score(city([left], 0)); assert.equal(read.level, told.level); assert.equal(read.low, undefined); assert.ok(read.atLeast && read.unknown.includes('which way the bikeway runs')); assert.ok(!told.unknown.includes('which way the bikeway runs'))
  for (const other of [{ ...left, bikeLeft: false }, { ...left, oneway: false, bikeLeft: false }]) assert.deepEqual(score(city([other], 0)), score(city([other])), 'on the right, or on a two-way street: as before')
  const says = (c: ReturnType<typeof made>, a: Vec, b: Vec) => new Router(c).find([a, b], 'calm')!.watch.filter((w) => /The map does not say which way/.test(w.text))
  assert.deepEqual(says(city([left], 0), [5, 0], [95, 0]).map((w) => w.text), ['The map does not say which way the bikeway on A runs. If its arrows point at you, do not ride it: get off and push']); assert.equal(says(city([left]), [5, 0], [95, 0]).length, 0)
  // A track on one side of a one-way street, ridden against the cars: told before turning in.
  const track: Street[] = [{ pts: [[0, 0], [200, 0]], name: 'T', oneway: true, bikeBack: true, bikeTogether: true, bike: ['separated', 'separated'], kmh: 30 }, { pts: [[200, -200], [200, 0]], name: 'Side', kmh: 30 }], c = city(track, 0), notes = says(c, [200, -150], [20, 0])
  assert.equal(notes.length, 1); assert.match(notes[0].text, /Look for arrows before you ride against the cars/); assert.ok(notes[0].at > 90 && notes[0].at < 125, `${notes[0].at}`); assert.ok(score(c, -1).atLeast); assert.ok(!score(c, 1).atLeast); assert.equal(unstated(c.graph, c.graph.edges[0], 1), null)
  // As on Azadlıq: a piece without a lane, then one whose left lane runs against the cars.
  const chain = (bare: number, name = 'A'): Street[] => [left, { pts: [[-bare, 0], [0, 0]], name: 'A', oneway: true, fwd: 3, kmh: 30 }, { pts: [[-bare - 50, 0], [-bare, 0]], name, oneway: true, bikeBack: true, bike: ['lane', 'lane'], kmh: 30 }]
  const open = score(city(chain(106), 0)), none = score(city([{ ...left, bike: undefined }])); assert.deepEqual([open.low, open.level], [none.level, read.level], 'at 30 km/h on three lanes a painted lane scores worse than none'); { const c = city(chain(106), 0), all = chances(c.graph, c.graph.edges[0], 1); assert.deepEqual(all, [[read.level, 0.5], [none.level, 0.5]]) }; assert.match(open.reason, /: Busy if it runs your way, Easy if not\. /)
  assert.equal(score(city(chain(180), 0)).low, undefined, 'too far along the street to speak for it'); assert.equal(score(city(chain(106, 'B'), 0)).low, undefined, 'another street')
  // The lane goes on in two more pieces with the same tag: one doubt for all of them, looked for from the ends of the whole.
  const long = city([{ ...left, pts: [[100, 0], [245, 0]] }, { ...left, pts: [[245, 0], [332, 0]] }, ...chain(106)], 0, 1, 2); assert.deepEqual([0, 1, 2].map((i) => unstated(long.graph, long.graph.edges[i], 1)), ['open', 'open', 'open'])
  const told2 = city([{ ...left, pts: [[100, 0], [245, 0]] }, ...chain(106)], 1); assert.equal(unstated(told2.graph, told2.graph.edges[0], 1), null, 'a piece whose direction is on the map is in no doubt')
  const fast = chain(106).map((s) => ({ ...s, kmh: 60 })), wide = score(city(fast, 0)); assert.equal(stressName(wide), 'Not known: Busy or Hard'); assert.match(wide.reason, /^The map does not say which way the bikeway runs: Busy if it runs your way, Hard if not\. /)
})
test('a cycleway the map also calls a painted lane is Busy until someone looks', () => {
  const path = (disputed: boolean) => { const c = made([{ pts: [[0, 0], [100, 0]], kind: 'path', cls: 'cycleway', bike: ['lane', null] }]); c.graph.edges[0].bikeF!.disputed = disputed; c.info.sources = { streets: { name: '', licence: '', taken: '2026-12-27', url: '' } }; return c }
  const c = path(true), s = streetStress(c.graph, c.graph.edges[0], 1); assert.deepEqual([s.level, s.low, s.atLeast, s.unknown], [3, undefined, false, ['bikeway type']]); assert.match(s.reason, /both a painted lane and a cycleway of its own/); assert.equal(evidence(c, c.graph.edges[0], 1)[0].how, 'unknown')
  assert.deepEqual(new Router(c).find([[5, 0], [95, 0]], 'calm')!.watch.map((w) => w.kind).filter((k) => k !== 'stress' && k !== 'bikeway'), [], 'no doors, no lane on a street')
  c.graph.edges[0].bikeF!.unsaid = true; const quiet = streetStress(c.graph, c.graph.edges[0], 1); assert.equal(stressName(quiet), 'Not known: Calm to Busy'); assert.deepEqual(chances(c.graph, c.graph.edges[0], 1), [[3, 1]], 'no route seeks it on a guess'); assert.match(quiet.reason, /does not say what parts the two/); assert.match(evidence(c, c.graph.edges[0], 1)[0].value, /does not say what parts the two/)
  const sure = path(false); assert.equal(streetStress(sure.graph, sure.graph.edges[0], 1).level, 1); assert.equal(evidence(sure, sure.graph.edges[0], 1)[0].value, 'Path or cycle track')
})
test('a doubtful bikeway is scored as a painted lane on the street beside it', () => {
  type Beside = NonNullable<PackBike['beside']>
  const at = (beside: Beside, unsaid = false) => { const c = made([{ pts: [[0, 0], [100, 0]], kind: 'path', cls: 'cycleway', bike: ['lane', null] }, { pts: [[0, 500], [500, 500]], kmh: 30 }, { pts: [[0, 600], [100, 600]], kmh: 60 }]), b = c.graph.edges[0].bikeF!; b.disputed = true; b.beside = beside; if (unsaid) b.unsaid = true; return streetStress(c.graph, c.graph.edges[0], 1) }, one = (cls: string, kmh: number | null, lanes: number | null) => ({ cls, mph: kmh && kmh / 1.609344, lanes })
  const name = (...a: Parameters<typeof at>) => stressName(at(...a)), slow = at([one('service', 20, null), one('service', 40, null)]); assert.deepEqual([slow.level, slow.low, slow.atLeast], [2, undefined, true]); assert.equal(slow.reason, 'The map calls this both a painted lane and a cycleway of its own. Scored as paint: one lane of cars (assumed), 40 km/h at most')
  assert.equal(name([one('residential', 40, 2)]), 'Busy'); assert.equal(name([one('primary', 40, null)]), 'Busy', 'two lanes on a main road nobody counted'); assert.equal(name([one('primary_link', 40, 1)]), 'Easy+', 'counted'); assert.equal(name([one('residential', 60, 1)]), 'Busy'); assert.equal(name([one('residential', 70, 1)]), 'Hard')
  const open = at([one('residential', null, null)]); assert.equal(stressName(open), 'Not known: Easy or Busy'); assert.match(open.reason, /no speed limit on the map: Easy at 30 km\/h, Busy at 60$/); assert.ok(open.unknown.includes('speed limit') && !slow.unknown.includes('speed limit'))
  assert.equal(name([one('residential', null, null), one('trunk', 60, 3)]), 'Busy', 'the hardest street governs, at both ends'); assert.equal(name([one('residential', 40, 1), one('primary', 60, 3)]), 'Busy', 'in any order'); assert.equal(name([one('service', 20, 1)], true), 'Not known: Calm or Easy'); assert.equal(name([one('trunk', 60, 3)], true), 'Not known: Calm to Busy')
})
test('the doubtful bikeways of central Baku', { skip: pack('baku').skip }, () => {
  const g = pack('baku').load().graph, of = (way: number) => [...new Set(g.edges.filter((e) => e.src.way === way && !e.src.crosses).map((e) => stressName(streetStress(g, e, 1))))]
  assert.deepEqual(of(1447551306), ['Easy+'], 'upper Aziz Aliyev'); assert.deepEqual(of(1447551308), ['Calm'], 'closed to cars'); for (const way of [1445985048, 1596639302]) assert.ok(of(way).includes('Not known: Easy or Busy'), 'in part beside a small street with no limit'); assert.deepEqual(of(1445985030), ['Busy'], 'Bulbul')
  for (const e of g.edges) if (e.src.kind === 'path' && e.bikeF?.disputed) assert.ok(e.bikeF.beside?.length, `way ${e.src.way} says what runs beside it`)
})
test('what is only our caution is not told as the law, and costs the same time', () => {
  const go = (more: Partial<Street>, from: Vec = [-150, 0], to: Vec = [0, 150]) => ride(corner(more), from, to, 'calm', 'pushLeft')!, small = { cls: 'residential', lanesKnown: false, oneway: true, back: 0 }, cond = '. If the street you are on has two lanes your way, get off and push across: the law bans that left from the saddle'
  const soft = go({ fwd: 1, ...small }), hard = go({ fwd: 2, back: 0, oneway: true }), step = soft.steps.find((s) => s.walk)!; assert.equal(step.text, `Turn left on Side${cond}`); assert.deepEqual([step.push, step.turn, step.street], [undefined, 'left', 'Side']); assert.ok(!soft.steps.some((s) => s.push)); assert.ok(!soft.watch.some((w) => w.kind === 'law'), 'no note of its own'); assert.ok(Math.abs(soft.seconds - hard.seconds) < 2, `${soft.seconds} and ${hard.seconds}: the price stays`); assert.ok(!hard.steps.some((s) => s.walk))
  // On a bikeway of one's own on the left there is nothing to push across.
  const left = { bikeLeft: true, bike: ['lane', null] as Street['bike'] }, own = go({ fwd: 2, back: 0, oneway: true, ...left }), at = own.steps.find((s) => s.push)!; assert.deepEqual([at.text, at.push], ['Get off, then left on Side', 'yes']); assert.match(words(own), /The law does not say whether its ban on this left turn holds on a bikeway on the left: get off to be sure/); assert.doesNotMatch(words(own), /The law bans/)
  assert.equal(go({ fwd: 1, ...small, ...left }).steps.find((s) => s.walk)!.text, 'Turn left on Side. If the street you are on has two lanes your way, get off first: the law may ban that left from the saddle')
  const about = new Router(made(corner({ fwd: 2, back: 2, lanesKnown: false }), { law: law('pushLeft') })).find([[-150, 0], [-60, 0], [-150, 0]], 'shortest')!; assert.match(about.steps.find((s) => s.walk)!.text, /^U-turn to the .+, back along Main\. If the street you are on has two lanes your way, get off and push across: the law bans that U-turn from the saddle$/); assert.match(words(about), /Look for traffic from every side/, 'a U-turn that may be ridden keeps its warning')
  // The street leaves to the left and bends back at once: the line hardly turns, the law still sees a left, and so do the words.
  const bend: Street[] = [{ pts: [[-200, 0], [0, 0]], name: 'Main', ...small, fwd: 2 }, { pts: [[0, 0], [200, -40]], name: 'Main', ...small, fwd: 2 }, { pts: [[0, 0], [6, 6], [200, 10]], name: 'Side' }], text = (...rules: LawRule[]) => ride(bend, [-150, 0], [150, 9], 'calm', ...rules)!.steps[1]
  assert.equal(text().text, 'Continue on Side'); assert.deepEqual([text('pushLeft').text, text('pushLeft').turn, text('pushLeft').walk], [`Turn left on Side${cond}`, 'left', true])
  // Right, then left: the street that may have two lanes is the one between.
  const jog: Street[] = [{ pts: [[-200, 0], [0, 0]], name: 'Main' }, { pts: [[0, 200], [0, 0]], name: 'Side', ...small, fwd: 1 }, { pts: [[0, 0], [0, -30]], name: 'Side', ...small, fwd: 1 }, { pts: [[0, -30], [0, -200]], name: 'Side', ...small, fwd: 1 }, { pts: [[0, -30], [200, -30]], name: 'Main' }], r = ride(jog, [-150, 0], [150, -30], 'calm', 'pushLeft')!
  assert.deepEqual(r.steps.filter((s) => s.walk).map((s) => s.text), ['Right, then left, across Side. If Side has two lanes your way, get off and push across: the law bans that left from the saddle'])
})
test('the way called the shortest is never longer than the others', { skip: pack('baku').skip }, () => {
  const c = pack('baku').load(), router = new Router(c), chance = rng(5), [w, s, e, n] = c.info.bounds; let all = 0
  for (let i = 0; i < 200; i++) { const p = (): Vec => [w + chance() * (e - w), s + chance() * (n - s)], q = [p(), p()], short = router.find(q, 'shortest'); if (!short) continue; all++; for (const m of ['calm', 'direct'] as Mode[]) { const x = router.find(q, m)!; assert.ok(short.length < x.length + 15, `trip ${i}: ${short.length.toFixed(0)} m, ${m} ${x.length.toFixed(0)} m`) } }
  assert.ok(all > 30, `${all} trips`)
})
test('a cycleway that crosses a road is not away from traffic, and a street that may have been turned round says so before one rides in', () => {
  const c = made([{ pts: [[0, 0], [100, 0]], kmh: 30 }, { pts: [[100, 0], [200, 0]], name: 'T', oneway: true, turned: 2019, kmh: 30 }, { pts: [[200, 0], [212, 0]], kind: 'path', cls: 'cycleway', crosses: true }]), e = c.graph.edges[2]; c.info.sources = { streets: { name: '', licence: '', taken: '2026-12-27', url: '' } }
  const s = streetStress(c.graph, e, 1); assert.ok(s.atLeast); assert.match(s.reason, /crosses a road/); assert.doesNotMatch(s.reason, /away from traffic/); assert.match(evidence(c, e, 1)[0].value, /crossing a road/); assert.match(evidence(c, c.graph.edges[1], 1).find((f) => f.what === 'One-way')!.value, /drive of 2019 seems to have gone the other way/); assert.ok(!evidence(c, c.graph.edges[0], 1).some((f) => f.what === 'One-way'))
  const r = new Router(c).find([[5, 0], [195, 0]], 'calm')!, w = r.watch.filter((x) => /may have changed/.test(x.text)); assert.equal(w.length, 1); assert.match(w[0].text, /^The direction of T may have changed: .*Look at the signs before you ride in/); assert.ok(w[0].at > 40 && w[0].at < 70, `${w[0].at}`)
})
test('no law is on for a city that has not named it: San Francisco and Saskatoon have none', () => { for (const c of CITIES.filter((x) => ['sf-wiggle', 'saskatoon'].includes(x.id))) assert.equal(c.law, undefined) })
