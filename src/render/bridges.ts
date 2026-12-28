// Bridges: the roadway at its surveyed height, with railings, sides and piers. The look and size of the structure below the roadway is INVENTED.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Deck } from '../world/ground.ts'
import type { Solid } from '../world/solid.ts'
import { builtMaterial, Frame, greatBridges, hangs } from './span.ts'
import { crew, groundMaterial, pictures } from './ground.ts'
import { wallLayer } from './stock.ts'
import type { Painter } from './paint.ts'
import { Pen } from './pen.ts'

const THICK = 1.3, PIER = 45
const at3 = ([q, z]: [Vec, number]): [number, number, number] => [q[0], q[1], z]
/** Walls of concrete and steel, on the material of the great bridges. */
class Shape { private f = new Frame(); private colour: string; private stuff: 'concrete' | 'metal'; constructor(colour: string, stuff: 'concrete' | 'metal') { this.colour = colour; this.stuff = stuff }
  /** A flat piece with corners in order; its normal points to the side from which they run anticlockwise. */
  quad(a: [Vec, number], b: [Vec, number], c: [Vec, number], d: [Vec, number], colour = this.colour) { this.f.quad(at3(a), at3(b), at3(c), at3(d), colour, this.stuff) }
  beam(a: [Vec, number], b: [Vec, number], w: number, h: number, colour = this.colour) { this.f.beam(at3(a), at3(b), w, h, colour, this.stuff) }
  mesh(name: string) { return this.f.empty ? null : this.f.mesh(name) }
}
/** Freeways up on their bridges. Nobody in the game goes there, so they have no picture of their own, only colours: the roadway, its walls and its columns. In pieces, so that what is behind the rider costs nothing. */
const PIECE = 700, ROAD = new THREE.Color('#4a4b4d'), SIDE = new THREE.Color('#a09b91'), BELOW = new THREE.Color('#827e76'), LINE = new THREE.Color('#c9c6bd')
export function viaducts(city: City): THREE.Group {
  const group = new THREE.Group(), { ground, graph } = city, pieces = new Map<string, { pos: number[]; nor: number[]; col: number[] }>()
  for (const d of ground.decks.values()) if (d.closed) {
    const mid = d.line.place(d.line.length / 2).p, key = `${Math.floor(mid[0] / PIECE)},${Math.floor(mid[1] / PIECE)}`, out = pieces.get(key) ?? { pos: [], nor: [], col: [] }; pieces.set(key, out)
    const quad = (c: THREE.Color, ...q: [Vec, number][]) => { const p = q.map(([v, z]) => new THREE.Vector3(v[0], z, -v[1])), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(); for (const i of [0, 1, 2, 0, 2, 3]) { out.pos.push(p[i].x, p[i].y, p[i].z); out.nor.push(n.x, n.y, n.z); out.col.push(c.r, c.g, c.b) } }
    const n = Math.max(1, Math.round(d.line.length / 14)), at = (s: number, o: number, up = 0): [Vec, number] => { const p = d.line.place(s, o).p; return [p, ground.on(d.edge, p) + up] }
    for (let i = 0; i < n; i++) {
      const s0 = (d.line.length * i) / n, s1 = (d.line.length * (i + 1)) / n, l = d.left, r = -d.right
      quad(ROAD, at(s0, r), at(s1, r), at(s1, l), at(s0, l)); quad(BELOW, at(s0, l, -THICK), at(s1, l, -THICK), at(s1, r, -THICK), at(s0, r, -THICK))
      quad(SIDE, at(s1, l, 0.9), at(s0, l, 0.9), at(s0, l, -THICK), at(s1, l, -THICK)); quad(SIDE, at(s0, r, 0.9), at(s1, r, 0.9), at(s1, r, -THICK), at(s0, r, -THICK))
      quad(SIDE, at(s0, l - 0.3, 0.9), at(s1, l - 0.3, 0.9), at(s1, l - 0.3), at(s0, l - 0.3)); quad(SIDE, at(s1, r + 0.3, 0.9), at(s0, r + 0.3, 0.9), at(s0, r + 0.3), at(s1, r + 0.3))
      for (const o of [l - 1, r + 1]) quad(LINE, at(s0, o - 0.09, 0.03), at(s1, o - 0.09, 0.03), at(s1, o + 0.09, 0.03), at(s0, o + 0.09, 0.03))
    }
    // Columns in pairs, never on a street, a path or a track.
    for (let s = PIER / 3; s < d.line.length; s += PIER * 0.8) for (const o of [d.left * 0.55, -d.right * 0.55]) {
      const q = d.line.place(s, o), z = ground.on(d.edge, q.p) - THICK, land = ground.height(...q.p)
      if (z - land < 2.5 || [...graph.around(q.p, 14)].some((e) => !ground.decks.has(e.id) && e.line.nearest(q.p).d < e.section.left + Math.max(e.section.sidewalkL, e.section.sidewalkR) + 1) || [...graph.around(q.p, 14)].some((e) => e.id !== d.edge && ground.decks.has(e.id) && ground.on(e.id, q.p) < z && e.line.nearest(q.p).d < e.section.left + 1)) continue
      const c = Math.cos(q.heading) * 0.8, t = Math.sin(q.heading) * 0.8, ring: Vec[] = [[q.p[0] - c + t, q.p[1] - t - c], [q.p[0] + c + t, q.p[1] + t - c], [q.p[0] + c - t, q.p[1] + t + c], [q.p[0] - c - t, q.p[1] - t + c]]
      ring.forEach((p, i) => { const e = ring[(i + 1) % 4]; quad(BELOW, [p, land - 1], [e, land - 1], [e, z], [p, z]) })
    }
  }
  const material = builtMaterial()
  for (const { pos, nor, col } of pieces.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('stuff', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(wallLayer('concrete')), 1)); g.computeBoundingSphere()
    const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m)
  }
  return group
}
export function bridges(city: City, rails: Solid['rails'], painter: Painter, anisotropy: number): THREE.Group {
  const group = new THREE.Group(), body = new Shape('#96918a', 'concrete'), rail = new Shape('#4d555a', 'metal'), { ground, graph } = city
  for (const d of ground.decks.values()) {
    if (d.closed && city.info.core) continue // viaducts() draws these: there are kilometres of them
    group.add(top(city, d, painter, anisotropy))
    const n = Math.max(1, Math.round(d.line.length / 6)), side = (s: number, o: number): [Vec, number] => { const p = d.line.place(s, o).p; return [p, ground.on(d.edge, p)] }, down = ([p, z]: [Vec, number], by: number): [Vec, number] => [p, z - by]
    for (let i = 0; i < n; i++) {
      const s0 = (d.line.length * i) / n, s1 = (d.line.length * (i + 1)) / n, l0 = side(s0, d.left), l1 = side(s1, d.left), r0 = side(s0, -d.right), r1 = side(s1, -d.right)
      body.quad(l1, l0, down(l0, THICK), down(l1, THICK)); body.quad(r0, r1, down(r1, THICK), down(r0, THICK)); body.quad(down(r0, THICK), down(r1, THICK), down(l1, THICK), down(l0, THICK))
    }
    // Piers, under the roads only.
    if (graph.edges[d.edge].src.kind !== 'path') for (let s = PIER / 2; s < d.line.length; s += PIER) {
      const q = d.line.place(s, (d.left - d.right) / 2), z = ground.on(d.edge, q.p) - THICK, land = ground.height(...q.p), half = (d.left + d.right) / 2 - 0.8, c = Math.cos(q.heading), t = Math.sin(q.heading)
      if (z - land < 2.5 || hangs(city, d, q.p)) continue
      const at = (u: number, v: number): Vec => [q.p[0] + c * u - t * v, q.p[1] + t * u + c * v], ring = [at(-0.8, -half), at(0.8, -half), at(0.8, half), at(-0.8, half)]
      // Not in the middle of a path or street that passes below, across the bridge or along it.
      if ([...graph.around(q.p, half + 12)].some((e) => { if (ground.decks.has(e.id) || e.src.kind === 'freeway') return false; const h = e.line.nearest(q.p), across = Math.abs(Math.sin(h.heading - q.heading)) > 0.3; return h.d < (across ? e.section.left : Math.max(e.section.left, e.section.right)) + half + (across ? 1 : 0) })) continue
      ring.forEach((p, i) => { const o = ring[(i + 1) % 4]; body.quad([p, land - 1], [o, land - 1], [o, z], [p, z]) })
    }
  }
  for (const { a, b, za, zb } of rails) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2)), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L
    // Railings are painted as each bridge is: pinkish red on the Williamsburg's paths, as photos show, blue on the Manhattan's.
    const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], on = [...graph.around(m, 6)].find((e) => ground.decks.has(e.id) && Math.abs(ground.on(e.id, m) - (za + zb) / 2) < 1)?.src.name ?? '', paint = /^Williamsburg/.test(on) ? '#9c4a4b' : /^Manhattan Bridge/.test(on) ? '#58758a' : /^Brooklyn/.test(on) ? '#8b7a62' : undefined
    for (const [h, t] of [[1.1, 0.07], [0.88, 0.035], [0.66, 0.035], [0.44, 0.035], [0.22, 0.035]]) rail.beam([a, za + h], [b, zb + h], t, t, paint)
    for (let i = 0; i < n; i++) { const s = (L * i) / n, p: Vec = [a[0] + ux * s, a[1] + uy * s], z = za + ((zb - za) * i) / n; rail.beam([p, z], [p, z + 1.1], 0.06, 0.06, paint) }
  }
  for (const m of [body.mesh('bridges'), rail.mesh('railings'), ...greatBridges(city)]) if (m) group.add(m)
  return group
}
/** The roadway: painted from the same lanes as the streets, on one long picture that follows the bridge. */
function top(city: City, d: Deck, painter: Painter, anisotropy: number): THREE.Mesh {
  const { line } = d, a = line.pts[0], b = line.pts[line.pts.length - 1], turn = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(turn), t = Math.sin(turn), flat = (p: Vec): Vec => [(p[0] - a[0]) * c + (p[1] - a[1]) * t, -(p[0] - a[0]) * t + (p[1] - a[1]) * c]
  const n = Math.max(2, Math.round(line.length / 4)), across = 3, rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: across + 1 }, (_, k) => line.place((line.length * i) / n, -d.right + ((d.left + d.right) * k) / across).p)), all = rows.flat().map(flat)
  const x0 = Math.min(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), w = Math.max(...all.map((p) => p[0])) - x0, h = Math.max(...all.map((p) => p[1])) - y0, k = Math.min(16, 4096 / w, 4096 / h), pen = new Pen(), wide = Math.max(1, Math.ceil(w * k)), tall = Math.max(1, Math.ceil(h * k))
  // World metres to the picture: turn the bridge level, then y up.
  painter.deck(pen, city.graph.edges[d.edge], [k * c, k * t, k * t, -k * c, -k * (a[0] * c + a[1] * t + x0), tall - k * (a[0] * t - a[1] * c - y0)], k, wide, tall)
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], ids: number[] = []
  // Decks overlap a little where the pack takes a roadway for wider than it is: the path lies on top.
  const path = city.graph.edges[d.edge].src.kind === 'path', others = path ? [...city.ground.decks.values()].filter((o) => o !== d) : [], over = (p: Vec, z: number) => { let up = z + (path ? 0.02 : 0); for (const o of others) { const h = o.line.nearest(p); if (h.d < Math.max(o.left, o.right) + 0.5 && h.s > 0 && h.s < o.line.length) { const w = city.ground.on(o.edge, p); if (w > z - 0.3 && w < z + 0.4) up = Math.max(up, w + 0.07) } } return up }
  rows.forEach((row, i) => row.forEach((p, j) => {
    const q = flat(p); pos.push(p[0], over(p, city.ground.on(d.edge, p)), -p[1]); nor.push(0, 1, 0); uv.push(((q[0] - x0) * k) / wide, ((q[1] - y0) * k) / tall)
    if (i < n && j < across) { const o = i * (across + 1) + j; ids.push(o, o + across + 1, o + across + 2, o, o + across + 2, o + 1) }
  }))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ids)
  const m = new THREE.Mesh(g, groundMaterial(THREE.DoubleSide)); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false
  crew().draw(pen.done(), wide, tall, true, (d) => { const p = pictures(d, anisotropy); m.userData.what = p.what; m.userData.grime = p.grime })
  return m
}
