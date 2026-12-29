// What is drawn in a city below sea level whose shore is mapped, and what its street signs say. BUG-3 and BUG-5. The ground, the shore and the streets are made up; the names are the map's.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import type { Vec } from '../src/geo/coords.ts'
import { dist, inside, Line } from '../src/geo/polyline.ts'
import { raise } from '../src/render/buildings.ts'
import { FILL } from '../src/render/facade.ts'
import { furniture } from '../src/world/furniture.ts'
import { Land } from '../src/render/land.ts'
import { filling, openOverview } from '../src/world/overview.ts'
import { elsewhere, monuments, sights } from '../src/render/monuments.ts'
import { frontsOf, GATES, isWall, plans, QUAYS, railing, STRETCHES } from '../src/world/masonry.ts'
import { marked, marksOf, rubber, SEEN } from '../src/render/bikeways.ts'
import { COLOUR, Painter } from '../src/render/paint.ts'
import { postsOf, shortName, signFor, signText } from '../src/render/things.ts'
import { cityOf } from '../src/world/cities.ts'
import { roofOf } from '../src/world/fronts.ts'
import { type City, openCity } from '../src/world/city.ts'
import { PACK_VERSION, type PackCity, packGrids, type PackInfo, type PackStreets } from '../src/world/pack.ts'
import { bakuCase, bakuOsm } from './baku-fixture.ts'
import { load, newYork, pack, plain, saskatoon, skip } from './load.ts'

const LEVEL = -28, FAR = { x: -3000, y: -3000, stepX: 60, stepY: 60, nx: 101, ny: 101 }, NEAR = { x: -256, y: -256, step: 2, nx: 257, ny: 257 }
/** Water east of a line through x = 41, past the far land, with an island in it near the shore. */
const SHORE: Vec[][] = [[[41, -4000], [4000, -4000], [4000, 4000], [41, 4000]], [[150, -40], [230, -40], [230, 40], [150, 40]]]
/** Land at -20 m, and under the water what a satellite makes of waves: a metre or so round the true level. */
const height = (x: number, y: number) => (x < 41 || (x > 150 && x < 230 && Math.abs(y) < 40) ? -20 : LEVEL + Math.sin(x * 0.7) * Math.cos(y * 0.9))
const heights = (g: { x: number; y: number; nx: number; ny: number }, sx: number, sy: number) => Int16Array.from({ length: g.nx * g.ny }, (_, k) => Math.round(height(g.x + (k % g.nx) * sx, g.y + Math.floor(k / g.nx) * sy) * 100))
const none: PackCity = { bike: {}, speed: {}, signals: [], stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }
const made = (sea?: Vec[][]) => openCity({ version: PACK_VERSION, id: 'sf-wiggle', ground: [NEAR], far: FAR, tiles: { size: 256, have: [] }, sea: { level: LEVEL, source: 'made up', date: '2026' } } as unknown as PackInfo, { nodes: [], edges: [], tracks: [], areas: [], walks: [], places: [], sea } as PackStreets, none, packGrids([{ z: heights(NEAR, 2, 2), nx: NEAR.nx }]).buffer as ArrayBuffer, heights(FAR, 60, 60).buffer as ArrayBuffer)
const low = made(SHORE), wet = (x: number, y: number) => x > 41 && !(x > 150 && x < 230 && Math.abs(y) < 40)
/** Each corner of a shape: where it is, how high, and its colour. */
const corners = (m: { geometry: THREE.BufferGeometry }) => { const { position: p, color: c } = m.geometry.attributes; return Array.from({ length: p.count }, (_, i) => ({ x: p.getX(i), y: -p.getZ(i), z: p.getY(i), look: c ? `#${new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString()}` : '' })) }

