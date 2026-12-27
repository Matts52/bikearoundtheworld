// What is drawn in a city below sea level whose shore is mapped, and what its street signs say. BUG-3 and BUG-5. The ground, the shore and the streets are made up; the names are the map's.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import type { Vec } from '../src/geo/coords.ts'
import { dist, inside, Line } from '../src/geo/polyline.ts'
import { raise } from '../src/render/buildings.ts'
import { furniture } from '../src/render/furniture.ts'
import { Land } from '../src/render/land.ts'
import { landmarks } from '../src/render/landmarks.ts'
import { monuments, sights } from '../src/render/monuments.ts'
import { isWall, plans, STRETCHES } from '../src/render/walls.ts'
import { COLOUR, Painter } from '../src/render/paint.ts'
import { signFor, signText } from '../src/render/things.ts'
import { cityOf } from '../src/world/cities.ts'
import { roofOf } from '../src/world/fronts.ts'
import { type City, openCity } from '../src/world/city.ts'
import { PACK_VERSION, type PackCity, packHeights, type PackInfo, type PackStreets } from '../src/world/pack.ts'
import { bakuCase, bakuOsm } from './baku-fixture.ts'
import { load, pack, saskatoon, skip } from './load.ts'

const LEVEL = -28, FAR = { x: -3000, y: -3000, stepX: 60, stepY: 60, nx: 101, ny: 101 }, NEAR = { x: -256, y: -256, step: 2, nx: 257, ny: 257 }
/** Water east of a line through x = 41, past the far land, with an island in it near the shore. */
const SHORE: Vec[][] = [[[41, -4000], [4000, -4000], [4000, 4000], [41, 4000]], [[150, -40], [230, -40], [230, 40], [150, 40]]]
/** Land at -20 m, and under the water what a satellite makes of waves: a metre or so round the true level. */
const height = (x: number, y: number) => (x < 41 || (x > 150 && x < 230 && Math.abs(y) < 40) ? -20 : LEVEL + Math.sin(x * 0.7) * Math.cos(y * 0.9))
const heights = (g: { x: number; y: number; nx: number; ny: number }, sx: number, sy: number) => Int16Array.from({ length: g.nx * g.ny }, (_, k) => Math.round(height(g.x + (k % g.nx) * sx, g.y + Math.floor(k / g.nx) * sy) * 100))
const none: PackCity = { bike: {}, speed: {}, signals: [], stops: [], bans: [], crosswalks: [], treeShapes: {}, species: [], dates: { parkTrees: '', bikeways: '', speeds: '', stops: '', signals: '', buildings: '' } }
const made = (sea?: Vec[][]) => openCity({ version: PACK_VERSION, id: 'sf-wiggle', ground: NEAR, far: FAR, tiles: { size: 256, have: [] }, sea: { level: LEVEL, source: 'made up', date: '2026' } } as unknown as PackInfo, { nodes: [], edges: [], tracks: [], areas: [], walks: [], places: [], sea } as PackStreets, none, packHeights(heights(NEAR, 2, 2), NEAR.nx).buffer as ArrayBuffer, heights(FAR, 60, 60).buffer as ArrayBuffer)
const low = made(SHORE), wet = (x: number, y: number) => x > 41 && !(x > 150 && x < 230 && Math.abs(y) < 40)
/** Each corner of a shape: where it is, how high, and its colour. */
const corners = (m: { geometry: THREE.BufferGeometry }) => { const { position: p, color: c } = m.geometry.attributes; return Array.from({ length: p.count }, (_, i) => ({ x: p.getX(i), y: -p.getZ(i), z: p.getY(i), look: c ? `#${new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString()}` : '' })) }

