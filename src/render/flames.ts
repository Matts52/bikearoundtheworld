// The three Flame Towers: smooth faces of glass that meet in crisp edges, a point that stands over one corner of the outline, and lines of light after dark.
// Where they stand, their outlines and heights are the pack's (streets.landmarks). The shape above the outline is our own model, made after looking at dated photos on Wikimedia Commons: 2013, 2015, 2016, 2024 and 2025. No photo is stored or copied.
// INVENTED: how fast each tower narrows (read off photos by eye), the size of its panes and their shades, which hatches in the dark band stand open, and how the light moves. The light is red because it is in the photo of 2015; in the city it changes.
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraViewMatrix, clamp, float, floor, Fn, fract, fwidth, hash as chanceOf, max, mix, normalWorldGeometry, positionWorld, smoothstep, step, texture, uv, vec2, vec3 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import type { City } from '../world/city.ts'
import { outline, roofOf } from '../world/fronts.ts'
import type { Landmark } from '../world/pack.ts'
import { air, noise, time } from './air.ts'
import { rounded, type P3 } from './shell.ts'

type N = any // a node of three's shading language

/** A smooth line through points given from left to right. */
const curve = (at: [number, number][]) => (x: number) => {
  let i = 0; while (i < at.length - 2 && at[i + 1][0] < x) i++
  const slope = (k: number) => { const a = at[Math.max(0, k - 1)], b = at[Math.min(at.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) }, [x0, y0] = at[i], [x1, y1] = at[i + 1], w = x1 - x0, t = Math.min(1, Math.max(0, (x - x0) / w))
  return y0 + (y1 - y0) * t * t * (3 - 2 * t) + w * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
}
/** By share of the height. The outer edge swells a little, leans in, and stands upright again under the point. (0 is the inner foot, 1 the outer corner.) */
const EDGE = curve([[0, 0.985], [0.14, 1], [0.38, 0.965], [0.6, 0.885], [0.79, 0.795], [0.9, 0.765], [1, 0.76]])
/** The inner face sweeps out at the foot like a skirt, climbs almost straight, and rolls over to the point. */
const BACK = curve([[0, 0], [0.08, 0.06], [0.2, 0.115], [0.4, 0.165], [0.6, 0.205], [0.78, 0.262], [0.87, 0.33], [0.93, 0.43], [0.97, 0.55], [1, 0.76]])
/** Across, it stays broad almost to the top. */
const WIDE = curve([[0, 1], [0.25, 0.985], [0.5, 0.9], [0.77, 0.75], [0.89, 0.64], [0.95, 0.5], [0.985, 0.29], [1, 0]])
const FLOOR = 3.9, PANE = 3.2, GAP = 3.6, ROWS = 44

/** `hub` is the middle of the group: the points stand away from it. */
export function flame(l: Landmark, city: City, hub: Vec): THREE.Mesh {
  const { ring, sharp } = rounded(outline(l.pts), GAP), { low, top } = roofOf(city.ground, l.pts, l.h), z0 = low - 1, tall = top - z0, n = ring.length
  const tip = ring.reduce((best, p, i) => (sharp[i] && dist(p, hub) > dist(best, hub) ? p : best), hub), mid: Vec = [ring.reduce((t, p) => t + p[0], 0) / n, ring.reduce((t, p) => t + p[1], 0) / n], L = dist(tip, mid), u: Vec = [(tip[0] - mid[0]) / L, (tip[1] - mid[1]) / L]
  const along = ring.map((p) => (p[0] - tip[0]) * u[0] + (p[1] - tip[1]) * u[1]), across = ring.map((p) => (p[1] - tip[1]) * u[0] - (p[0] - tip[0]) * u[1]), back = Math.min(...along), deep = -back
  // Rows lie closer together near the top, where the shape turns fastest.
  const share = (k: number) => 1 - (1 - k / ROWS) ** 1.45
  const at = (i: number, f: number): P3 => { const a = BACK(f), e = back + deep * (a + ((along[i] - back) / deep) * (EDGE(f) - a)), v = across[i] * WIDE(f); return [tip[0] + e * u[0] - v * u[1], tip[1] + e * u[1] + v * u[0], z0 + tall * f] }
  const pos: number[] = [], nor: number[] = [], grid: number[] = [], ids: number[] = [], corners = ring.flatMap((_, i) => (sharp[i] ? [i] : [])); if (!corners.length) corners.push(0)
  // A face runs from one sharp corner to the next and is smooth in between.
  corners.forEach((from, face) => {
    const to = corners[(face + 1) % corners.length], m = ((to - from + n - 1) % n) + 1, columns = m + 1, first = pos.length / 3, run = [0]
    for (let c = 1; c <= m; c++) run.push(run[c - 1] + dist(ring[(from + c - 1) % n], ring[(from + c) % n]))
    const panes = Math.max(1, Math.round(run[m] / PANE)), p = Array.from({ length: ROWS + 1 }, (_, k) => run.map((_, c) => at((from + c) % n, share(k))))
    for (let k = 0; k <= ROWS; k++) for (let c = 0; c <= m; c++) {
      // The top row is one point: it takes the slant of the row under it.
      const r = Math.min(k, ROWS - 1), a = p[r][Math.max(0, c - 1)], b = p[r][Math.min(m, c + 1)], d = p[Math.max(0, r - 1)][c], e = p[r + 1][c], x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [e[0] - d[0], e[1] - d[1], e[2] - d[2]]
      const nx = x[1] * y[2] - x[2] * y[1], ny = x[2] * y[0] - x[0] * y[2], nz = x[0] * y[1] - x[1] * y[0], size = Math.hypot(nx, ny, nz) || 1, q = p[k][c]
      pos.push(q[0], q[2], -q[1]); nor.push(nx / size, nz / size, -ny / size); grid.push((run[c] / run[m]) * panes + face * 100, tall * share(k))
      if (k < ROWS && c < m) { const i = first + k * columns + c; ids.push(i, i + 1, i + columns + 1); if (k < ROWS - 1) ids.push(i, i + columns + 1, i + columns) }
    }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(grid, 2)); g.setAttribute('tall', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(tall), 1)); g.setIndex(ids); g.computeBoundingSphere()
  const mesh = new THREE.Mesh(g, glass()); mesh.name = l.name; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false
  return mesh
}

/** The share of a dot that a line covers. Lines lie at whole numbers and are `half` wide to each side; from afar they fade to an even tone and never shimmer. */
export const line = (x: N, half: number): N => { const w = fwidth(x).max(0.0001), d = abs(fract(x.add(0.5)).sub(0.5)); return mix(clamp(float(half).sub(d).div(w).add(0.5), 0, 1).mul(clamp(float(half * 2).div(w), 0, 1)), float(half * 2), smoothstep(0.4, 1, w)) }
/** The same for one stretch, from `a` to `b` metres up. */
const stretch = (y: N, a: N, b: N): N => { const w = fwidth(y).max(0.0001); return clamp(b.min(y.add(w.mul(0.5))).sub(a.max(y.sub(w.mul(0.5)))).div(w), 0, 1) }

let made: THREE.MeshStandardNodeMaterial | null = null
/** One material for all three. */
function glass(): THREE.MeshStandardNodeMaterial {
  if (made) return made
  const m = made = new THREE.MeshStandardNodeMaterial(), at: N = uv(), tall: N = attribute('tall', 'float'), y: N = at.y, storey: N = y.div(FLOOR), cell: N = floor(vec2(at.x, storey)), seed: N = cell.x.mul(131).add(cell.y).add(floor(tall).mul(7))
  const some: N = chanceOf(seed), clear: N = float(1).sub(smoothstep(0.3, 0.9, max(fwidth(at.x), fwidth(storey))))
  const joints: N = max(line(at.x, 0.022), line(storey, 0.032)).max(line(at.x.mul(2), 0.022).mul(0.45))
  // Two dark lines round it at about 0.79 of the height, with hatches between them, some open.
  const mark: N = tall.mul(0.79), hatch: N = stretch(y, mark.sub(3.1), mark).mul(step(0.74, chanceOf(cell.x.add(floor(tall).mul(3))))), dark: N = stretch(y, mark, mark.add(1.3)).max(stretch(y, mark.sub(3.7), mark.sub(3.1))).max(hatch)
  const foot: N = float(1).sub(smoothstep(12, 34, y)), cloud: N = (texture(noise, vec2(at.x.mul(0.021), y.mul(0.0045))) as N).r
  m.colorNode = Fn(() => {
    const pane = mix(vec3(0.32, 0.5, 0.58), vec3(0.44, 0.61, 0.67), cloud).mul(some.sub(0.5).mul(0.1).mul(clear).add(1)).mul(float(1).sub(step(0.975, some).mul(clear).mul(0.18)))
    return mix(mix(pane, vec3(0.13, 0.19, 0.22), foot.mul(0.5)), vec3(0.09, 0.12, 0.14), joints.mul(0.62)).mul(float(1).sub(dark.mul(0.9))).mul(float(1).sub(air.night.mul(0.72)))
  })()
  m.metalnessNode = float(0.72).mul(float(1).sub(dark)); m.roughnessNode = mix(mix(float(0.13), float(0.3), air.night), float(0.6), joints.mul(0.5).max(dark))
  // No pane hangs quite straight, so each shows a slightly different piece of the sky.
  const tilt: N = vec3(some, chanceOf(seed.add(17)), chanceOf(seed.add(41))).sub(0.5).mul(0.018).mul(clear)
  m.normalNode = ((normalWorldGeometry as N).add(tilt).normalize() as N).transformDirection(cameraViewMatrix)
  // After dark a line of lamps on every floor shows a slow fire that climbs.
  const t: N = time.mul(air.drift), wave: N = (texture(noise, vec2(at.x.mul(0.017).add(positionWorld.x.mul(0.0007)), y.mul(0.0032).sub(t.mul(0.018)))) as N).r, fire: N = smoothstep(0.32, 0.6, wave.sub(y.div(tall).mul(0.16)).add(0.06))
  m.emissiveNode = mix(vec3(0.55, 0.008, 0.006), vec3(1, 0.07, 0.01), fire).mul(line(storey, 0.09)).mul(fire.mul(0.88).add(0.12)).mul(float(1).sub(dark)).mul(smoothstep(0.35, 0.9, air.night)).mul(1.1)
  return m
}
