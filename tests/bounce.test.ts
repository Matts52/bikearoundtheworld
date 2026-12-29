// Light that walls throw back into the shade (src/render/bounce-work.ts): where it falls, in what colour, and what stops it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Corner, gather, NET, WALL } from '../src/render/bounce-work.ts'

const HALF = ((NET.nx - 1) * NET.flat) / 2, at: Corner = [-HALF - 1.5, -HALF - 1.5, -22], low = { x: -400, y: -400, step: 100, n: 9, z: new Float32Array(81) }
/** A block as the painter lists it: anticlockwise, the outside on the right of every wall. */
const block = (x0: number, y0: number, x1: number, y1: number, top: number, c: [number, number, number]) => { const r = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return r.flatMap((a, i) => { const b = r[(i + 1) % 4]; return [a[0], a[1], b[0], b[1], 0, top, ...c] }) }
/** The sun low in the south: it lights walls that face south. */
const sun: [number, number, number] = [0, -0.8, 0.6]
const back = (h: number) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : 0 }
const read = (net: ReturnType<typeof gather>, x: number, y: number, z: number) => { const i = Math.round((x - at[0]) / NET.flat), h = Math.round((z - at[2]) / NET.high), j = NET.nz - 1 - Math.round((y - at[1]) / NET.flat), k = ((j * NET.ny + h) * NET.nx + i) * 4; return { light: [...net.light.subarray(k, k + 4)].map(back), way: [...net.way.subarray(k, k + 4)].map(back) } }
const RED: [number, number, number] = [0.6, 0.1, 0.1], GREY: [number, number, number] = [0.3, 0.3, 0.3]

test('a lit red wall reddens the shade in front of it, from where it stands', () => {
  const net = gather([Float32Array.from(block(-20, 10, 20, 25, 14, RED))], at, sun, low), { light, way } = read(net, 0, 4, 6)
  assert.ok(light[0] > 0.15 && light[0] < 0.6, `red ${light[0]}`); assert.ok(light[0] > light[2] * 5, 'in the colour of the wall')
  assert.ok(way[2] < -0.5, 'it comes from the north, which is less than 0 in the picture'); assert.equal(light[3], 1)
})
test('nothing comes from a wall in the shade, from behind it, or without a sun', () => {
  const walls = [Float32Array.from(block(-20, 10, 20, 25, 14, RED))]
  assert.equal(read(gather(walls, at, sun, low), 0, 31, 6).light[0], 0, 'behind the house')
  assert.equal(read(gather(walls, at, [0, 0.8, 0.6], low), 0, 4, 6).light[0], 0, 'the sun is on its other side')
  assert.equal(read(gather(walls, at, [0, -0.8, -0.1], low), 0, 4, 6).light[0], 0, 'the sun is down')
  const tall = [...walls, Float32Array.from(block(-60, -30, 60, -10, 60, GREY))]
  assert.equal(read(gather(tall, at, sun, low), 0, 4, 6).light[0], 0, 'a tower stands before the sun')
})
test('a house between stops it, and points inside houses are marked', () => {
  const far = Float32Array.from(block(-20, 10, 20, 25, 14, RED)), open = read(gather([far], at, sun, low), 0, -8, 2).light[0], net = gather([far, Float32Array.from(block(-40, -4, 40, 2, 5, [0, 0, 0]))], at, sun, low)
  assert.ok(open > 0.02); assert.ok(read(net, 0, -8, 2).light[0] < open / 2); assert.equal(read(net, 0, -1, 2).light[3], 0)
})
test('the same place always gets the same light, whatever else is open', () => {
  const near = Float32Array.from(block(-20, 10, 20, 25, 14, RED)), a = gather([near], at, sun, low), b = gather([Float32Array.from(block(900, 900, 950, 950, 30, GREY)), near], at, sun, low)
  assert.deepEqual(a, b); assert.equal(near.length % WALL, 0)
})
