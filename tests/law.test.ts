// What the traffic law asks of a rider, each rule switched on by a city's dated settings and doing nothing without them. docs/design/baku-safety-ruling.md, amendment 1.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { lanesYourWay, PUSH, WALK } from '../src/route/law.ts'
import { type Mode, MODES, type Route, Router } from '../src/route/router.ts'
import { chances, crossingStress, streetStress, stressName, unstated } from '../src/route/stress.ts'
import { CITIES, type CityLaw, type LawRule } from '../src/world/cities.ts'
import { evidence } from '../src/world/evidence.ts'
import type { Onto } from '../src/world/pack.ts'
import type { PackBike, PackEdge } from '../src/world/pack.ts'
import { rng } from '../src/geo/random.ts'
import { pack } from './load.ts'
import { made, type Street } from './made-city.ts'

const law = (...rules: LawRule[]): CityLaw => ({ name: 'A made-up law', asOf: '2026-10-26', rules: Object.fromEntries(rules.map((r) => [r, { article: '1', since: '2024-07-24' }])) })
const ride = (list: Street[], from: Vec, to: Vec, mode: Mode = 'shortest', ...rules: LawRule[]) => new Router(made(list, { law: law(...rules) })).find([from, to], mode)
const words = (r: ReturnType<typeof ride>) => r!.watch.map((w) => w.text).join(' | ')

