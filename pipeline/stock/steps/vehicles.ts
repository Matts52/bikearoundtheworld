// Vehicles from two packs of made-up cars: taken apart, turned to face forward, brought to the size the simulation uses, and thinned to three levels.
// All pictures become one stack. A layer says how light a spot is, whether the car's own paint goes there, how rough it is and whether it is metal, so one body serves every colour.
import { MeshoptSimplifier as thin } from 'meshoptimizer'
import sharp from 'sharp'
import { PARKED_SIZE } from '../../../src/world/solid.ts'
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'

type V3 = [number, number, number]
/** What a corner belongs to. The same numbers are in src/render/vehicles.ts. */
const KIND = { body: 0, glass: 1, head: 2, tail: 3, amber: 4, clear: 5, plain: 6 } as const
interface Corner { p: V3; n: V3; uv: [number, number]; layer: number; kind: number }
/** Triangles as corners, three by three. */
type Soup = Corner[]

/** SIZE in src/sim/traffic.ts, which the pipeline may not read. tests/models.test.ts holds the two together. */
const MOVING: Record<'car' | 'van' | 'bus', [number, number]> = { car: [4.6, 1.8], van: [5.5, 2], bus: [12, 2.55] }
const LAYER = 1024, TILE = 512
const cars = 'generic-cars', service = 'civil-service-vehicles'
/** How long and wide each may be: never more than any box the simulation gives that kind. */
const small: [number, number] = [Math.min(MOVING.car[0], PARKED_SIZE[0][0]), Math.min(MOVING.car[1], PARKED_SIZE[0][1])], tall: [number, number] = [Math.min(MOVING.car[0], PARKED_SIZE[1][0]), Math.min(MOVING.car[1], PARKED_SIZE[1][1])], van: [number, number] = [Math.min(MOVING.van[0], PARKED_SIZE[2][0]), Math.min(MOVING.van[1], PARKED_SIZE[2][1])]
interface Plan { name: string; from: string; node: string; box: [number, number]; /** Metres long, where a real one is shorter than the box. */ long?: number; /** Metres high, wheels and all. */ high: number; body: number; stuff: number; wheel?: [number, number]; /** Only strong colours take the paint; white stays white. */ stripe?: true; truck?: true }
/** Order matters: it is the order of the layers and of the models in the game. Pictures are counted as they lie in the file. */
const PLANS: Plan[] = [
  { name: 'saloon', from: cars, node: 'Sedan Body', box: small, high: 1.45, body: 27, stuff: 28, wheel: [29, 30] },
  { name: 'hatchback', from: cars, node: 'Hatchback Body', box: small, long: 4.2, high: 1.49, body: 11, stuff: 12, wheel: [13, 14] },
  { name: 'small', from: cars, node: 'Compact Body', box: small, long: 4, high: 1.52, body: 4, stuff: 5, wheel: [2, 3] },
  { name: 'coupe', from: cars, node: 'Coupe Body', box: small, high: 1.36, body: 7, stuff: 8, wheel: [9, 10] },
  { name: 'estate', from: cars, node: 'Wagon Body', box: small, high: 1.48, body: 37, stuff: 38, wheel: [29, 30] },
  { name: 'suv', from: cars, node: 'SUV Body', box: tall, high: 1.74, body: 35, stuff: 36, wheel: [23, 24] },
  { name: 'minivan', from: cars, node: 'minivan body', box: tall, high: 1.78, body: 17, stuff: 18, wheel: [15, 16] },
  { name: 'pickup', from: cars, node: 'Pickup Body', box: tall, high: 1.7, body: 25, stuff: 26, wheel: [23, 24] },
  { name: 'van', from: service, node: 'postvan', box: van, high: 2.08, body: 46, stuff: 47 },
  { name: 'truck', from: service, node: 'towtruck', box: van, long: 7, high: 2.3, body: 41, stuff: 42, truck: true },
  { name: 'bus', from: service, node: 'citybus', box: MOVING.bus, high: 3.02, body: 5, stuff: 6, stripe: true },
  { name: 'taxi', from: service, node: 'taxi', box: small, high: 1.5, body: 36, stuff: 37 },
]
/** Small pictures share layers, four to each: wheels by their picture's number, the lamps of both packs, and the word on a cab. */
const WHEELS: [number, number][] = [...new Map(PLANS.flatMap((p) => (p.wheel ? [[p.wheel[0], p.wheel] as const] : []))).values()], TILES = [...WHEELS.map(([k]) => `wheel${k}`), 'lamps', 'service-lamps', 'taxi']
const place = (name: string, [u, v]: readonly number[]): { layer: number; uv: [number, number] } => { const i = TILES.indexOf(name), edge = 3 / TILE, x = edge + Math.min(1, Math.max(0, u)) * (1 - 2 * edge), y = edge + Math.min(1, Math.max(0, v)) * (1 - 2 * edge); return { layer: PLANS.length + (i >> 2), uv: [(x + (i & 1)) / 2, (y + ((i >> 1) & 1)) / 2] } }

