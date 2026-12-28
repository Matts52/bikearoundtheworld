// Buildings: footprints and roof heights are the city's (2010), or downtown the map's and a laser survey's (2023), or the map's in Baku. Windows, bays, colours, shop fronts, roof shapes, roof boxes and the mural's picture are INVENTED to look like the neighbourhood.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, dot, float, floor, Fn, fract, hash, mix, normalWorld, positionWorld, smoothstep, step, texture, uv, vec2, vec3 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { area, clamp, inside } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { facing, groundFloor, muralWall, outline, roofOf, type Wall, wallKey } from '../world/fronts.ts'
import type { PackTile } from '../world/pack.ts'
import { air, mirrored, noise } from './air.ts'
import { leaning, surface } from './stock.ts'
import { inCore } from '../world/area.ts'
import { paintMural } from './mural.ts'
import { frontMaterial, type Mass, tower, TOWER, wall } from './towers.ts'

const STOREY = 3.2
const PAINTS = ['#ece0c4', '#dfe5dd', '#bfd3d8', '#ecc9a4', '#dcae92', '#aec3a4', '#ebdb9f', '#cf9c93', '#97b2c8', '#f4eee1', '#dcd4c0', '#b39f8b', '#bccaad', '#e6bfbb', '#8aa79a', '#d8c18f', '#7f93ad', '#c97f6a']
const PLAIN = ['#c0b6a5', '#aca9a3', '#cbc3b2', '#a8a095', '#b9a894', '#b98d76', '#9aa3a6']
/** Limestone, honey to grey: the colours of Baku's walls in dated open photos (docs/research/07-baku-photos.md). Which house has which is INVENTED. */
const LIMESTONE = ['#d6c39c', '#cfbb94', '#d9cbab', '#c9b790', '#ddd1b3', '#c4b699', '#d3c4a3', '#c0b8a8', '#cec7b8', '#dac694', '#b9a98a']
/** house and stucco are fronts of homes, block of larger buildings, tower of the tall ones (towers.ts), side and bulk are walls no street looks at. */
export type Style = 'house' | 'stucco' | 'block' | 'shop' | 'garage' | 'side' | 'bulk' | 'plain' | 'tower'
export type Looks = Record<Style, THREE.Material>
const STYLES: Style[] = ['house', 'stucco', 'block', 'shop', 'garage', 'side', 'bulk', 'plain', 'tower']

export class Mesher {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; own: number[] = []
  /** A number for each building, so its windows differ from its neighbour's. */
  seed = 0
  private push(p: number[], n: number[], c: THREE.Color) { this.pos.push(p[0], p[1], -p[2]); this.nor.push(n[0], n[1], -n[2]); this.uv.push(p[3], p[4]); this.col.push(c.r, c.g, c.b); this.own.push(this.seed) }
  quad(a: Vec, b: Vec, z0: number, z1: number, c: THREE.Color, bays: number, storeys: number, z0b = z0) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L], P = [[a[0], z0, a[1], 0, 0], [b[0], z0b, b[1], bays, 0], [b[0], z1, b[1], bays, storeys], [a[0], z1, a[1], 0, storeys]]
    for (const i of [0, 1, 2, 0, 2, 3]) this.push(P[i], n, c)
  }
  /** A flat piece in any direction: corners as east, up, north, anticlockwise from outside. */
  face(corners: [number, number, number][], c: THREE.Color) {
    const [a, b, d] = corners, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    let n = [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]]
    const L = Math.hypot(...n) || 1; n = n.map((x) => x / L)
    for (let i = 1; i < corners.length - 1; i++) for (const p of [a, corners[i], corners[i + 1]]) this.push([...p, 0, 0], n, c)
  }
  flat(ring: Vec[], holes: Vec[][], z: number, c: THREE.Color, up = 1) {
    const v = (r: Vec[]) => r.map((p) => new THREE.Vector2(p[0], p[1])), all = [...ring, ...holes.flat()]
    for (const t of THREE.ShapeUtils.triangulateShape(v(ring), holes.map(v))) for (const i of up > 0 ? t : [t[0], t[2], t[1]]) this.push([all[i][0], z, all[i][1], 0, 0], [0, up, 0], c)
  }
  /** A box on a roof. */
  block(p: Vec, turn: number, l: number, w: number, z0: number, z1: number, c: THREE.Color, top = c) {
    const u = Math.cos(turn), v = Math.sin(turn), at = (x: number, y: number): Vec => [p[0] + (x * l * u - y * w * v) / 2, p[1] + (x * l * v + y * w * u) / 2], q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
    q.forEach((a, i) => this.quad(a, q[(i + 1) % 4], z0, z1, c, 1, 1)); this.flat(q, [], z1, top)
  }
  geometry() {
    const g = new THREE.BufferGeometry(), set = (name: string, list: number[], n: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n))
    set('position', this.pos, 3); set('normal', this.nor, 3); set('uv', this.uv, 2); set('color', this.col, 3); set('own', this.own, 1)
    g.computeBoundingSphere()
    return g
  }
}

