// What is drawn in a city below sea level whose shore is mapped, and what its street signs say. BUG-3 and BUG-5. The ground, the shore and the streets are made up; the names are the map's.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three/webgpu'
import type { Vec } from '../src/geo/coords.ts'
import { Land } from '../src/render/land.ts'
import { COLOUR, Painter } from '../src/render/paint.ts'
import { signFor, signText } from '../src/render/things.ts'
import { cityOf } from '../src/world/cities.ts'
import { type City, openCity } from '../src/world/city.ts'
import { PACK_VERSION, type PackCity, packHeights, type PackInfo, type PackStreets } from '../src/world/pack.ts'
import { bakuCase, bakuOsm } from './baku-fixture.ts'
import { saskatoon, skip } from './load.ts'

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