/** Just enough of the glTF format to read these files. */
function open(id: string) {
  const b = raw(id, 'model.glb'), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = b.subarray(28 + n)
  const numbers = (k: number): number[] => { const a = j.accessors[k], v = j.bufferViews[a.bufferView], wide = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[a.type], step = v.byteStride ?? wide * 4, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out: number[] = []; for (let i = 0; i < a.count; i++) for (let q = 0; q < wide; q++) out.push(a.componentType === 5126 ? bin.readFloatLE(at + i * step + q * 4) : bin.readUInt32LE(at + i * step + q * 4)); return out }
  const parts: { path: string[]; material: string; soup: Soup }[] = []
  const times = (a: number[], b: number[]) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((t, k) => t + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0))
  const own = (d: { matrix?: number[]; translation?: V3; rotation?: number[]; scale?: V3 }) => {
    if (d.matrix) return d.matrix
    const [x, y, z, w] = d.rotation ?? [0, 0, 0, 1], [a, b, c] = d.scale ?? [1, 1, 1], t = d.translation ?? [0, 0, 0]
    return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1]
  }
  const walk = (k: number, up: number[], path: string[]) => {
    const d = j.nodes[k], m = times(up, own(d)), here = [...path, d.name ?? '']
    for (const q of d.mesh === undefined ? [] : j.meshes[d.mesh].primitives) {
      const p = numbers(q.attributes.POSITION), nn = numbers(q.attributes.NORMAL), uv = numbers(q.attributes.TEXCOORD_0)
      parts.push({ path: here, material: j.materials[q.material].name, soup: numbers(q.indices).map((i): Corner => {
        const [x, y, z] = p.slice(i * 3, i * 3 + 3), [a, b, c] = nn.slice(i * 3, i * 3 + 3), n: V3 = [m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c], l = Math.hypot(...n) || 1
        return { p: [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]], n: [n[0] / l, n[1] / l, n[2] / l], uv: [uv[i * 2], uv[i * 2 + 1]], layer: 0, kind: 0 }
      }) })
    }
    for (const c of d.children ?? []) walk(c, m, here)
  }
  for (const r of j.scenes[0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], [])
  const picture = (k: number) => { const v = j.bufferViews[j.images[k].bufferView]; return sharp(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)) }
  return { parts, picture }
}
type File = ReturnType<typeof open>
const bounds = (s: Soup) => { const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity]; for (const { p } of s) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]) } return { lo, hi, mid: lo.map((v, i) => (v + hi[i]) / 2) as V3, size: lo.map((v, i) => hi[i] - v) as V3 } }
const moved = (s: Soup, p: (v: V3) => V3, n: (v: V3) => V3 = (v) => v) => s.map((c) => ({ ...c, p: p(c.p), n: n(c.n) }))
const each = <T>(s: Soup, f: (a: Corner, b: Corner, c: Corner) => T) => Array.from({ length: s.length / 3 }, (_, i) => f(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]))
const middle = (a: Corner, b: Corner, c: Corner): V3 => [0, 1, 2].map((i) => (a.p[i] + b.p[i] + c.p[i]) / 3) as V3

