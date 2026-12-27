// A ride saved as a GPX file and opened again is the same ride (docs/bugs/bug-9-exported-ride-comes-back-short.md).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection, type Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import { fromGpx, toGpx } from '../src/route/gpx.ts'
import { MODES, type Route, Router } from '../src/route/router.ts'
import { CITIES } from '../src/world/cities.ts'
import { pack } from './load.ts'
import { made } from './made-city.ts'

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
    const place = (): Vec => [w + chance() * (e - w), s + chance() * (n - s)]
    for (let i = 0; i < 90; i++) { const r = router.find([place(), place()], MODES[i % 3]); if (r && r.length > 150) send(`trip ${i}`, r) }
    assert.ok(sent > 20, `only ${sent} rides`); assert.deepEqual(off, [])
  })
}
const over = (pts: Vec[]) => pts.reduce((m, p, i) => (i ? m + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0)
test('a file that cannot be followed to its end says how much is left over, and where', () => {
  const c = made([{ pts: [[-300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [300, 0]], kmh: 30 }]); Object.assign(c.info, { origin: { lon: 49.844, lat: 40.369 }, bounds: [-800, -800, 800, 800] })
  const router = new Router(c), { toLonLat } = projection(c.info.origin), street: Vec[] = Array.from({ length: 57 }, (_, i) => [-280 + i * 10, -2]), field: Vec[] = Array.from({ length: 31 }, (_, i) => [280, i * 10 + 8])
  const back = (pts: Vec[]) => fromGpx(c, router, pts.map((p) => { const [lon, lat] = toLonLat(...p); return `<trkpt lat="${lat}" lon="${lon}"/>` }).join('')), is = (a: number, b: number) => assert.ok(Math.abs(a - b) < 20, `${a.toFixed(0)}, not ${b.toFixed(0)}`)
  const whole = back(street); is(whole.route.length, 560); is(whole.before, 0); is(whole.after, 0); assert.equal(whole.outside, 0)
  // On across a field, where nothing can be ridden; the same before the start; and off the edge of the map.
  const end = back([...street, ...field]); is(end.route.length, 560); is(end.before, 0); is(end.after, over([street.at(-1)!, ...field])); assert.ok(end.missed > 250)
  const start = back([...[...field].reverse(), ...[...street].reverse()]); is(start.before, over([street.at(-1)!, ...field])); is(start.after, 0)
  const out = back([...street, [1800, 0]]); is(out.route.length, 560); is(out.after, 0); is(out.outside, 1520)
})
test('one point on a stub beside the way does not lose the rest', () => {
  // The way bends a little round the stub, as the riverbank path in BUG-9 does.
  const c = made([{ pts: [[-300, 0], [0, 0]], kmh: 30 }, { pts: [[0, 0], [900, 0]], kmh: 30 }, { pts: [[-300, -60], [-300, 0]], kmh: 30 }, { pts: [[-110, -30], [-110, -7], [-70, -7]], kmh: 30 }]); Object.assign(c.info, { origin: { lon: 49.844, lat: 40.369 }, bounds: [-1000, -800, 1000, 800] })
  const m = new Router(c).match(Array.from({ length: 117 }, (_, i): Vec => { const x = -290 + i * 10; return [x, x > -115 && x < -60 ? -8.5 : -1.5] }))!
  assert.ok(Math.abs(m.route.length - 1160) < 25, `${m.route.length}`); assert.ok(m.after < 10)
})
