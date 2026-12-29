// What buildings are drawn with: two materials and the two kinds of mesh that feed them.
// `Panes` are flat pieces of wall with a grid of openings that the shader cuts into them: windows set back in the wall, their frames, the rooms and curtains behind, shop fronts, doors. What is behind the glass is INVENTED.
// `Solids` are real pieces: roofs, cornices, sills, steps, fire escapes.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, clamp as limit, float, floor, Fn, fract, fwidth, hash, mix, output, positionWorld, select, sign, smoothstep, step, texture, uv, vec2, vec3, vec4 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import type { Frame, Pane } from '../world/house.ts'
import type { Fill, Panes_, Round, WallName } from '../world/house-style.ts'
import { air, banked, noise } from './air.ts'
import { LAYERS, surface, wallLayer } from './stock.ts'

export type { Frame, Pane } from '../world/house.ts'

type N = any // a node of three's shading language
/** What fills an opening. */
export const FILL = { sash: 0, shop: 1, door: 2, garage: 3, curtain: 4, shutter: 5 } as const satisfies Record<Fill, number>
/** How a window is divided: one pane over one, two over two, six over six, two leaves, small steel panes, three side by side, one pane, two leaves under a fanlight. */
export const PANES = { one: 0, two: 1, six: 2, leaves: 3, steel: 4, three: 5, single: 6, tall: 7 } as const satisfies Record<Panes_, number>
/** What is round an opening: nothing, a stone over it and one under it, an arch of bricks, boards all round. */
export const ROUND = { none: 0, stone: 1, arch: 2, boards: 3 } as const satisfies Record<Round, number>
/** Paint of window frames and doors' frames. */
export const FRAMES = ['#e8e4da', '#2b2723', '#1f2a26', '#6b4a35', '#8d9094', '#4a2622', '#c9bfa6', '#39424c']
/** Surfaces beyond the photographed walls: flat paint, iron, a roof of tar or gravel, a lamp. */
const MORE = { paint: 15, iron: 16, roof: 17, lamp: 18 } as const
export type Stuff = WallName | keyof typeof MORE
const layerOf = (s: Stuff) => (s in MORE ? MORE[s as keyof typeof MORE] : wallLayer(s as WallName))

const grow = <T extends Float32Array | Uint16Array | Int16Array | Uint8Array | Uint32Array>(old: T): T => { const out = new (old.constructor as new (n: number) => T)(old.length * 2); out.set(old as never); return out }
/** Colours are kept as square roots, so that eight bits are enough for dark ones. */
const eight = (v: number) => Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)), sixteen = (metres: number) => Math.max(0, Math.min(65535, Math.round(metres * 1000)))