test('BUG-3: in the far land and on ground without a picture, land at -20 m is land and the bay is water at its own level', () => {
  const [far, ...plain] = new Land(low, 1).group.children as THREE.Mesh[], beyond = corners(far).filter((c) => Math.abs(c.x) > 800 || Math.abs(c.y) > 800) // beyond the squares of plain ground, which reach to 768 m and hide the far land under them
  assert.ok(beyond.some((c) => wet(c.x, c.y)) && beyond.some((c) => !wet(c.x, c.y)))
  for (const c of beyond) { assert.equal(c.look === COLOUR.water, wet(c.x, c.y), `${c.x}, ${c.y}`); assert.ok(Math.abs(c.z - ((wet(c.x, c.y) ? LEVEL : -20) - 1.5)) < 0.01, `${c.x}, ${c.y}: ${c.z}`) }
  // A corner on the line itself belongs to both.
  const onLine = (x: number, y: number) => Math.abs(x - 41) < 1e-3 || (Math.abs(Math.abs(x - 190) - 40) < 1e-3 && Math.abs(y) < 40.01) || (Math.abs(Math.abs(y) - 40) < 1e-3 && Math.abs(x - 190) < 40.01)
  for (const c of plain.flatMap(corners)) if (!onLine(c.x, c.y)) assert.equal(c.look === COLOUR.water, low.ground.isSea(c.x, c.y), `${c.x}, ${c.y}`)
})
test('BUG-3: the water is flat, and by the shore the ground stays where the wheels are', () => {
  const land = new Land(low, 1) as unknown as { geometry(x: number, y: number, size: number): THREE.BufferGeometry }, inner = (x0: number) => corners({ geometry: land.geometry(x0, 0, 32) }).filter((_, k) => k % 19 > 0 && k % 19 < 18 && k > 18 && k < 18 * 19)
  for (const c of inner(96)) assert.equal(c.z, LEVEL, 'open water')
  for (const c of inner(32)) if (c.x < 41) assert.ok(Math.abs(c.z - low.ground.height(c.x, c.y)) < 1e-4, `${c.x}, ${c.y}`); else assert.equal(c.z, LEVEL)
})
/** The highest drawn ground over each of these places, and how much ground is drawn in all, seen from above. */
const above = (geo: THREE.BufferGeometry, places: Vec[]) => {
  const p = geo.attributes.position, id = geo.index!, top = places.map(() => -Infinity); let area = 0
  for (let i = 0; i < id.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((o) => { const v = id.getX(i + o); return [p.getX(v), -p.getZ(v), p.getY(v)] }), two = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); area += two / 2; if (two < 1e-9) continue
    places.forEach(([x, y], k) => { const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / two, v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / two; if (u >= 0 && v >= 0 && u + v <= 1) top[k] = Math.max(top[k], u * a[2] + v * b[2] + (1 - u - v) * c[2]) })
  }
  return { top, area }
}
test('the waterline is the line of the map: land up to it, flat water past it, and no hole or overlap in a tile it crosses', () => {
  const land = new Land(low, 1) as unknown as { geometry(x: number, y: number, size: number): THREE.BufferGeometry }
  for (const [x0, y0, size] of [[32, 0, 32], [0, 0, 64], [128, -64, 128], [0, -256, 256]]) {
    const at = Array.from({ length: 900 }, (_, i): Vec => [x0 + (((i % 30) + 0.513) / 30) * size, y0 + ((Math.floor(i / 30) + 0.487) / 30) * size]), { top, area } = above(land.geometry(x0, y0, size), at)
    assert.ok(Math.abs(area - size * size) < 0.01, `${size}: ${area}`)
    // The island's edge lies on the grid of this made-up ground, so its last squares slope down to the sea by themselves. The straight shore has land right up to it.
    at.forEach((p, i) => { if (wet(...p)) assert.ok(Math.abs(top[i] - LEVEL) < 1e-4, `water at ${p}: ${top[i]}`); else if (p[0] < 41) assert.ok(top[i] > LEVEL + 0.5 && (p[0] > 40 - size / 32 || Math.abs(top[i] - low.ground.height(...p)) < 0.01), `land at ${p}: ${top[i]}`); else if (Math.abs(p[0] - 190) < 40 - size / 32 && Math.abs(p[1]) < 40 - size / 32) assert.ok(Math.abs(top[i] - low.ground.height(...p)) < 0.01, `land at ${p}: ${top[i]}`) })
  }
})
/** Paints one square and tells which places are under water in it: a canvas that only remembers what is filled in the colour of water. */
const waterIn = (city: City, x0: number, y0: number, size: number) => {
  const rects: number[][] = [], shapes: Vec[][][] = []; let path: Vec[][] = []
  const ctx = new Proxy({ fillStyle: '' } as Record<string, unknown>, { get: (t, k: string) => t[k] ?? ((...a: any[]) => { if (k === 'beginPath') path = []; else if (k === 'moveTo') path.push([[a[0], a[1]]]); else if (k === 'lineTo') (path.at(-1) ?? path[path.push([]) - 1]).push([a[0], a[1]]); else if (t.fillStyle === COLOUR.water && k === 'fillRect') rects.push(a); else if (t.fillStyle === COLOUR.water && k === 'fill') { assert.equal(a[0], 'evenodd', 'an island is a ring inside a ring'); shapes.push(path) } }), set: (t, k: string, v) => { t[k] = v; return true } })
  const p = new Painter(city); (p as unknown as { textures: object }).textures = { grass: 'grass', asphalt: 'asphalt' }; p.paint(ctx as unknown as CanvasRenderingContext2D, x0, y0, size, 512)
  const odd = (rings: Vec[][], x: number, y: number) => rings.reduce((n, r) => n + r.filter((a, i) => { const b = r[(i + 1) % r.length]; return a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) }).length, 0) % 2 === 1
  return (x: number, y: number) => rects.some(([left, foot, w, h]) => x >= left && x < left + w && y >= foot && y < foot + h) || shapes.some((s) => odd(s, x, y))
}
test('BUG-3: painted ground is under water exactly where the ground says the sea is', () => {
  for (const [city, name] of [[low, 'a mapped shore'], [made(), 'only heights']] as const) for (const [x0, y0, size] of [[0, -64, 256], [32, 0, 32], [-256, 0, 128], [128, -64, 128]]) {
    const water = waterIn(city, x0, y0, size), cell = size / 32
    for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const at: Vec = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell]; assert.equal(water(...at), city.ground.isSea(...at), `${name}: ${at}`) }
  }
})
test('BUG-5: a sign writes a name in the capitals of its own language', () => {
  const az = (n: string) => signText(n, 'az')
  assert.equal(bakuCase('nameNizami').tags!.name, 'Nizami küçəsi'); assert.equal(az('Nizami küçəsi'), 'NİZAMİ KÜÇƏSİ')
  assert.equal(az('İstiqlaliyyət küçəsi'), 'İSTİQLALİYYƏT KÜÇƏSİ'); assert.equal(az('Bülbül prospekti'), 'BÜLBÜL PROSPEKTİ'); assert.equal(az('Qız Qalası'), 'QIZ QALASI')
  const names = [...new Set(bakuOsm().filter((e) => e.tags!.highway && e.tags!.name).map((e) => e.tags!.name))], count = (s: string, of: RegExp) => s.match(of)?.length ?? 0
  assert.ok(names.length > 5); for (const n of names) { const s = az(n); assert.equal(count(s, /İ/g), count(n, /[iİ]/g), s); assert.equal(count(s, /I/g), count(n, /[ıI]/g), s) }
  assert.equal(cityOf('baku').language, 'az')
})
test('FRQ-14: a sign in English takes plain capitals, and a street with no English name keeps its own', () => {
  const names: Record<string, string> = { 'Nizami küçəsi': 'Nizami Street' }, english = (n: string) => names[n] ?? n
  assert.equal(signFor('Nizami küçəsi', english('Nizami küçəsi'), 'az'), 'NIZAMI ST'); assert.equal(signFor('Nizami küçəsi', 'Nizami küçəsi', 'az'), 'NİZAMİ KÜÇƏSİ'); assert.equal(signFor('İçəri küçəsi', english('İçəri küçəsi'), 'az'), 'İÇƏRİ KÜÇƏSİ')
})
test('the signs of San Francisco and Saskatoon say what they said', { skip: skip || saskatoon.skip }, () => {
  const before = (n: string) => n.toUpperCase().replace(/ STREET$/, ' ST').replace(/ AVENUE/, ' AVE').replace(/ BOULEVARD$/, ' BLVD').replace(/ TERRACE$/, ' TER').replace(/ PLACE$/, ' PL').replace(/ ALLEY$/, ' AL')
  for (const id of ['sf-wiggle', 'saskatoon']) {
    const { edges } = JSON.parse(plain(readFileSync(new URL(`../data/packs/${id}/streets.json`, import.meta.url))).toString()) as PackStreets, language = cityOf(id).language
    assert.equal(language, undefined); assert.ok(edges.length > 1000); for (const e of edges) assert.equal(signText(e.name, language), before(e.name))
  }
  assert.equal(signText('Divisadero Street'), 'DIVISADERO ST')
})

