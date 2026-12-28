// Things that stand on the sidewalk, made by others: thinned to a near and a far shape each, their lettering and marks taken off, their pictures joined into one stack.
// @ts-expect-error three.js ships it without types
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import sharp from 'sharp'
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'

const SIZE = 512
type RGB = [number, number, number]
/** Copies a clean patch over a spot, in all pictures of a model: to x, y, width, height, from x, y, as parts of the picture. */
type Patch = [number, number, number, number, number, number]
interface Cell { row: string; /** Number of the material in its file. */ of: number; patches?: Patch[]; colour?: (c: RGB) => RGB; metal?: number; /** Dark background is empty: leaves. */ cut?: boolean }

const light = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
const HYDRANT: Patch[] = [[0.01, 0.06, 0.2, 0.1, 0.01, 0.2], [0.59, 0.54, 0.08, 0.04, 0.02, 0.2]]
/** A hydrant painted anew: its green body in one colour, its black caps in another. Rust and bare metal stay. */
const hydrant = (body: RGB, caps: RGB) => (c: RGB): RGB => {
  const l = light(c), green = Math.min(c[1] - c[0], c[2] - c[0])
  if (green > 8) { const k = 0.72 + l / 220; return [body[0] * k, body[1] * k, body[2] * k] }
  if (l < 62 && Math.max(...c) - Math.min(...c) < 16) { const k = 0.78 + l / 200; return [caps[0] * k, caps[1] * k, caps[2] * k] }
  return c
}
export const CELLS: Record<string, Cell> = {
  hydrantBlack: { row: 'sketchfab_hydrant', of: 0, patches: HYDRANT, colour: hydrant([30, 31, 33], [150, 152, 152]) },
  hydrantWhite: { row: 'sketchfab_hydrant', of: 0, patches: HYDRANT, colour: hydrant([205, 202, 192], [196, 193, 184]) },
  hydrantYellow: { row: 'sketchfab_hydrant', of: 0, patches: HYDRANT, colour: hydrant([206, 148, 26], [196, 140, 26]) },
  basket: { row: 'sketchfab_basket', of: 0, patches: [[0.3, 0.83, 0.16, 0.14, 0.55, 0.42]], cut: false },
  mailbox: { row: 'sketchfab_mailbox', of: 0, patches: [[0.05, 0.05, 0.14, 0.18, 0.52, 0.28], [0.05, 0.22, 0.14, 0.18, 0.52, 0.28], [0.33, 0.61, 0.21, 0.12, 0.1, 0.52], [0.33, 0.73, 0.21, 0.12, 0.1, 0.52], [0.12, 0.68, 0.18, 0.1, 0.1, 0.52], [0.3, 0.16, 0.15, 0.13, 0.52, 0.28], [0.3, 0.28, 0.15, 0.12, 0.52, 0.28]] },
  bag: { row: 'trashbag', of: 0 }, planter: { row: 'planter_box_02', of: 0 }, pot: { row: 'potted_plant_01', of: 0 }, leaves: { row: 'potted_plant_01', of: 1, cut: true },
  carton: { row: 'cardboard_box_01', of: 0, patches: [[0.38, 0.25, 0.12, 0.1, 0.42, 0.42]] }, crate: { row: 'plastic_crate_02', of: 0, colour: (c) => { const l = Math.min(255, light(c) * 1.5); return [l, l, l] } },
  boardFrame: { row: 'standing_chalkboard_01', of: 0 }, board: { row: 'standing_chalkboard_01', of: 1 }, chair: { row: 'outdoor_table_chair_set_01', of: 0 }, table: { row: 'outdoor_table_chair_set_01', of: 1 },
  cabinet: { row: 'utility_box_01', of: 0, patches: [[0.26, 0.54, 0.07, 0.08, 0.55, 0.66], [0.68, 0.54, 0.08, 0.08, 0.55, 0.66], [0.36, 0.87, 0.1, 0.1, 0.55, 0.66], [0.25, 0.95, 0.12, 0.05, 0.55, 0.66]], colour: (c) => { const l = light(c) * 1.12; return c[2] > c[0] + 8 ? [l * 0.98, l, l * 0.96] : c } },
  can: { row: 'metal_trash_can', of: 0, metal: 0.7 },
}
interface Prop { row: string; /** Which cell each material of the file reads. */ cells: string[]; /** Triangles near by and far off. */ near: number; far: number; /** Its height in metres, where the file has no true size. */ high?: number; /** Turn about the upright axis, so that its front looks along x. */ turn?: number; nodes?: RegExp; /** Share of the loose pieces kept, and how much larger the rest grow. */ loose?: [node: RegExp, keep: number, grow: number] }
export const PROPS: Record<string, Prop> = {
  hydrantBlack: { row: 'sketchfab_hydrant', cells: ['hydrantBlack'], near: 3200, far: 420, high: 0.86 }, hydrantWhite: { row: 'sketchfab_hydrant', cells: ['hydrantWhite'], near: 3200, far: 420, high: 0.86 }, hydrantYellow: { row: 'sketchfab_hydrant', cells: ['hydrantYellow'], near: 3200, far: 420, high: 0.86 },
  basket: { row: 'sketchfab_basket', cells: ['basket'], near: 2600, far: 420, high: 1 }, mailbox: { row: 'sketchfab_mailbox', cells: ['mailbox'], near: 1500, far: 300, high: 1.28 },
  bag: { row: 'trashbag', cells: ['bag'], near: 900, far: 160 }, planter: { row: 'planter_box_02', cells: ['planter'], near: 1100, far: 160 },
  plant: { row: 'potted_plant_01', cells: ['pot', 'leaves'], near: 3400, far: 700, loose: [/leaves/, 0.3, 1.9], nodes: /stem|pot$|leaves/ }, bush: { row: 'potted_plant_01', cells: ['pot', 'leaves'], near: 2200, far: 500, loose: [/leaves/, 0.3, 1.9], nodes: /leaves/ },
  carton: { row: 'cardboard_box_01', cells: ['carton'], near: 600, far: 80 }, crate: { row: 'plastic_crate_02', cells: ['crate'], near: 900, far: 120 },
  chalkboard: { row: 'standing_chalkboard_01', cells: ['boardFrame', 'board'], near: 500, far: 120 }, cafe: { row: 'outdoor_table_chair_set_01', cells: ['chair', 'table'], near: 3600, far: 700 },
  cabinet: { row: 'utility_box_01', cells: ['cabinet'], near: 800, far: 120 }, can: { row: 'metal_trash_can', cells: ['can', 'can', 'can'], near: 1600, far: 260, nodes: /^metal_trash_can(_handle_(left|right))?$/ },
}

