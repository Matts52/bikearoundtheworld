// What a route says about the paths it takes in a city read from a map: docs/design/baku-safety-ruling.md, amendment 3. Built from what the pack holds, never from a street's name.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { MODES, Router } from '../src/route/router.ts'
import { streetStress } from '../src/route/stress.ts'
import type { PackBike } from '../src/world/pack.ts'
import { pack } from './load.ts'
import { made, type Street } from './made-city.ts'

const path = (pts: Vec[], more: Partial<Street> = {}): Street => ({ pts, kind: 'path', cls: 'cycleway', name: '', ...more })
/** A path over an avenue in two halves, 12 metres apart. */
const avenue = (more: Partial<Street> = {}): Street[] => [path([[0, -200], [0, -10]]), path([[0, -10], [0, 0]], { crosses: true }), path([[0, 0], [0, 12]], { crosses: true }), path([[0, 12], [0, 22]], { crosses: true }), path([[0, 22], [0, 200]]),
  ...([[-200, 0], [0, 200]] as const).map(([a, b]): Street => ({ pts: [[a, 0], [b, 0]], name: 'Broad', cls: 'trunk', oneway: true, fwd: 2, busF: 1, kmh: 60, ...more })), ...([[200, 0], [0, -200]] as const).map(([a, b]): Street => ({ pts: [[a, 12], [b, 12]], name: 'Broad', cls: 'trunk', oneway: true, fwd: 3, kmh: 60, ...more }))]
const words = (list: Street[], from: Vec, to: Vec, { lit = [], sea, bike }: { lit?: Vec[]; sea?: Vec[][]; bike?: Partial<PackBike> } = {}, z?: (x: number, y: number) => number) => {
  const c = made(list, { z, signals: lit }); if (sea) c.streets.sea = sea
  if (bike) for (const e of c.graph.edges) if (e.src.kind === 'path' && !e.src.crosses) e.bikeF = e.bikeB = { type: 'lane', parkingBarrier: false, barrier: '', year: 0, disputed: false, date: '', ...bike }
  return MODES.map((m) => new Router(c).find([from, to], m)!.watch)[0]
}
const said = (...a: Parameters<typeof words>) => words(...a).filter((w) => w.kind === 'crossing' || w.kind === 'bikeway').map((w) => w.text)