/** The buildings of one tile, a few at a time: the caller decides how long to go on before drawing the next frame. Walls with a named shop always get a shop front. `skip` are buildings drawn elsewhere, as landmarks. */
export function* raise(city: City, tile: PackTile, looks: Looks, anisotropy: number, skip: Set<number>): Generator<void, THREE.Mesh[]> {
  const out: THREE.Mesh[] = [], fronts = new Set((tile.signs ?? []).map((s) => s.wall)), m = Object.fromEntries(STYLES.map((s) => [s, new Mesher()])) as Record<Style, Mesher>, white = new THREE.Color('#ffffff')
  const tint = new THREE.Color(), trim = new THREE.Color(), roof = new THREE.Color(), dull = new THREE.Color(), dark = new THREE.Color('#5c5b5c'), tar = new THREE.Color()
  const painted = muralWall(city, tile.buildings), { walkUps } = city.settings, stone = city.settings.walls === 'stone', wood = new THREE.Color('#5a4030')
  for (const b of tile.buildings) {
    if (skip.has(b.id)) continue
    const id = b.id, chance = rng(id * 2654435761), ring = outline(b.ring)
    const { low, top } = roofOf(city.ground, ring, b.h), base = b.lift ? low + b.lift : low - 1
    for (const s of STYLES) m[s].seed = id % 977
    for (const [a, c] of b.legs ?? []) { const L = Math.hypot(c[0] - a[0], c[1] - a[1]); m[L > 3 ? 'shop' : 'plain'].quad(...(area(b.ring) > 0 ? [a, c] as const : [c, a] as const), low - 1, base, tint.set('#cfcbc2'), Math.max(1, Math.round(L / 4.4)), 1) }
    const tiers = (b.tiers ?? []).map((t): Mass => ({ ring: t.ring, top: top + t.h - b.h })), highest = Math.max(b.h, ...(b.tiers ?? []).map((t) => t.h))
    if (highest > TOWER && inCore(city.info, ring[0])) {
      // A tower looks the same from every side, above a ground floor that looks onto the street.
      const holes = (b.holes ?? []).map((h) => (area(h) > 0 ? h.slice().reverse() : h)), skin = tower(m, id, { ring, top }, b.holes ?? [], base, tiers, false, b.look), edge = skin.clone().lerp(white, 0.35)
      for (const h of holes) h.forEach((p, i) => m.plain.quad(p, h[(i + 1) % h.length], base, top, skin, 1, 1))
      if (b.lift) m.plain.flat(ring, b.holes ?? [], base, dull.copy(skin).multiplyScalar(0.6), -1)
      ring.forEach((a, i) => {
        const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) return
        const mid: Vec = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], faces = L > 0.9 && !b.lift ? facing(city.graph, mid, Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.PI / 2) : null
        let from = base
        if (faces) { const { foot, floor } = groundFloor(city.ground, a, c, top); from = floor + 1.4; if (L < 1.4) m.plain.quad(a, c, foot - 0.6, from, skin, 1, 1); else m.shop.quad(a, c, foot - 0.6, from, edge, Math.max(1, Math.round(L / 4.4)), 1) }
        wall(m, skin, a, c, L, from, top)
        if (L > 1.6) { cap(m.plain, a, c, L, top, 0.12, 0.5, edge); if (faces) cap(m.plain, a, c, L, from, 0.16, 0.35, edge) }
      })
      yield; continue
    }
    const size = Math.abs(area(ring)), big = size > 700 || b.h > 17, tints = stone ? LIMESTONE : big ? PLAIN : PAINTS, front: Style = big ? 'block' : id % 5 < 3 ? 'house' : 'stucco'
    tint.set(tints[Math.floor(chance() * tints.length)]).offsetHSL((chance() - 0.5) * 0.03, 0, (chance() - 0.5) * 0.06)
    trim.copy(tint).lerp(white, stone ? 0.28 : 0.62); dull.copy(tint).lerp(new THREE.Color('#d8d2c6'), 0.35).multiplyScalar(0.94); roof.set(['#96938e', '#858382', '#aaa499', '#77757a', '#b4b0a8'][Math.floor(chance() * 5)]); tar.copy(roof).multiplyScalar(0.8)
    m.plain.flat(ring, b.holes ?? [], top, roof)
    if (b.lift) m.plain.flat(ring, b.holes ?? [], base, dark, -1)
    for (const t of tiers) { const r = outline(t.ring); r.forEach((a, i) => { const c = r[(i + 1) % r.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L > 0.05) m[L > 2.2 && t.top - top > 2.6 ? 'bulk' : 'plain'].quad(a, c, top - 0.3, t.top, dull, Math.max(1, Math.round(L / 4.2)), Math.max(1, Math.round((t.top - top) / STOREY))) }); m.plain.flat(r, [], t.top, roof) }
    for (const hole of b.holes ?? []) { const h = area(hole) > 0 ? hole.slice().reverse() : hole; h.forEach((p, i) => m.plain.quad(p, h[(i + 1) % h.length], base, top, dull, 1, 1)) }
    let street = -1, entrance = -1
    if (stone) { let best = 1.8; ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L > best && b.h > 3.4 && facing(city.graph, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.PI / 2)) { best = L; entrance = i } }) }
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (L < 0.05) return
      const mid: Vec = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], out = Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.PI / 2, faces = L > 0.9 && b.h > 3.4 && !b.lift ? facing(city.graph, mid, out) : null
      if (!faces) {
        // Party walls and backs: boards or panels, with a window here and there.
        const tall = top - base
        if (L > 2.2 && tall > 3.4) m[big ? 'bulk' : 'side'].quad(a, c, base, top, dull, Math.max(1, Math.round(L / (big ? 4.2 : 3.4))), Math.max(1, Math.round(tall / STOREY))); else m.plain.quad(a, c, base, top, dull, 1, 1)
        if (L > 2.2) cap(m.plain, a, c, L, top, 0.1, 0.22, trim)
        return
      }
      if (street < 0 || L > Math.hypot(ring[(street + 1) % ring.length][0] - ring[street][0], ring[(street + 1) % ring.length][1] - ring[street][1])) street = i
      const { foot: z0, floor } = groundFloor(city.ground, a, c, top), named = fronts.has(wallKey(id, i))
      // In a stone city only a shop on record is drawn as one.
      const shops = named || (!stone && ['primary', 'secondary', 'tertiary'].includes(faces) && (big || (id * 7) % 10 < 6)), door = stone && !shops && i === entrance, bays = Math.max(1, Math.round(L / (shops ? 3.6 : 3)))
      if (L < 1.4) m.plain.quad(a, c, z0 - 0.6, floor, tint, 1, 1); else m[shops ? 'shop' : walkUps ? front : 'garage'].quad(a, c, z0 - 0.6, floor, tint, bays, 1)
      // One plain door to a house, in the wall it shows the street most of, in a frame of paler stone.
      if (door) { const w = big ? 1.7 : 1.15, s = L / bays / 2 + (Math.floor(bays / 2) * L) / bays, p = (o: number, d: number): Vec => [a[0] + ((c[0] - a[0]) * o + (c[1] - a[1]) * d) / L, a[1] + ((c[1] - a[1]) * o - (c[0] - a[0]) * d) / L], q = p(s, 0.3), foot = city.ground.height(q[0], q[1]), high = Math.min(floor - 0.25, foot + (big ? 2.9 : 2.4)); m.plain.quad(p(s - w / 2 - 0.22, 0.05), p(s + w / 2 + 0.22, 0.05), foot - 0.3, high + 0.22, trim, 1, 1); m.plain.quad(p(s - w / 2, 0.09), p(s + w / 2, 0.09), foot - 0.3, high, wood, 1, 1) }
      const upper = top - floor, storeys = Math.max(1, Math.round(upper / STOREY))
      if (upper > 0.4) { if (upper < 1.8 || L < 0.75) m.plain.quad(a, c, floor, top, tint, 1, 1); else m[front].quad(a, c, floor, top, tint, big ? Math.max(1, Math.round(L / 3)) : bays, storeys) }
      const ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L, nx = uy, ny = -ux, at = (s: number, o: number): Vec => [a[0] + ux * s + nx * o, a[1] + uy * s + ny * o]
      const bump = (s0: number, s1: number, d: number, lo: number, hi: number, slant: number, col: THREE.Color, style: Style) => {
        const q = [at(s0, 0), at(s0 + slant, d), at(s1 - slant, d), at(s1, 0)], n = Math.max(1, Math.round((hi - lo) / STOREY)), lit = style !== 'plain'
        for (const k of [0, 1, 2]) m[style].quad(q[k], q[k + 1], lo, hi, col, 1, lit ? n : 1)
        m.plain.flat(q, [], hi, trim); m.plain.flat(q, [], lo, dull, -1)
      }
      // Cornice in two steps, and a band above the ground floor.
      if (L > 1.6) { if (big) cap(m.plain, a, c, L, top, 0.18, 0.4, trim); else { bump(0, L, 0.34, top - 0.2, top + 0.16, 0, trim, 'plain'); bump(0, L, 0.17, top - 0.62, top - 0.2, 0, trim, 'plain') } if (upper > 2.4) bump(0, L, 0.1, floor - 0.12, floor + 0.12, 0, trim, 'plain') }
      // Awnings over some shops, never over a name that is on record.
      if (shops && !named && L > 3 && chance() < 0.55) { const cloth = new THREE.Color(['#8c3b36', '#2f5d50', '#33506e', '#c08a3a', '#5b4a63'][Math.floor(chance() * 5)]), s0 = L * 0.08, s1 = Math.min(L * 0.92, s0 + 9), z = floor - 0.3, p = (s: number, o: number, up: number): [number, number, number] => { const q = at(s, o); return [q[0], up, q[1]] }; m.plain.face([p(s0, 1.1, z - 0.7), p(s1, 1.1, z - 0.7), p(s1, 0.02, z), p(s0, 0.02, z)], cloth); m.plain.face([p(s0, 1.1, z - 0.95), p(s1, 1.1, z - 0.95), p(s1, 1.1, z - 0.7), p(s0, 1.1, z - 0.7)], cloth) }
      // Bay windows. Many outlines already have the real ones; add them only where the outline is a plain box.
      if (!stone && !big && !walkUps && ring.length < 9 && upper > 2.6 && L > 4.6 && L < 26 && chance() < 0.8) for (let k = 0, n = Math.max(1, Math.floor(L / 7.5)); k < n; k++) { const centre = (L * (k + 0.5)) / n + (n === 1 && L < 9 ? (chance() < 0.5 ? -1 : 1) * clamp(L / 2 - 2, 0, 1) : 0); bump(centre - 1.5, centre + 1.5, 0.75, floor + 0.1, top - 0.68, 0.55, tint, front) }
    })
    // A pitched roof on some small four-sided houses, its gable to the street.
    if (!stone && !big && !walkUps && ring.length === 4 && street >= 0 && chance() < 0.45) {
      const q = [0, 1, 2, 3].map((k) => ring[(street + k) % 4]), wide = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), up = top + Math.min(2.4, wide * 0.32), f: Vec = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], r: Vec = [(q[2][0] + q[3][0]) / 2, (q[2][1] + q[3][1]) / 2], c = (p: Vec, z: number): [number, number, number] => [p[0], z, p[1]], slate = tar.clone().lerp(new THREE.Color('#6d5a50'), 0.5)
      if (wide > 4 && wide < 13) { m.plain.face([c(q[0], top + 0.1), c(q[1], top + 0.1), c(f, up)], tint); m.plain.face([c(q[2], top), c(q[3], top), c(r, up)], dull); m.plain.face([c(q[1], top), c(q[2], top), c(r, up), c(f, up)], slate); m.plain.face([c(q[3], top), c(q[0], top), c(f, up), c(r, up)], slate); yield; continue }
    }
    // Things that stand on flat roofs: stair heads, vents, skylights, machines.
    if (size > 45) {
      const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), wx = Math.max(...xs) - x0, wy = Math.max(...ys) - y0, turn = Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]), want = big ? Math.min(9, 2 + Math.floor(size / 350)) : 1 + Math.floor(chance() * 3)
      for (let n = 0, tries = 0; n < want && tries < 14; tries++) {
        const p: Vec = [x0 + chance() * wx, y0 + chance() * wy], l = big ? 2 + chance() * 3.5 : n ? 0.5 + chance() * 0.9 : 2.4, w = big ? 1.6 + chance() * 2.4 : n ? 0.5 + chance() * 0.6 : 1.9, r = Math.hypot(l, w) / 2 + 0.4
        if (tiers.some((t) => inside(p, t.ring)) || ![[r, 0], [-r, 0], [0, r], [0, -r]].every(([x, y]) => inside([p[0] + x, p[1] + y], ring)) || (b.holes ?? []).some((h) => inside(p, h))) continue
        const stairs = !n && chance() < 0.6
        m.plain.block(p, turn, l, w, top, top + (stairs ? 2.3 : 0.35 + chance() * (big ? 1.3 : 0.6)), stairs ? dull : n % 2 ? dark : trim, roof); n++
      }
    }
    yield
  }
  for (const [style, mesher] of Object.entries(m)) if (mesher.pos.length) {
    const mesh = new THREE.Mesh(mesher.geometry(), looks[style as Style])
    mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false
    out.push(mesh); yield
  }
  if (painted) out.push(muralMesh(city, painted, anisotropy))
  return out
}
/** A thin coping along the top of a wall. */
function cap(m: Mesher, a: Vec, c: Vec, L: number, top: number, out: number, tall: number, colour: THREE.Color) {
  const nx = ((c[1] - a[1]) / L) * out, ny = (-(c[0] - a[0]) / L) * out, p: Vec = [a[0] + nx, a[1] + ny], q: Vec = [c[0] + nx, c[1] + ny]
  m.quad(p, q, top - tall, top + 0.12, colour, 1, 1); m.flat([a, p, q, c], [], top + 0.12, colour)
}
function muralMesh(city: City, { a, b, top }: Wall, anisotropy: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, off = 0.05, steps = Math.ceil(L / 2), at = (s: number): Vec => [a[0] + ux * s + uy * off, a[1] + uy * s - ux * off]
  const lows = Array.from({ length: steps + 1 }, (_, i) => { const p = at((L * i) / steps); return city.ground.height(p[0] + uy * 0.4, p[1] - ux * 0.4) + 0.25 }), tall = Math.min(5.5, top - 0.3 - Math.min(...lows)), m = new Mesher(), hi = Math.min(...lows) + tall
  for (let i = 0; i < steps; i++) { const lo0 = Math.min(hi - 0.5, lows[i]), lo1 = Math.min(hi - 0.5, lows[i + 1]); m.quad(at((L * i) / steps), at((L * (i + 1)) / steps), lo0, hi, new THREE.Color('#ffffff'), 1, 1, lo1); m.uv.splice(-12, 12, ...[[i, lo0], [i + 1, lo1], [i + 1, hi], [i, lo0], [i + 1, hi], [i, hi]].flatMap(([s, z]) => [s / steps, 1 - (hi - z) / tall])) }
  const c = document.createElement('canvas'), k = 4096 / L; c.width = 4096; c.height = Math.round(tall * k)
  paintMural(c.getContext('2d')!, L, tall, k)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy
  const own = new THREE.MeshStandardNodeMaterial({ map }), mesh = new THREE.Mesh(m.geometry(), own); mesh.receiveShadow = true; mesh.userData.own = own // goes with its tile
  return mesh
}