// ---------- Reading glTF
type Json = any
function open(row: string) {
  let j: Json, bin: Buffer
  if (row.startsWith('sketchfab_')) { const b = raw(row, 'model.glb'), n = b.readUInt32LE(12); j = JSON.parse(b.toString('utf8', 20, 20 + n)); bin = b.subarray(28 + n) } else { j = JSON.parse(raw(row, 'model.gltf').toString()); bin = raw(row, j.buffers[0].uri) }
  const read = (i: number): Float64Array => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[a.type], [size, get] = ({ 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] } as unknown as Record<number, [number, 'readUInt8']>)[a.componentType], step = v.byteStride ?? size * n, out = new Float64Array(a.count * n), at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0)
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bin[get](at + k * step + c * size)
    return out
  }
  const picture = (t: Json): Buffer | null => { if (!t) return null; const im = j.images[j.textures[t.index].source]; if (im.uri) return raw(row, im.uri); const v = j.bufferViews[im.bufferView]; return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) }
  return { j, read, picture }
}
type M4 = number[] // by columns
const times = (a: M4, b: M4): M4 => Array.from({ length: 16 }, (_, i) => { const c = i >> 2, r = i & 3; return a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3] })
const place = (n: Json): M4 => {
  if (n.matrix) return n.matrix
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0]
  return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]
}
/** Corners of eight numbers (place, normal, place on the picture), and triangles. */
interface Part { v: number[]; i: number[]; cell: string }