/** Turns a colour picture and a "how rough, how metallic" picture into a layer: light, paint, rough, metal. */
async function layer(file: File, colour: number, stuff: number, size: number, stripe = false): Promise<Buffer> {
  const read = (k: number) => file.picture(k).removeAlpha().toColourspace('srgb').resize(size, size, { fit: 'fill' }).raw().toBuffer(), [c, s] = await Promise.all([read(colour), read(stuff)]), out = Buffer.alloc(size * size * 4)
  // Each strong colour is measured on its own, so a yellow stripe on a blue van comes out as light as the blue beside it, and is gone.
  const hue = (i: number) => { const [r, g, b] = [c[i], c[i + 1], c[i + 2]], hi = Math.max(r, g, b), lo = Math.min(r, g, b); return hi - lo < Math.max(14, hi * 0.22) ? 6 : hi === r ? (g > b ? (g - lo > (hi - lo) * 0.35 ? 1 : 0) : 0) : hi === g ? 2 : 3 }
  const isPaint = (i: number) => s[i + 1] >= 12 && s[i + 1] <= 34 && s[i + 2] < 12, lists: number[][] = Array.from({ length: 7 }, () => [])
  for (let i = 0; i < c.length; i += 3 * 5) if (isPaint(i)) lists[hue(i)].push(Math.max(c[i], c[i + 1], c[i + 2]))
  const full = lists.map((l) => l.sort((a, b) => a - b)[Math.floor(l.length * 0.8)] || 255)
  for (let i = 0, o = 0; i < c.length; i += 3, o += 4) {
    const v = Math.max(c[i], c[i + 1], c[i + 2]), h = hue(i), paint = isPaint(i) && !(stripe && h === 6), white = stripe && isPaint(i)
    out[o] = Math.min(255, paint ? (v / full[h]) * 215 : white ? (v / full[6]) * 226 : v)
    out[o + 1] = paint ? 255 : 0
    out[o + 2] = s[i + 2] > 30 && s[i + 2] < 70 && s[i + 1] < 5 ? 205 : Math.max(isPaint(i) ? 20 : 45, s[i + 1])
    out[o + 3] = s[i + 2] > 150 && v > 25 ? 255 : 0
  }
  return out
}

/** Turns the car so that x runs forward, y up and z to the right, on the ground, in metres. */
function straighten(parts: Soup[], plan: Plan): Soup[] {
  const all = parts.flat(), pts = all.map((c) => c.p); let best = { area: Infinity, a: 0 }
  for (let a = 0; a < Math.PI / 2; a += Math.PI / 720) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; const cs = Math.cos(a), sn = Math.sin(a); for (const p of pts) { const x = p[0] * cs + p[2] * sn, z = -p[0] * sn + p[2] * cs; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) } const area = (x1 - x0) * (z1 - z0); if (area < best.area) best = { area, a: x1 - x0 > z1 - z0 ? a : a + Math.PI / 2 } }
  const turn = (a: number) => (v: V3): V3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)]
  let out = parts.map((s) => moved(s, turn(best.a), turn(best.a)))
  const b = bounds(out.flat()), red = bounds(out.flat().filter((c) => c.kind === KIND.tail)).mid[0]
  if (red > b.mid[0]) out = out.map((s) => moved(s, turn(Math.PI), turn(Math.PI)))
  // Mirrors stand out from the body. The body's width is taken below them.
  const f = bounds(out.flat()), low = bounds(out.flat().filter((c) => c.p[1] < f.lo[1] + f.size[1] * 0.42)), kx = (plan.long ?? plan.box[0] - 0.04) / f.size[0], kz = (plan.box[1] - 0.02) / low.size[2], ky = plan.high / f.size[1], half = plan.box[1] / 2
  const n = (v: V3): V3 => { const w: V3 = [v[0] / kx, v[1] / ky, v[2] / kz], l = Math.hypot(...w) || 1; return [w[0] / l, w[1] / l, w[2] / l] }
  return out.map((s) => moved(s, ([x, y, z]) => { const w = (z - low.mid[2]) * kz, over = Math.max(0, Math.abs(w) - half); return [(x - f.mid[0]) * kx, (y - f.lo[1]) * ky, Math.sign(w) * (Math.abs(w) - over + Math.min(0.085, over * 0.7))] }, n))
}

