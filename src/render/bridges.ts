// Bridges: the roadway at its surveyed height, with railings, sides and piers. The look and size of the structure below the roadway is INVENTED.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { Deck } from '../world/ground.ts'
import type { Solid } from '../world/solid.ts'
import { roadMaterial } from './land.ts'
import type { Painter } from './paint.ts'

const THICK = 1.3, PIER = 45
class Shape {
  pos: number[] = []; nor: number[] = []; ids: number[] = []
  /** A flat piece with corners in order; its normal points to the side from which they run anticlockwise. */
  quad(...c: [Vec, number][]) {
    const p = c.map(([q, z]) => new THREE.Vector3(q[0], z, -q[1])), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), k = this.pos.length / 3
    for (const v of p) { this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z) }
    this.ids.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  mesh(colour: string) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setIndex(this.ids)
    const m = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ color: colour, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false
    return m
  }
}
/** Freeways up on their bridges. Nobody in the game goes there, so they have no picture of their own, only colours: the roadway, its walls and its columns. In pieces, so that what is behind the rider costs nothing. */
const PIECE = 700, ROAD = new THREE.Color('#5b5d62'), SIDE = new THREE.Color('#b3afa5'), BELOW = new THREE.Color('#8f8c84'), LINE = new THREE.Color('#dcd9d0')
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
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })
  for (const { pos, nor, col } of pieces.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere()
    const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m)
  }
  return group
}
export function bridges(city: City, rails: Solid['rails'], painter: Painter, anisotropy: number): THREE.Group {
  const group = new THREE.Group(), body = new Shape(), rail = new Shape(), { ground, graph } = city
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
      if (z - land < 2.5) continue
      const at = (u: number, v: number): Vec => [q.p[0] + c * u - t * v, q.p[1] + t * u + c * v], ring = [at(-0.8, -half), at(0.8, -half), at(0.8, half), at(-0.8, half)]
      // Not in the middle of a path or street that passes below, across the bridge or along it.
      if ([...graph.around(q.p, half + 12)].some((e) => { if (ground.decks.has(e.id) || e.src.kind === 'freeway') return false; const h = e.line.nearest(q.p), across = Math.abs(Math.sin(h.heading - q.heading)) > 0.3; return h.d < (across ? e.section.left : Math.max(e.section.left, e.section.right)) + half + (across ? 1 : 0) })) continue
      ring.forEach((p, i) => { const o = ring[(i + 1) % 4]; body.quad([p, land - 1], [o, land - 1], [o, z], [p, z]) })
    }
  }
  for (const { a, b, za, zb } of rails) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2)), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L
    for (const [lo, hi] of [[1.02, 1.12], [0.6, 0.64], [0.2, 0.24]]) rail.quad([a, za + lo], [b, zb + lo], [b, zb + hi], [a, za + hi])
    for (let i = 0; i < n; i++) { const s = (L * i) / n, p: Vec = [a[0] + ux * s, a[1] + uy * s], o: Vec = [p[0] + ux * 0.08, p[1] + uy * 0.08], z = za + ((zb - za) * i) / n; rail.quad([p, z], [o, z], [o, z + 1.1], [p, z + 1.1]) }
  }
  if (body.pos.length) group.add(body.mesh('#a9a69d'))
  if (rail.pos.length) group.add(rail.mesh('#6c757b'))
  return group
}
/** The roadway: painted from the same lanes as the streets, on one long picture that follows the bridge. */
function top(city: City, d: Deck, painter: Painter, anisotropy: number): THREE.Mesh {
  const { line } = d, a = line.pts[0], b = line.pts[line.pts.length - 1], turn = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(turn), t = Math.sin(turn), flat = (p: Vec): Vec => [(p[0] - a[0]) * c + (p[1] - a[1]) * t, -(p[0] - a[0]) * t + (p[1] - a[1]) * c]
  const n = Math.max(2, Math.round(line.length / 4)), across = 3, rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: across + 1 }, (_, k) => line.place((line.length * i) / n, -d.right + ((d.left + d.right) * k) / across).p)), all = rows.flat().map(flat)
  const x0 = Math.min(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), w = Math.max(...all.map((p) => p[0])) - x0, h = Math.max(...all.map((p) => p[1])) - y0, k = Math.min(12, 4096 / w, 4096 / h)
  const canvas = document.createElement('canvas'); canvas.width = Math.ceil(w * k); canvas.height = Math.ceil(h * k)
  // World metres to the picture: turn the bridge level, then y up.
  painter.deck(canvas.getContext('2d')!, city.graph.edges[d.edge], [k * c, k * t, k * t, -k * c, -k * (a[0] * c + a[1] * t + x0), canvas.height - k * (a[0] * t - a[1] * c - y0)], k, canvas.width, canvas.height)
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], ids: number[] = []
  rows.forEach((row, i) => row.forEach((p, j) => {
    const q = flat(p); pos.push(p[0], city.ground.on(d.edge, p) + (city.graph.edges[d.edge].src.kind === 'path' ? 0.015 : 0), -p[1]); nor.push(0, 1, 0); uv.push(((q[0] - x0) * k) / canvas.width, ((q[1] - y0) * k) / canvas.height)
    if (i < n && j < across) { const o = i * (across + 1) + j; ids.push(o, o + across + 1, o + across + 2, o, o + across + 2, o + 1) }
  }))
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ids)
  const m = new THREE.Mesh(g, roadMaterial(map, THREE.DoubleSide)); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false
  return m
}