test('BUG-3: in the far land and on ground without a picture, land at -20 m is land and the bay is water at its own level', () => {
  const [far, ...plain] = new Land(low, 1).group.children as THREE.Mesh[], beyond = corners(far).filter((c) => Math.abs(c.x) > 300 || Math.abs(c.y) > 300)
  assert.ok(beyond.some((c) => wet(c.x, c.y)) && beyond.some((c) => !wet(c.x, c.y)))
  for (const c of beyond) { assert.equal(c.look === COLOUR.water, wet(c.x, c.y), `${c.x}, ${c.y}`); assert.ok(Math.abs(c.z - ((wet(c.x, c.y) ? LEVEL : -20) - 1.5)) < 0.01, `${c.x}, ${c.y}: ${c.z}`) }
  for (const c of plain.flatMap(corners)) assert.equal(c.look === COLOUR.water, low.ground.isSea(c.x, c.y), `${c.x}, ${c.y}`)
})
test('BUG-3: the water is flat, and by the shore the ground stays where the wheels are', () => {
  const land = new Land(low, 1) as unknown as { geometry(x: number, y: number, size: number): THREE.BufferGeometry }, inner = (x0: number) => corners({ geometry: land.geometry(x0, 0, 32) }).filter((_, k) => k % 19 > 0 && k % 19 < 18 && k > 18 && k < 18 * 19)
  for (const c of inner(96)) assert.equal(c.z, LEVEL, 'open water')
  for (const c of inner(32)) if (c.x <= 42) assert.ok(Math.abs(c.z - low.ground.height(c.x, c.y)) < 1e-4, `${c.x}, ${c.y}`); else assert.equal(c.z, LEVEL)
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
    const { edges } = JSON.parse(readFileSync(new URL(`../data/packs/${id}/streets.json`, import.meta.url), 'utf8')) as PackStreets, language = cityOf(id).language
    assert.equal(language, undefined); assert.ok(edges.length > 1000); for (const e of edges) assert.equal(signText(e.name, language), before(e.name))
  }
  assert.equal(signText('Divisadero Street'), 'DIVISADERO ST')
})

