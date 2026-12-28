// A ride saved as a GPX file and opened again is the same ride (docs/bugs/bug-33-exported-ride-comes-back-short.md).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import { MODES, type Route, Router } from '../src/route/router.ts'
import { onMap } from '../src/world/area.ts'
import { CITIES } from '../src/world/cities.ts'
import { pack } from './load.ts'
import { made, type Street } from './made-city.ts'

const length = (pts: Vec[]) => pts.reduce((m, p, i) => (i ? m + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0)
const near = (a: number, b: number) => Math.abs(a - b) <= b * 0.01
for (const { id, name, ride } of CITIES) {
  const { load, skip } = pack(id)
  test(`${name}: rides come back from their files as they went out`, { skip }, () => {
    const c = load(), router = new Router(c), { toLocal } = projection(c.info.origin), chance = rng(77), [w, s, e, n] = c.info.bounds, off: string[] = []
    let sent = 0
    const send = (what: string, r: Route) => {
      sent++
      const { route, missed, before, after, outside } = fromGpx(c, router, toGpx(c, r, 'x'))
      if (!near(route.length, r.length) || missed > 40 || before > 10 || after > 10 || outside) off.push(`${what}: ${r.length.toFixed(0)} m came back as ${route.length.toFixed(0)}, ${missed} missed, ${before.toFixed(0)} before, ${after.toFixed(0)} after, ${outside.toFixed(0)} outside`)
    }
    for (const mode of MODES) { const r = router.find(ride.stops.map(([lon, lat]) => toLocal(lon, lat)), mode); assert.ok(r, `no ${mode} way for the suggested ride`); send(`the suggested ride, ${mode}`, r) }
    const place = (): Vec => { for (;;) { const p: Vec = [w + chance() * (e - w), s + chance() * (n - s)]; if (onMap(c.info, p)) return p } }
    for (let i = 0; i < 90; i++) { const r = router.find([place(), place()], MODES[i % 3]); if (r && r.length > 150) send(`trip ${i}`, r) }
    // There and back, by way of a stop, and in laps, as recorded rides go.
    const laps: Vec[] = []
    for (let i = 0; i < 24; i++) {
      const a = place(), b = place(), r = router.find([a, b, i % 3 === 2 ? place() : a], MODES[(i >> 2) % 3])
      if (!r || r.length < 600) continue
      send(`trip ${i}, ${i % 3 === 2 ? 'by way of a stop' : 'there and back'}`, r)
      if (i % 3 === 1) send(`trip ${i}, two laps`, { ...r, length: r.length * 2, pts: [...r.pts, ...r.pts] })
      if (i % 3 !== 2 && !laps.length) while (length(laps) < 50_000) laps.push(...r.pts)
    }
    assert.ok(sent > 40, `only ${sent} rides`); assert.deepEqual(off, [])
    // 50 km takes 0.1 to 0.3 s. It took 2 to 11 s, during which the page stood still.
    const from = process.cpuUsage(), m = router.match(laps)!, { user } = process.cpuUsage(from)
    assert.ok(near(m.route.length, length(laps)) && m.missed < 40, `${m.route.length} of ${length(laps)}, ${m.missed} missed`); assert.ok(user < 2e6, `${user / 1e6} s`)
  })
}
test('a file with heights carries the words their licence asks for, as the pack has them, and one without them does not', () => {
  const words = 'Heights © A & B <2014>; "all rights reserved". Nobody is liable.', city = (notice?: string, band?: number) => { const c = made([{ pts: [[0, 0], [300, 0]], kmh: 30, band }, { pts: [[300, 0], [600, 0]], kmh: 30 }]); c.data.grades ??= {}; Object.assign(c.info, { origin: { lon: 49.844, lat: 40.369 }, sources: { streets: { taken: '2026-12-27' }, ground: { taken: '2026-12-27', ...(notice ? { notice } : {}) } } }); return c }
  const ride = (c: ReturnType<typeof made>) => { const router = new Router(c), r = router.find([[5, 0], [595, 0]], 'shortest')!; return { router, r, text: toGpx(c, r, 'x') } }, plain = (s: string) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&')
  const c = city(words, 0.02), { router, r, text } = ride(c); assert.match(text, /<ele>/); assert.ok(plain(text.match(/<desc>(.*?)<\/desc>/)![1]).endsWith(` ${words}`)); assert.ok(!text.includes(words), 'escaped'); assert.equal(text.split('Nobody is liable').length, 2, 'once')
  assert.equal(text.replace(/ Heights © .*? liable\./, ''), ride(city(undefined, 0.02)).text, 'nothing else changes'); assert.ok(near(fromGpx(c, router, text).route.length, r.length))
  const flat = ride(city(words)).text; assert.doesNotMatch(flat, /<ele>|liable/, 'no height, no notice')
})
for (const { id, name, ride } of CITIES) {
  const { load, skip } = pack(id)
  test(`${name}: an exported ride has the notice of its heights, where the pack has one`, { skip }, () => {
    const c = load(), { toLocal } = projection(c.info.origin), text = toGpx(c, new Router(c).find(ride.stops.map(([lon, lat]) => toLocal(lon, lat)), 'calm')!, 'x'), { notice } = c.info.sources.ground
    if (id !== 'baku') assert.equal(notice, undefined); else { assert.match(notice!, /WorldDEM-30 © DLR e\.V\. 2010-2014 and © Airbus/); assert.match(notice!, /do not incur any liability/); assert.ok(text.includes(notice!), 'word for word') }
  })
}
test('a file that cannot be followed to its end says how much is left over, and where', () => {
  const c = made([{ pts: [[-300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [300, 0]], kmh: 30 }]); Object.assign(c.info, { origin: { lon: 49.844, lat: 40.369 }, bounds: [-800, -800, 800, 800], boxes: [[-800, -800, 800, 800]] })
  const router = new Router(c), { toLonLat } = projection(c.info.origin), street: Vec[] = Array.from({ length: 57 }, (_, i) => [-280 + i * 10, -2]), field: Vec[] = Array.from({ length: 31 }, (_, i) => [280, i * 10 + 8])
  const back = (pts: Vec[]) => fromGpx(c, router, pts.map((p) => { const [lon, lat] = toLonLat(...p); return `<trkpt lat="${lat}" lon="${lon}"/>` }).join('')), is = (a: number, b: number) => assert.ok(Math.abs(a - b) < 20, `${a.toFixed(0)}, not ${b.toFixed(0)}`)
  const whole = back(street); is(whole.route.length, 560); is(whole.before, 0); is(whole.after, 0); assert.equal(whole.outside, 0)
  // On across a field, where nothing can be ridden; the same before the start; and off the edge of the map.
  const end = back([...street, ...field]); is(end.route.length, 560); is(end.before, 0); is(end.after, length([street.at(-1)!, ...field])); assert.ok(end.missed > 250)
  const start = back([...[...field].reverse(), ...[...street].reverse()]); is(start.before, length([street.at(-1)!, ...field])); is(start.after, 0)
  const out = back([...street, [1800, 0]]); is(out.route.length, 560); is(out.after, 0); is(out.outside, 1520)
})
test('a track with no street near it, or of hardly any length, gets a plain answer', () => {
  const c = made([{ pts: [[-300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [300, 0]], kmh: 30 }]); Object.assign(c.info, { origin: { lon: 49.844, lat: 40.369 }, bounds: [-800, -800, 800, 800], boxes: [[-800, -800, 800, 800]] })
  const router = new Router(c), { toLonLat } = projection(c.info.origin), file = (pts: Vec[]) => pts.map((p) => { const [lon, lat] = toLonLat(...p); return `<trkpt lat="${lat}" lon="${lon}"/>` }).join('')
  for (const pts of [[[0, 500], [40, 500], [80, 500]], [[0, 0], [0.3, 0]], [[50, -2], [50, -2]]] as Vec[][]) { assert.equal(router.match(pts), null); assert.throws(() => fromGpx(c, router, file(pts)), /^Error: No rideable line was found near this track\.$/) }
})
test('what a track does where nothing can be ridden is counted as missed, though the ride goes on after it and lies near it', () => {
  const c = made([{ pts: [[-600, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [600, 0]], kmh: 30 }]), router = new Router(c)
  const line = (...pts: Vec[]) => pts.slice(1).flatMap((q, i): Vec[] => { const p = pts[i], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8); return Array.from({ length: n + 1 }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]) })
  const field = router.match(line([-500, -2], [100, -2], [100, -300], [140, -300], [140, -2], [500, -2]))!
  assert.ok(near(field.route.length, 1000), `${field.route.length}`); assert.ok(field.before < 10 && field.after < 10); assert.ok(Math.abs(field.missed - 600) < 60, `${field.missed}`)
  // Round and round on a yard beside the street, never further from it than 20 m.
  const yard = router.match(line([-500, -2], [100, -2], ...Array.from({ length: 10 }, (): Vec[] => [[100, -20], [120, -20], [120, -16], [100, -16]]).flat(), [100, -2], [500, -2]))!
  assert.ok(near(yard.route.length, 1000), `${yard.route.length}`); assert.ok(yard.missed > 350, `${yard.missed}`)
  // The same length by another way: along the field's far sides, where the route takes the near ones.
  const ell = new Router(made([{ pts: [[-300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [300, 0]], kmh: 30 }, { pts: [[300, 0], [300, 300]], kmh: 30 }, { pts: [[300, 300], [600, 300]], kmh: 30 }])).match(line([-280, -2], [-5, -2], [-5, 302], [298, 302], [300, 298], [580, 298]))!
  assert.ok(near(ell.route.length, 1160), `${ell.route.length}`); assert.ok(Math.abs(ell.missed - 560) < 60, `${ell.missed}`)
  // Over a field between two streets that meet only far away: the way round is ridden and counted, and what went before is kept.
  const far = new Router(made([{ pts: [[-1300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [400, 0]], kmh: 30 }, { pts: [[400, 0], [400, 120]], kmh: 30 }, { pts: [[400, 120], [0, 120]], kmh: 30 }, { pts: [[0, 120], [-1300, 120]], kmh: 30 }])).match(line([-1280, -2], [-20, -2], [-20, 122], [-1280, 122]))!
  assert.ok(near(far.route.length, 1280 + 400 + 120 + 1680), `${far.route.length}`); assert.ok(far.before < 10 && far.after < 10); assert.ok(Math.abs(far.missed - 920) < 60, `${far.missed}`)
  // Past a piece of street that joins nothing: that piece is left out, and what lies on both sides of it is kept.
  const alone = new Router(made([{ pts: [[-300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [400, 0]], kmh: 30 }, { pts: [[400, 0], [800, 0]], kmh: 30 }, { pts: [[100, 120], [300, 120]], kmh: 30 }])).match(line([-280, -2], [80, -2], [80, 118], [320, 118], [320, -2], [780, -2]))!
  assert.ok(near(alone.route.length, 1060), `${alone.route.length}`); assert.ok(alone.missed > 400, `${alone.missed}`)
  // Stops lie along it often enough for a saved ride to be planned again through them.
  assert.ok(field.route.stops.length >= 5 && near(router.find(field.route.stops, 'shortest')!.length, 1000), `${field.route.stops.length} stops`)
  // Up and down the same street three times, turning in the middle of it.
  const up = router.match(line([-500, -2], [300, -2], [300, 2], [-300, 2], [-300, -2], [500, -2]))!
  assert.ok(near(up.route.length, 2208), `${up.route.length}`); assert.equal(up.missed, 0)
})
test('a ride round a sharp corner comes back whole, and so does what follows it', () => {
  // The two halves of a street that part at a small angle, with a short street at the tip: a line drawn there turns back long before the tip.
  const c = made([{ pts: [[-700, 0], [0, 0]], kmh: 30, oneway: true }, { pts: [[0, 0], [60, 4]], kmh: 30, oneway: true }, { pts: [[60, 4], [-700, 40]], kmh: 30, oneway: true }]), pts: Vec[] = [[-600, -2], [-20, -2], [-10, 5], [-20, 9], [-600, 36]], m = new Router(c).match(pts)!
  assert.equal(m.missed, 0); assert.ok(m.before < 10 && m.after < 10, `${m.before} and ${m.after}`); assert.deepEqual(m.route.runs.map((r) => r.edge).filter((e, i, all) => e !== all[i - 1]), [0, 1, 2])
})
test('one point on a stub beside the way does not lose the rest', () => {
  // The way bends a little round the stub, as the riverbank path in BUG-33 does.
  const c = made([{ pts: [[-300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [900, 0]], kmh: 30 }, { pts: [[-300, -60], [-300, 0]], kmh: 30 }, { pts: [[-110, -30], [-110, -7], [-70, -7]], kmh: 30 }]); Object.assign(c.info, { origin: { lon: 49.844, lat: 40.369 }, bounds: [-1000, -800, 1000, 800] })
  const m = new Router(c).match(Array.from({ length: 117 }, (_, i): Vec => { const x = -290 + i * 10; return [x, x > -115 && x < -60 ? -8.5 : -1.5] }))!
  assert.ok(Math.abs(m.route.length - 1160) < 25, `${m.route.length}`); assert.ok(m.after < 10)
})

test('a file says first that nobody checked the city, says where to get off, and names a stretch by its level', () => {
  const list: Street[] = [{ pts: [[-200, 0], [0, 0]], name: 'Main', fwd: 2, back: 2, kmh: 60 }, { pts: [[0, 0], [200, 0]], name: 'Main', fwd: 2, back: 2, kmh: 60 }, { pts: [[0, 0], [0, 200]], name: 'Side', kmh: 50 }], c = made(list, { law: { name: 'x', asOf: '2026-10-26', rules: { pushLeft: { article: '1', since: '1998' } } } })
  c.settings.unchecked = 'Not checked on the street.'; c.info.origin = { lon: 49.8, lat: 40.4 }; c.info.sources = { streets: { name: '', licence: '', taken: '2026-12-27', url: '' } }
  const r = new Router(c).find([[-150, 0], [0, 150]], 'calm')!, text = toGpx(c, r, 'x'), marks = [...text.matchAll(/<wpt [^>]*>(?:<ele>[^<]*<\/ele>)?<name>(.*?)<\/name><desc>(.*?)<\/desc>/g)].map((m) => [m[1], m[2]])
  assert.match(text, /<metadata><name>x<\/name><desc>Not checked on the street\. Planned in a game\./)
  assert.ok(marks.some(([name, what]) => name === 'Push across' && what === 'Get off and push across, then left on Side: the law bans this left from the saddle. The map shows no crossing here: use the nearest one you see'), JSON.stringify(marks)); assert.ok(r.steps.filter((x) => x.push || x.walk).every((x) => marks.some(([, what]) => what === x.text)))
  assert.deepEqual(marks.filter(([, what]) => /you share with cars/.test(what)).map(([name, what]) => [name, what.split(':')[0]]), [['Hard', 'Main'], ['Busy', 'Side']])
  const doubt = made([{ pts: [[0, 0], [300, 0]], kind: 'path', cls: 'cycleway', name: '', bike: ['lane', 'lane'] }]); for (const b of [doubt.graph.edges[0].bikeF!, doubt.graph.edges[0].bikeB!]) Object.assign(b, { disputed: true, beside: [{ cls: 'primary', mph: 37, lanes: 3 }] })
  doubt.info.origin = c.info.origin; doubt.info.sources = c.info.sources; assert.match(toGpx(doubt, new Router(doubt).find([[5, 0], [295, 0]], 'calm')!, 'x'), /<name>Busy<\/name><desc>Bikeway beside the cars\./, 'the one note of a doubtful bikeway keeps the name of its level')
  c.settings.unchecked = undefined; assert.match(toGpx(c, r, 'x'), /<desc>Planned in a game/)
  const soft = made(list.map((s) => ({ ...s, kmh: undefined, lanesKnown: false, oneway: true, back: 0, fwd: 1 })), { law: { name: 'x', asOf: '2026-10-26', rules: { pushLeft: { article: '1', since: '1998' } } } }); soft.info.origin = c.info.origin; soft.info.sources = c.info.sources
  assert.match(toGpx(soft, new Router(soft).find([[-150, 0], [0, 150]], 'calm')!, 'x'), /<name>Maybe push<\/name><desc>Turn left on Side\. If the street you are on has two lanes your way/)
})