type P3 = [number, number, number]
/** Pieces with four corners each. Places are east, north and up; the mesh has up as y. */
abstract class Quads {
  protected pos = new Float32Array(3 << 10); protected nor = new Int16Array(4 << 10); protected tint = new Uint8Array(4 << 10); protected n = 0; private ids = new Uint32Array(6 << 8); private m = 0
  protected abstract more(): void
  protected corner(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color, a: number): number {
    const k = this.n++
    if (k * 4 + 4 > this.nor.length) { this.pos = grow(this.pos); this.nor = grow(this.nor); this.tint = grow(this.tint); this.more() }
    this.pos[k * 3] = x; this.pos[k * 3 + 1] = z; this.pos[k * 3 + 2] = -y; this.nor[k * 4] = nx * 32767; this.nor[k * 4 + 1] = nz * 32767; this.nor[k * 4 + 2] = -ny * 32767
    this.tint[k * 4] = eight(c.r); this.tint[k * 4 + 1] = eight(c.g); this.tint[k * 4 + 2] = eight(c.b); this.tint[k * 4 + 3] = a
    return k
  }
  protected face(a: number, b: number, c: number) { if (this.m + 3 > this.ids.length) this.ids = grow(this.ids); this.ids[this.m++] = a; this.ids[this.m++] = b; this.ids[this.m++] = c }
  /** How many numbers the list of corners holds so far. */
  get count() { return this.m }
  protected base(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), { n } = this, small = n < 65536
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true)); g.setAttribute('tint', new THREE.BufferAttribute(this.tint.slice(0, n * 4), 4, true))
    const ids = this.ids.subarray(0, this.m); g.setIndex(new THREE.BufferAttribute(small ? new Uint16Array(ids) : new Uint32Array(ids), 1)); g.computeBoundingSphere()
    return g
  }
}
export class Walls extends Quads {
  private at = new Float32Array(2 << 10); private cell = new Uint16Array(4 << 10); private open = new Uint16Array(4 << 10); private trim = new Uint8Array(4 << 10)
  protected more() { this.at = grow(this.at); this.cell = grow(this.cell); this.open = grow(this.open); this.trim = grow(this.trim) }
  private put(k: number, s: number, up: number, p: Pane, trim: THREE.Color, seed: number) {
    const code = FILL[p.fill ?? 'sash'] + 8 * PANES[p.panes ?? 'one'] + 64 * ROUND[p.round ?? 'none'] + 256 * (p.frame ?? 0) + 2048 * Math.round((p.share ?? 1) * 7) + 16384 * (p.low ? 1 : 0)
    this.at[k * 2] = s; this.at[k * 2 + 1] = up
    this.cell[k * 4] = sixteen(p.pitch); this.cell[k * 4 + 1] = sixteen(p.tall); this.cell[k * 4 + 2] = sixteen(p.wide); this.cell[k * 4 + 3] = sixteen(p.high)
    this.open[k * 4] = sixteen(p.sill); this.open[k * 4 + 1] = sixteen(p.rise ?? 0); this.open[k * 4 + 2] = seed & 1023; this.open[k * 4 + 3] = code
    this.trim[k * 4] = eight(trim.r); this.trim[k * 4 + 1] = eight(trim.g); this.trim[k * 4 + 2] = eight(trim.b); this.trim[k * 4 + 3] = Math.round(Math.min(1, p.clean ?? 0) * 127) + (p.rustic ? 128 : 0)
  }
  /** From a to b with the outside on the right. */
  quad(a: Vec, b: Vec, z0: number, z1: number, p: Pane, tint: THREE.Color, layer: Stuff, trim: THREE.Color, seed: number) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3 || z1 <= z0) return
    const nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L, s0 = p.from ?? 0, first = this.n
    for (let i = 0; i < 4; i++) { const q = i === 1 || i === 2 ? b : a, z = i < 2 ? z0 : z1; this.put(this.corner(q[0], q[1], z, nx, ny, 0, tint, layerOf(layer)), s0 + (q === b ? L : 0), z - p.datum, p, trim, seed) }
    this.face(first, first + 1, first + 2); this.face(first, first + 2, first + 3)
  }
  /** A piece that may lean or be a triangle: anticlockwise from outside, two corners low and then two high, either pair in one place. Its openings stand in upright rows, counted from the middle of the lower edge, or of the upper where that is a point. */
  lean(a: P3, b: P3, c: P3, d: P3, p: Pane, tint: THREE.Color, layer: Stuff, trim: THREE.Color, seed: number) {
    const [e, f] = Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-3 ? [a, b] : [d, c], L = Math.hypot(f[0] - e[0], f[1] - e[1]); if (L < 1e-3) return
    const ux = (f[0] - e[0]) / L, uy = (f[1] - e[1]) / L, x = (a[0] + b[0] - c[0] - d[0]) / 2, y = (a[1] + b[1] - c[1] - d[1]) / 2, z = c[2] - a[2], out = x * uy - y * ux, size = Math.hypot(out, z) || 1, up = out / size, flat = z / size, nx = uy * flat, ny = -ux * flat, first = this.n
    // The grid starts far to the left, so that no opening has a number below nought.
    const from = Math.ceil(400 / p.pitch) * p.pitch + (p.from ?? 0) - L / 2
    for (const q of [a, b, c, d]) this.put(this.corner(q[0], q[1], q[2], nx, ny, up, tint, layerOf(layer)), from + (q[0] - e[0]) * ux + (q[1] - e[1]) * uy, q[2] - p.datum, p, trim, seed)
    if (a !== b) this.face(first, first + 1, first + 2)
    if (c !== d) this.face(first, first + 2, first + 3)
  }
  geometry() {
    const g = this.base(), n = this.n
    g.setAttribute('uv', new THREE.BufferAttribute(this.at.slice(0, n * 2), 2)); g.setAttribute('cell', new THREE.BufferAttribute(this.cell.slice(0, n * 4), 4, true)); g.setAttribute('open', new THREE.BufferAttribute(this.open.slice(0, n * 4), 4, true)); g.setAttribute('trim', new THREE.BufferAttribute(this.trim.slice(0, n * 4), 4, true))
    return g
  }
}
export class Solids extends Quads {
  protected more() {}
  /** Corners anticlockwise from outside, as east, north, up. Two in one place make a triangle. */
  quad(a: P3, b: P3, c: P3, d: P3, tint: THREE.Color, stuff: Stuff) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.sqrt(nx * nx + ny * ny + nz * nz); if (L < 1e-9) return
    const k = this.n, t = layerOf(stuff); for (const p of [a, b, c, d]) this.corner(p[0], p[1], p[2], nx / L, ny / L, nz / L, tint, t)
    this.face(k, k + 1, k + 2); this.face(k, k + 2, k + 3)
  }
  /** An upright flat piece from a to b, the outside on the right. */
  wall(a: Vec, b: Vec, z0: number, z1: number, tint: THREE.Color, stuff: Stuff) { this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], tint, stuff) }
  flat(ring: Vec[], holes: Vec[][], z: number, tint: THREE.Color, stuff: Stuff, up = 1) {
    const v = (r: Vec[]) => r.map((p) => new THREE.Vector2(p[0], p[1])), all = [...ring, ...holes.flat()], k = this.n, t = layerOf(stuff)
    for (const p of all) this.corner(p[0], p[1], z, 0, 0, up, tint, t)
    // Triangles come the way their outline runs.
    const turned = THREE.ShapeUtils.area(v(ring)) < 0
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v(ring), holes.map(v))) { if ((up > 0) !== turned) this.face(k + a, k + b, k + c); else this.face(k + a, k + c, k + b) }
  }
  /** A box on a frame: along, out, up. `sides` leaves out what nobody sees: b the back, t the top, u the underside, e the ends. */
  box(f: Frame, s0: number, s1: number, o0: number, o1: number, z0: number, z1: number, tint: THREE.Color, stuff: Stuff, skip = 'b') {
    const at = (s: number, o: number, z: number): P3 => [f.p[0] + f.u[0] * s + f.n[0] * o, f.p[1] + f.u[1] * s + f.n[1] * o, z]
    this.quad(at(s0, o1, z0), at(s1, o1, z0), at(s1, o1, z1), at(s0, o1, z1), tint, stuff)
    if (!skip.includes('t')) this.quad(at(s0, o1, z1), at(s1, o1, z1), at(s1, o0, z1), at(s0, o0, z1), tint, stuff)
    if (!skip.includes('u')) this.quad(at(s0, o0, z0), at(s1, o0, z0), at(s1, o1, z0), at(s0, o1, z0), tint, stuff)
    if (!skip.includes('e')) { this.quad(at(s0, o0, z0), at(s0, o1, z0), at(s0, o1, z1), at(s0, o0, z1), tint, stuff); this.quad(at(s1, o1, z0), at(s1, o0, z0), at(s1, o0, z1), at(s1, o1, z1), tint, stuff) }
    if (!skip.includes('b')) this.quad(at(s1, o0, z0), at(s0, o0, z0), at(s0, o0, z1), at(s1, o0, z1), tint, stuff)
  }
  /** A profile, given as [out, up] from top to bottom or the other way with the outside on its right, run along a frame from s0 to s1. */
  run(f: Frame, s0: number, s1: number, z: number, outline: [number, number][], tint: THREE.Color, stuff: Stuff) {
    const at = (s: number, [o, y]: [number, number]): P3 => [f.p[0] + f.u[0] * s + f.n[0] * o, f.p[1] + f.u[1] * s + f.n[1] * o, z + y]
    for (let i = 1; i < outline.length; i++) this.quad(at(s0, outline[i - 1]), at(s1, outline[i - 1]), at(s1, outline[i]), at(s0, outline[i]), tint, stuff)
    // The ends, as a fan from the wall.
    for (const [s, back] of [[s0, false], [s1, true]] as const) for (let i = 1; i < outline.length - 1; i++) { const a = at(s, outline[0]), b = at(s, outline[i]), c = at(s, outline[i + 1]); if (back) this.quad(a, c, b, b, tint, stuff); else this.quad(a, b, c, c, tint, stuff) }
  }
  /** A round post, tank or pipe, standing. */
  drum(p: Vec, r0: number, r1: number, z0: number, z1: number, sides: number, tint: THREE.Color, stuff: Stuff, lid = true) {
    const at = (i: number, r: number, z: number): P3 => { const a = (i / sides) * Math.PI * 2; return [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, z] }
    for (let i = 0; i < sides; i++) { this.quad(at(i, r0, z0), at(i + 1, r0, z0), at(i + 1, r1, z1), at(i, r1, z1), tint, stuff); if (lid && r1 > 0.01) this.quad([p[0], p[1], z1], at(i, r1, z1), at(i + 1, r1, z1), at(i + 1, r1, z1), tint, stuff) }
  }
  /** A thin square bar between two places. */
  bar(a: P3, b: P3, r: number, tint: THREE.Color, stuff: Stuff) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, flat = Math.hypot(d[0], d[1])
    const x: P3 = flat < 1e-4 ? [r, 0, 0] : [(-d[1] / flat) * r, (d[0] / flat) * r, 0], y: P3 = [(d[1] * x[2] - d[2] * x[1]) / L, (d[2] * x[0] - d[0] * x[2]) / L, (d[0] * x[1] - d[1] * x[0]) / L]
    const at = (p: P3, i: number): P3 => { const s = i === 0 || i === 3 ? -1 : 1, t = i < 2 ? -1 : 1; return [p[0] + x[0] * s + y[0] * t, p[1] + x[1] * s + y[1] * t, p[2] + x[2] * s + y[2] * t] }
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(at(a, i), at(a, j), at(b, j), at(b, i), tint, stuff) }
  }
  /** A box that stands on a roof, turned by an angle. */
  block(p: Vec, turn: number, l: number, w: number, z0: number, z1: number, tint: THREE.Color, stuff: Stuff, top = tint, topStuff = stuff) {
    const u = Math.cos(turn), v = Math.sin(turn), at = (x: number, y: number): Vec => [p[0] + (x * l * u - y * w * v) / 2, p[1] + (x * l * v + y * w * u) / 2], q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
    q.forEach((a, i) => this.wall(a, q[(i + 1) % 4], z0, z1, tint, stuff)); this.quad([...q[0], z1], [...q[1], z1], [...q[2], z1], [...q[3], z1], top, topStuff)
  }
  geometry() { return this.base() }
}

