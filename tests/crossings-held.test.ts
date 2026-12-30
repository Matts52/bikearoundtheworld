// BUG-35: every way over a street from a bikeway, in every city. One goes while the cars one crosses are held, and they stay held until one is off the road.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projection } from '../src/geo/coords.ts'
import { held, light } from '../src/sim/signals.ts'
import { SIZE, SLOW, Traffic, unheld } from '../src/sim/traffic.ts'
import { CITIES } from '../src/world/cities.ts'
import { type Dir, LaneGraph } from '../src/world/graph.ts'
import { exits, type Mouth, mouthsOf, noLight } from '../src/world/mouths.ts'
import { pack } from './load.ts'

/** Ways over cars of every phase of the lights with less than 2.2 m between them, so there is no moment when all are held and nowhere to wait half way.
 * `corner`: cars that go straight on in both streets, crossed near the corner where the two meet. `end`: a street ends there, and all its cars turn into the one that is crossed.
 * The phases are ours: no source has them, so this says nothing about the real junctions.
 * Nobody simulated rides them. The player may, and the cars wait while they are on the road. By place, since numbers change when a pack is built. */
const NEVER: Record<string, [number, number, string, 'corner' | 'end'][]> = {
  'sf-wiggle': [
    [-122.40631, 37.77552, 'Harrison Street, 7th Street', 'corner'], [-122.38606, 37.76711, 'Terry A. Francois Boulevard, 16th Street', 'end'],
    [-122.51031, 37.76407, 'Great Highway, Lincoln Way', 'corner'], [-122.45246, 37.77215, 'Fell Street, Shrader Street', 'end'],
    [-122.42341, 37.77183, 'Octavia Boulevard, Market Street', 'end'], [-122.42514, 37.80420, 'Van Ness Avenue, Bay Street', 'corner'],
    [-122.45401, 37.77148, 'Stanyan Street, Fell Street, John F Kennedy Drive', 'corner'], [-122.39276, 37.78870, 'Folsom Street, Beale Street', 'corner'],
    [-122.46805, 37.77331, 'Fulton Street, 10th Avenue', 'corner'], [-122.49329, 37.76473, 'Lincoln Way, 34th Avenue', 'end'],
    [-122.47174, 37.77314, 'Fulton Street, Park Presidio Bypass Drive', 'corner'], [-122.46590, 37.77340, 'Fulton Street, 8th Avenue', 'end'],
    [-122.39111, 37.77759, '3rd Street, Berry Street', 'end'], [-122.41829, 37.76191, '18th Street, Capp Street', 'end'],
    [-122.39428, 37.78993, 'Howard Street, Beale Street', 'corner'], [-122.41825, 37.77849, 'Grove Street, Dr. Carlton B. Goodlett Place', 'corner'],
    [-122.39580, 37.79118, 'Mission Street, Beale Street', 'corner'], [-122.46218, 37.76612, 'Lincoln Way, 5th Avenue', 'end'],
    [-122.51090, 37.77045, 'Great Highway, John F Kennedy Drive', 'end'], [-122.41807, 37.77752, 'Hayes Street, Polk Street', 'corner'],
    [-122.40499, 37.78149, '5th Street, Howard Street', 'corner'], [-122.41092, 37.77922, '7th Street, Mission Street', 'corner'],
    [-122.38624, 37.76902, 'Terry A. Francois Boulevard, Warriors Way', 'end'],
  ],
  'saskatoon': [
    [-106.65336, 52.13029, 'Spadina Crescent East, 24th Street East', 'corner'], [-106.66437, 52.12375, '19th Street East, 3rd Avenue South', 'corner'],
    [-106.64642, 52.11981, '12th Street East, Clarence Avenue South', 'corner'],
    [-106.62256, 52.08557, 'Preston Avenue, Hunter Road, Cornish Road', 'corner'], [-106.60960, 52.10499, 'Taylor Street, Arlington Avenue', 'corner'],
  ],
  'new-york': [
    [-73.99846, 40.71342, 'Chatham Square, Worth Street, Mott Street, Park Row', 'corner'], [-73.99023, 40.71442, 'Rutgers Street, Canal Street, Essex Street', 'end'],
    [-73.99402, 40.70948, 'South Street, Market Slip', 'end'], [-73.98742, 40.71831, 'Norfolk Street, Delancey Street', 'corner'],
    [-73.97181, 40.69792, 'Flushing Avenue, Clermont Avenue', 'end'], [-73.97582, 40.69809, 'North Oxford Street, Flushing Avenue', 'end'],
    [-73.95995, 40.71078, 'South 4th Street, Roebling Street', 'end'], [-73.96287, 40.69807, 'Flushing Avenue, Williamsburg Street West', 'corner'],
    [-73.98688, 40.70008, 'Sands Street, Jay Street', 'corner'], [-73.97514, 40.71890, 'FDR Drive, East Houston Street', 'corner'],
    [-73.97397, 40.73101, 'Avenue C, Avenue C Loop', 'end'], [-73.98577, 40.71771, 'Delancey Street, Clinton Street', 'end'],
    [-73.98821, 40.71855, 'Essex Street, Delancey Street', 'corner'], [-73.98902, 40.71879, 'Delancey Street, Ludlow Street', 'corner'],
    [-73.99038, 40.71918, 'Allen Street, Delancey Street', 'corner'], [-73.99131, 40.71739, 'Allen Street, Grand Street', 'corner'],
    [-73.98870, 40.69620, 'Adams Street, Tillary Street, Brooklyn Bridge Boulevard', 'corner'], [-73.97480, 40.69805, 'Cumberland Street, Flushing Avenue, 6th Street', 'corner'],
    [-73.99187, 40.70980, 'South Street, Pike Slip', 'end'], [-73.99210, 40.71093, 'Cherry Street, Pike Street', 'corner'],
  ],
  'baku': [
    [49.85798, 40.37952, 'Kövkəb Səfərəliyeva küçəsi, Mehdi Mehdizadə küçəsi', 'corner'], [49.84453, 40.37225, 'Bülbül prospekti, Üzeyir Hacıbəyli küçəsi', 'end'],
    [49.84559, 40.37028, 'Bülbül prospekti, Neftçilər prospekti', 'end'], [49.85029, 40.37418, 'Üzeyir Hacıbəyli küçəsi, Azadlıq prospekti', 'corner'],
    [49.84765, 40.37864, 'Azadlıq prospekti, Şəmsi Bədəlbəyli küçəsi', 'end'], [49.85251, 40.37800, 'Puşkin küçəsi, 28 May küçəsi', 'corner'],
    [49.84521, 40.37114, 'Zərifə Əliyeva küçəsi, Bülbül prospekti', 'corner'], [49.85842, 40.37818, 'Nizami küçəsi, Kövkəb Səfərəliyeva küçəsi', 'corner'],
    [49.85884, 40.37650, 'Üzeyir Hacıbəyli küçəsi, Kövkəb Səfərəliyeva küçəsi', 'corner'],
  ],
}
const NEAR = 40
/** How many such ways each city has in all, so that a new one at a junction already listed is noticed. */
const MOST: Record<string, number> = { 'sf-wiggle': 49, saskatoon: 6, 'new-york': 43, baku: 28 }
for (const { id } of CITIES) {
  const city = pack(id)
  test(`${id}: every way over a street from a bikeway goes while its cars are held, and they wait until the rider is off the road`, { skip: city.skip }, () => {
    const c = city.load(), g = c.graph, M = mouthsOf(g), P = projection(c.info.origin), t = new Traffic(g, 1, 0, 0, 0, c.ground), T = t as any, may = (e: any, d: Dir) => g.bikeMay(e, d), unlisted: string[] = []; let ways = 0, roads = 0, never = 0, points = 0, alone = 0
    for (const j of g.junctions) if (j.signal) for (const a of j.approaches) if (g.edges[a.edge].src.kind === 'path' && a.control === 'signal') assert.ok(noLight(g, a), `${j.id}: ${a.edge} shows a light for bicycles that no source has`)
    for (const j of M.at) for (const a of j.approaches) {
      const e = g.edges[a.edge]; if (!noLight(g, a) || !g.bikeMay(e, a.dir)) continue
      const run = { edge: e, dir: a.dir }, rides: any[] = T.exitsOf(run, 'bike')
      for (const x of exits(g, e, a.dir, may, true)) {
        const from = T.lane(run, true, 0), link = T.link(from, T.lane(x, true, 0), x), { list, tail } = T.over(from, link) as { list: Mouth[]; tail: number }, name = `${j.id}: ${e.id} to ${x.edge.id}`
        if (!list.length) continue
        ways++
        const both = list.find(unheld)
        assert.equal(rides.some((r) => r.edge === x.edge && r.dir === x.dir), !both, `${name}: ridden by others, or not`)
        if (both) { never++; const at = P.toLonLat(...j.p); if (!(NEVER[id] ?? []).some(([lon, lat]) => Math.hypot(...P.toLocal(lon, lat).map((v, i) => v - j.p[i])) < NEAR)) unlisted.push(`${at.map((v) => v.toFixed(5)).join(', ')} ${both.street}`) }
        for (const m of list) {
          roads++
          // Somebody slow sets off from beside the road at any second of the lights at which the rule lets them.
          const need = SLOW.start + (m.to - m.from + SIZE.bike[0]) / SLOW.ride; let go = 0
          for (let k = 0; k < 25 * j.groups; k += 0.5) { const h = held(j, m.groups, k); if (!h.held || h.left < need) continue; go++; for (let on = 0; on < need; on += 0.5) for (const b of m.arms) assert.equal(light(j, b.group, k + on).light, 'red', `${name}, ${on} s after setting off`) }
          assert.equal(go > 0, !unheld(m), `${name}: ${go} moments to go over ${m.street}`)
          // Whatever their light, the cars wait for the player who is on the road, and for the others.
          for (let u = m.from + 0.5; u < m.to - 0.5; u += 0.5) {
            const s = u - tail, q = s < 0 ? from.line.place(from.line.length + s) : s < link.line.length ? link.line.place(s) : link.after.line.place(s - link.line.length)
            T.cross({ p: q.p, heading: q.heading, v: 1 })
            // Who has turned into the street rides along with its cars, which follow as anywhere else.
            points++; if (!T.road.size && !M.flowsAt(j).some((f) => { const h = f.line.nearest(q.p); return h.d < 2.6 && Math.abs(Math.sin(h.heading - q.heading)) <= Math.sin(0.5) })) alone++
          }
        }
      }
    }
    assert.deepEqual([...new Set(unlisted)], [], 'ways that are not on the list of those whose cars are never held together')
    assert.ok(alone <= points / 500, `at ${alone} of ${points} places on the road no car waits`) // where the model of a car's path ends
    assert.ok(never <= MOST[id], `${never} never held, was ${MOST[id]}`)
    assert.ok(ways > 40 && roads >= ways && never < ways / 3, `${ways} ways over ${roads} roads, ${never} never held`)
  })
}

