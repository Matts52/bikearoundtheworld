// Buildings: footprints and roof heights are the city's (2010). Windows, bays, colours and shop fronts are INVENTED to look like the neighbourhood.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { angleDiff, area, clamp } from '../geo/polyline.ts'
import { rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'

const CHUNK = 220, STOREY = 3.2, GROUND = 3.5
const PAINTS = ['#e9dfc8', '#dfe3dc', '#c9d6d9', '#e8cfb4', '#d9b8a0', '#b9c7b0', '#e6d9a8', '#cfa9a0', '#a9bccb', '#f0ebe0', '#d8d2c4', '#b6a897', '#c5cbb8', '#e2c4c0', '#9fb1a6', '#d2c19a']
const PLAIN = ['#b9b2a6', '#a7a5a0', '#c2bcae', '#9f9a92', '#b0a79a']
type Style = 'house' | 'block' | 'shop' | 'garage' | 'plain'

class Mesher {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []
  quad(a: Vec, b: Vec, z0: number, z1: number, c: THREE.Color, bays: number, storeys: number, z0b = z0) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L
    const P = [[a[0], z0, a[1], 0, 0], [b[0], z0b, b[1], bays, 0], [b[0], z1, b[1], bays, storeys], [a[0], z1, a[1], 0, storeys]]
    for (const i of [0, 1, 2, 0, 2, 3]) { const p = P[i]; this.pos.push(p[0], p[1], -p[2]); this.nor.push(nx, 0, -ny); this.uv.push(p[3], p[4]); this.col.push(c.r, c.g, c.b) }
  }
  flat(ring: Vec[], holes: Vec[][], z: number, c: THREE.Color, up = 1) {
    const v = (r: Vec[]) => r.map((p) => new THREE.Vector2(p[0], p[1])), all = [...ring, ...holes.flat()]
    for (const t of THREE.ShapeUtils.triangulateShape(v(ring), holes.map(v))) for (const i of up > 0 ? t : [t[0], t[2], t[1]]) { const p = all[i]; this.pos.push(p[0], z, -p[1]); this.nor.push(0, up, 0); this.uv.push(p[0] / 4, p[1] / 4); this.col.push(c.r, c.g, c.b) }
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.computeBoundingSphere()
    return g
  }
}