// ---------- The shaders
const read = (name: string, n = 'vec4'): N => attribute(name, n as 'vec4')
const colourOf = (v: N): N => v.rgb.mul(v.rgb)
const FRAME_COLOURS: N = Fn(([k]: N[]) => { let out: N = vec3(0); FRAMES.forEach((c, i) => { const v = new THREE.Color(c); out = out.add(vec3(v.r, v.g, v.b).mul(select(k.sub(i).abs().lessThan(0.5), float(1), float(0)))) }); return out })
/** The slope of a surface, as a normal in the world, on a wall that faces `n` with `t` to its right. */
const lean = (l: N, n: N, t: N, up: N, strength: number | N): N => t.mul(l.x.mul(strength)).add(up.mul(l.y.mul(strength))).add(n).normalize()

/** How a photographed surface differs from its own mean, more in light than in hue: a building brings its own colour. */
const mellow = (g: N): N => mix(vec3(g.dot(vec3(0.3, 0.55, 0.15))), g, 0.4)
/** The walls. `afar`: for the skyline, which rises out of the haze. */
export function wallMaterial(afar = false): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial(), at: N = uv(), cell = read('cell').mul(65.535), open = read('open').mul(65535), tinted = read('tint'), tint = colourOf(tinted), layer: N = tinted.a.mul(255).add(0.5).floor(), trimmed = read('trim'), trim = colourOf(trimmed), care: N = trimmed.a.mul(255).add(0.5).floor(), rustic: N = step(127.5, care), clean: N = care.sub(rustic.mul(128)).div(127)
  const pitch: N = cell.x, tall: N = cell.y, sill: N = open.x.div(1000), high: N = cell.w, rise: N = open.y.div(1000), seed: N = open.z.add(0.5).floor(), code: N = open.w.add(0.5).floor(), part = (from: number, size: number): N => floor(code.div(from)).mod(size)
  const fill = part(1, 8), panes = part(8, 8), round = part(64, 4), frame = part(256, 8), share = part(2048, 8).div(7), low = part(16384, 2), is = (v: N, k: number): N => select(v.sub(k).abs().lessThan(0.5), float(1), float(0))
  const shop = is(fill, 1), door = is(fill, 2), garage = is(fill, 3), curtain = is(fill, 4), shutter = is(fill, 5), sash = is(fill, 0)
  const P: N = positionWorld, n: N = read('normal').xyz.normalize(), t: N = vec3(n.z, 0, n.x.negate()), up: N = vec3(0, 1, 0), way: N = P.sub(cameraPosition).normalize()
  const fw: N = fwidth(at).max(0.0004), fx: N = fw.x, fy: N = fw.y
  const i: N = floor(at.x.div(pitch).add(0.0001)), j: N = floor(at.y.max(0).div(tall).add(0.0001)), x: N = at.x.sub(i.add(0.5).mul(pitch)), y: N = at.y.sub(j.mul(tall)), pick = (k: number): N => hash(i.add(j.mul(61)).add(seed.mul(173)).add(k * 7919))
  const there = step(pick(1), share.add(0.001)), half: N = cell.z.mul(0.5).mul(there).max(0.0001), head: N = sill.add(high), headAt = (u: N): N => head.sub(rise.mul(u.div(half).pow(2).min(1)))
  /** 1 inside, 0 outside, soft over a dot. */
  const soft = (inside: N, f: N): N => inside.div(f).add(0.5).clamp(0, 1), line = (d: N, h: N, f: N): N => soft(h.sub(d), f).mul(h.mul(2).div(f).min(1))
  const within = (u: N, v: N, a: N, b: N): N => soft(half.sub(u.abs()), a).mul(soft(v.sub(sill), b)).mul(soft(headAt(u).sub(v), b))
  const far = smoothstep(0.16, 0.5, fx.div(pitch).max(fy.div(tall))), near = float(1).sub(far), mouth: N = mix(within(x, y, fx, fy), cell.z.mul(high).div(pitch.mul(tall)).mul(share), far).mul(there.max(far))
  // The eye looks through the opening at the glass, which lies `deep` behind the wall. Where it meets the side of the opening first, that is what it sees.
  const deep: N = mix(mix(mix(float(0.17), float(0.3), shop.max(garage)), float(0.05), curtain), float(0.11), is(round, 3)), vn: N = way.dot(n).negate().max(0.03), kx: N = way.dot(t).div(vn), ky: N = way.y.div(vn), gx: N = x.add(kx.mul(deep)), gy: N = y.add(ky.mul(deep))
  const pane: N = within(gx, gy, fx, fy), dx: N = sign(kx).mul(half).sub(x).div(kx.abs().max(1e-4).mul(sign(kx))), dy: N = select(ky.greaterThan(0), headAt(x), sill).sub(y).div(select(ky.greaterThan(0), ky.max(1e-4), ky.min(-1e-4))), side: N = step(dx, dy), depth: N = mix(dx.min(dy).clamp(0, deep), deep, pane)
  // The sun comes in past the edges too, or not.
  const sn: N = air.sun.dot(n).max(0.05), sx: N = x.add(kx.mul(depth)).add((air.sun as N).dot(t).div(sn).mul(depth)), sy: N = y.add(ky.mul(depth)).add(air.sun.y.div(sn).mul(depth)), sunny: N = mix(float(1), within(sx, sy, fx.max(0.03), fy.max(0.03)), mouth.mul(near).mul(there))
  // ---- The wall itself: a photographed surface, in this building's colour, with the weather of a hundred years on it.
  const metres: N = vec2(t.dot(P), P.y).add(vec2(seed.mul(0.37), 0)), s = surface('walls', layer, metres), grain: N = mellow(s.colour.div(s.mean.max(0.02))), broad: N = (texture(noise, metres.mul(vec2(0.021, 0.013))) as N).r, streak: N = (texture(noise, vec2(metres.x.mul(0.33), metres.y.mul(0.018))) as N).g, spots: N = (texture(noise, metres.mul(0.13)) as N).r
  const under: N = smoothstep(0, 0.12, sill.sub(y)).mul(smoothstep(1.6, 0, sill.sub(y))).mul(smoothstep(half.add(0.25), half.sub(0.1), x.abs())).mul(there).mul(near), foot: N = smoothstep(1.1, 0, at.y.add(spots.mul(0.5))).mul(low)
  const worn: N = broad.mul(0.62).add(0.68).mul(spots.mul(0.3).add(0.85)).mul(float(1).sub(under.mul(streak.mul(0.62)))).mul(float(1).sub(foot.mul(0.42))).mul(smoothstep(0.28, 0.62, streak).mul(0.07).add(0.95))
  // Mortar that was made good and bricks that were replaced, a stain below each floor's line, and a tone that drifts from warm to cool along a long wall.
  const spot: N = metres.div(vec2(2.9, 1.9)).add(vec2((spots as N).mul(0.3), 0)), lot: N = hash(floor(spot.x).add(floor(spot.y).mul(311)).add(40000)), inSpot: N = fract(spot).sub(0.5).abs(), patch: N = soft(float(0.36).sub(inSpot.x).mul(2.9), fx).mul(soft(float(0.3).sub(inSpot.y).mul(1.9), fy)).mul(step(lot, 0.14)).mul(float(1).sub(clean)).mul(near), patched: N = mix(float(1), mix(float(0.78), float(1.17), step(0.07, lot)), patch)
  const ledge: N = smoothstep(0.4, 0.02, tall.sub(y)).mul(streak.mul(0.3)).mul(float(1).sub(clean)).mul(near).oneMinus(), drift: N = mix(vec3(1), mix(vec3(0.94, 0.97, 1.03), vec3(1.06, 1, 0.93), smoothstep(0.3, 0.7, (texture(noise, metres.mul(vec2(0.047, 0.031)).add(0.37)) as N).r)), float(1).sub(clean))
  // Rain throws the dirt of the street a little way up, with a ragged edge.
  const splash: N = smoothstep(0.1, -0.1, at.y.sub(spots.mul(0.8).add(0.1))).mul(low).mul(near)
  // Stone that is looked after: the same stains, faint, and no runs of soot.
  const kept: N = broad.mul(0.2).add(0.9).mul(spots.mul(0.12).add(0.94)).mul(float(1).sub(under.mul(streak).mul(0.2))).mul(float(1).sub(foot.mul(0.22))), dirt: N = mix(worn, kept, clean)
  // Deep courses, each joint half a stone along from the one under it.
  const course: N = at.y.div(0.38), stoneAt: N = at.x.div(0.82).add(floor(course).mod(2).mul(0.5)), groove: N = line(fract(course.add(0.5)).sub(0.5).abs().mul(0.38), float(0.01), fy).max(line(fract(stoneAt.add(0.5)).sub(0.5).abs().mul(0.82), float(0.007), fx)).mul(rustic), block: N = mix(float(1), hash(floor(stoneAt).add(floor(course).mul(57)).add(seed)).mul(0.1).add(0.95), rustic)
  const wall: N = tint.mul(mix(vec3(1), grain, 0.92)).mul(mix(dirt, float(1), curtain.mul(0.7))).mul(block).mul(groove.mul(0.4).oneMinus()).mul(patched).mul(ledge).mul(drift).mul(mix(vec3(1), vec3(0.54, 0.49, 0.42), splash.mul(float(1).sub(curtain))))
  // What is round the opening.
  const ax: N = x.abs().sub(half), over: N = soft(float(0.13).sub(ax), fx).mul(soft(y.sub(headAt(x)), fy)).mul(soft(headAt(x).add(0.24).sub(y), fy)), sills: N = soft(float(0.11).sub(ax), fx).mul(soft(y.sub(sill.sub(0.13)), fy)).mul(soft(sill.sub(y), fy))
  const boards: N = soft(float(0.13).sub(ax), fx).mul(soft(y.sub(sill.sub(0.13)), fy)).mul(soft(head.add(0.17).sub(y), fy)), about: N = there.mul(near).mul(select(round.lessThan(0.5), float(0), select(round.lessThan(1.5), over.max(sills), select(round.lessThan(2.5), sills, boards))))
  const arch: N = there.mul(near).mul(is(round, 2)).mul(over), stone: N = trim.mul(dirt.mul(0.7).add(0.3)), bricks: N = wall.mul(mix(vec3(0.8), vec3(1.08), step(0.18, fract(x.div(0.085))).mul(near)))
  const face: N = mix(mix(wall, stone, about), bricks, arch)
  // ---- The plane of the glass.
  const v: N = gy.sub(sill), g2: N = v.div(high), frames: N = FRAME_COLOURS(frame), only = (...k: number[]): N => k.reduce((a: N, b) => a.max(is(panes, b)), float(0))
  const edge: N = half.sub(gx.abs()).min(v).min(headAt(gx).sub(gy)), wide: N = cell.z, grid = (u: N, count: N, h: N, f: N): N => { const w = u.mul(count), d: N = fract(w.add(0.5)).sub(0.5).abs().div(count); return line(d, h, f).mul(step(0.5, w)).mul(step(w, count.sub(0.5))) }
  const small = only(1, 2, 4), nx: N = select(only(4).greaterThan(0.5), wide.div(0.42).round().max(1), is(panes, 1).add(is(panes, 2).mul(2)).add(only(3, 7)).add(is(panes, 5).mul(2)).add(1)), ny: N = select(only(4).greaterThan(0.5), high.div(0.5).round().max(1), float(1).add(only(0, 1)).add(is(panes, 2).mul(3)))
  const u1: N = gx.add(half).div(wide), bars: N = grid(u1, nx, mix(float(0.034), float(0.012), small), fx.div(wide)).max(0), rows: N = grid(g2, ny, float(0.012), fy.div(high)).max(line(g2.sub(0.5).abs().mul(high), float(0.032), fy).mul(only(0, 1, 2))).max(line(g2.sub(0.76).abs().mul(high), float(0.03), fy).mul(only(7)))
  const windowFrame: N = soft(float(0.062).sub(edge), fx.max(fy)).max(bars).max(rows).clamp(0, 1)
  // A shop front: posts every metre and a half, a board under the glass, a bar over the doors.
  const posts: N = grid(u1, wide.div(1.55).round().max(1), float(0.03), fx.div(wide)), shopFrame: N = soft(float(0.07).sub(edge), fx.max(fy)).max(posts).max(line(v.sub(high.sub(0.42)).abs(), float(0.03), fy))
  // A door: one leaf, or two when it is wide, each with a light in its upper half, under a pane.
  const leaves: N = select(wide.greaterThan(1.35), float(2), float(1)), lu: N = fract(u1.mul(leaves)).sub(0.5).abs(), leafTop: N = high.sub(0.46), leafWide: N = wide.div(leaves), light: N = soft(leafWide.mul(0.5).sub(0.15).sub(lu.mul(leafWide)), fx).mul(soft(v.sub(1.0), fy)).mul(soft(leafTop.sub(0.16).sub(v), fy)), fan: N = soft(v.sub(leafTop.add(0.05)), fy).mul(soft(edge.sub(0.05), fy)), doorGlass: N = light.max(fan)
  const kick: N = soft(leafWide.mul(0.5).sub(0.15).sub(lu.mul(leafWide)), fx).mul(soft(v.sub(0.2), fy)).mul(soft(float(0.86).sub(v), fy)), doorPaint: N = trim.mul(mix(float(1), float(0.72), kick.mul(soft(float(0.03).sub(v.sub(0.86).abs()), fy).max(0.25)))).mul(mix(float(0.35), float(1), soft(lu.sub(0.5).abs().mul(leafWide).sub(0.008), fx)))
  // A garage door of boxes, and a roller shutter of slats.
  const box: N = vec2(fract(u1.mul(wide.div(0.62).round())), fract(v.div(0.53))).sub(0.5).abs(), garagePaint: N = trim.mul(mix(float(0.62), float(1), smoothstep(0.5, 0.44, box.x.max(box.y)))).mul(smoothstep(0.36, 0.33, box.x.max(box.y)).mul(0.1).add(0.92)), ribs: N = mix(float(0.75), fract(v.div(0.075)).mul(0.5).add(0.5), near), shutterPaint: N = trim.mul(ribs).mul(spots.mul(0.5).add(0.7))
  const opaque: N = door.mul(float(1).sub(doorGlass)).max(garage).max(shutter), woodwork: N = mix(shop.mul(shopFrame).max(sash.mul(windowFrame)).max(curtain.mul(windowFrame.mul(0.9))), float(1), opaque), wood: N = mix(mix(frames, doorPaint, door), mix(garagePaint, shutterPaint, shutter), garage.max(shutter))
  const glass: N = mix(pane.mul(float(1).sub(woodwork)), float(0.8).mul(float(1).sub(opaque)), far).mul(mouth), painted: N = mouth.mul(mix(pane.mul(woodwork), float(1).sub(float(0.8).mul(float(1).sub(opaque))), far)), reveal: N = mouth.sub(glass).sub(painted).max(0)
  // ---- Behind the glass: a room as wide as the window's share of the wall, seen from where the eye is.
  const room: N = mix(float(3.6), float(7), shop.max(curtain)), roomWide: N = pitch.mul(mix(float(0.5), float(1.5), shop)), rx: N = sign(kx).mul(roomWide).sub(gx).div(kx.abs().max(1e-3).mul(sign(kx))), ry: N = select(ky.greaterThan(0), tall.sub(0.1), float(0)).sub(gy).div(select(ky.greaterThan(0), ky.max(1e-3), ky.min(-1e-3))), z: N = rx.min(ry).min(room).max(0), hx: N = gx.add(kx.mul(z)), hy: N = gy.add(ky.mul(z))
  const back: N = step(room.sub(0.001), z), level: N = step(ry, rx).mul(float(1).sub(back)), paper: N = mix(vec3(0.62, 0.56, 0.46), vec3(0.5, 0.55, 0.56), pick(4)), ceiling: N = step(0, ky), floorTone: N = vec3(0.3, 0.2, 0.13)
  const picture: N = back.mul(step(hx.sub(pick(8).sub(0.5).mul(1.4)).abs(), 0.38)).mul(step(hy.sub(1.55).abs(), 0.32)), inRoom: N = mix(mix(mix(paper, vec3(0.8), level.mul(ceiling)), floorTone, level.mul(float(1).sub(ceiling))), vec3(0.24, 0.2, 0.18), picture)
  // A shop is a cafe, a shop of shelves, one of clothes or a plain office, each with its own paint. `along` runs on the back wall and on the side walls alike.
  const who: N = floor(pitch.mul(977)).add(seed.mul(31)).add(i.mul(7)), own = (k: number): N => hash(who.add(k * 6151)), trade: N = floor(own(1).mul(3.999)), cafe: N = is(trade, 0), shelves: N = is(trade, 1), clothes: N = is(trade, 2), office: N = is(trade, 3)
  const toned = (k: N): N => mix(mix(mix(vec3(0.72, 0.66, 0.55), vec3(0.4, 0.47, 0.4), step(0.25, k)), vec3(0.5, 0.3, 0.22), step(0.5, k)), mix(vec3(0.3, 0.36, 0.42), vec3(0.78, 0.76, 0.72), step(0.87, k)), step(0.72, k))
  const along: N = mix(z, hx, back).add(40), upright: N = float(1).sub(level), crisp: N = smoothstep(0.07, 0.02, fx.max(fy)), paint: N = toned(own(2))
  /** A row of things side by side, each `w` wide: which one, how far from its middle, and its own chance. */
  const row = (u: N, w: number, k: number) => { const q: N = u.div(w), id: N = floor(q).add(who.mul(13)).add(k * 997); return { off: fract(q).sub(0.5).abs().mul(w), one: hash(id), two: hash(id.add(5003)) } }
  // Shelves: books, jars and tins of many heights, with gaps, on boards.
  const tier: N = floor(hy.div(0.44)), up1: N = fract(hy.div(0.44)).mul(0.44), item = row(along.add(tier.mul(0.37)), 0.11, 1), stocked: N = step(0.3, hy).mul(step(hy, 2.2)), thing: N = step(up1, item.one.mul(0.26).add(0.09)).mul(step(0.18, item.two)).mul(step(item.off, item.one.mul(0.015).add(0.035))).mul(stocked), board: N = step(up1, 0.035).mul(stocked)
  const shelved: N = mix(mix(paint.mul(0.55), toned(item.two).mul(item.one.mul(0.5).add(0.6)), thing), vec3(0.2, 0.13, 0.08), board)
  // Clothes: a rail, and what hangs from it.
  const coat = row(along, 0.3, 2), hangs1: N = step(hy, 1.62).mul(step(coat.one.mul(0.5).add(0.45), hy)).mul(step(coat.off, float(0.12).sub(smoothstep(1.35, 1.62, hy).mul(0.07)))), rail: N = step(hy.sub(1.66).abs(), 0.02)
  const hung1: N = mix(mix(paint, toned(coat.two).mul(0.8), hangs1), vec3(0.15), rail)
  // A cafe: wood to the height of a counter, a board with what there is to eat, and lamps.
  const lamp = row(along, 1.3, 3), shade: N = step(lamp.off, 0.11).mul(step(hy.sub(2.25).abs(), 0.09)), cord: N = step(lamp.off, 0.008).mul(step(2.34, hy)), menu: N = back.mul(step(hx.abs(), 0.55)).mul(step(hy.sub(1.85).abs(), 0.28)), wainscot: N = step(hy, 1.08), bottles = row(along, 0.14, 4), bottle: N = step(hy.sub(1.2).abs(), bottles.one.mul(0.08).add(0.08)).mul(step(bottles.off, 0.035)).mul(step(0.45, bottles.two))
  const served: N = mix(mix(mix(mix(paint, toned(bottles.one).mul(0.5), bottle), vec3(0.07, 0.08, 0.07), menu), vec3(0.24, 0.14, 0.08), wainscot), vec3(0.05), cord)
  // An office: a plain wall and a door at the back of it.
  const inner: N = back.mul(step(hx.sub(own(3).sub(0.5).mul(2)).abs(), 0.45)).mul(step(hy, 2.1)), frameRow = row(along, 0.85, 7), desks = row(along, 1.7, 8), hungUp: N = step(frameRow.off, 0.26).mul(step(hy.sub(1.62).abs(), 0.27)).mul(step(0.4, frameRow.two)), desk: N = step(hy, 0.98).mul(step(desks.off, 0.6)).mul(step(0.35, desks.two)), officed: N = mix(mix(mix(paint.mul(0.6).add(0.2), toned(frameRow.one).mul(0.55), hungUp), vec3(0.2, 0.15, 0.11), inner), vec3(0.26, 0.18, 0.11), desk)
  const walled: N = served.mul(cafe).add(shelved.mul(shelves)).add(hung1.mul(clothes)).add(officed.mul(office)), coarse: N = paint.mul(0.65)
  const shopRoom: N = mix(mix(floorTone.mul(own(4).mul(1.2).add(0.5)), vec3(0.75), ceiling), mix(coarse, walled, crisp), upright)
  // Lamps over the counter shine by day as well.
  const glow: N = shade.mul(cafe).mul(upright).mul(crisp)
  // What stands in the window, half a metre behind the glass: pots, boxes and vases on a low stand. Seen from the side it moves against the room behind.
  const wx: N = gx.add(kx.mul(0.5)), wy: N = gy.add(ky.mul(0.5)), show = row(wx.add(40), 0.46, 6), stand: N = sill.add(0.16), wideAt: N = show.one.mul(0.1).add(0.07).mul(smoothstep(0, 0.35, wy.sub(stand)).mul(show.two.sub(0.5)).add(1)), there1: N = step(0.42, show.two).mul(step(0.5, z)).mul(float(1).sub(office))
  const piece: N = soft(wideAt.sub(show.off), fx).mul(soft(stand.add(show.two.mul(0.55)).sub(wy), fy)).mul(soft(wy.sub(stand), fy)).mul(there1), plinth: N = soft(stand.sub(wy), fy).mul(soft(wy.sub(sill.sub(0.1)), fy)).mul(step(0.5, z)).mul(float(1).sub(office))
  const dressedWindow: N = mix(mix(shopRoom.mul(float(1).div(z.mul(0.22).add(1))), vec3(0.16, 0.11, 0.07), plinth.mul(crisp)), toned(show.one).mul(show.two.mul(0.4).add(0.45)), piece.mul(crisp))
  const seen: N = mix(inRoom.mul(float(1).div(z.mul(0.55).add(1))), dressedWindow.add(vec3(1.6, 1.1, 0.55).mul(glow)), shop)
  // Blinds come down from the top, curtains stand at the sides, just behind the glass.
  const bx: N = gx.add(kx.mul(0.07)), by: N = v.add(ky.mul(0.07)).div(high), kind: N = pick(3), cloth: N = mix(mix(vec3(0.74, 0.7, 0.62), mix(vec3(0.5, 0.47, 0.42), vec3(0.62, 0.66, 0.68), pick(9)), step(0.45, pick(2))), mix(mix(vec3(0.36, 0.16, 0.13), vec3(0.27, 0.34, 0.27), step(0.4, pick(14))), vec3(0.8, 0.79, 0.76), step(0.7, pick(14))), step(0.74, pick(15))), blind: N = step(kind, 0.52).mul(step(pick(5).pow(1.7).oneMinus().mul(0.98), by)), slats: N = mix(float(1), fract(by.mul(high).div(0.05)).mul(0.4).add(0.7), step(0.24, kind).mul(near).mul(smoothstep(0.03, 0.008, fy)))
  const drapes: N = step(0.52, kind).mul(step(kind, 0.84)).mul(step(half.mul(pick(5).mul(0.55).add(0.35)), bx.abs())), folds: N = bx.mul(46).add(bx.mul(17).sin().mul(2)).sin().mul(0.16).mul(near).add(0.84), dressed: N = sash.max(curtain.mul(step(0.35, pick(10)))), hung: N = blind.mul(slats).max(drapes.mul(folds)).mul(dressed), hangs: N = blind.max(drapes).mul(dressed)
  // The lower half of a few windows is pushed up: no glass is there, so nothing shines in it. And the head of every opening shades what is just under it.
  const raised: N = step(pick(13), 0.09).mul(sash).mul(near).mul(soft(high.mul(0.24).sub(v), fy)), under1: N = smoothstep(0, 0.3, headAt(gx).sub(gy)).mul(0.45).add(0.55), tucked: N = mix(float(1), under1, near)
  const indoors: N = mix(mix(seen, vec3(0.2, 0.19, 0.17), far), cloth.mul(hung).mul(2.4), hangs.mul(mix(float(1), float(0.45), far))).mul(tucked).mul(raised.mul(0.6).oneMinus())
  // Old panes are not quite flat, and no two lie quite the same way: each shows a piece of sky of its own.
  const bent: N = (texture(noise, vec2(gx, v).mul(0.16).add(pick(6))) as N).rg.sub(0.5), tilt: N = vec2(pick(6), hash(j.mul(7).add(i.mul(13)).add(step(0.5, g2).mul(29)).add(seed))).sub(0.5).mul(0.014).add(bent.mul(0.01)).mul(near), glassy: N = n.add(t.mul(tilt.x)).add(up.mul(tilt.y)).normalize(), back2: N = way.reflect(glassy)
  // The houses over the way stand in the glass too: their roofs end somewhere, and over them is the sky. They are not the real ones.
  const over2: N = float(19).div(back2.dot(n).max(0.05)), hit: N = metres.x.add(back2.dot(t).mul(over2)), climb: N = at.y.add(float(1).sub(low).mul(4)).add(back2.y.mul(over2)), roofs: N = hash(floor(hit.div(7.3)).add(400)).mul(9).add(11), sky: N = smoothstep(-0.5, 0.5, climb.sub(roofs)), slant: N = float(1).sub(way.dot(glassy).abs()).clamp(0, 1), fresnel: N = slant.pow(5).mul(0.9).add(0.1)
  const others: N = mix(vec3(0.3, 0.2, 0.155), vec3(0.42, 0.38, 0.31), hash(floor(hit.div(7.3)).add(77))).mul(mix(float(1), float(0.68), smoothstep(0.56, 0.7, fract(hit.div(2.4))).mul(smoothstep(0.4, 0.55, fract(climb.div(3.3)))).mul(smoothstep(0.98, 0.86, fract(climb.div(3.3)))).mul(near))).mul(mix(float(0.75), float(1.1), pick(6)))
  // Trees over the way stand in the lower panes, and no two panes of glass are quite the same colour.
  const leafy: N = smoothstep(0.52, 0.66, (texture(noise, vec2(hit, climb).mul(0.09)) as N).r).mul(smoothstep(10, 6, climb)).mul(smoothstep(1.5, 3, climb)).mul(near), tone: N = mix(vec3(0.86, 0.98, 1.08), vec3(1.08, 1, 0.9), pick(16)), over3: N = mix(others, vec3(0.09, 0.13, 0.06), leafy).mul(tone), shine: N = glass.mul(raised.oneMinus())
  // ---- All together.
  const day: N = float(1).sub(air.night.mul(0.86)), lit: N = step(pick(7), mix(mix(float(0.3), float(0.88), shop), float(0.36), curtain)).mul(smoothstep(0.1, 0.9, air.night)), warm: N = mix(vec3(1, 0.55, 0.22), vec3(1, 0.8, 0.52), pick(11)).mul(pick(12).mul(0.7).add(0.35)), sideColour: N = mix(face, trim, is(round, 3)).mul(mix(float(0.92), mix(float(0.8), float(0.5), step(0, ky)), float(1).sub(side)))
  m.colorNode = mix(mix(mix(face, sideColour, reveal), wood.mul(tucked), painted), indoors.mul(0.2), glass)
  m.roughnessNode = mix(mix(mix(s.rough, float(0.32), curtain), float(0.42), painted), float(0.045), shine)
  m.specularIntensityNode = mix(float(0.35), sky.mul(leafy.oneMinus()), shine); m.iorNode = mix(float(1.5), float(2.05), glass); m.metalnessNode = float(0)
  const wallNormal: N = lean(s.lean, n, t, up, mix(float(0.3), float(0.75), smoothstep(0.03, 0.004, fy)) as N), sideNormal: N = mix(up.mul(sign(ky).negate()), t.mul(sign(kx).negate()), side)
  m.normalNode = (mix(mix(mix(wallNormal, sideNormal, reveal.mul(near)), n, painted), glassy, glass) as N).normalize().transformDirection(cameraViewMatrix)
  m.emissiveNode = over3.mul(fresnel).mul(float(1).sub(sky).max(leafy)).mul(day).mul(shine).mul(0.8).add(indoors.min(1).mul(0.8).mul(warm).mul(lit).mul(glass).mul(mix(float(0.8), float(1.7), shop))).add(seen.mul(shop).mul(glass).mul(0.3).mul(day))
  m.receivedShadowNode = ((shadow: N) => shadow.mul(sunny)) as never
  if (afar) hazy(m)
  return m
}
/** Everything else on a building. Its surface is laid on by the way it faces. */
export function solidMaterial(afar = false): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial(), tinted = read('tint'), tint = colourOf(tinted), layer: N = tinted.a.mul(255).add(0.5).floor(), is = (k: number): N => select(layer.sub(k).abs().lessThan(0.5), float(1), float(0)), P: N = positionWorld, n: N = read('normal').xyz.normalize()
  const flat: N = step(0.72, n.y.abs()), t: N = select(flat.greaterThan(0.5), vec3(1, 0, 0), (vec3(n.z.add(1e-5), 0, n.x.negate()) as N).normalize()), up: N = select(flat.greaterThan(0.5), vec3(0, 0, -1), t.cross(n).negate()), metres: N = vec2(t.dot(P), select(flat.greaterThan(0.5), P.z.negate(), up.dot(P)))
  const roof = is(MORE.roof), plain = is(MORE.paint).max(is(MORE.iron)).max(is(MORE.lamp)), s = surface('walls', mix(select(layer.greaterThan(Object.keys(LAYERS.walls).length - 0.5), float(wallLayer('stucco')), layer), float(wallLayer('stucco')), roof), metres), broad: N = (texture(noise, metres.mul(0.017)) as N).r, spots: N = (texture(noise, metres.mul(0.11)) as N).r, streak: N = (texture(noise, vec2(metres.x.mul(0.37), metres.y.mul(0.03))) as N).g
  const patches: N = step(0.52, hash(floor(metres.x.div(7.1)).add(floor(metres.y.div(9.3)).mul(31)))).mul(0.16).add(0.86), seams: N = mix(float(0.86), float(1), smoothstep(0.02, 0.06, fract(metres.x.div(0.95)).sub(0.5).abs())), weather: N = mix(broad.mul(0.5).add(0.74).mul(spots.mul(0.3).add(0.85)).mul(streak.mul(0.3).add(0.85)), broad.mul(1.1).add(0.42).mul(spots.mul(0.5).add(0.74)).mul(patches).mul(seams), roof)
  m.colorNode = tint.mul(mix(mellow(s.colour.div(s.mean.max(0.02))), vec3(1), plain)).mul(weather)
  m.roughnessNode = mix(mix(s.rough, float(0.55), plain), float(0.42), is(MORE.iron)); m.metalnessNode = is(MORE.iron).mul(0.35)
  m.normalNode = lean(s.lean.mul(float(1).sub(plain)), n, t, up, 1).transformDirection(cameraViewMatrix)
  m.emissiveNode = tint.mul(is(MORE.lamp)).mul(air.night.mul(2.4).add(0.05))
  if (afar) hazy(m)
  return m
}
/** Towers rise out of the haze that hides the streets in front of them, so theirs is thinner. */
export function hazy(m: THREE.MeshStandardNodeMaterial) {
  m.fog = false
  m.outputNode = Fn(() => vec4(banked(mix(output.rgb, air.haze, smoothstep(air.clear, air.hidden.mul(3), positionWorld.sub(cameraPosition).length())), positionWorld), 1))()
}
void limit