// BUG-36: somebody on a bike rides on the right, and turns left over the other lanes of their own street, which have the same green.
const sf = pack('sf-wiggle')
test('on a bike, a left turn from a street waits for the cars beside one that go straight on', { skip: sf.skip }, () => {
  const g = sf.load().graph; let tried = 0
  for (const j of g.junctions) if (j.signal && j.groups > 1 && tried < 25) for (const a of j.approaches) {
    const e = g.edges[a.edge]; if (e.src.kind !== 'street' || g.lanes(e, a.dir).length < 2 || e.line.length < 60 || !g.bikeMay(e, a.dir)) continue
    const t = new Traffic(g, 1, 0, 0), T = t as any, run = { edge: e, dir: a.dir }, left = T.exitsOf(run, 'bike').find((x: any) => x.turn > 1.2 && x.turn < 1.9), on = T.exitsOf(run, 'car').find((x: any) => Math.abs(x.turn) < 0.2)
    if (!left || !on) continue
    const from = T.lane(run, true, 0), n = g.lanes(e, a.dir).length, other = T.lane(run, false, a.dir === 1 ? 0 : n - 1), next = T.link(from, T.lane(left, true, 0), left)
    if (from === other) continue
    const base = { v: 0, a: 0, lat: 0, latGoal: 0, cleared: false, waited: 0, arrived: 0, stuck: 0, held: 0, creep: -9, bold: 1, fade: 1, going: false, byRider: false, tint: 0, blink: 0, braking: false, passing: false }
    const put = (id: number, kind: 'bike' | 'car', leg: any, link: any, back: number, v: number) => { const [len, width] = SIZE[kind], s = leg.stopAt - len / 2 - back, q = leg.line.place(s); return { ...base, id, kind, len, width, leg, next: link, s, v, p: q.p, heading: q.heading, was: q.p, wasHeading: q.heading } }
    const bike = put(1, 'bike', from, next, 0.5, 0), car = put(2, 'car', other, T.link(other, T.lane(on, false, Math.min(g.lanes(on.edge, on.dir).length - 1, a.dir === 1 ? 0 : n - 1)), on), 20, 9)
    if (!T.clash(next, car.next)) continue
    while (light(j, a.group, t.time).left < 10 || light(j, a.group, t.time).light !== 'green') t.time += 0.5
    t.vehicles.push(bike as any); assert.equal(T.mayGo(bike, 0.5), true, `${j.id}: nobody there`)
    t.vehicles.push(car as any); assert.equal(T.mayGo(bike, 0.5), false, `${j.id}: in front of a car that goes straight on`); tried++
  }
  assert.ok(tried >= 20, `${tried} places`)
})
test('on a short street a driver sees whoever stands beyond it', { skip: sf.skip }, () => {
  // Three streets in a row, the middle one 3 m long. Somebody stands just past it; a driver comes at 14 m/s.
  const nodes: [number, number][] = [[0, 0], [150, 0], [153, 0], [300, 0]], none: any = { bike: {}, speed: {}, signals: [], stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: {} }
  const g = new LaneGraph({ nodes, tracks: [], areas: [], walks: [], places: [], edges: [0, 1, 2].map((i) => ({ a: i, b: i + 1, way: i, name: 'Row', kind: 'street', cls: 'primary', pts: [nodes[i], nodes[i + 1]], fwd: 1, back: 0, mid: 0, busF: 0, busB: 0, lanesKnown: true, oneway: true, bikeBack: false, bikeOk: true, bikeLeft: false, parkL: false, parkR: false, roomL: 20, roomR: 20, bridge: false, crossF: false, crossB: false })) } as any, none, { units: 'mph', speed: 35 })
  const t = new Traffic(g, 1, 2, 0), T = t as any; T.spawn = () => {}
  const put = (id: number, edge: number, s: number, v: number) => { const leg = T.lane({ edge: g.edges[edge], dir: 1 }, false, 0), [len, width] = SIZE.car, q = leg.line.place(s), c: any = { id, kind: 'car', len, width, leg, next: null, s, v, a: 0, lat: 0, latGoal: 0, cleared: false, waited: 0, arrived: 0, stuck: 0, held: 0, creep: -9, bold: 1, fade: 1, going: false, byRider: false, tint: 0, blink: 0, braking: false, passing: false, p: q.p, heading: 0, was: q.p, wasHeading: 0 }; T.plan(c); t.vehicles.push(c); return c }
  const first = put(1, 1, 1, 3), second = put(2, 0, 60, 14); let least = 99
  for (let i = 0; i < 30 * 20; i++) { t.step(1 / 30, { p: [150, 60], heading: 0, v: 0 }); if (first.leg.run?.edge === g.edges[2] && first.s > 1) first.v = 0; least = Math.min(least, first.p[0] - second.p[0] - SIZE.car[0]) }
  assert.ok(least > 0.5, `came within ${least.toFixed(2)} m`); assert.ok(second.p[0] > 140, `stopped at ${second.p[0].toFixed(0)} m`)
})