const baku = pack('baku'), corner = (m: THREE.Mesh) => { const p = m.geometry.attributes.position; return Array.from({ length: p.count }, (_, i): [number, number, number] => [p.getX(i), -p.getZ(i), p.getY(i)]) }
test('the Flame Towers and the Maiden Tower stand from the start, once each, on their outlines and as high as the pack says', { skip: baku.skip }, () => {
  const city = baku.load(), { meshes: all, skip: gone } = monuments(city), meshes = all.filter((m) => !m.name.startsWith('Old City')), marks = city.streets.landmarks!, of = (m: THREE.Mesh) => marks.find((l) => l.name === m.name)!
  assert.deepEqual(meshes.map((m) => m.name).sort(), ['Qız Qalası', 'Tower 1', 'Tower 2', 'Tower 3'])
  assert.deepEqual([...gone].sort(), marks.filter((l) => l.kind === 'tower').map((l) => l.building).sort())
  for (const m of meshes) {
    const l = of(m), all = corner(m), top = Math.max(...all.map((p) => p[2])), foot = Math.min(...l.pts.map((p) => city.ground.height(...p)))
    assert.ok(Math.abs(top - roofOf(city.ground, l.pts, l.h).top) < 0.05, `${m.name}: ${top}`); assert.ok(Math.min(...all.map((p) => p[2])) < foot, `${m.name} floats`)
    for (const v of [...m.geometry.attributes.position.array, ...m.geometry.attributes.normal.array]) assert.ok(Number.isFinite(v))
  }
  // Each point stands over the corner of its own outline that is furthest from the other two towers.
  const flames = meshes.filter((m) => m.name.startsWith('Tower')), mid = (pts: Vec[]): Vec => [pts.reduce((t, p) => t + p[0], 0) / pts.length, pts.reduce((t, p) => t + p[1], 0) / pts.length], hub = mid(flames.map((m) => mid(of(m).pts)))
  for (const m of flames) { const tip = corner(m).reduce((a, b) => (b[2] > a[2] ? b : a)), own = mid(of(m).pts); assert.ok(inside([tip[0], tip[1]], of(m).pts), m.name); assert.ok(Math.hypot(tip[0] - hub[0], tip[1] - hub[1]) > Math.hypot(own[0] - hub[0], own[1] - hub[1]) + 8, m.name) }
  // The allowance: 15,000 triangles for the three, 60,000 for all sights, one mesh each on one material that cars use already.
  const triangles = (l: THREE.Mesh[]) => l.reduce((t, m) => t + m.geometry.index!.count / 3, 0)
  assert.ok(triangles(flames) <= 15_000, `${triangles(flames)}`); assert.ok(triangles(all) <= 60_000, `${triangles(all)}`); assert.ok(all.length <= 12); assert.equal(new Set(all.map((m) => m.material)).size, 1)
  const bytes = all.reduce((t, m) => t + [...Object.values(m.geometry.attributes), m.geometry.index!].reduce((u, a) => u + a.array.byteLength, 0), 0); assert.ok(bytes <= 5e6, `${bytes}`)
})
test('a city without sights in its pack has none drawn', { skip: skip || saskatoon.skip }, () => { for (const c of [load(), saskatoon.load()]) assert.deepEqual(monuments(c), { meshes: [], skip: new Set() }) })
test('Baku has no boards, garages, bays, wooden poles, wires or hydrants, and a shop front only where a shop is on record', { skip: baku.skip }, () => {
  const city = baku.load(), looks = new Proxy({}, { get: (_, k) => ({ name: k }) }) as Parameters<typeof raise>[2]; let shops = 0
  assert.equal(city.settings.walls, 'stone')
  for (const key of city.info.tiles.have) {
    const tile = baku.tile(key), work = raise(city, tile, looks, 1, new Set()); let s = work.next(); while (!s.done) s = work.next()
    const made = s.value.some((m) => (m.material as unknown as { name: string }).name === 'shop'); if (made) { shops++; assert.ok(tile.signs?.length, key) }
    const f = furniture(city, tile, city.graph.edges, () => new THREE.Matrix4()); assert.deepEqual([f.poles.length, f.wires.length, f.hydrants.length], [0, 0, 0])
    if (shops > 3) break
  }
  assert.ok(shops > 0)
})

test('the Old City walls stand only where a photo or a strip on the map shows one, and no street, path or walk runs into them', { skip: baku.skip }, () => {
  const city = baku.load(), all = plans(city)
  assert.equal(all.length, STRETCHES.length); for (const s of STRETCHES) assert.ok(s.plain ? !s.photo : /20\d\d/.test(s.photo ?? ''), JSON.stringify(s.from))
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
test('the strip the map draws for the north wall is not drawn as a house as well', { skip: baku.skip }, () => {
  const city = baku.load(), { buildings } = baku.everything(), strips = buildings.filter((b) => isWall(city, b.ring)), gone = landmarks(city, buildings).skip
  assert.equal(strips.length, 2); for (const b of strips) assert.ok(gone.has(b.id))
})
test('the sights are built in small pieces, so the page can answer in between', { skip: baku.skip }, () => {
  const city = baku.load(), work = sights(city), whole = monuments(city); let pieces = 1, s = work.next(); while (!s.done) { pieces++; s = work.next() }
  assert.ok(pieces > 25, `${pieces}`); assert.deepEqual(s.value.meshes.map((m) => [m.name, m.geometry.index!.count]), whole.meshes.map((m) => [m.name, m.geometry.index!.count])); assert.deepEqual(s.value.skip, whole.skip)
  // The ball round each mesh decides when it is left out of the picture.
  for (const m of s.value.meshes) { const own = m.geometry.boundingSphere!.clone(); m.geometry.computeBoundingSphere(); assert.ok(own.center.distanceTo(m.geometry.boundingSphere!.center) < 0.01); assert.ok(Math.abs(own.radius - m.geometry.boundingSphere!.radius) < 0.01) }
})
