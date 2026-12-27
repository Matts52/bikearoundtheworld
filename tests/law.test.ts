// What the traffic law asks of a rider, each rule switched on by a city's dated settings and doing nothing without them. docs/design/baku-safety-ruling.md, amendment 1.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Vec } from '../src/geo/coords.ts'
import { lanesYourWay, PUSH } from '../src/route/law.ts'
import { type Mode, MODES, Router } from '../src/route/router.ts'
import { crossingStress } from '../src/route/stress.ts'
import { CITIES, type CityLaw, type LawRule } from '../src/world/cities.ts'
import { evidence } from '../src/world/evidence.ts'
import type { PackEdge } from '../src/world/pack.ts'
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
  const r = ride(corner({ fwd: 1, back: 1, cls: 'primary', lanesKnown: false }), [-150, 0], [0, 150], 'calm', 'pushLeft')!; assert.equal(r.steps.find((s) => s.push)!.push, 'maybe'); assert.match(words(r), /This street may have two lanes your way: get off and push/); assert.doesNotMatch(words(r), /The law bans/)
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
test('the first and last street are free, and so is the only way there is: then the rider is told', () => {
  const said = 'A bikeway runs beside this street. The law says to use it', cut = twin().filter((s) => s.kind !== 'path' || s.name === 'Track') // the cycleway joins nothing
  const only = ride(cut, [-50, 0], [350, 0], 'calm', 'useBikeway')!; assert.ok(on(only, 'Road')); assert.ok(only.watch.some((w) => w.kind === 'law' && w.text === said))
  const start = ride(twin(), [75, 0], [350, 0], 'calm', 'useBikeway'); assert.ok(start); assert.ok(on(start, 'Road')); assert.doesNotMatch(words(ride(cut, [-50, 0], [350, 0])), /The law/)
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
test('no law is on for a city that has not named it: San Francisco and Saskatoon have none', () => { for (const c of CITIES.filter((x) => ['sf-wiggle', 'saskatoon'].includes(x.id))) assert.equal(c.law, undefined) })