/** Pieces that hang together. */
function pieces(s: Soup): Soup[] {
  const ids = new Map<string, number>(), up: number[] = [], root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])))
  const of = s.map(({ p }) => { const k = p.map((v) => Math.round(v * 2000)).join(); let i = ids.get(k); if (i === undefined) { ids.set(k, (i = up.length)); up.push(i) } return i })
  for (let i = 0; i < s.length; i += 3) { up[root(of[i])] = root(of[i + 1]); up[root(of[i + 2])] = root(of[i + 1]) }
  const out = new Map<number, Soup>(); s.forEach((c, i) => { const k = root(of[i]), l = out.get(k); if (l) l.push(c); else out.set(k, [c]) }); return [...out.values()]
}
/** Finds the round things that stand on the ground, with all that sits inside them. */
function findWheels(s: Soup): { body: Soup; wheels: Soup[] } {
  const all = pieces(s).map((soup) => ({ soup, b: bounds(soup) })), tyres = all.filter(({ b }) => b.lo[1] < 0.12 && b.size[1] > 0.45 && b.size[1] < 1.2 && Math.abs(b.size[0] / b.size[1] - 1) < 0.12 && b.size[2] < 0.75)
  const wheels = new Map<string, { b: ReturnType<typeof bounds>; soup: Soup }>()
  for (const t of tyres) { const k = `${Math.sign(t.b.mid[2])},${Math.round(t.b.mid[0] / 0.8)}`, w = wheels.get(k); if (!w || w.b.size[1] < t.b.size[1]) wheels.set(k, { b: t.b, soup: [] }) }
  const body: Soup = []
  for (const { soup, b } of all) { const w = [...wheels.values()].find((w) => Math.hypot(b.mid[0] - w.b.mid[0], b.mid[1] - w.b.mid[1]) < 0.12 && Math.sign(b.mid[2]) === Math.sign(w.b.mid[2]) && Math.abs(b.mid[2]) > 0.4 && Math.max(b.size[0], b.size[1]) < Math.max(w.b.size[0], w.b.size[1]) * 1.03 && b.size[2] < 0.8); (w ? w.soup : body).push(...soup) }
  return { body, wheels: [...wheels.values()].map((w) => w.soup) }
}
/** A box with its own flat colour: `uv` holds how light it is and how much of it is painted. */
function block(lo: V3, hi: V3, kind: number, light: number, paint = 0): Soup {
  const out: Soup = []
  for (let axis = 0; axis < 3; axis++) for (const w of [1, -1]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3], n: V3 = [0, 0, 0]; n[axis] = w
    const at = (a: number, b: number): Corner => { const p: V3 = [0, 0, 0]; p[axis] = w > 0 ? hi[axis] : lo[axis]; p[u] = a ? hi[u] : lo[u]; p[v] = b ? hi[v] : lo[v]; return { p, n, uv: [light, paint], layer: 0, kind } }
    const q = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]; out.push(...(w > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => ({ ...q[i] })))
  }
  return out
}
/** Leaves out what nobody outside the car can see. `dark` counts glass as a wall, as it is from a distance. */
function seenFromOutside(s: Soup, dark: boolean): Soup {
  const wall: number[] = [], keep: Soup = []
  each(s, (a, b, c) => { if (dark || a.kind !== KIND.glass) wall.push(...a.p, b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2], c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]) })
  const ways: V3[] = []; for (let i = 0; i < 40; i++) { const y = -0.12 + 1.1 * ((i + 0.5) / 40), r = Math.sqrt(1 - Math.min(1, y * y)), t = i * 2.39996; ways.push([r * Math.cos(t), y, r * Math.sin(t)]) }
  const shut = (o: V3, d: V3) => { for (let i = 0; i < wall.length; i += 9) {
    const ex = wall[i + 3], ey = wall[i + 4], ez = wall[i + 5], fx = wall[i + 6], fy = wall[i + 7], fz = wall[i + 8], px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx, det = ex * px + ey * py + ez * pz
    if (Math.abs(det) < 1e-12) continue
    const tx = o[0] - wall[i], ty = o[1] - wall[i + 1], tz = o[2] - wall[i + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue
    const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue
    if ((fx * qx + fy * qy + fz * qz) / det > 1e-4) return true
  } return false }
  each(s, (a, b, c) => {
    const m = middle(a, b, c), e = [0, 1, 2].map((i) => b.p[i] - a.p[i]), f = [0, 1, 2].map((i) => c.p[i] - a.p[i]), n: V3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (l < 1e-9) return
    const spots = [m, ...[a, b, c].map((q) => q.p.map((v, i) => v * 0.8 + m[i] * 0.2) as V3)].map((p) => p.map((v, i) => v + (n[i] / l) * 0.003) as V3)
    if (ways.some((d) => (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / l > 0.02 && spots.some((p) => !shut(p, d)))) keep.push(a, b, c)
  })
  return keep
}
interface Mesh { p: Float32Array; n: Float32Array; uv: Float32Array; what: Uint8Array; ids: Uint32Array }
function weld(s: Soup): Mesh {
  const seen = new Map<string, number>(), list: Corner[] = [], ids = new Uint32Array(s.length)
  s.forEach((c, i) => { const k = [...c.p.map((v) => Math.round(v * 5000)), ...c.n.map((v) => Math.round(v * 60)), ...c.uv.map((v) => Math.round(v * 8000)), c.layer, c.kind].join(); let at = seen.get(k); if (at === undefined) { seen.set(k, (at = list.length)); list.push(c) } ids[i] = at })
  return { p: Float32Array.from(list.flatMap((c) => c.p)), n: Float32Array.from(list.flatMap((c) => c.n)), uv: Float32Array.from(list.flatMap((c) => c.uv)), what: Uint8Array.from(list.flatMap((c) => [c.layer, c.kind])), ids }
}
/** Fewer triangles, about `most`, moving the skin as little as that allows. */
function fewer(m: Mesh, most: number): Mesh {
  const n = m.p.length / 3, more = new Float32Array(n * 6); for (let i = 0; i < n; i++) more.set([m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2], m.uv[i * 2], m.uv[i * 2 + 1], m.what[i * 2 + 1] + m.what[i * 2] * 8], i * 6)
  let ids = m.ids
  for (const [flags, off] of [[[], 0.02], [['Permissive'], 0.05], [['Permissive', 'Prune'], 0.3]] as const) if (ids.length > most * 3 * 1.05) ids = thin.simplifyWithAttributes(ids, m.p, 3, more, 6, [0.4, 0.4, 0.4, 0.5, 0.5, 4], null, most * 3, off, [...flags] as never)[0]
  return tidy({ ...m, ids })
}
/** The same, with lamps thinned apart from the rest: they are small, but say what a car is about to do. */
function fewerKeepLamps(s: Soup, most: number, lamps: number): Mesh {
  const is = (c: Corner) => c.kind >= KIND.head && c.kind <= KIND.clear, pick = (yes: boolean) => each(s, (a, b, c) => (is(a) === yes ? [a, b, c] : [])).flat()
  // Each cluster by itself, so none is thinned away whole.
  const groups = [1, -1].flatMap((x) => [1, -1].flatMap((z) => [KIND.head, KIND.tail, KIND.amber, KIND.clear].map((k) => each(pick(true), (a, b, c) => { const m = middle(a, b, c); return a.kind === k && m[0] * x > 0 && m[2] * z > 0 ? [a, b, c] : [] }).flat()))).filter((g) => g.length)
  const small = groups.map((g) => fewer(weld(g), Math.max(4, Math.round(lamps / groups.length)))), body = fewer(weld(pick(false)), most - small.reduce((t, m) => t + m.ids.length / 3, 0))
  const all = [body, ...small], sum = (f: (m: Mesh) => ArrayLike<number>) => all.flatMap((m) => Array.from(f(m))); let from = 0
  const ids = all.flatMap((m) => { const l = Array.from(m.ids, (i) => i + from); from += m.p.length / 3; return l })
  return { p: Float32Array.from(sum((m) => m.p)), n: Float32Array.from(sum((m) => m.n)), uv: Float32Array.from(sum((m) => m.uv)), what: Uint8Array.from(sum((m) => m.what)), ids: Uint32Array.from(ids) }
}
function tidy(m: Mesh): Mesh {
  const at = new Map<number, number>(), ids = m.ids.map((i) => { let k = at.get(i); if (k === undefined) at.set(i, (k = at.size)); return k }), old = [...at.keys()], pick = (a: Float32Array, w: number) => Float32Array.from(old.flatMap((i) => [...a.subarray(i * w, i * w + w)]))
  return { p: pick(m.p, 3), n: pick(m.n, 3), uv: pick(m.uv, 2), what: Uint8Array.from(old.flatMap((i) => [m.what[i * 2], m.what[i * 2 + 1]])), ids }
}