/** `built` picks the pictures on the walls. There are as many of them, as large, for stone as for wood. */
export function materials(anisotropy: number, built?: City['settings']['walls']): Looks {
  const N = 256
  type G = CanvasRenderingContext2D
  /** Draws a wall twice: its colours, and where it is glass (red) and where a window with its frame is (green). `share` is how many windows are really there. */
  const make = (share: number, lit: number, draw: (wall: G, where: G) => void) => {
    const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: false })! }, wall = canvas(), where = canvas()
    wall.fillStyle = '#ffffff'; wall.fillRect(0, 0, N, N); where.fillStyle = '#000000'; where.fillRect(0, 0, N, N); draw(wall, where)
    const map = (g: G, colour: boolean) => { const t = new THREE.CanvasTexture(g.canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t }
    return walls(map(wall, true), map(where, false), share, lit)
  }
  const walls = (map: THREE.Texture, where: THREE.Texture, share: number, lit: number) => {
    const m = new THREE.MeshStandardNodeMaterial(), own = attribute<'float'>('own', 'float').add(0.5).floor(), at = uv(), cell = floor(at.add(0.0005)).max(0), pick = (k: number) => hash(cell.x.add(cell.y.mul(61)).add(own.mul(17)).add(k * 7919)), paint = attribute<'vec3'>('color', 'vec3')
    const mask = texture(where, at), there = step(pick(1), share), glass = mask.r.mul(there), dirt = texture(noise, vec2(positionWorld.x.add(positionWorld.z).mul(0.031), positionWorld.y.mul(0.017))).r.mul(0.22).add(0.89)
    // Behind the glass: a dark room, or a blind or curtain drawn part of the way, different in every window.
    const cloth = mix(vec3(0.62, 0.58, 0.5), vec3(0.42, 0.47, 0.5), pick(2)).mul(0.72), drawn = step(pick(3).mul(1.6).add(0.42), fract(at.y)), room = mix(vec3(0.035, 0.045, 0.055), vec3(0.09, 0.08, 0.07), pick(4)), pane = mix(room, cloth, drawn)
    const metres = vec2(at.x.mul(3), at.y.mul(STOREY)), s = surface('walls', own.mod(4).add(0.5).floor(), metres); m.roughnessNode = mix(s.rough, float(0.12), glass); m.normalNode = leaning(s.lean, metres, float(1).sub(mask.g))
    m.colorNode = Fn(() => { const wall = mix(vec3(0.97), texture(map, at).rgb, mix(float(1), there, mask.g)); return mix(wall.mul(mix(paint, s.colour, 0.85)).mul(dirt), pane, glass) })()
    const slant = float(1).sub(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs()), shown = mirrored().mul(slant.mul(slant).mul(0.34).add(0.055)), on = step(pick(5), lit)
    m.emissiveNode = shown.mul(glass).mul(float(1).sub(air.night.mul(0.5))).add(mix(vec3(1, 0.72, 0.38), vec3(1, 0.86, 0.62), pick(6)).mul(mix(float(0.75), float(0.5), drawn)).mul(glass).mul(on).mul(smoothstep(0.05, 0.9, air.night)))
    return m
  }
  const shade = (g: G, a: number, x: number, y: number, w: number, h: number) => { g.fillStyle = a < 0 ? `rgba(255,255,255,${-a})` : `rgba(0,0,0,${a})`; g.fillRect(x, y, w, h) }
  /** A window: casing with a lit and a shaded side, panes, a sill and its shadow. */
  const window = (g: G, w: G, x: number, y: number, wide: number, tall: number, panes: [number, number][], frame = 7) => {
    g.fillStyle = '#ffffff'; g.fillRect(x - frame * 1.8, y - frame * 1.8, wide + frame * 3.6, tall + frame * 3.6); shade(g, 0.2, x - frame * 1.8 - 2, y - frame * 1.8, 2, tall + frame * 3.6); shade(g, 0.24, x + wide + frame * 1.8, y - frame * 1.8, 3, tall + frame * 3.6)
    g.fillStyle = '#ffffff'; g.fillRect(x - frame * 2.6, y - frame * 2.7, wide + frame * 5.2, frame * 1.1); shade(g, 0.3, x - frame * 1.8, y - frame * 1.6, wide + frame * 3.6, 3)
    g.fillStyle = '#f4f2ec'; g.fillRect(x - frame * 2.4, y + tall + frame * 1.2, wide + frame * 4.8, frame * 1.2); shade(g, 0.34, x - frame * 2.2, y + tall + frame * 2.4, wide + frame * 4.4, 4)
    shade(g, 0.35, x - 2, y - 2, wide + 4, 5)
    w.fillStyle = '#00ff00'; w.fillRect(x - frame * 2.8, y - frame * 2.8, wide + frame * 5.6, tall + frame * 5.8); w.fillStyle = '#ffff00'
    for (const [px, py] of panes) { const dx = wide * px, dy = tall * py; for (let i = 0; i < Math.round(1 / px); i++) for (let j = 0; j < Math.round(1 / py); j++) w.fillRect(x + i * dx + 3, y + j * dy + 3, dx - 6, dy - 6) }
  }
  const boards = (g: G, gap: number, a = 0.075) => { for (let y = 0; y < N; y += gap) { shade(g, a, 0, y, N, 2); shade(g, -0.25, 0, y + 2, N, 1) } }
  /** Blocks of limestone in courses, faint: about 0.75 by 0.27 m. */
  const courses = (g: G, a = 0.045) => { for (let j = 0; j < 12; j++) { const y = Math.round((j * N) / 12); shade(g, a, 0, y, N, 2); for (let x = (j % 2) * 32 + 16; x < N; x += 64) shade(g, a * 0.8, x, y, 2, 21) } }
  /** A tall window of two leaves. Its whole frame goes where it is left out, the shadow of the sill too. */
  const leaves = (g: G, w: G, x: number, y: number, wide: number, tall: number, frame: number) => { w.fillStyle = '#00ff00'; w.fillRect(x - frame * 2.8 - 2, y - frame * 2.8 - 2, wide + frame * 5.6 + 5, tall + frame * 6 + 9); window(g, w, x, y, wide, tall, [[0.5, 1]], frame) }
  const limestone: Partial<Record<Style, THREE.Material>> = built === 'stone' ? {
    house: make(1, 0.42, (g, w) => { courses(g); leaves(g, w, 84, 56, 88, 142, 6) }),
    stucco: make(1, 0.42, (g, w) => { leaves(g, w, 80, 50, 96, 150, 5); shade(g, 0.08, 0, 238, N, 3); shade(g, -0.4, 0, 241, N, 3) }),
    // The ground floor: rougher blocks and a smaller window. The door is a piece of its own.
    garage: make(0.8, 0.4, (g, w) => { courses(g, 0.075); shade(g, 0.1, 0, 222, N, 34); leaves(g, w, 90, 78, 76, 100, 6) }),
    shop: make(1, 0.85, (g, w) => {
      courses(g, 0.07); g.fillStyle = '#efe6d2'; g.fillRect(0, 22, N, 44); shade(g, 0.25, 0, 64, N, 4)
      g.fillStyle = '#453f39'; g.fillRect(34, 120, 188, 136); g.beginPath(); g.ellipse(128, 122, 94, 42, 0, 0, 7); g.fill()
      w.fillStyle = '#ffff00'; w.fillRect(44, 124, 80, 108); w.fillRect(132, 124, 80, 108); w.beginPath(); w.ellipse(128, 120, 84, 33, 0, Math.PI, 0); w.fill()
    }),
    side: make(0.2, 0.35, (g, w) => { courses(g, 0.035); leaves(g, w, 100, 78, 56, 96, 4) }),
  } : {}
  return {
    house: limestone.house ?? make(1, 0.42, (g, w) => { boards(g, 13); window(g, w, 82, 52, 92, 144, [[1, 0.5]]); g.fillStyle = '#ffffff'; g.fillRect(66, 222, 124, 20); shade(g, 0.12, 74, 227, 108, 2); shade(g, 0.12, 74, 236, 108, 2) }),
    stucco: limestone.stucco ?? make(1, 0.42, (g, w) => { window(g, w, 52, 66, 152, 116, [[1 / 3, 1]], 5); shade(g, 0.07, 0, 240, N, 3); shade(g, -0.4, 0, 243, N, 2) }),
    block: make(1, 0.35, (g, w) => { shade(g, 0.1, 0, 238, N, 5); shade(g, -0.35, 0, 243, N, 3); shade(g, 0.05, 0, 0, 5, N); window(g, w, 40, 60, 176, 126, [[0.5, 1]], 4) }),
    shop: limestone.shop ?? make(1, 0.85, (g, w) => {
      g.fillStyle = '#5d5750'; g.fillRect(0, 66, N, 190); g.fillStyle = '#e4dac6'; g.fillRect(0, 22, N, 44); shade(g, 0.28, 0, 64, N, 6); shade(g, 0.1, 10, 32, 236, 3); shade(g, 0.1, 10, 56, 236, 3)
      g.fillStyle = '#3d3833'; g.fillRect(0, 222, 172, 34); shade(g, -0.12, 6, 228, 160, 2)
      w.fillStyle = '#ffff00'; w.fillRect(10, 104, 74, 114); w.fillRect(90, 104, 74, 114); for (const x of [10, 50, 90, 130]) w.fillRect(x, 78, 34, 20); w.fillRect(186, 112, 52, 122); w.fillRect(186, 78, 52, 26)
    }),
    garage: limestone.garage ?? make(1, 0.5, (g, w) => {
      shade(g, 0.1, 0, 0, N, 9); boards(g, 32, 0.05)
      g.fillStyle = '#ffffff'; g.fillRect(14, 80, 152, 176); g.fillStyle = '#ddd8ce'; g.fillRect(24, 92, 132, 164); for (let y = 92; y < N; y += 34) { shade(g, 0.2, 24, y, 132, 3); for (let x = 30; x < 150; x += 32) { shade(g, 0.09, x, y + 8, 26, 2); shade(g, 0.09, x, y + 8, 2, 20) } } shade(g, 0.28, 24, 90, 132, 6)
      g.fillStyle = '#ffffff'; g.fillRect(180, 62, 66, 194); g.fillStyle = '#6a4733'; g.fillRect(188, 74, 50, 182); shade(g, 0.3, 186, 72, 54, 5); shade(g, 0.22, 196, 166, 34, 3); shade(g, 0.22, 196, 166, 3, 60); shade(g, 0.3, 188, 244, 50, 12)
      w.fillStyle = '#ffff00'; w.fillRect(198, 88, 30, 62); for (let x = 32; x < 150; x += 30) w.fillRect(x, 100, 24, 18)
    }),
    side: limestone.side ?? make(0.24, 0.35, (g, w) => { boards(g, 16, 0.085); window(g, w, 96, 78, 62, 92, [[1, 0.5]], 5) }),
    bulk: make(0.5, 0.3, (g, w) => { shade(g, 0.13, 0, 0, 3, N); shade(g, 0.12, 0, 250, N, 4); shade(g, -0.3, 3, 0, 2, N); window(g, w, 72, 76, 112, 96, [[0.5, 1]], 4) }),
    tower: frontMaterial(),
    plain: (() => { const m = new THREE.MeshStandardNodeMaterial(), p = positionWorld; m.colorNode = attribute<'vec3'>('color', 'vec3').mul(texture(noise, vec2(p.x.mul(0.045).add(p.y.mul(0.03)), p.z.mul(0.045).add(p.y.mul(0.021)))).r.mul(0.34).add(0.83)).mul(texture(noise, vec2(p.x.add(p.y), p.z.add(p.y)).mul(0.4)).g.mul(0.16).add(0.92)); return m })(),
  }
}