export function buildings(city: City, anisotropy: number): THREE.Group {
  const group = new THREE.Group(), chunks = new Map<string, Record<Style, Mesher>>(), looks = materials(anisotropy)
  const tint = new THREE.Color(), trim = new THREE.Color(), roof = new THREE.Color(), dull = new THREE.Color()
  city.data.buildings.forEach((b, id) => {
    const chance = rng(id * 2654435761), ccw = area(b.ring) > 0, ring = ccw ? b.ring : b.ring.slice().reverse()
    let low = Infinity, high = -Infinity, mean = 0
    for (const p of ring) { const z = city.ground.height(p[0], p[1]); low = Math.min(low, z); high = Math.max(high, z); mean += z / ring.length }
    const top = Math.max(mean + b.h, high + 2.2), base = low - 1, key = `${Math.floor(ring[0][0] / CHUNK)},${Math.floor(ring[0][1] / CHUNK)}`
    let m = chunks.get(key)
    if (!m) chunks.set(key, (m = { house: new Mesher(), block: new Mesher(), shop: new Mesher(), garage: new Mesher(), plain: new Mesher() }))
    const size = Math.abs(area(ring)), big = size > 700 || b.h > 17, paint = PAINTS[Math.floor(chance() * PAINTS.length)]
    tint.set(big ? PLAIN[Math.floor(chance() * PLAIN.length)] : paint).offsetHSL((chance() - 0.5) * 0.03, 0, (chance() - 0.5) * 0.06)
    trim.copy(tint).lerp(new THREE.Color('#ffffff'), 0.55); dull.copy(tint).lerp(new THREE.Color('#d8d2c6'), 0.35).multiplyScalar(0.92); roof.set(['#8d8a86', '#7d7b7a', '#a09a90', '#6f6d6e'][Math.floor(chance() * 4)])
    m.plain.flat(ring, b.holes ?? [], top, roof)
    for (const hole of b.holes ?? []) { const h = area(hole) > 0 ? hole.slice().reverse() : hole; h.forEach((p, i) => m!.plain.quad(p, h[(i + 1) % h.length], base, top, dull, 1, 1)) }
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (L < 0.05) return
      const mid: Vec = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], out = Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.PI / 2
      const street = L > 0.9 && b.h > 3.4 ? facing(city, mid, out) : null
      if (!street) { m!.plain.quad(a, c, base, top, dull, 1, 1); return }
      const z0 = Math.min(city.ground.height(a[0], a[1]), city.ground.height(c[0], c[1])), floor = Math.min(top - 0.3, Math.max(city.ground.height(a[0], a[1]), city.ground.height(c[0], c[1])) + GROUND - 0.5)
      const shops = ['primary', 'secondary', 'tertiary'].includes(street) && (big || (id * 7) % 10 < 6), bays = L < 1.6 ? 0.42 : Math.max(1, Math.round(L / (shops ? 3.6 : 3)))
      m![shops ? 'shop' : 'garage'].quad(a, c, z0 - 0.6, floor, tint, bays, 1)
      const upper = top - floor, storeys = Math.max(1, Math.round(upper / STOREY))
      if (upper > 0.4) m![big ? 'block' : 'house'].quad(a, c, floor, top, tint, big ? Math.max(1, Math.round(L / 3)) : bays, upper < 1.8 ? 0.25 : storeys)
      // Cornice.
      const ux = (c[0] - a[0]) / L, uy = (c[1] - a[1]) / L, nx = uy, ny = -ux, box = (s0: number, s1: number, d: number, lo: number, hi: number, slant: number, col: THREE.Color, style: Style) => {
        const at = (s: number, o: number): Vec => [a[0] + ux * s + nx * o, a[1] + uy * s + ny * o]
        const q = [at(s0, 0), at(s0 + slant, d), at(s1 - slant, d), at(s1, 0)], n = Math.max(1, Math.round((hi - lo) / STOREY))
        const lit = style === 'house'
        m![lit ? 'house' : 'plain'].quad(q[0], q[1], lo, hi, col, lit ? 0.5 : 1, lit ? n : 1); m![style].quad(q[1], q[2], lo, hi, col, 1, lit ? n : 1); m![lit ? 'house' : 'plain'].quad(q[2], q[3], lo, hi, col, lit ? 0.5 : 1, lit ? n : 1)
        m!.plain.flat(q, [], hi, trim); m!.plain.flat(q, [], lo, dull, -1)
      }
      if (!big && L > 1.6) box(0, L, 0.3, top - 0.45, top + 0.12, 0, trim, 'plain')
      // Bay windows. Many outlines already have the real ones; add them only where the outline is a plain box.
      if (!big && ring.length < 9 && upper > 2.6 && L > 4.6 && L < 26 && chance() < 0.8) for (let k = 0, n = Math.max(1, Math.floor(L / 7.5)); k < n; k++) { const centre = (L * (k + 0.5)) / n + (n === 1 && L < 9 ? (chance() < 0.5 ? -1 : 1) * clamp(L / 2 - 2, 0, 1) : 0); box(centre - 1.5, centre + 1.5, 0.75, floor + 0.1, top - 0.5, 0.55, tint, 'house') }
    })
  })
  for (const set of chunks.values()) for (const [style, mesher] of Object.entries(set)) if (mesher.pos.length) {
    const mesh = new THREE.Mesh(mesher.geometry(), looks[style as Style])
    mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false
    group.add(mesh)
  }
  return group
}
/** The class of street a wall looks onto, or null for back and side walls. */
function facing(city: City, p: Vec, out: number): string | null {
  let best: string | null = null, near = 24
  for (const e of city.graph.around(p, 24)) {
    if (e.src.kind !== 'street') continue
    const h = e.line.nearest(p)
    if (h.d < near && Math.abs(angleDiff(Math.atan2(h.p[1] - p[1], h.p[0] - p[0]), out)) < 1.15) { near = h.d; best = e.src.cls }
  }
  return best
}
function materials(anisotropy: number): Record<Style, THREE.Material> {
  const make = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d')!; g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); draw(g)
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy
    return new THREE.MeshLambertNodeMaterial({ map: t, vertexColors: true })
  }
  const glass = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    const s = g.createLinearGradient(x, y, x + w, y + h); s.addColorStop(0, '#5d7488'); s.addColorStop(0.5, '#3d4f60'); s.addColorStop(1, '#2f3c49')
    g.fillStyle = s; g.fillRect(x, y, w, h)
  }
  return {
    house: make(128, 128, (g) => {
      g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 128, 1)
      g.fillStyle = '#ffffff'; g.fillRect(30, 18, 68, 88); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(28, 105, 72, 5); g.fillRect(28, 16, 72, 2)
      glass(g, 38, 26, 52, 36); glass(g, 38, 66, 52, 34)
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 124, 128, 4)
    }),
    block: make(128, 128, (g) => { glass(g, 18, 26, 92, 66); g.fillStyle = '#e8e6e0'; g.fillRect(62, 26, 4, 66); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 122, 128, 6) }),
    shop: make(128, 128, (g) => {
      g.fillStyle = '#6a655e'; g.fillRect(0, 34, 128, 94); glass(g, 6, 42, 78, 70); glass(g, 90, 42, 32, 82)
      g.fillStyle = '#d8cfbd'; g.fillRect(0, 12, 128, 22); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 33, 128, 4)
    }),
    garage: make(128, 128, (g) => {
      g.fillStyle = '#d6d2ca'; g.fillRect(12, 44, 68, 84); g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 60; y < 128; y += 16) g.fillRect(12, y, 68, 2)
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.strokeRect(12, 44, 68, 84)
      g.fillStyle = '#6e4f3a'; g.fillRect(92, 38, 26, 90); glass(g, 97, 46, 16, 26); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, 128, 5)
    }),
    plain: new THREE.MeshLambertNodeMaterial({ vertexColors: true }),
  }
}