export async function build(_rows: Row[]) {
  await thin.ready
  const files: Record<string, File> = { [cars]: open(cars), [service]: open(service) }, layers = PLANS.length + Math.ceil(TILES.length / 4), stack = Buffer.alloc(LAYER * LAYER * 4 * layers)
  // The pictures.
  const lamps = await files[cars].picture(6).removeAlpha().raw().toBuffer({ resolveWithObject: true }), others = await files[service].picture(4).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  await Promise.all(PLANS.map(async (p, k) => { (await layer(files[p.from], p.body, p.stuff, LAYER, p.stripe)).copy(stack, k * LAYER * LAYER * 4) }))
  const tile = (name: string, data: Buffer) => { const i = TILES.indexOf(name), base = (PLANS.length + (i >> 2)) * LAYER * LAYER * 4, x = (i & 1) * TILE, y = ((i >> 1) & 1) * TILE; for (let r = 0; r < TILE; r++) data.copy(stack, base + ((y + r) * LAYER + x) * 4, r * TILE * 4, (r + 1) * TILE * 4) }
  for (const [c, s] of WHEELS) tile(`wheel${c}`, await layer(files[cars], c, s, TILE))
  for (const [name, f, k] of [['lamps', cars, 6], ['service-lamps', service, 4]] as const) { const g = await files[f].picture(k).removeAlpha().resize(TILE, TILE).raw().toBuffer(), d = Buffer.alloc(TILE * TILE * 4); for (let i = 0; i < TILE * TILE; i++) d.set([Math.max(g[i * 3], g[i * 3 + 1], g[i * 3 + 2]), 0, 25, 0], i * 4); tile(name, d) }
  { const g = await files[service].picture(40).ensureAlpha().resize(TILE, TILE, { fit: 'fill' }).raw().toBuffer(), d = Buffer.alloc(TILE * TILE * 4); for (let i = 0; i < TILE * TILE; i++) { const a = g[i * 4 + 3] / 255; d.set([Math.max(g[i * 4], g[i * 4 + 1], g[i * 4 + 2]) * a + 215 * (1 - a), 255 * (1 - a), 25, 0], i * 4) } tile('taxi', d) }

  // The shapes.
  const lampOf = (pic: typeof lamps, a: Corner, b: Corner, c: Corner) => {
    let r = 0, g = 0, bl = 0; for (const [i, j, k] of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4]]) { const t = i + j + k, x = Math.floor(((a.uv[0] * i + b.uv[0] * j + c.uv[0] * k) / t) * pic.info.width), y = Math.floor(((a.uv[1] * i + b.uv[1] * j + c.uv[1] * k) / t) * pic.info.height), o = (Math.min(pic.info.height - 1, Math.max(0, y)) * pic.info.width + Math.min(pic.info.width - 1, Math.max(0, x))) * 3; r += pic.data[o]; g += pic.data[o + 1]; bl += pic.data[o + 2] }
    return r > 1.25 * g && r > 1.6 * bl ? (g > r * 0.28 ? KIND.amber : KIND.tail) : KIND.head
  }
  const blocks: Buffer[] = [], about: unknown[] = []; let at = 0
  const put = (m: Mesh) => { const n = m.p.length / 3, out = { at, corners: n, ids: m.ids.length }, b = Buffer.alloc(n * 16 + ((m.ids.length * 2 + 3) & ~3)); if (n > 65535) throw new Error('too many corners'); for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) { b.writeInt16LE(Math.round((m.p[i * 3 + q] / 8) * 32767), i * 6 + q * 2); b.writeInt8(Math.round(m.n[i * 3 + q] * 127), n * 10 + i * 4 + q) } for (let q = 0; q < 2; q++) { b.writeUInt16LE(Math.round(Math.min(1, Math.max(0, m.uv[i * 2 + q])) * 65535), n * 6 + i * 4 + q * 2); b[n * 14 + i * 2 + q] = m.what[i * 2 + q] } } m.ids.forEach((v, i) => b.writeUInt16LE(v, n * 16 + i * 2)); blocks.push(b); at += b.length; return out }
  for (const [k, plan] of PLANS.entries()) {
    const file = files[plan.from], mine = file.parts.filter((p) => p.path.includes(plan.node)), soups: Soup[] = [], mid = bounds(mine.flatMap((p) => p.soup)).mid
    for (const { material, soup } of mine) {
      if (/decal/i.test(material) && plan.name !== 'taxi') continue // no words, numbers or signs
      if (/decal/i.test(material)) soups.push(soup.map((c) => ({ ...c, ...place('taxi', c.uv), kind: KIND.body })))
      else if (/glass/i.test(material)) soups.push(soup.map((c) => ({ ...c, layer: k, kind: KIND.glass })))
      else if (/optics/i.test(material)) { const name = plan.from === cars ? 'lamps' : 'service-lamps', pic = plan.from === cars ? lamps : others; soups.push(each(soup, (a, b, c) => { const kind = lampOf(pic, a, b, c); return [a, b, c].map((q): Corner => ({ ...q, ...place(name, q.uv), kind })) }).flat()) } else soups.push(soup.map((c) => ({ ...c, layer: k, kind: KIND.body })))
    }
    let wheels: Soup[] = []
    if (plan.wheel) for (const w of file.parts.filter((p) => p.path.some((n) => n.startsWith('Wheel_')))) { const m = bounds(w.soup).mid; if (Math.hypot(m[0] - mid[0], m[2] - mid[2]) < 2.4) { if (/^Wheel|^Wheek/.test(w.material)) wheels.push(w.soup.map((c) => ({ ...c, ...place(`wheel${plan.wheel![0]}`, c.uv), kind: KIND.body }))) } }
    const count = soups.length, all = straighten([...soups, ...wheels], plan); let body = all.slice(0, count).flat(); wheels = all.slice(count)
    if (!plan.wheel) ({ body, wheels } = findWheels(body))
    for (const c of body) if (c.kind === KIND.tail && c.p[0] > 0) c.kind = KIND.amber
    // White lamps at the back are for reversing: nothing lights them.
    for (const c of body) if (c.kind === KIND.head && c.p[0] < 0) c.kind = KIND.clear
    let spots = wheels.map((w) => bounds(w)); const front = spots.filter((b) => b.mid[0] > 0), back = spots.filter((b) => b.mid[0] < 0)
    if (front.length < 2 || back.length < 2) throw new Error(`${plan.name}: ${front.length} front wheels and ${back.length} back ones`)
    const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length; let axles: [number, number] = [mean(back.map((b) => b.mid[0])), mean(front.map((b) => b.mid[0]))]
    // Clear covers over headlamps would be dark windows from further off, with no lamp to be seen.
    body = each(body, (a, b, c) => { const m = middle(a, b, c); return a.kind === KIND.glass && m[0] > axles[1] - 0.1 && m[1] < 1 && plan.name !== 'bus' && !plan.truck ? [] : [a, b, c] }).flat()
    if (plan.truck) ({ body, axles } = boxed(body, axles, plan))
    const pick = front.findIndex((b) => b.mid[2] > 0), one = spots.indexOf(front[pick]), r = spots[one].size[1] / 2, half = spots[one].size[2] / 2
    // Turned to true round, whatever the car was stretched by, and with its face out to the right.
    const kx = (2 * r) / spots[one].size[0], thick = Math.min(1, 0.27 / (2 * half)), wheel = moved(wheels[one], ([x, y, z]) => [(x - spots[one].mid[0]) * kx, y - spots[one].mid[1], (z - spots[one].mid[2]) * thick]), track = Math.min(plan.box[1] / 2 - half * thick - 0.025, mean(spots.map((b) => Math.max(Math.abs(b.lo[2]), Math.abs(b.hi[2])))) - half * thick)
    const four = axles.flatMap((x) => [1, -1].map((w) => moved(wheel, (p): V3 => [p[0] * w + x, p[1] + r, p[2] * w + w * track], (n): V3 => [n[0] * w, n[1], n[2] * w]))).flat()
    const near = weld(seenFromOutside(body, false)), dark = seenFromOutside([...body, ...four], true), side = weld(wheel), mids = fewerKeepLamps(dark, plan.name === 'bus' ? 2600 : 1900, 240), far = fewerKeepLamps(dark, plan.name === 'bus' ? 520 : 400, 64)
    const b = bounds(body), row = { name: plan.name, size: b.size.map((v) => +v.toFixed(3)), axles: axles.map((v) => +v.toFixed(3)), track: +track.toFixed(3), r: +r.toFixed(3), near: put(near), wheel: put(side), mid: put(mids), far: put(far) }
    about.push(row); console.log(`  ${plan.name.padEnd(9)} ${row.size.map((v) => v.toFixed(2)).join(' x ')} m, triangles ${[near, side, mids, far].map((m) => m.ids.length / 3).join(' ')}, wheels ${r.toFixed(2)} at ${row.axles.join(' ')}`)
  }
  const words = Buffer.from(JSON.stringify({ layers, size: LAYER, models: about })), pad = Buffer.alloc((4 - ((4 + words.length) % 4)) % 4, 32), long = Buffer.alloc(4); long.writeUInt32LE(words.length + pad.length)
  let bytes = write('vehicles/models.bin', Buffer.concat([long, words, pad, ...blocks]))
  const whole = { raw: { width: LAYER, height: LAYER * layers, channels: 4 as const } }, few = 8
  for (let from = 0, part = 0; from < layers; from += few, part++) {
    const cut = { left: 0, top: from * LAYER, width: LAYER, height: Math.min(few, layers - from) * LAYER }, box = { width: LAYER, height: cut.height }, dots = sharp(stack, whole).extract(cut)
    bytes += write(`vehicles/skin-${part}.avif`, await sharp(await dots.clone().removeAlpha().raw().toBuffer(), { raw: { ...box, channels: 3 } }).avif({ quality: 68, chromaSubsampling: '4:4:4', effort: 2 }).toBuffer())
    bytes += write(`vehicles/skin-${part}-metal.avif`, await sharp(await dots.clone().extractChannel(3).raw().toBuffer(), { raw: { ...box, channels: 1 } }).avif({ quality: 55, effort: 2 }).toBuffer())
  }
  return bytes
}
/** The cab of the flat-bed lorry with a plain box behind it: the box is ours, and as short as the simulation's vans. */
function boxed(body: Soup, axles: [number, number], plan: Plan): { body: Soup; axles: [number, number] } {
  const half = plan.box[1] / 2, tail = 0.02 - plan.box[0] / 2, shift = -tail - bounds(body).hi[0]
  body = moved(body, ([x, y, z]) => [x + shift, y, z]); axles = [axles[0], axles[1] + shift]
  const cut = axles[1] - 0.62
  const cab = each(body, (p, q, r) => { const [x, y] = middle(p, q, r); return x > cut && !(p.kind === KIND.amber && y > 1.6) ? [p, q, r] : [] }).flat()
  const top = 2.85, floor = 0.92, lamp = (z: number, kind: number): Soup => block([tail - 0.012, 0.6, z - 0.11], [tail + 0.02, 0.74, z + 0.11], kind, 0.8)
  const add = [
    ...block([tail + 0.02, floor, -half + 0.02], [cut - 0.06, top, half - 0.02], KIND.plain, 0.9), ...block([tail, 0.5, -half + 0.06], [cut + 0.5, 0.62, half - 0.06], KIND.plain, 0.08), ...block([tail + 0.1, 0.62, -0.42], [cut + 0.5, floor, 0.42], KIND.plain, 0.07),
    ...[1, -1].flatMap((w) => [...block([tail + 0.012, floor - 0.02, w * half - 0.04], [cut - 0.05, floor + 0.05, w * half - 0.01].map((v, i) => (i === 2 ? w * half + (w > 0 ? -0.01 : 0.03) : v)) as V3, KIND.plain, 0.35), ...lamp(w * (half - 0.24), KIND.tail), ...lamp(w * (half - 0.5), KIND.amber)]),
    ...Array.from({ length: 9 }, (_, i) => block([tail + 0.008, floor + 0.1 + i * 0.2, -half + 0.1], [tail + 0.02, floor + 0.112 + i * 0.2, half - 0.1], KIND.plain, 0.3)).flat(), // a roller door
  ]
  return { body: [...cab, ...add], axles: [tail + 1.25, axles[1]] }
}