/** East along Main, then left onto Side, at a crossing of four arms. */
const corner = (more: Partial<Street> = {}): Street[] => [{ pts: [[-200, 0], [0, 0]], name: 'Main', fwd: 2, back: 2, ...more }, { pts: [[0, 0], [200, 0]], name: 'Main', fwd: 2, back: 2, ...more }, { pts: [[0, 0], [0, 200]], name: 'Side' }, { pts: [[0, -200], [0, 0]], name: 'Side' }]
const NO_CROSSING = '. The map shows no crossing here: use the nearest one you see'
test('a left turn off two lanes is pushed over, in every mode, and never forbidden', () => {
  for (const mode of MODES) {
    const free = ride(corner(), [-150, 0], [0, 150], mode)!, bound = ride(corner(), [-150, 0], [0, 150], mode, 'pushLeft')!, step = bound.steps.find((s) => s.push)!
    assert.equal(step.text, `Get off and push across, then left on Side: the law bans this left from the saddle${NO_CROSSING}`); assert.deepEqual([step.push, step.turn], ['yes', 'left']); assert.ok(Math.abs(bound.seconds - free.seconds - PUSH) < 1e-6); assert.ok(!bound.watch.some((w) => w.kind === 'law'), 'said once')
    assert.match(words(free), /Move over early/); assert.doesNotMatch(words(bound), /Move over early|far side/); assert.ok(!free.steps.some((s) => 'push' in s))
  }
  assert.ok(!ride(corner(), [-150, 0], [0, -150], 'calm', 'pushLeft')!.steps.some((s) => s.push), 'a right turn is ridden'); assert.ok(!ride(corner(), [-150, 0], [150, 0], 'calm', 'pushLeft')!.steps.some((s) => s.push))
  assert.ok(!ride(corner({ fwd: 1, back: 1 }), [-150, 0], [0, 150], 'calm', 'pushLeft')!.steps.some((s) => s.push), 'one lane your way: ridden')
})
test('lanes nobody counted: two on main roads and one-way streets, one on small two-way streets; bus lanes count', () => {
  const n = (more: Partial<PackEdge>, dir: 1 | -1 = 1) => lanesYourWay(made([{ pts: [[0, 0], [100, 0]], lanesKnown: false, ...more }]).graph.edges[0], dir).lanes
  assert.deepEqual([n({ cls: 'primary' }), n({ cls: 'primary' }, -1), n({ oneway: true }), n({}), n({}, -1)], [2, 2, 2, 1, 1]); assert.equal(n({ oneway: true, bikeBack: true }, -1), 0, 'no lane runs against the cars'); assert.equal(n({ lanesKnown: true, busF: 1 }), 2); assert.equal(n({ kind: 'path' }), 0); assert.equal(n({ lanesKnown: true, oneway: true }), 1)
  const r = ride(corner({ fwd: 1, back: 1, cls: 'primary', lanesKnown: false }), [-150, 0], [0, 150], 'calm', 'pushLeft')!; assert.equal(r.steps.find((s) => s.push)!.push, 'maybe'); assert.equal(r.steps.find((s) => s.push)!.text, `Get off and push across, then left on Side: the law bans riding it if two lanes go your way${NO_CROSSING}`)
})
test('turning back is pushed too, and a bend or a roundabout is no turn', () => {
  const back = new Router(made(corner(), { law: law('pushLeft') })).find([[-150, 0], [-60, 0], [-150, 0]], 'shortest')!, step = back.steps.find((s) => s.push)!; assert.equal(step.text, `Get off and push across, then back along Main: the law bans this U-turn from the saddle${NO_CROSSING}`); assert.doesNotMatch(words(back), /Look for traffic from every side/)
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
  const c = made(cut(-12), { law: law('useBikeway') }), r = new Router(c) as unknown as { snap(p: Vec): unknown; leg(...a: unknown[]): { edge: number }[] }, way = (use: string) => r.leg(r.snap([-250, 0]), r.snap([500, 0]), 1, 4, use).map((u) => c.graph.edges[u.edge].src.name); assert.ok(way('join').includes('Track')); assert.ok(!way('off').includes('Track'), 'the way without the rule, which the cap is measured by, pushes nowhere')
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
  assert.deepEqual(says(city([left], 0), [5, 0], [95, 0]).map((w) => w.text), ['The map does not say which way the bikeway on A runs. If its arrows point at you, do not ride it: get off and push. It is on the left. Watch for cars turning left across it'], 'one note, with the side'); assert.ok(says(city([left], 0), [5, 0], [95, 0])[0].must, 'and it is never dropped'); assert.equal(says(city([left]), [5, 0], [95, 0]).length, 0)
  // A track on one side of a one-way street, ridden against the cars: told before turning in.
  const track: Street[] = [{ pts: [[0, 0], [200, 0]], name: 'T', oneway: true, bikeBack: true, bikeBoth: 'right', bike: ['separated', 'separated'], kmh: 30 }, { pts: [[200, -200], [200, 0]], name: 'Side', kmh: 30 }], c = city(track, 0), notes = says(c, [200, -150], [20, 0])
  assert.equal(notes.length, 1); assert.match(notes[0].text, /Look for arrows before you ride against the cars/); assert.ok(notes[0].at > 90 && notes[0].at < 125, `${notes[0].at}`); assert.ok(score(c, -1).atLeast); assert.ok(!score(c, 1).atLeast); assert.equal(unstated(c.graph, c.graph.edges[0], 1), null)
  // As on Azadlıq: a piece without a lane, then one whose left lane runs against the cars.
  const chain = (bare: number, name = 'A'): Street[] => [left, { pts: [[-bare, 0], [0, 0]], name: 'A', oneway: true, fwd: 3, kmh: 30 }, { pts: [[-bare - 50, 0], [-bare, 0]], name, oneway: true, bikeBack: true, bike: ['lane', 'lane'], kmh: 30 }]
  const open = score(city(chain(106), 0)), none = score(city([{ ...left, bike: undefined }])); assert.deepEqual([open.low, open.level], [read.level, none.level], 'at 30 km/h on three one-way lanes no lane at all scores worse than a painted one'); { const c = city(chain(106), 0), all = chances(c.graph, c.graph.edges[0], 1); assert.deepEqual(all, [[read.level, 0.5], [none.level, 0.5]]) }; assert.match(open.reason, /: Busy if it runs your way, Hard if not\. /)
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
test('a bikeway past the cars is reached and left on foot, unless a light lets one ride over first', () => {
  const north: Street[] = [{ pts: [[0, -200], [0, 0]], name: 'South' }, { pts: [[0, 0], [0, 200]], name: 'North' }], wide: Partial<Street> = { oneway: true, fwd: 4, back: 0, bikeLeft: true, bike: ['lane', null] }, far = (more: Partial<Street> = wide): Street[] => [{ pts: [[-200, 0], [0, 0]], name: 'Wide', ...wide, ...more }, { pts: [[0, 0], [200, 0]], name: 'Wide', ...wide }], all: LawRule[] = ['pushLeft', 'useBikeway']
  const go = (list: Street[], from: Vec, to: Vec, signals: Vec[] = [], rules = all) => new Router(made(list, { law: law(...rules), signals })).find([from, to], 'calm')!, pushed = (r: Route) => r.steps.filter((s) => s.push).map((s) => { if (!signalled(r)) assert.ok(s.text.endsWith(NO_CROSSING), s.text); return [s.text.replace(NO_CROSSING, ''), s.turn] }), signalled = (r: Route) => r.steps.some((s) => / while the cars are held/.test(s.text))
  const join = go([...north, ...far()], [0, -150], [150, 0]); assert.deepEqual(pushed(join), [['Get off and push across, then right on Wide. Its bikeway is on the far side', 'right']]); assert.ok(join.steps[1].at < 201, `said at ${join.steps[1].at} m, before the line goes over`); assert.ok(join.watch.some((w) => /^The bikeway on Wide is on the left\. Watch for cars/.test(w.text)), 'the step has said how to join it')
  assert.ok(go([...north, ...far()], [0, 150], [150, 0]).watch.some((w) => /^The bikeway on Wide is on the left\. Cross at the crossing to join it/.test(w.text)), 'and here no step has')
  const on = go([...north, ...far(), { pts: [[200, 0], [400, 0]], name: 'Wide', ...wide, parkL: true, parkR: true }], [0, -150], [350, 0]).watch.filter((w) => /^The bikeway on Wide is on the left/.test(w.text)); assert.ok(on.length > 1 && !on.some((w) => /to join it/.test(w.text)), `one is on it by then: ${on.map((w) => w.text).join(' | ')}`)
  assert.deepEqual(pushed(go([...north, ...far()], [-150, 0], [0, -150], [[0, 0]])), [['Get off and push across while the cars are held, then right on South', 'right']])
  assert.deepEqual(pushed(go([...north, far()[0], { ...far()[1], bike: undefined, bikeLeft: false }], [-150, 0], [150, 0], [[0, 0]])), [['Get off and push across while the cars are held to the right side of the street', 'right']])
  const plain = go([...north, ...far()], [0, -150], [150, 0], [], ['pushLeft']); assert.deepEqual(pushed(plain), []); assert.ok(Math.abs(join.seconds - plain.seconds - PUSH) < 1e-6)
  const green = go([...north, ...far()], [0, -150], [150, 0], [[0, 0]]); assert.deepEqual(pushed(green), []); assert.equal(green.steps[1].text, 'Cross at the lights, then right on Wide. Its bikeway is on the far side')
  assert.deepEqual(pushed(go([...north, ...far()], [0, 150], [150, 0])), [], 'from the other side it is a left turn onto the near edge'); assert.deepEqual(pushed(go([...north, ...far()], [-150, 0], [150, 0])), [], 'from bikeway to bikeway nothing is crossed')
  assert.deepEqual(pushed(go([...north, ...far()], [-150, 0], [0, -150])), [['Get off and push across, then right on South', 'right']], 'off it to the right, the cars going on lie between')
  assert.deepEqual(pushed(go([...north, ...far().map((s) => ({ ...s, bikeLeft: false }))], [0, -150], [150, 0])), [], 'a bikeway on the right is where one arrives'); assert.deepEqual(pushed(go([{ ...far()[0], kind: 'path', cls: 'cycleway', bike: undefined, bikeLeft: false, oneway: false }, ...north, far()[1]], [-150, 0], [150, 0])), [], 'straight on from a path, nobody can say')
  const starts = go([...north, ...far({ bike: undefined, bikeLeft: false })], [-150, 0], [150, 0]); assert.deepEqual(pushed(starts), [['Get off and push across to the bikeway on the left', 'left']])
  const ends = go([...north, far()[0], { ...far()[1], bike: undefined, bikeLeft: false }], [-150, 0], [150, 0]); assert.deepEqual(pushed(ends), [['Get off and push across to the right side of the street', 'right']])
})
test('where a bikeway meets one road alone, the rider gives way, and nothing is said of the right', () => {
  const path = (a: Vec, b: Vec): Street => ({ pts: [a, b], kind: 'path', cls: 'cycleway', name: '' }), road: Street[] = [{ pts: [[-200, 0], [0, 0]], name: 'Road', kmh: 60 }, { pts: [[0, 0], [200, 0]], name: 'Road', kmh: 60 }], over = [path([0, -200], [0, 0]), path([0, 0], [0, 200])], rules: LawRule[] = ['rightFirst', 'bikewayYields']
  const told = (list: Street[], to: Vec, r = rules) => ride(list, [0, -150], to, 'shortest', ...r)!.watch.find((w) => w.kind === 'crossing')!
  const cross = told([...over, ...road], [0, 150]); assert.match(cross.text, /^Crossing Road, 2 lanes at 60 km\/h.*The bikeway crosses Road here, away from a junction\. Without lights, the law says that you give way to everyone on the road\. Stop, look both ways, go when it is clear$/); assert.doesNotMatch(cross.text, /from the right/); assert.equal(cross.short, 'Crossing Road, 2 lanes. You give way')
  assert.match(told([over[0], ...road], [150, 0]).text, /The path ends at Road here, away from a junction\. Give way to everyone on the road/); assert.match(told([...over, ...road], [0, 150], ['rightFirst']).text, /from the right goes first/, 'only with the rule')
  // 20 m from a junction of two streets the rule is the same, and "away from a junction" would not be true to the eye.
  const close: Street[] = [road[0], { ...road[1], pts: [[0, 0], [20, 0]] }, { ...road[1], pts: [[20, 0], [200, 0]] }, { pts: [[20, 0], [20, -200]], name: 'Side' }]; assert.match(told([...over, ...close], [0, 150]).text, /The bikeway crosses Road here\. Without lights, the law says that you give way/); assert.match(told([over[0], ...close], [150, 0]).text, /The path ends at Road here\. Give way/)
  const drive: Street[] = close.map((s) => (s.name === 'Side' ? { ...s, name: 'Road' } : s)); assert.match(told([...over, ...drive], [0, 150]).text, /away from a junction/, 'where one street only parts, nobody sees a junction')
  const four = told([...over, road[0], { ...road[1], name: 'Other' }], [0, 150]); assert.match(four.text, /from the right goes first/); assert.equal(four.short, 'Crossing Road, 2 lanes. Not known who must stop')
})
test('a turn to the other half of the same street is one step, however many pieces the map makes of it', () => {
  const half: Partial<Street> = { name: 'Main', cls: 'primary', oneway: true, fwd: 2, back: 0, kmh: 60 }, link: Partial<Street> = { name: '', cls: 'primary', oneway: true, fwd: 2, back: 0, kmh: 60 }, list = (more: Partial<Street> = {}, name = 'Main', far = 0): Street[] => [{ pts: [[-200, 0], [0, 0]], ...half, ...more }, { pts: [[0, 0], [30 + far, 0]], ...link, ...more }, { pts: [[30 + far, 0], [30 + far, 20]], ...link, ...more }, { pts: [[30 + far, 20], [0, 20]], ...link, ...more }, { pts: [[0, 20], [-200, 20]], ...half, ...more, name }]
  const go = (l: Street[], ...rules: LawRule[]) => ride(l, [-150, 0], [-150, 20], 'calm', ...rules)!, r = go(list(), 'pushLeft'), first = r.steps[1]
  assert.deepEqual(r.steps.map((s) => s.text), ['Start on Main', `Get off and push across to the other side of Main: the law bans this U-turn from the saddle${NO_CROSSING}`, 'You have arrived']); assert.deepEqual([first.push, first.turn, first.street], ['yes', 'left', 'Main']); assert.ok(Math.abs(first.at - 150) < 16, `${first.at}`)
  assert.equal(go(list({ lanesKnown: false }), 'pushLeft').steps[1].push, 'maybe'); assert.ok(!go(list({ fwd: 1 }), 'pushLeft').steps.some((s) => s.push), 'one lane is ridden')
  const met = go([{ pts: [[-200, 0], [0, 0]], ...half }, { pts: [[0, 0], [-200, 20]], ...half }], 'pushLeft').steps[1]; assert.match(met.text, /^Get off and push across, then back along Main: /, 'where the halves meet there is no link to tell of')
  assert.ok(!go(list({ oneway: false, back: 2 }), 'pushLeft').steps.some((s) => /other side/.test(s.text)), 'a street of one roadway that bends back has no other half')
  const on = ride([{ pts: [[-200, 0], [0, 0]], ...half }, { pts: [[0, 0], [60, 0]], ...link }, { pts: [[60, 0], [260, 0]], ...half }], [-150, 0], [200, 0], 'calm', 'pushLeft')!; assert.ok(!on.steps.some((s) => s.push), 'straight on through a piece with no name is no turn')
  for (const other of [go(list()), go(list({}, 'Other'), 'pushLeft'), go(list({}, 'Main', 100), 'pushLeft')]) assert.ok(!other.steps.some((s) => /other side/.test(s.text)), other.steps.map((s) => s.text).join(' | '))
})
test('where cars may go on to the right, a way that bears left is pushed over, however little it turns', () => {
  const main: Partial<Street> = { name: 'Main', cls: 'primary', oneway: true, fwd: 2, back: 0, kmh: 60 }, at = (deg: number, L = 200): Vec => [Math.cos((deg * Math.PI) / 180) * L, Math.sin((deg * Math.PI) / 180) * L]
  const fork = (mine: number, other: number, link: Partial<Street> = {}, more: Partial<Street> = {}): Street[] => [{ pts: [[-200, 0], [0, 0]], ...main, ...more }, { pts: [[0, 0], at(mine)], ...main, name: 'Link', ...link }, { pts: [[0, 0], at(other)], ...main }]
  const go = (l: Street[], ...rules: LawRule[]) => ride(l, [-150, 0], l[1].pts[1].map((v) => v * 0.75) as Vec, 'calm', ...rules)!, pushes = (l: Street[]) => go(l, 'pushLeft').steps.filter((s) => s.push).map((s) => s.text), text = `Get off and push across, then left on Link: the law bans this left from the saddle${NO_CROSSING}`
  assert.deepEqual(pushes(fork(20, -5)), [text]); const r = go(fork(20, -5), 'pushLeft'), free = go(fork(20, -5)); assert.ok(Math.abs(r.seconds - free.seconds - PUSH) < 1e-6, 'and costs what a push costs'); assert.deepEqual(free.steps.map((s) => s.text), ['Start on Main', 'Continue on Link', 'You have arrived'], 'without the rule nothing changes')
  assert.deepEqual(pushes(fork(8, -20)), [], 'hardly to the left'); assert.deepEqual(pushes(fork(20, 5)), [], 'the two part by too little'); assert.deepEqual(pushes(fork(20, -70)), [], 'a side street on the right is not going on')
  assert.deepEqual(pushes(fork(20, -5, {}, { fwd: 1 })), [], 'one lane'); assert.deepEqual(pushes([...fork(20, -5).slice(0, 2), { pts: [at(-5), [0, 0]], ...main }]), [], 'no car may go there'); assert.deepEqual(pushes(fork(20, -5, { roundabout: true })), [], 'a roundabout')
  assert.equal(go(fork(20, -5, {}, { lanesKnown: false }), 'pushLeft').steps[1].push, 'maybe')
  const same = go(fork(20, -5, { name: 'Main' }), 'pushLeft'); assert.deepEqual(same.steps.map((s) => [s.text, s.push, s.turn]).slice(1, 2), [['Keep left on Main. Cars may go on to your right', undefined, 'left']]); assert.ok(Math.abs(same.seconds - go(fork(20, -5, { name: 'Main' })).seconds) < 1e-6, 'nobody gets off for it')
  // Bit by bit: no piece turns by 35 degrees, and the fork is told once.
  const bits: Street[] = [{ pts: [[-200, 0], [0, 0]], ...main }, { pts: [[0, 0], [12, 3]], ...main, name: '' }, { pts: [[12, 3], [40, 26]], ...main, name: '' }, { pts: [[40, 26], [60, 200]], name: 'End' }, { pts: [[0, 0], [200, -30]], ...main }], way = (...rules: LawRule[]) => { const c = made(bits, { law: law(...rules) }); for (const i of [1, 2]) c.graph.edges[i].inner = true; const router = new Router(c); return { router, r: router.find([[-150, 0], [58, 180]], 'calm')! } }, { r: b, router } = way('pushLeft')
  assert.ok(Math.abs(b.seconds - way().r.seconds - PUSH) < 1e-6); assert.equal((router as unknown as { lawOf(runs: Route['runs']): { turns: Map<number, unknown> } }).lawOf(b.runs).turns.size, 1, 'one push in the price of the way too, however many pieces lie inside the junction')
  assert.equal(b.steps.filter((s) => s.push).length, 1, b.steps.map((s) => s.text).join(' | '))
})
test('a push says where one gets off and where one may ride again', () => {
  const r = ride(corner(), [-150, 0], [0, 150], 'calm', 'pushLeft')!, s = r.steps.find((x) => x.push)!; assert.ok(s.over && s.over.from <= s.at && s.over.to >= s.at && s.over.to - s.over.from >= 10 && s.over.to < r.length, JSON.stringify(s.over)); assert.ok(r.steps.every((x) => !!x.push === !!x.over))
  const near = ride(corner(), [-150, 0], [0, 11], 'calm', 'pushLeft')!; assert.deepEqual(near.steps.map((x) => x.push), [undefined, 'yes', undefined], `also where one arrives right behind the turn: ${near.steps.map((x) => x.text).join(' | ')}`)
  // Two pieces that meet with nothing between: a bikeway on the left begins.
  const wide: Partial<Street> = { name: 'Wide', oneway: true, fwd: 4, back: 0 }, on = ride([{ pts: [[-200, 0], [0, 0]], ...wide }, { pts: [[0, 0], [200, 0]], ...wide, bikeLeft: true, bike: ['lane', null] }], [-150, 0], [150, 0], 'calm', 'useBikeway')!.steps.find((x) => x.push)!.over!; assert.ok(on.to - on.from >= 10, JSON.stringify(on))
})
test('at a bikeway on the right the words say what the map shows there, and no more', () => {
  const list: Street[] = [{ pts: [[-300, 0], [0, 0]], name: 'In' }, { pts: [[0, 0], [300, 0]], name: 'Road' }, { pts: [[300, 0], [600, 0]], name: 'Out' }, { pts: [[0, -12], [300, -12]], kind: 'path', cls: 'cycleway', name: 'Track' }]
  const say = (o?: Partial<Onto>, elsewhere = false) => { const c = made(list, { law: law('useBikeway') }), n = (p: Vec) => c.graph.nodes.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.1); if (o) c.data.onto = [{ street: n(elsewhere ? [300, 0] : [0, 0]), bikeway: n([0, -12]), by: 'foot', reaches: true, ...o }]; return new Router(c).find([[-250, 0], [500, 0]], 'calm')!.steps.find((s) => /^Move right/.test(s.text))!.text }
  assert.equal(say(), 'Move right onto the bikeway. The map shows no way onto it here: get off if there is a kerb')
  assert.equal(say({ crossing: 'street' }), 'Move right onto the bikeway at the mapped crossing: get off if there is a kerb')
  assert.equal(say({ by: 'driveway', crossing: 'driveway', kerb: 'lowered' }), 'Move right onto the bikeway by the mapped driveway: the map shows a lowered kerb')
  assert.equal(say({ crossing: 'street', reaches: false }), 'Move right onto the bikeway at the mapped crossing: get off if there is a kerb. On the map that way stops just short of the bikeway')
  assert.equal(say({ kerb: 'raised' }), 'Move right onto the bikeway by the mapped path: get off, the map shows a raised kerb')
  assert.equal(say({ crossing: 'street' }, true), 'Move right onto the bikeway: get off if there is a kerb', 'the map shows a way, from another place')
  const left = (crossing?: Onto['crossing']) => { const c = made(list.map((s) => (s.kind === 'path' ? { ...s, pts: [[0, 12], [300, 12]] as Vec[] } : s)), { law: law('useBikeway') }); c.data.crosswalks = [[0, 6], [300, 6]]; const n = (p: Vec) => c.graph.nodes.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.1); c.data.onto = [{ street: n([0, 0]), bikeway: n([0, 12]), by: 'foot', reaches: true, ...(crossing ? { crossing } : {}) }]; return new Router(c).find([[-250, 0], [500, 0]], 'calm')!.steps.find((s) => s.push)?.text }
  assert.equal(left('street'), 'Get off and push across to the bikeway at the mapped crossing'); assert.equal(left(), 'Get off and push across to the bikeway')
})
test('where the map shows a crossing with a bikeway at each end, one is pushed over from the one to the other', () => {
  const track = (pts: Vec[]): Street => ({ pts, kind: 'path', cls: 'cycleway', name: '' }), c = made([track([[-300, 0], [-8, 0]]), track([[8, 0], [300, 0]]), { pts: [[0, -200], [0, 0]], name: 'Wide', cls: 'primary', fwd: 2, back: 2 }, { pts: [[0, 0], [0, 200]], name: 'Wide', cls: 'primary', fwd: 2, back: 2 }], { law: law('useBikeway') }), n = (p: Vec) => c.graph.nodes.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.1), go = () => new Router(c).find([[-250, 0], [250, 0]], 'calm')
  c.data.onto = [[-8, 0], [8, 0]].map((p) => ({ street: n([0, 0]), bikeway: n(p as Vec), by: 'foot' as const, reaches: true, crossing: 'street' as const }))
  const r = go()!; assert.ok(Math.abs(r.length - 500) < 2, `${r.length}`); assert.deepEqual(r.runs.map((x) => x.edge), [0, 1])
  assert.deepEqual(r.steps.filter((x) => x.push).map((x) => x.text), ['Get off and push across Wide to the bikeway on the other side, at the mapped crossing'])
  c.data.onto[1].reaches = false; assert.equal(go(), null, 'the map stops short of the other one'); c.data.onto[1] = { ...c.data.onto[1], reaches: true, crossing: 'driveway' }; assert.equal(go(), null, 'no crossing')
})
test('a busy street with a bikeway along it that nothing leads off says so, once, and only then', () => {
  const wide: Partial<Street> = { cls: 'primary', fwd: 3, back: 3, kmh: 60 }, list: Street[] = [{ pts: [[-300, 0], [0, 0]], name: 'In' }, { pts: [[0, 0], [400, 0]], name: 'Wide', ...wide }, { pts: [[400, 0], [400, -200]], name: 'Out' }, { pts: [[0, 0], [20, 30]], name: 'Link' }, { pts: [[20, 30], [340, 30]], kind: 'path', cls: 'cycleway', name: '' }], go = (l: Street[], cross: Vec[] = []) => { const c = made(l, { law: law('useBikeway') }); c.data.crosswalks = cross; return new Router(c).find([[-250, 0], [400, -150]], 'calm')! }
  assert.equal(go(list).why, 'A lower-stress bikeway (Calm) runs along Wide, on the left, but the map shows no way off it at Out')
  assert.equal(go(list, [[400, 10]]).why, undefined, 'a crossing may lead over'); assert.equal(go(list.slice(0, 4)).why, undefined, 'no bikeway'); assert.ok(!('why' in go(list.map((s) => ({ ...s, kmh: 20, fwd: 1, back: 1 })))), 'a quiet street')
})
test('pushed over to a street, the line goes to its near end and not along the sidewalk', () => {
  const c = made([{ pts: [[-200, -14], [0, -14]], kind: 'path', cls: 'cycleway', name: '' }, { pts: [[0, 0], [200, 0]], name: 'Road' }, { pts: [[0, 0], [0, 200]], name: 'Side' }, { pts: [[-60, 0], [0, 0]], name: 'Side' }], { law: law('useBikeway') }); c.data.crosswalks = [[0, -7]]
  const r = new Router(c).find([[-150, -14], [150, 0]], 'calm')!, i = r.pts.findIndex((p) => p[1] > -8), e = c.graph.edges[1]; assert.ok(r.pts[i][0] < e.trimA + 3, `${r.pts[i]}: the street begins at ${e.trimA.toFixed(1)}`)
  // At a right angle no curve is drawn through the corner either.
  const k = made([{ pts: [[-10, -160], [-10, -14]], kind: 'path', cls: 'cycleway', name: '' }, { pts: [[0, 0], [200, 0]], name: 'Road' }, { pts: [[0, 0], [0, 200]], name: 'Side' }, { pts: [[-60, 0], [0, 0]], name: 'Side' }], { law: law('useBikeway') }); k.data.crosswalks = [[-5, -7]]
  assert.deepEqual(new Router(k).find([[-10, -100], [150, 0]], 'calm')!.pts.filter((p) => p[1] > -13.9 && p[1] < -4), [], 'straight across')
})
test('the score of a lane beside parked cars and what to do about their doors are one note, kept whatever was told before', () => {
  const list: Street[] = [{ pts: [[0, 0], [200, 0]], name: 'Main', cls: 'secondary', oneway: true, fwd: 2, back: 0, kmh: 50, bike: ['lane', null], parkR: true }], go = (l: Street[]) => ride(l, [5, 0], [195, 0], 'calm')!.watch.filter((w) => /door|parked/.test(w.text)), [w, ...rest] = go(list)
  assert.equal(rest.length, 0); assert.deepEqual([w.kind, w.level], ['doors', 3]); assert.match(w.text, /^Main: Painted bike lane beside parked cars, 2 lanes your way, 50 km\/h\. Keep clear of opening doors$/)
  const calm = go(list.map((s) => ({ ...s, fwd: 1, kmh: 30 }))); assert.deepEqual(calm.map((x) => [x.kind, x.level]), [['doors', undefined]], 'with no score to tell, the doors are told alone')
})
test('a crossing is near where the map has lights, a crossing or a path over the road within 30 m, and only then nothing is said', () => {
  const step = (signals: Vec[], crossings: Vec[], more: Street[] = []) => { const c = made([...corner(), ...more], { law: law('pushLeft'), signals }); c.data.crosswalks = crossings; return new Router(c).find([[-150, 0], [0, 150]], 'calm')!.steps.find((s) => s.push)!.text }, says = (t: string) => t.endsWith(NO_CROSSING)
  assert.ok(says(step([], []))); assert.ok(says(step([], [[-45, 0]]))); assert.ok(!says(step([], [[-15, 0]]))); assert.ok(!says(step([[0, 0]], []))); assert.ok(!says(step([], [], [{ pts: [[-15, -9], [-15, 9]], kind: 'path', cls: 'cycleway', crosses: true, name: '' }])))
})
test('a U-turn made bit by bit off a main road nobody counted is pushed too', () => {
  const main: Partial<Street> = { name: '', cls: 'primary', oneway: true, fwd: 1, back: 0, lanesKnown: false }, ring = Array.from({ length: 7 }, (_, i): Vec => [7 * Math.sin((i * Math.PI) / 6), 7 - 7 * Math.cos((i * Math.PI) / 6)]), list: Street[] = [{ pts: [[-200, 0], [0, 0]], ...main }, ...ring.slice(1).map((p, i): Street => ({ pts: [ring[i], p], ...main })), { pts: [[0, 14], [-200, 14]], ...main }]
  const r = ride(list, [-150, 0], [-150, 14], 'calm', 'pushLeft')!, step = r.steps.find((s) => s.push); assert.match(step?.text ?? r.steps.map((s) => s.text).join(' | '), /^Get off and push across, then back along/); assert.equal(step!.push, 'maybe'); assert.match(step!.text, /: the law bans riding it if two lanes go your way/)
})
test('a calm bikeway on a main road counts the small street it crosses, where that street need not wait', () => {
  const list = (kmh = 60): Street[] => [{ pts: [[-200, 0], [0, 0]], name: 'Main', cls: 'primary', kmh: 60, bike: ['separated', 'separated'] }, { pts: [[0, 0], [200, 0]], name: 'Main', cls: 'primary', kmh: 60, bike: ['separated', 'separated'] }, { pts: [[0, 0], [0, 200]], name: 'Side', kmh, oneway: true, fwd: 1, back: 0 }, { pts: [[0, -200], [0, 0]], name: 'Side', kmh, oneway: true, fwd: 1, back: 0 }]
  const at = (rules: LawRule[], more = list()) => { const c = made(more, { law: law(...rules) }); return [streetStress(c.graph, c.graph.edges[0], 1).level, crossingStress(c.graph, c.graph.edges[0], 1)] as const }
  const [street, cross] = at(['rightFirst']); assert.deepEqual([street, cross?.level, cross?.street], [1, 2, 'Side']); assert.match(cross!.reason, /^Crossing Side, 1 lane at 60 km\/h/); assert.equal(at(['pushLeft'])[1], null, 'without the rule'); assert.equal(at(['rightFirst'], list(30))[1], null, 'no harder than the street itself')
  assert.equal(at(['rightFirst'], list().map((s) => ({ ...s, bike: undefined })))[1], null)
})
test('after pushing over to the street, the way back along it is drawn and counted', () => {
  const list: Street[] = [{ pts: [[-200, -10], [0, -10]], kind: 'path', cls: 'cycleway', name: 'Track' }, { pts: [[0, -10], [40, -10]], kind: 'path', cls: 'cycleway', name: 'Track' }, { pts: [[40, 0], [-100, 0]], name: 'Road', oneway: true, fwd: 1, back: 0 }, { pts: [[-100, 0], [-100, 200]], name: 'Side' }, { pts: [[200, 0], [40, 0]], name: 'Road', oneway: true, fwd: 1, back: 0 }]
  const r = new Router(made(list, { law: law('useBikeway') })), c = (r as unknown as { city: { data: { crosswalks: Vec[] } } }).city; c.data.crosswalks.push([40, -5]); const x = new Router(c as never).find([[-150, -10], [-100, 150]], 'shortest')!
  assert.ok(x.steps.some((s) => /to the street/.test(s.text)), x.steps.map((s) => s.text).join(' | ')); assert.ok(Math.abs(x.length - (190 + 10 + 140 + 150)) < 25, `${x.length.toFixed(0)} m`)
})
test('two notes that say different things are both told, also with one street name', () => {
  const left: Partial<Street> = { name: 'Wide', oneway: true, fwd: 2, back: 0, bikeLeft: true, bike: ['lane', null], kmh: 40 }, doors = ride([{ pts: [[0, 0], [150, 0]], ...left, parkL: null }, { pts: [[150, 0], [300, 0]], ...left, parkL: true }], [5, 0], [295, 0], 'calm', 'useBikeway')!.watch.filter((w) => /doors on that side/.test(w.text)); assert.equal(doors.length, 2); assert.match(doors[0].text, /does not say whether cars park/); assert.match(doors[1].text, /doors on that side$/)
  const c = made([{ pts: [[0, 0], [150, 0]], kind: 'path', cls: 'cycleway', name: '', bike: ['lane', 'lane'] }, { pts: [[150, 0], [300, 0]], kind: 'path', cls: 'cycleway', name: '', bike: ['lane', 'lane'] }, { pts: [[0, 500], [600, 500]], kmh: 30 }, { pts: [[0, 700], [100, 700]], kmh: 60 }])
  for (const [id, unsaid] of [[0, false], [1, true]] as const) for (const b of [c.graph.edges[id].bikeF!, c.graph.edges[id].bikeB!]) Object.assign(b, { disputed: true, beside: [{ cls: 'residential', mph: null, lanes: null }], ...(unsaid ? { unsaid: true } : {}) })
  assert.deepEqual(new Router(c).find([[5, 0], [295, 0]], 'calm')!.watch.filter((w) => w.level).map((w) => [w.kind, w.low, w.level, w.text.match(/Not known: \w+ \w+ \w+/)![0]]), [['bikeway', 2, 3, 'Not known: Easy or Busy'], ['stress', 1, 3, 'Not known: Calm to Busy']], 'the first with what parts one from the cars, which is not said twice')
})
test('the cases the critic rode in Baku', { skip: pack('baku').skip }, () => {
  const c = pack('baku').load(), router = new Router(c), { toLocal } = projection(c.info.origin), go = (...stops: [number, number][]) => router.find(stops.map((p) => router.aim(toLocal(...p))!.p), 'calm')!, station: [number, number] = [49.84864, 40.37986], old: [number, number] = [49.83636, 40.36883]
  const a = go(station, old), turn = a.steps.find((s) => s.push && s.turn === 'right')!; assert.equal(turn?.text, 'Get off and push across, then right on 28 May küçəsi. Its bikeway is on the far side'); const at = a.watch.find((w) => /28 May küçəsi (is|runs).* on the left/.test(w.text))!.at; assert.ok(Math.abs(turn.at - at) < 5, `at ${turn.at.toFixed(0)}, the street begins at ${at.toFixed(0)}`)
  const b = go(station, [49.83723, 40.36614]); assert.ok(b.watch.some((w) => w.held && /^Cross Neftçilər prospekti, three lanes, one for buses\. Wait until .* have stopped\. Then Neftçilər prospekti, three lanes: wait again, with about \d m of room$/.test(w.text)), 'two halves with room between: two waits'); assert.ok(b.steps.some((s) => s.push && s.text.startsWith('Get off and push across, then left on Neftçilər prospekti')))
  const d = router.find([toLocal(49.82672, 40.36188), toLocal(...old)], 'calm')!, name = 'Mehdi Hüseyn küçəsi', way = d.steps.slice(0, 3)
  assert.deepEqual(way.map((s) => [s.text, s.push]), [[`Start on ${name}`, undefined], [`Get off and push across to the other side of ${name}: the law bans riding it if two lanes go your way${NO_CROSSING}`, 'maybe'], ['Turn right on Niyazi küçəsi', undefined]], 'one turn, however many pieces the map makes of it')
  assert.ok(Math.abs(way[1].at - 397) < 15, `at the end of the street: ${way[1].at}`)
  for (const r of [a, b, d]) for (const w of r.watch) assert.ok(!w.short || w.held || (w.short.length < w.text.length / 2 && w.text.startsWith(w.short.split('.')[0])), w.short)
})
test('what is only our caution is not told as the law, and costs the same time', () => {
  const go = (more: Partial<Street>, from: Vec = [-150, 0], to: Vec = [0, 150]) => ride(corner(more), from, to, 'calm', 'pushLeft')!, small = { cls: 'residential', lanesKnown: false, oneway: true, back: 0 }, cond = '. If the street you are on has two lanes your way, get off and push across: the law bans that left from the saddle'
  const soft = go({ fwd: 1, ...small }), hard = go({ fwd: 2, back: 0, oneway: true }), step = soft.steps.find((s) => s.walk)!; assert.equal(step.text, `Turn left on Side${cond}`); assert.deepEqual([step.push, step.turn, step.street], [undefined, 'left', 'Side']); assert.ok(!soft.steps.some((s) => s.push)); assert.ok(!soft.watch.some((w) => w.kind === 'law'), 'no note of its own'); assert.ok(Math.abs(soft.seconds - hard.seconds) < 2, `${soft.seconds} and ${hard.seconds}: the price stays`); assert.ok(!hard.steps.some((s) => s.walk))
  // On a bikeway of one's own on the left there is nothing to push across.
  const left = { bikeLeft: true, bike: ['lane', null] as Street['bike'] }, own = go({ fwd: 2, back: 0, oneway: true, ...left }), at = own.steps.find((s) => s.push)!; assert.deepEqual([at.text, at.push], ['Get off and push, then left on Side. The law does not say whether its ban on this left holds on a bikeway on the left: get off to be sure', 'yes'])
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
  // Pushed over from a bikeway to the street beside it, then back the way one came: that is ridden, and counts.
  const { toLocal } = projection(c.info.origin), start = c.settings.ride.stops[0], l = c.streets.walks.find((x) => x.name === 'Nizami küçəsi' && x.shape === 'street')!.pts, q = [toLocal(start[0], start[1]), router.aim([(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2])!.p], short = router.find(q, 'shortest')!
  for (const m of ['calm', 'direct'] as Mode[]) { const x = router.find(q, m)!; assert.ok(short.length < x.length + 15, `${short.length.toFixed(0)} m, ${m} ${x.length.toFixed(0)} m`) }
})
test('a cycleway that crosses a road is not away from traffic, and a street that may have been turned round says so before one rides in', () => {
  const c = made([{ pts: [[0, 0], [100, 0]], kmh: 30 }, { pts: [[100, 0], [200, 0]], name: 'T', oneway: true, turned: 2019, kmh: 30 }, { pts: [[200, 0], [212, 0]], kind: 'path', cls: 'cycleway', crosses: true }]), e = c.graph.edges[2]; c.info.sources = { streets: { name: '', licence: '', taken: '2026-12-27', url: '' } }
  const s = streetStress(c.graph, e, 1); assert.ok(s.atLeast); assert.match(s.reason, /crosses a road/); assert.doesNotMatch(s.reason, /away from traffic/); assert.match(evidence(c, e, 1)[0].value, /crossing a road/); assert.match(evidence(c, c.graph.edges[1], 1).find((f) => f.what === 'One-way')!.value, /drive of 2019 seems to have gone the other way/); assert.ok(!evidence(c, c.graph.edges[0], 1).some((f) => f.what === 'One-way'))
  const r = new Router(c).find([[5, 0], [195, 0]], 'calm')!, w = r.watch.filter((x) => /may have changed/.test(x.text)); assert.equal(w.length, 1); assert.match(w[0].text, /^The direction of T may have changed: .*Look at the signs before you ride in/); assert.ok(w[0].at > 40 && w[0].at < 70, `${w[0].at}`)
})
test('no law is on for a city that has not named it: San Francisco and Saskatoon have none', () => { for (const c of CITIES.filter((x) => ['sf-wiggle', 'saskatoon'].includes(x.id))) assert.equal(c.law, undefined) })