test('a road crossed on a path at lights: its lanes counted once each, those for buses named, and what to watch for', () => {
  const at = { lit: [[0, 0], [0, 12]] as Vec[] }, line = 'Cross Broad at the lights. Six lanes, one for buses. Wait until its cars are held and have stopped, and watch for turning cars', all = words(avenue(), [0, -150], [0, 150], at)
  assert.equal(all.filter((w) => w.text === line).length, 1); const w = all.find((x) => x.text === line)!; assert.equal(w.kind, 'crossing'); assert.ok(Math.abs(w.at - 140) < 6, `${w.at} m`); assert.ok(said(avenue(), [0, 150], [0, -150], at).includes(line), 'the other way too')
  assert.ok(said(avenue({ name: '', busF: 0 }), [0, -150], [0, 150], at).some((t) => t.startsWith('Cross the street at the lights. Five lanes. Wait'))); assert.ok(said(avenue({ lanesKnown: false }), [0, -150], [0, 150], at).some((t) => /at the lights\. The map does not say how many lanes\. Wait/.test(t)))
  assert.ok(!said(avenue(), [0, -150], [0, 150]).some((t) => /at the lights/.test(t)), 'no signal on the map, no lights in the words'); assert.ok(!said(avenue().map((s) => ({ ...s, crosses: undefined })), [0, -150], [0, 150], at).some((t) => /at the lights/.test(t)), 'the pack must say that the path crosses')
})
test('the seafront park is named where nothing but a park lies between it and the sea, and once, and the water where it is near', () => {
  const list = [path([[0, 0], [150, 0]]), path([[150, 0], [400, 0]])], shore = (y: number): Vec[][] => [[[-900, y], [900, y], [900, y - 900], [-900, y - 900]]], line = 'Bike path through the seafront park. People may be walking on it: give them room', go = (l: Street[], sea?: Vec[][]) => said(l, [5, 0], [395, 0], { sea })
  assert.deepEqual(go(list, shore(-170)), [line]); assert.deepEqual(go(list, shore(-260)), []); assert.deepEqual(go(list), []); assert.deepEqual(go([...list, { pts: [[-50, -60], [450, -60]], kmh: 60 }], shore(-170)), [], 'a street lies between'); assert.deepEqual(go([...list, { pts: [[-50, 60], [450, 60]], kmh: 60 }], shore(-170)), [line], 'a street behind does not matter')
  assert.equal(words(list, [5, 0], [395, 0], { sea: shore(-170) })[0].at, 0)
  assert.deepEqual(go(list, shore(-30)), [line.replace('park.', 'park, by the water.')])
  // One long piece: the water is within 40 m for its first 226 m only, whichever way the piece was drawn and wherever the ride begins on it.
  const step: Vec[][] = [[[-900, -30], [200, -30], [200, -150], [900, -150], [900, -900], [-900, -900]]], near = (m: number) => line.replace('park.', `park, by the water for the first ${m} m.`)
  for (const pts of [[[0, 0], [400, 0]], [[400, 0], [0, 0]]] as Vec[][]) { assert.deepEqual(go([path(pts)], step), [near(230)]); assert.deepEqual(said([path(pts)], [105, 0], [395, 0], { sea: step }), [near(130)]); assert.deepEqual(said([path(pts)], [395, 0], [5, 0], { sea: step }), [line], 'far at first') }
})
test('a bikeway painted on a street closed to cars is Calm, and says what it is and how it climbs', () => {
  const list = [path([[0, 0], [300, 0]])], bike = { carfree: true as const }, all = words(list, [5, 0], [295, 0], { bike }, (x) => x * 0.08); assert.ok(!all.some((w) => w.kind === 'stress'))
  assert.deepEqual(said(list, [5, 0], [295, 0], { bike }), ['A painted bikeway on a street closed to cars, says the map. People may be walking in it'])
  const hill: Street[] = [{ ...list[0], band: 0.02 }]; assert.deepEqual(said(hill, [5, 0], [295, 0], { bike }, (x) => x * 0.08), ['A painted bikeway on a street closed to cars, says the map. People may be walking in it. It climbs, about 8% at the steepest']); assert.doesNotMatch(said(hill, [295, 0], [5, 0], { bike }, (x) => x * 0.08)[0], /climbs/, 'not on the way down')
})
test('its reason is its own, not that of a path away from traffic', () => {
  const c = made([path([[0, 0], [100, 0]], { bike: ['lane', 'lane'] })]), e = c.graph.edges[0]; e.bikeF!.carfree = true; const s = streetStress(c.graph, e, 1); assert.deepEqual([s.level, s.atLeast, s.reason], [1, false, 'Painted bikeway on a street closed to cars, says the map'])
})
test('a bikeway the map does not settle names the cars beside it, their lanes and the side', () => {
  const road = (more: Partial<Street> = {}): Street => ({ pts: [[0, -10], [300, -10]], name: 'Big', oneway: true, fwd: 3, kmh: 60, ...more }), go = (r: Street, p: Partial<Street> = {}) => said([path([[0, 0], [300, 0]], p), r], [5, 0], [295, 0], { bike: { disputed: true } })
  assert.deepEqual(go(road()), ['Bikeway on the left of three lanes of cars. The map does not settle whether paint or more parts you from them. Bikes come both ways: drivers turning may not look your way. Scored as paint, the harder of the two'], 'one note, with the score')
  assert.match(go(road({ pts: [[300, -10], [0, -10]] }))[0], /^Bikeway on the right of three lanes of cars\./); assert.match(go(road({ oneway: false, fwd: 1, back: 1 }))[0], /^Bikeway beside two lanes of cars\./); assert.match(go(road({ lanesKnown: false }))[0], /^Bikeway on the left of the cars\./)
  assert.doesNotMatch(go(road(), { oneway: true, back: 0 })[0], /both ways/); assert.equal(said([path([[0, 0], [150, 0]]), path([[150, 0], [300, 0]]), road()], [5, 0], [295, 0], { bike: { disputed: true } }).length, 1, 'once for both pieces')
  assert.match(go(road(), { lanesKnown: false })[0], /^Bikeway on the left of three lanes of cars\./); const c = made([path([[0, 0], [300, 0]], { bike: ['lane', 'lane'] }), road()]); for (const b of [c.graph.edges[0].bikeF!, c.graph.edges[0].bikeB!]) Object.assign(b, { disputed: true, beside: [{ cls: 'primary', mph: null, lanes: 3 }] })
  const one = new Router(c).find([[5, 0], [295, 0]], 'calm')!.watch.filter((w) => w.kind === 'bikeway'); assert.equal(one.length, 1); assert.equal(one[0].text.match(/lanes of cars/g)!.length, 1, one[0].text); assert.match(one[0].text, /Scored as paint: no speed limit on the map/)
})
test('beside a service way, which is mostly not in the pack, cars turn, may stop, and come towards a rider who goes against them', () => {
  const beside = (cls: string[], along?: 1 | -1, back = false) => said([path([[0, 0], [300, 0]])], [back ? 295 : 5, 0], [back ? 5 : 295, 0], { bike: { disputed: true, beside: cls.map((c) => ({ cls: c, mph: null, lanes: null, ...(along ? { along } : {}) })) } }), line = 'Bikeway beside a lane where cars turn and may stop', paint = '. Scored as paint: one lane of cars (assumed), no speed limit on the map, Busy at every usual one'
  assert.deepEqual(beside(['service', 'service'], 1), [`${line}${paint}`]); assert.deepEqual(beside(['service', 'service'], 1, true), [`${line}. Going this way, they come towards you${paint}`]); assert.deepEqual(beside(['service'], -1), [`${line}. Going this way, they come towards you${paint}`]); assert.deepEqual(beside(['service']), [`${line}. They may come towards you${paint}`])
  assert.match(beside(['service', 'primary'])[0], /^Bikeway beside the cars\. The map does not settle/); assert.match(beside([])[0], /^Bikeway beside the cars\. The map does not settle/)
})
test('onto the road at the end of a crossing: its own half counts on a left turn, which is made on foot, and not on a right turn', () => {
  const lit = { lit: [[0, 0], [0, 12]] as Vec[] }, list = avenue().slice(0, 3).concat(avenue().slice(5)), go = (to: Vec) => new Router(made(list, { signals: lit.lit, law: { name: 'x', asOf: '2026-10-26', rules: { pushLeft: { article: '1', since: '1998' }, useBikeway: { article: '1', since: '1998' } } } })).find([[0, -150], to], 'calm')!
  const left = go([-150, 12]), step = left.steps.find((s) => s.push)!; assert.ok(left.watch.some((w) => /^Cross Broad at the lights\. Six lanes, one for buses\./.test(w.text)), left.watch.map((w) => w.text).join(' | ')); assert.deepEqual([step?.text, step?.turn], ['Get off and push across, then left on Broad', 'left'], 'at lights: nothing about a crossing')
  const own = new Router(made([{ pts: [[-200, 0], [0, 0]], name: 'Broad', cls: 'trunk', oneway: true, fwd: 3, back: 0, kmh: 60, bikeLeft: true, bike: ['lane', null] }, { pts: [[0, 0], [200, 0]], name: 'Broad', cls: 'trunk', oneway: true, fwd: 3, back: 0, kmh: 60 }, path([[0, 0], [0, 12]], { crosses: true }), path([[0, 12], [0, 200]])], { signals: lit.lit })).find([[-150, 0], [0, 150]], 'calm')!; assert.ok(!own.watch.some((w) => /at the lights/.test(w.text)), 'off a bikeway on the left, no lane is crossed')
  assert.ok(!go([150, 0]).steps.some((s) => s.push), 'to the right no lane is crossed'); assert.ok(!go([150, 0]).watch.some((w) => /at the lights/.test(w.text)))
})
test('no words in Baku send a rider by their own green: cars that are crossed can have it too', { skip: pack('baku').skip }, () => {
  const c = pack('baku').load(), router = new Router(c), { toLocal } = projection(c.info.origin), [w, s, e, n] = c.info.bounds, near: string[][] = [[], [], []], places = [[49.83825, 40.36697], [49.84443, 40.37219], [49.84461, 40.37227]].map(([lon, lat]) => toLocal(lon, lat))
  // The safety critic's rides, round 2.
  for (const [start, N] of [[77, 60], [4242, 60], [909, 40]]) {
    let seed = start, got = 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }
    for (let i = 0; got < N && i < 400; i++) {
      const a = router.aim([w + rnd() * (e - w), s + rnd() * (n - s)], 200), b = router.aim([w + rnd() * (e - w), s + rnd() * (n - s)], 200)
      if (!a || !b || Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 700 || !router.find([a.p, b.p], 'calm')) continue
      got++; for (const mode of ['calm', 'direct'] as const) for (const x of ((r) => [...r.steps, ...r.watch])(router.find([a.p, b.p], mode)!)) {
        assert.doesNotMatch(x.text, /(wait for|on) (the )?green/i)
        places.forEach((p, k) => { if (/ at the lights\. /.test(x.text) && Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < 15) near[k].push(x.text) })
      }
    }
  }
  for (const list of near) { assert.ok(list.length); for (const text of list) assert.match(text, /Wait until its cars are held and have stopped/) }
})