const baku = pack('baku'), corner = (m: THREE.Mesh) => { const p = m.geometry.attributes.position; return Array.from({ length: p.count }, (_, i): [number, number, number] => [p.getX(i), -p.getZ(i), p.getY(i)]) }
test('a street sign in New York is written small and short', () => {
  assert.equal(shortName('East Houston Street'), 'E Houston St'); assert.equal(shortName('2nd Avenue'), '2nd Av'); assert.equal(shortName('Bowery'), 'Bowery'); assert.equal(shortName('West Street'), 'West St'); assert.equal(shortName('Avenue B'), 'Avenue B')
})
test('the Flame Towers and the Maiden Tower stand from the start, once each, on their outlines and as high as the pack says', { skip: baku.skip }, () => {
  const city = baku.load(), { meshes: all, skip: gone } = monuments(city), marks = city.streets.landmarks!, meshes = all.filter((m) => marks.some((l) => l.kind === 'tower' && l.name === m.name)), of = (m: THREE.Mesh) => marks.find((l) => l.name === m.name)!
  assert.deepEqual(meshes.map((m) => m.name).sort(), ['Qız Qalası', 'Tower 1', 'Tower 2', 'Tower 3'])
  assert.deepEqual([...gone].sort(), marks.filter((l) => l.building !== undefined).flatMap((l) => [l.building, ...(l.also ?? []).map((o) => o.building)]).sort())
  for (const m of meshes) {
    const l = of(m), all = corner(m), top = Math.max(...all.map((p) => p[2])), foot = Math.min(...l.pts.map((p) => city.ground.height(...p)))
    assert.ok(Math.abs(top - roofOf(city.ground, l.pts, l.h).top) < 0.05, `${m.name}: ${top}`); assert.ok(Math.min(...all.map((p) => p[2])) < foot, `${m.name} floats`)
    for (const v of [...m.geometry.attributes.position.array, ...m.geometry.attributes.normal.array]) assert.ok(Number.isFinite(v))
  }
  // Each point stands over the corner of its own outline that is furthest from the other two towers.
  const flames = meshes.filter((m) => m.name.startsWith('Tower')), mid = (pts: Vec[]): Vec => [pts.reduce((t, p) => t + p[0], 0) / pts.length, pts.reduce((t, p) => t + p[1], 0) / pts.length], hub = mid(flames.map((m) => mid(of(m).pts)))
  for (const m of flames) { const tip = corner(m).reduce((a, b) => (b[2] > a[2] ? b : a)), own = mid(of(m).pts); assert.ok(inside([tip[0], tip[1]], of(m).pts), m.name); assert.ok(Math.hypot(tip[0] - hub[0], tip[1] - hub[1]) > Math.hypot(own[0] - hub[0], own[1] - hub[1]) + 8, m.name) }
  // The allowance: 15,000 triangles for the three, 76,000 for all sights, 15,000 of them for the ten of FRQ-62 and 6,000 for the Crescent Hotel (FRQ-68), one mesh each and at most three for a building, the towers on one material and the rest on one that cars use already.
  const triangles = (l: THREE.Mesh[]) => l.reduce((t, m) => t + m.geometry.index!.count / 3, 0)
  assert.ok(triangles(flames) <= 15_000, `${triangles(flames)}`); assert.ok(triangles(all) <= 76_000, `${triangles(all)}`); assert.ok(all.length <= 35, `${all.length}`); assert.equal(new Set(flames.map((m) => m.material)).size, 1); assert.equal(new Set(all.map((m) => m.material)).size, 5)
  const bytes = all.reduce((t, m) => t + [...Object.values(m.geometry.attributes), m.geometry.index!].reduce((u, a) => u + a.array.byteLength, 0), 0); assert.ok(bytes <= 5.8e6, `${bytes}`)
})
test('from afar no plain block stands round a sight that has a model of its own', { skip: baku.skip }, () => {
  const city = baku.load(), file = readFileSync(new URL('../data/packs/baku/overview.bin', import.meta.url)), data = plain(file), far = openOverview(new Uint8Array(data).buffer), { outlines } = monuments(city)
  const parts = city.streets.landmarks!.filter((l) => l.building !== undefined).reduce((n, l) => n + 1 + (l.also?.length ?? 0), 0); assert.equal(outlines.length, parts); assert.equal(filling(far, outlines).size, parts); assert.equal(filling(far, []).size, 0)
})
test('Baku has no boards, garages, bays, wooden poles, wires or hydrants, and a shop front only where a shop is on record', { skip: baku.skip }, () => {
  const city = baku.load(), looks = {} as Parameters<typeof raise>[2]; let shops = 0
  assert.equal(city.settings.walls, 'stone')
  for (const key of city.info.tiles.have) {
    const tile = baku.tile(key), work = raise(city, tile, looks, 1, new Set()); let s = work.next(); while (!s.done) s = work.next()
    const open = s.value.find((m) => m.name === 'walls')?.geometry.attributes.open.array, codes = open ? Array.from({ length: open.length / 4 }, (_, i) => open[i * 4 + 3] % 8) : [], made = codes.includes(FILL.shop); assert.ok(!codes.includes(FILL.garage), key); if (made) { shops++; assert.ok(tile.signs?.length, key) }
    const f = furniture(city, tile, city.graph.edges); assert.deepEqual([f.poles.length, f.wires.length, f.hydrants.length], [0, 0, 0])
    if (shops > 3) break
  }
  assert.ok(shops > 0)
})