function parts(p: Prop): Part[] {
  const { j, read } = open(p.row), out = new Map<string, Part>()
  const walk = (k: number, up: M4) => {
    const n = j.nodes[k], m = times(up, place(n)); for (const c of n.children ?? []) walk(c, m)
    if (n.mesh === undefined || (p.nodes && !p.nodes.test(n.name ?? ''))) return
    for (const g of j.meshes[n.mesh].primitives) {
      const pos = read(g.attributes.POSITION), nor = read(g.attributes.NORMAL), uv = read(g.attributes.TEXCOORD_0), idx = g.indices === undefined ? Float64Array.from({ length: pos.length / 3 }, (_, i) => i) : read(g.indices), cell = p.cells[g.material ?? 0]
      const part = out.get(cell) ?? { v: [], i: [], cell }; out.set(cell, part)
      const from = part.v.length / 8, flip = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0
      for (let i = 0; i < pos.length / 3; i++) {
        const [x, y, z] = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], [a, b, c] = [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], q = [0, 1, 2].map((r) => m[r] * a + m[4 + r] * b + m[8 + r] * c), L = Math.hypot(...q) || 1
        part.v.push(...[0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]), q[0] / L, q[1] / L, q[2] / L, uv[i * 2], uv[i * 2 + 1])
      }
      let list = [...idx]; if (p.loose?.[0].test(n.name ?? '')) list = thin(part.v, list, from, p.loose[1], p.loose[2])
      for (let i = 0; i < list.length; i += 3) part.i.push(from + list[i], from + list[i + (flip ? 2 : 1)], from + list[i + (flip ? 1 : 2)])
    }
  }
  for (const k of j.scenes[j.scene ?? 0].nodes) walk(k, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  // True size, feet on the ground, middle over nought.
  const all = [...out.values()], box = [0, 1, 2].map((a) => [Math.min(...all.map((q) => q.v.reduce((l, x, i) => (i % 8 === a && x < l ? x : l), Infinity))), Math.max(...all.map((q) => q.v.reduce((l, x, i) => (i % 8 === a && x > l ? x : l), -Infinity)))])
  const s = p.high ? p.high / (box[1][1] - box[1][0]) : 1, t = p.turn ?? 0, cos = Math.cos(t), sin = Math.sin(t)
  for (const { v } of all) for (let i = 0; i < v.length; i += 8) { const x = (v[i] - (box[0][0] + box[0][1]) / 2) * s, z = (v[i + 2] - (box[2][0] + box[2][1]) / 2) * s, a = v[i + 3], b = v[i + 5]; v[i] = x * cos + z * sin; v[i + 1] = (v[i + 1] - box[1][0]) * s; v[i + 2] = z * cos - x * sin; v[i + 3] = a * cos + b * sin; v[i + 5] = b * cos - a * sin }
  return all
}
/** Keeps some of the loose pieces, such as leaves, and lets those grow about their own middle: fewer and larger look the same from a bike. */
function thin(v: number[], list: number[], from: number, keep: number, grow: number): number[] {
  const n = v.length / 8 - from, up = Array.from({ length: n }, (_, i) => i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, seen = new Map<string, number>()
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((a) => v[(from + i) * 8 + a].toFixed(4)).join(); const w = seen.get(k); if (w === undefined) seen.set(k, i); else up[find(i)] = find(w) }
  for (let i = 0; i < list.length; i += 3) { up[find(list[i])] = find(list[i + 1]); up[find(list[i + 1])] = find(list[i + 2]) }
  const groups = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = find(i), g = groups.get(r); if (g) g.push(i); else groups.set(r, [i]) }
  const kept = new Set<number>(); let k = 0
  for (const [r, g] of groups) {
    if (Math.floor((k + 1) * keep) === Math.floor(k++ * keep)) continue
    kept.add(r); const mid = [0, 1, 2].map((a) => g.reduce((t, i) => t + v[(from + i) * 8 + a], 0) / g.length)
    for (const i of g) for (const a of [0, 1, 2]) v[(from + i) * 8 + a] = mid[a] + (v[(from + i) * 8 + a] - mid[a]) * grow
  }
  return list.filter((_, i) => kept.has(find(list[i - (i % 3)])))
}
/** Fewer triangles, then only the corners still in use. */
function fewer(p: Part, share: number): Part {
  const n = p.v.length / 8, pos = new Float32Array(n * 3), rest = new Float32Array(n * 5); for (let i = 0; i < n; i++) { pos.set(p.v.slice(i * 8, i * 8 + 3), i * 3); rest.set(p.v.slice(i * 8 + 3, i * 8 + 8), i * 5) }
  const want = Math.max(4, Math.floor((p.i.length / 3) * share)) * 3, was = new Uint32Array(p.i)
  let idx = MeshoptSimplifier.simplifyWithAttributes(was, pos, 3, rest, 5, [0.3, 0.3, 0.3, 0.6, 0.6], null, want, 0.2, ['Prune'] as never)[0]
  if (idx.length > want * 1.6) idx = MeshoptSimplifier.simplifySloppy(was, pos, 3, null, want, 0.3)[0]
  const to = new Map<number, number>(), v: number[] = [], i = [...idx].map((k) => { let t = to.get(k); if (t === undefined) { to.set(k, (t = to.size)); v.push(...p.v.slice(k * 8, k * 8 + 8)) } return t })
  return { v, i, cell: p.cell }
}

