// A river from end to end as one sheet: level from bank to bank, falling only downstream, and running that way. The ground leaves its place open (land.ts), so there is no near water and far water to disagree.
// Where it runs and how high it stands are records. How fast it runs, how high its waves are and how white it is under the weir are INVENTED: nobody measured them, and nothing here says how the real river is today.
import * as THREE from 'three/webgpu'
import { attribute, cameraPosition, float, mix, positionWorld, smoothstep, texture, varying, vec2, vec3 } from 'three/tsl'
import type { Vec } from '../geo/coords.ts'
import { Line } from '../geo/polyline.ts'
import type { Flow } from '../world/pack.ts'
import { dry } from './snow.ts'
import { air, noise, time } from './air.ts'
import { leanUp, waterColour, waterRough, waves } from './ground.ts'

type N = any // a node of three's shading language
/** Metres a second. */
const SPEED = 1
/** Waves here against those of the open sea. */
const CALM = 0.42
/** The sheet goes this far under the banks, metres, and this far in from them it is shallow. */
const UNDER = 9, SHALLOW = 16
/** Metres of white water below a weir. */
const CHURN = 70

/** How far a river reaches to each side of points along its middle, by where a line across it leaves its rings for the last time. */
function banks(rings: Vec[][], line: Line, at: number[]): [number, number][] {
  const out = at.map((): [number, number] => [0, 0]), sides: [Vec, Vec][] = rings.filter((r) => r.length > 2).flatMap((r) => r.map((a, i): [Vec, Vec] => [a, r[(i + 1) % r.length]]))
  at.forEach((s, k) => {
    const { p, heading } = line.place(s), ux = Math.cos(heading), uy = Math.sin(heading), hits: number[] = []
    for (const [a, b] of sides) {
      const da = (a[0] - p[0]) * ux + (a[1] - p[1]) * uy, db = (b[0] - p[0]) * ux + (b[1] - p[1]) * uy; if (da > 0 === db > 0) continue
      const t = da / (da - db), q = -(a[0] + (b[0] - a[0]) * t - p[0]) * uy + (a[1] + (b[1] - a[1]) * t - p[1]) * ux; if (Math.abs(q) < WIDEST) hits.push(q)
    }
    out[k] = [Math.max(20, ...hits), Math.min(-20, ...hits)]
  })
  return out
}
/** Nothing further from the middle than this belongs to the same reach, metres: past a bend the line meets the river again. */
const WIDEST = 620
/** The sheet: across it, bank, shallows, middle, shallows, bank. `way` is where a place lies in the river, metres downstream and to the left, `run` the way downstream, `sort` how shallow and how white it is. */
export function riverShape(rings: Vec[][], { line: pts, z }: Flow): THREE.BufferGeometry {
  const line = new Line(pts), stops: number[] = [], STEP = 25
  line.at.forEach((s, i) => { if (i) { const n = Math.max(1, Math.round((s - line.at[i - 1]) / STEP)); for (let k = 1; k < n; k++) stops.push(line.at[i - 1] + ((s - line.at[i - 1]) * k) / n) } stops.push(s) })
  const level = (s: number) => { let i = 0; while (i < z.length - 2 && line.at[i + 1] < s) i++; return z[i] + ((z[i + 1] - z[i]) * (s - line.at[i])) / (line.at[i + 1] - line.at[i]) }
  // A fall between two points close together is a weir.
  const falls = z.flatMap((h, i) => (i && z[i - 1] - h > 0.5 && line.at[i] - line.at[i - 1] < 20 ? [line.at[i - 1]] : []))
  const wide = banks(rings, line, stops).map((_, i, all): [number, number] => { const by = all.slice(Math.max(0, i - 1), i + 2); return [Math.max(...by.map((b) => b[0])) + UNDER, Math.min(...by.map((b) => b[1])) - UNDER] })
  const COLS = 5, n = stops.length * COLS, pos = new Float32Array(n * 3), up = new Float32Array(n * 3), way = new Float32Array(n * 2), run = new Float32Array(n * 2), sort = new Float32Array(n * 2), ids: number[] = []
  stops.forEach((s, i) => {
    // The way across turns smoothly, or the sheet would fold inside a bend.
    const a = line.place(Math.max(0, s - 60)).p, b = line.place(Math.min(line.length, s + 60)).p, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, { p } = line.place(s), [l, r] = wide[i], h = level(s), white = Math.max(0, ...falls.map((f) => (s < f ? 0 : s < f + 1 ? 0.6 : Math.max(0, 1 - (s - f) / CHURN))))
    for (const [k, t] of [l, l - UNDER - SHALLOW, 0, r + UNDER + SHALLOW, r].entries()) {
      const v = i * COLS + k, o = (v - COLS) * 3; let x = p[0] - uy * t, y = p[1] + ux * t
      // On the inside of a sharp bend an edge would run backwards: it waits there.
      if (i && (x - pos[o]) * ux + (y + pos[o + 2]) * uy < 0) { x = pos[o]; y = -pos[o + 2] }
      pos.set([x, h, -y], v * 3); up.set([0, 1, 0], v * 3); way.set([s, t], v * 2); run.set([ux, uy], v * 2); sort.set([k === 0 || k === COLS - 1 ? 1 : 0, white], v * 2)
      if (i && k) { const q = v - COLS - 1; ids.push(q, q + 1, v, q, v, v - 1) }
    }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); g.setAttribute('way', new THREE.BufferAttribute(way, 2)); g.setAttribute('run', new THREE.BufferAttribute(run, 2)); g.setAttribute('sort', new THREE.BufferAttribute(sort, 2)); g.setIndex(ids); g.computeBoundingSphere()
  return g
}
export function riverSheet(rings: Vec[][], flow: Flow): THREE.Mesh {
  const m = dry(new THREE.MeshStandardNodeMaterial()), off: N = positionWorld.sub(cameraPosition).length(), way: N = varying(attribute('way', 'vec2') as N), run: N = varying(attribute('run', 'vec2') as N), sort: N = varying(attribute('sort', 'vec2') as N)
  const gone: N = time.mul(air.drift).mul(SPEED), at: N = vec2(way.x, way.y), s: N = (waves(at, off, vec2(gone, 0)) as N).mul(sort.y.mul(1.6).add(CALM)).toVar()
  // From along and across the river to east and south.
  const lean: N = vec2(run.x.mul(s.x).sub(run.y.mul(s.y)), run.y.mul(s.x).add(run.x.mul(s.y)).negate())
  // Under the weir the water breaks: white where two moving patterns meet, less of it with every metre.
  const torn: N = (texture(noise, at.sub(vec2(gone.mul(2.2), 0)).mul(vec2(0.031, 0.09))) as N).r.mul(0.6).add((texture(noise, at.sub(vec2(gone.mul(1.5), 0)).mul(0.13)) as N).g.mul(0.5)), foam: N = smoothstep(0.78, 0.98, torn.add(sort.y.mul(0.62))).mul(smoothstep(0, 0.12, sort.y))
  m.colorNode = mix(mix(waterColour(s), vec3(0.052, 0.054, 0.036), smoothstep(0.15, 1, sort.x).mul(0.75)), vec3(0.62, 0.65, 0.64), foam)
  m.normalNode = leanUp(lean); m.roughnessNode = mix(waterRough(off), float(0.85), foam); m.metalnessNode = float(0)
  const mesh = new THREE.Mesh(riverShape(rings, flow), m); mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.name = 'river'
  return mesh
}