test('the Old City walls stand only where a photo or a strip on the map shows one, and no street, path or walk runs into them', { skip: baku.skip }, () => {
  const city = baku.load(), all = plans(city)
  assert.deepEqual([...new Set(all.map((p) => p.stretch))], STRETCHES); for (const s of STRETCHES) assert.ok(s.plain ? !s.photo : /20\d\d/.test(s.photo ?? ''), JSON.stringify(s.from))
  // What stands: the wall, half its width to each side, and the round of each tower.
  const solid: Vec[] = all.flatMap(({ path, towers }) => { const l = new Line(path); return [...Array.from({ length: Math.ceil(l.length / 0.5) + 1 }, (_, i) => l.place(Math.min(l.length, i * 0.5)).p), ...towers.flatMap((t) => Array.from({ length: 13 }, (_, i): Vec => { const a = (i / 12) * Math.PI, c = Math.cos(a) * (t.wide + 0.35), d = Math.sin(a) * (t.deep + 0.35); return [t.mid[0] + t.u[0] * c + t.n[0] * d, t.mid[1] + t.u[1] * c + t.n[1] * d] }))] })
  assert.ok(solid.length > 1000)
  for (const p of solid) {
    for (const e of city.graph.around(p, 12)) assert.ok(e.line.nearest(p).d - e.section.left > 0.7, `${e.src.name || e.src.kind} at ${p.map(Math.round)}`)
    for (const w of city.streets.walks) if (Math.abs(w.pts[0][0] - p[0]) < 400 && new Line(w.pts).nearest(p).d < 0.6) assert.fail(`walk ${w.kind} at ${p.map((v) => v.toFixed(1))}`)
  }
  // The east side has no wall in any photo found, so none stands there.
  assert.ok(solid.every((p) => p[0] < -469)); assert.ok(solid.every((p) => dist(p, [-436, -200]) > 100))
})
/** Does anything in these meshes stand in the way of someone who goes from a to b? Looked at from the shins to over the head, and a little to each side. */
const inWay = (meshes: THREE.Mesh[], city: City, a: Vec, b: Vec) => {
  const L = dist(a, b), d = new THREE.Vector3((b[0] - a[0]) / L, 0, -(b[1] - a[1]) / L), hit = new THREE.Vector3(), t = [0, 1, 2].map(() => new THREE.Vector3())
  const rays = [-0.3, 0, 0.3].flatMap((o) => [0.4, 1, 1.9].map((h) => new THREE.Ray(new THREE.Vector3(a[0] + d.z * o, Math.max(city.ground.height(...a), city.ground.height(...b)) + h, -a[1] - d.x * o), d)))
  return meshes.some((m) => { const p = m.geometry.attributes.position, id = m.geometry.index!; for (let i = 0; i < id.count; i += 3) { t.forEach((v, k) => v.fromBufferAttribute(p, id.getX(i + k))); if (Math.hypot(t[0].x - a[0], t[0].z + a[1]) < L + 12 && rays.some((r) => r.intersectTriangle(t[0], t[1], t[2], false, hit) && hit.distanceTo(r.origin) < L)) return true } return false })
}
test('each gate in the Old City wall is one a dated photo shows, and what the map leads through it goes through the opening', { skip: baku.skip }, () => {
  const city = baku.load(), stone = monuments(city).meshes.filter((m) => m.name.startsWith('Old City')); let through = 0
  for (const g of GATES) {
    assert.match(g.photo, /20\d\d/); const l = new Line([g.from, g.to]); let own = 0
    for (const w of [...city.streets.walks.filter((w) => !w.shape).map((w) => new Line(w.pts)), ...city.graph.edges.map((e) => e.line)]) {
      if (w.nearest(l.place(l.length / 2).p).d > l.length) continue
      const side = (s: number) => { const p = w.place(s).p; return (l.pts[1][0] - l.pts[0][0]) * (p[1] - l.pts[0][1]) - (l.pts[1][1] - l.pts[0][1]) * (p[0] - l.pts[0][0]) }
      for (let s = 0; s < w.length; s += 0.25) { const e = Math.min(w.length, s + 0.25), p = w.place(s).p; if (side(s) * side(e) >= 0 || l.nearest(p).d > 0.5) continue; own++; const a = w.place(Math.max(0, s - 2.5)).p, b = w.place(Math.min(w.length, s + 2.5)).p; if (dist(a, b) > 1) assert.ok(!inWay(stone, city, a, b), `the way through the gate at ${g.from} is blocked`) }
    }
    if (!g.id) assert.ok(own > 0, `nothing goes through the gate at ${g.from}`); through += own
  }
  assert.ok(through >= 5, `${through}`)
  // The same look finds a wall where there is one.
  const wall = new Line(plans(city)[0].path), s = wall.length / 2; assert.ok(inWay(stone, city, wall.place(s, 3).p, wall.place(s, -3).p))
})
test('the seafront railing stands on land where dated photos show it, and opens for every walk, path and street', { skip: baku.skip }, () => {
  const city = baku.load(), fronts = frontsOf(city); assert.deepEqual(fronts.map((f) => f.quay).sort((a, b) => a.from[0] - b.from[0]), QUAYS); let long = 0
  const ways = [...city.streets.walks.filter((w) => !w.shape).map((w) => new Line(w.pts)), ...city.graph.edges.map((e) => e.line)]
  for (const f of fronts) { assert.match(f.quay.photo, /20\d\d-\d\d-\d\d/); for (const run of railing(city, f)) { const l = new Line(run); long += l.length; for (let s = 0; s <= l.length; s += 0.5) { const p = l.place(s).p; assert.ok(!city.ground.isSea(...p), `in the water at ${p}`); for (const w of ways) if (Math.abs(w.pts[0][0] - p[0]) < 700) assert.ok(w.nearest(p).d > 1, `on a way at ${p}`) } } }
  assert.ok(long > 900, `${long}`); for (const c of skip || saskatoon.skip ? [] : [load(), saskatoon.load()]) assert.equal(frontsOf(c).length, 0)
})
test('the walls stay as long when the map cuts the outline into other pieces', { skip: baku.skip }, () => {
  const city = baku.load(), long = (c: City) => plans(c).reduce((t, p) => t + new Line(p.path).length, 0), marks = city.streets.landmarks!, whole = marks.filter((l) => l.kind === 'wall').reduce((a, b) => (new Line(b.pts).length > new Line(a.pts).length ? b : a)), l = new Line(whole.pts)
  // The longest piece gets a gap of 6 m in its middle, and all pieces get other numbers.
  const part = (s0: number, s1: number) => [l.place(s0).p, ...whole.pts.filter((_, i) => l.at[i] > s0 && l.at[i] < s1), l.place(s1).p], cut = [part(0, l.length / 2 - 3), part(l.length / 2 + 3, l.length)], others = marks.filter((m) => m !== whole)
  const again = { ...city, streets: { ...city.streets, landmarks: [...cut.map((pts) => ({ ...whole, pts })), ...others].map((m, i) => (m.kind === 'wall' ? { ...m, id: `w1.${99 - i}` } : m)) } } as City
  assert.ok(long(city) > 850, `${long(city)}`); assert.ok(Math.abs(long(city) - long(again)) < 9, `${long(city)} and ${long(again)}`)
})
test('green, a buffer and blocks are painted only on bikeways a dated photo shows, and elsewhere no bikeway has marks', { skip: baku.skip || skip || saskatoon.skip }, () => {
  const city = baku.load(), marks = marksOf(city); let green = 0, buffer = 0
  for (const s of SEEN) { assert.match(s.date, /^20\d\d-\d\d-\d\d$/); assert.ok(s.photo.endsWith('.jpg')) }
  for (const [id, list] of marks) for (const m of list) {
    const e = city.graph.edges[id]; assert.ok(marked(city, e)); if (m.what === 'green') green += m.s1 - m.s0; else buffer += m.s1 - m.s0
    // The cars' side is the side of the street it runs along.
    if (m.what === 'buffer') { const p = e.line.place((m.s0 + m.s1) / 2, m.side * 4).p; assert.ok([...city.graph.around(p, 6)].some((o) => o.src.name === 'Azərbaycan prospekti')) }
  }
  assert.ok(green > 35 && green < 60, `${green}`); assert.ok(buffer > 50 && buffer < 80, `${buffer}`); assert.ok(rubber(city)!.geometry.index!.count / 3 < 2000)
  for (const c of [load(), saskatoon.load()]) { assert.equal(marksOf(c).size, 0); assert.equal(rubber(c), null); assert.ok(c.graph.edges.every((e) => !marked(c, e))) }
})
test('the strip the map draws for the north wall is not drawn as a house as well', { skip: baku.skip }, () => {
  const city = baku.load(), { buildings } = baku.everything(), strips = buildings.filter((b) => isWall(city, b.ring)), gone = elsewhere(city, buildings, new Set())
  assert.equal(strips.length, 2); for (const b of strips) assert.ok(gone.has(b.id))
})
test('the sights are built in small pieces, so the page can answer in between', { skip: baku.skip }, () => {
  const city = baku.load(), work = sights(city, true), whole = monuments(city); let pieces = 1, s = work.next(); while (!s.done) { pieces++; s = work.next() }
  assert.ok(pieces > 25, `${pieces}`); assert.deepEqual(s.value.meshes.map((m) => [m.name, m.geometry.index!.count]), whole.meshes.map((m) => [m.name, m.geometry.index!.count])); assert.deepEqual(s.value.skip, whole.skip)
  // The ball round each mesh decides when it is left out of the picture.
  for (const m of s.value.meshes) { const own = m.geometry.boundingSphere!.clone(); m.geometry.computeBoundingSphere(); assert.ok(own.center.distanceTo(m.geometry.boundingSphere!.center) < 0.01); assert.ok(Math.abs(own.radius - m.geometry.boundingSphere!.radius) < 0.01) }
})
const painters = new Map<City, Painter>()
/** The colours of the bands and broken lines painted along a street, and how many bicycles. */
const inks = (city: City, e: City['graph']['edges'][number]) => {
  const p = painters.get(city) ?? new Painter(city), bands: unknown[] = [], dashes: unknown[] = []; let bikes = 0; painters.set(city, p)
  Object.assign(p, { band: (...a: unknown[]) => bands.push(a[6]), dash: (...a: unknown[]) => dashes.push(a[6]), quad() {}, word() {}, arrow() {}, rider: () => bikes++ }); (p as unknown as { lanes(...a: unknown[]): void }).lanes({}, e, true, 8); return { bands, dashes, bikes }
}
const lanesOf = (city: City) => city.graph.edges.filter((e) => e.src.kind === 'street' && !e.inner && e.line.length - e.trimA - e.trimB > 40 && e.section.strips.some((s) => s.kind === 'bike')), isGreen = (c: unknown) => c === COLOUR.bike || c === COLOUR.separated
test('a painted lane on a street in Baku is lines and bicycles, not green, which no photo shows there; other cities keep theirs', { skip: baku.skip || skip || saskatoon.skip || newYork.skip }, () => {
  const own = lanesOf(baku.load()); assert.ok(own.length > 30)
  for (const e of own) { const { bands, bikes } = inks(baku.load(), e); assert.ok(!bands.some(isGreen), `green on ${e.src.name}`); assert.ok(bands.includes(COLOUR.white) && bikes > 0, `nothing shows the lane on ${e.src.name}`) }
  for (const c of [load(), saskatoon.load(), newYork.load()]) for (const e of lanesOf(c)) assert.ok(inks(c, e).bands.some(isGreen), `no green on ${e.src.name}`)
})
test('the line between the two ways of a bikeway is yellow in every city but Baku', { skip: baku.skip || newYork.skip }, () => {
  const two = (city: City) => lanesOf(city).filter((e) => e.section.strips.some((s, i, all) => s.kind === 'bike' && all[i + 1]?.kind === 'bike')), ny = two(newYork.load()), own = two(baku.load())
  assert.ok(ny.length > 5 && own.length > 0); for (const e of ny) assert.ok(inks(newYork.load(), e).dashes.includes(COLOUR.yellow), `${e.src.name}`); for (const e of own) assert.ok(!inks(baku.load(), e).dashes.includes(COLOUR.yellow), `${e.src.name}`)
})
test('no upright posts stand beside a bikeway in Baku, where no source says what divides it from the cars; San Francisco keeps its own', { skip: baku.skip || skip }, () => {
  const count = (c: City) => { let strips = 0, posts = 0; for (const e of c.graph.edges) if (!e.inner) { if (e.section.strips.some((s) => s.guard === 'posts')) strips++; for (const q of postsOf(c, e)) { assert.ok(Number.isFinite(q.p[0])); posts++ } } return { strips, posts } }
  const here = count(baku.load()), there = count(load()); assert.ok(here.strips > 5, `${here.strips}`); assert.equal(here.posts, 0); assert.ok(there.posts > 1000, `${there.posts}`)
})