// ---------- Pictures
async function cell(c: Cell): Promise<{ colour: Buffer; other: Buffer }> {
  const { j, picture } = open(c.row), m = j.materials[c.of], read = (b: Buffer | null) => (b ? sharp(b).removeAlpha().toColourspace('srgb').resize(SIZE, SIZE, { fit: 'fill' }).raw().toBuffer() : null)
  const colour = (await read(picture(m.pbrMetallicRoughness.baseColorTexture)))!, slope = await read(picture(m.normalTexture)), arm = await read(picture(m.pbrMetallicRoughness.metallicRoughnessTexture)), shade = !!m.occlusionTexture
  for (const [x, y, w, h, u, v] of c.patches ?? []) for (const b of [colour, slope, arm]) if (b) {
    const was = Buffer.from(b), [X, Y, W, H, U, V] = [x, y, w, h, u, v].map((q) => Math.round(q * SIZE))
    for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) { const to = ((Y + r) * SIZE + X + q) * 3, at = ((V + r) * SIZE + U + q) * 3, k = Math.min(1, Math.min(q, r, W - 1 - q, H - 1 - r) / 5); for (const a of [0, 1, 2]) b[to + a] = was[to + a] + (was[at + a] - was[to + a]) * k }
  }
  const out = Buffer.alloc(SIZE * SIZE * 4), other = Buffer.alloc(SIZE * SIZE * 3)
  for (let i = 0; i < SIZE * SIZE; i++) {
    let p: RGB = [colour[i * 3], colour[i * 3 + 1], colour[i * 3 + 2]]; const bright = Math.max(...p), dim = arm && shade ? 0.45 + 0.55 * (arm[i * 3] / 255) : 1
    if (c.colour) p = c.colour(p)
    out.set([...p.map((x) => Math.min(255, Math.max(0, Math.round(x * dim)))), c.cut ? Math.min(255, Math.max(0, (bright - 14) * 12)) : 255], i * 4)
    other.set([slope ? slope[i * 3] : 128, slope ? slope[i * 3 + 1] : 128, arm ? arm[i * 3 + 1] : 170], i * 3)
  }
  // Empty places take the colour of leaves, so that no dark edge shows.
  if (c.cut) { const mean = [0, 0, 0]; let n = 0; for (let i = 0; i < SIZE * SIZE; i++) if (out[i * 4 + 3] > 200) { n++; for (const a of [0, 1, 2]) mean[a] += out[i * 4 + a] } for (let i = 0; i < SIZE * SIZE; i++) if (out[i * 4 + 3] < 128) for (const a of [0, 1, 2]) out[i * 4 + a] = mean[a] / n }
  return { colour: out, other }
}
/** props.json says where each shape lies in props.bin: places in quarter millimetres, normals, places on the picture, layer, triangles. */
export async function build(_rows: Row[]) {
  await MeshoptSimplifier.ready
  const names = Object.keys(CELLS), n = names.length, tall = { width: SIZE, height: SIZE * n }, made = await Promise.all(names.map((k) => cell(CELLS[k])))
  let bytes = write('props/colour.webp', await sharp(Buffer.concat(made.map((m) => m.colour)), { raw: { ...tall, channels: 4 } }).webp({ quality: 84, alphaQuality: 90, exact: true }).toBuffer())
  bytes += write('props/slope.webp', await sharp(Buffer.concat(made.map((m) => m.other)), { raw: { ...tall, channels: 3 } }).webp({ quality: 88 }).toBuffer())
  const bin: Buffer[] = [], shapes: Record<string, unknown> = {}; let at = 0
  const put = (a: ArrayBufferView) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4, from = at; bin.push(b, Buffer.alloc(pad)); at += b.length + pad; return from }
  for (const [name, p] of Object.entries(PROPS)) {
    const all = parts(p), total = all.reduce((t, q) => t + q.i.length / 3, 0)
    shapes[name] = [p.near, p.far].map((want) => {
      const few = all.map((q) => fewer(q, Math.min(1, want / total))), v = few.flatMap((q) => q.v), count = v.length / 8, pos = new Int16Array(count * 4), nor = new Int8Array(count * 4), uv = new Float32Array(count * 2), layer = few.flatMap((q) => Array<number>(q.v.length / 8).fill(names.indexOf(q.cell)))
      for (let i = 0; i < count; i++) { const c = v.slice(i * 8, i * 8 + 8); pos.set(c.slice(0, 3).map((x) => Math.round(x * 4000)), i * 4); nor.set([...c.slice(3, 6).map((x) => Math.round(x * 127)), layer[i]], i * 4); uv.set(c.slice(6), i * 2) }
      let from = 0; const idx = few.flatMap((q) => { const l = q.i.map((k) => k + from); from += q.v.length / 8; return l })
      return { corners: count, pos: put(pos), nor: put(nor), uv: put(uv), index: put(new Uint16Array(idx)), count: idx.length }
    })
    console.log(`  ${name}: ${total} triangles, now ${(shapes[name] as { count: number }[]).map((s) => s.count / 3).join(' and ')}`)
  }
  bytes += write('props/props.bin', Buffer.concat(bin)); bytes += write('props/props.json', JSON.stringify({ size: SIZE, cells: names.map((k) => ({ name: k, metal: CELLS[k].metal ?? 0 })), shapes }))
  return bytes
}
