import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fromArrayBuffer } from 'geotiff'
import { projection, type Vec } from '../src/geo/coords.ts'
import { rng } from '../src/geo/random.ts'
import type { Dir } from '../src/world/graph.ts'
import { Solid } from '../src/world/solid.ts'
import { pieceAt, SURVEY } from '../pipeline/pilot-area.ts'
import { load, skip } from './load.ts'

const RAW = new URL('../data/raw/sf/', import.meta.url)
const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const street = (name: string, at: Vec) => { const c = load(); return c.graph.locate(at, undefined, (e) => e.src.name === name)! }

test('W-3: block grades match the survey within 1 percentage point', { skip: skip || (!existsSync(new URL(SURVEY[0].name, RAW)) && 'no survey files') }, async () => {
  const c = load(), { toLonLat } = projection(c.info.origin)
  const pieces = await Promise.all(SURVEY.map(async ({ name }) => { const b = readFileSync(new URL(name, RAW)), image = await (await fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)).getImage(); return { px: (await image.readRasters({ interleave: true })) as unknown as Float32Array, box: image.getBoundingBox(), w: image.getWidth(), h: image.getHeight() } }))
  const survey = (p: Vec) => { const [lon, lat] = toLonLat(p[0], p[1]), { px, box: [W, S, E, N], w, h } = pieces[pieceAt(lon, lat)]; return px[Math.floor(((N - lat) / (N - S)) * h) * w + Math.floor(((lon - W) / (E - W)) * w)] }
  const chance = rng(20261226), blocks = c.graph.edges.filter((e) => e.src.kind === 'street' && !e.src.bridge && e.line.length > 80 && e.src.cls !== 'service'), off: number[] = []
  for (let i = 0; i < 40; i++) {
    const e = blocks[Math.floor(chance() * blocks.length)], a = e.line.place(15).p, z = e.line.place(e.line.length - 15).p, run = e.line.length - 30
    off.push(Math.abs((c.ground.height(...z) - c.ground.height(...a)) / run - (survey(z) - survey(a)) / run))
  }
  off.sort((a, b) => a - b)
  assert.ok(off[35] < 0.01, `90% of blocks within 1 point; the 36th of 40 was ${(off[35] * 100).toFixed(2)}`)
})
test('W-3: no steps along any street a bike may use', { skip }, () => {
  const c = load(), bad: string[] = []
  for (const e of c.graph.edges) {
    if (e.src.kind === 'freeway' || e.src.bridge || !e.src.bikeOk) continue
    for (let s = 2; s < e.line.length - 2; s += 2) { const p = e.line.place(s), g = Math.abs(c.ground.grade(p.p[0], p.p[1], p.heading)); const h = (d: number) => c.ground.height(...e.line.place(Math.max(0, Math.min(e.line.length, s + d))).p); /* a hill is as steep over 12 m as over 2; a step is not */ if (g > 0.36 && Math.abs(h(6) - h(-6)) / (Math.min(e.line.length, s + 6) - Math.max(0, s - 6)) < 0.3) { bad.push(`${e.src.name || e.src.kind} ${Math.round(g * 100)}%`); break } }
  }
  assert.ok(bad.length <= 3, bad.join(', '))
})
test('known places are what the city says they are', { skip }, () => {
  const g = load().graph
  const valencia = street('Valencia Street', place(-122.42168, 37.7637)) // 16th to 17th, rebuilt May 2025
  assert.equal(valencia.edge.bikeF?.type, 'separated'); assert.equal(valencia.edge.bikeB?.type, 'separated')
  const fell = street('Fell Street', place(-122.4365, 37.7738)) // Scott to Divisadero
  assert.ok(fell.edge.src.oneway); assert.equal(fell.edge.bikeF?.type, 'separated')
  assert.ok(Math.cos(fell.edge.line.place(5).heading) < 0, 'Fell runs west')
  const oak = street('Oak Street', place(-122.4365, 37.7729)); assert.ok(oak.edge.src.oneway); assert.ok(Math.cos(oak.edge.line.place(5).heading) > 0, 'Oak runs east')
  const steiner = street('Steiner Street', place(-122.4322, 37.7700)); assert.equal(steiner.edge.bikeF?.type, 'shared', 'a marked route is not a lane')
  const marketOctavia = g.junctions.filter((j) => j.signal).some((j) => Math.hypot(j.p[0] - place(-122.4234, 37.7718)[0], j.p[1] - place(-122.4234, 37.7718)[1]) < 60)
  assert.ok(marketOctavia, 'Market at Octavia has signals')
})
test('stop signs are where the city says, on every approach', { skip }, () => {
  const g = load().graph
  for (const [name, lat, lon] of [['Duboce at Church', 37.76942, -122.42913], ['Page at Webster', 37.77327, -122.42892], ['Hermann at Webster', 37.77046, -122.42844], ['Fillmore at Grove', 37.77679, -122.43141], ['Steiner at Waller', 37.77097, -122.43192], ['Waller at Pierce', 37.77076, -122.43356]] as const) {
    const p = place(lon, lat), j = g.junctions.filter((x) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < 20).sort((a, b) => b.approaches.length - a.approaches.length)[0]
    for (const a of j.approaches) { const e = g.edges[a.edge]; if (g.carMay(e, a.dir) || g.bikeMay(e, a.dir)) assert.equal(a.control, 'stop', `${name}: ${e.src.name}`) }
  }
})
test('bikeways open up only where a car can turn across, and turn lanes beside them are told', { skip }, () => {
  const g = load().graph, lyon = place(-122.44258, 37.77342), baker = street('Fell Street', place(-122.44068, 37.77368)).edge
  const near = g.edges.filter((e) => e.src.name === 'Fell Street' && Math.hypot(e.line.place(e.line.length).p[0] - lyon[0], e.line.place(e.line.length).p[1] - lyon[1]) < 25)
  assert.ok(near.length > 0); for (const e of near) assert.ok(!g.carsTurnAcross(e, 1), 'nothing turns left into the park at Lyon')
  const upper = place(-122.44345, 37.76535), stops = load().graph.junctions.find((j) => j.approaches.length > 3 && Math.hypot(j.p[0] - upper[0], j.p[1] - upper[1]) < 25)!
  assert.ok(stops.approaches.every((a) => a.control === 'stop'), 'Masonic and Upper Terrace is an all-way stop')
  assert.ok(baker.src.crossF, 'left-turn lane beside the bikeway at Baker')
})
test('a lane for buses against the traffic is not a way for bikes', { skip }, () => {
  const g = load().graph, e = street('Haight Street', place(-122.42294, 37.77307)).edge
  const east = Math.cos(e.line.place(5).heading) > 0 ? 1 : -1
  assert.ok(!g.bikeMay(e, east as Dir) && !g.carMay(e, east as Dir), 'Haight, Octavia to Gough, is closed eastbound except to Muni')
})
test('every lane lies inside its street and streets have room to ride', { skip }, () => {
  for (const e of load().graph.edges) {
    let at = e.section.left
    for (const s of e.section.strips) { assert.ok(Math.abs(s.to - at) < 1e-6 && s.from < s.to, `${e.src.name}: gap in the section`); at = s.from }
    for (const dir of [1, -1] as Dir[]) if (load().graph.bikeMay(e, dir)) assert.ok(Math.abs(load().graph.rideSide(e, dir)) < e.section.left, `${e.src.name}: rider outside the street`)
  }
})
test('parked cars never stand in a lane or a bikeway', { skip }, () => {
  const c = load(), solid = new Solid(c.graph, c.info.tiles.size), [w, s, e, n] = c.info.bounds.map((v) => Math.floor(v / c.info.tiles.size))
  for (let i = w; i <= e; i++) for (let j = s; j <= n; j++) solid.open(`${i},${j}`, { buildings: [], trees: [] })
  assert.ok(solid.parked.length > 3000)
  for (const e of c.graph.edges) for (const s of e.section.strips) if (s.kind === 'bike' && !e.inner) for (let d = e.trimA + 8; d < e.line.length - e.trimB - 8; d += 5) {
    const p = e.line.place(d, (s.from + s.to) / 2).p
    for (const car of solid.parkedNear(p, 1)) { const cos = Math.cos(car.heading), sin = Math.sin(car.heading), x = p[0] - car.p[0], y = p[1] - car.p[1]; assert.ok(Math.abs(x * cos + y * sin) > car.len / 2 || Math.abs(-x * sin + y * cos) > car.width / 2, `car in the bikeway on ${e.src.name}`) }
  }
})
