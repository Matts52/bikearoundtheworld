// What the air and the light do, shared by every material: time of day, wind, haze, reflections, and seeing past what hides the rider.
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, clamp, color, dot, float, Fn, fract, mix, normalWorld, positionLocal, positionWorld, screenCoordinate, smoothstep, texture, time, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { rng } from '../geo/random.ts'
import type { Sky } from './presets.ts'

/** What a part is made of, kept on each corner of the small models. */
export const PART = { matt: 0, lamp: 1, leaf: 3 } as const

/** Values every material reads. The view sets them; materials never need rebuilding when the light changes. */
export const air = {
  night: uniform(0), sway: uniform(1), rider: uniform(new THREE.Vector3()), top: uniform(new THREE.Color()), middle: uniform(new THREE.Color()), haze: uniform(new THREE.Color()),
  cloud: uniform(new THREE.Color()), cover: uniform(0.4), sun: uniform(new THREE.Vector3(0, 1, 0)), sunColour: uniform(new THREE.Color()), drift: uniform(1), bank: uniform(1), clear: uniform(260), hidden: uniform(3800),
  /** Takes a place in the world to a box from -1 to 1 round the vehicle the camera is inside, or to nowhere. */
  inside: uniform(new THREE.Matrix4()),
}
/** Nothing is inside this one. */
export const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(9, 9, 9); air.inside.value.copy(NOWHERE)
export function setAir(s: Sky) {
  air.night.value = s.night; air.top.value.set(s.top); air.middle.value.set(s.middle); air.haze.value.set(s.haze); air.cloud.value.set(s.cloud); air.cover.value = s.cover; air.clear.value = s.clear; air.hidden.value = s.hidden
  air.sun.value.set(...s.sun).normalize(); air.sunColour.value.set(s.sunColour)
}

/** One repeating picture of soft noise: r broad, g fine. Cheaper than working noise out for every dot on the screen. */
export const noise = (() => {
  const n = 256, data = new Uint8Array(n * n * 4), chance = rng(77)
  const layer = (cells: number) => { const g = Float32Array.from({ length: cells * cells }, () => chance()); return (x: number, y: number) => { const u = (x / n) * cells, v = (y / n) * cells, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), at = (p: number, q: number) => g[(q % cells) * cells + (p % cells)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b } }
  const broad = [4, 8, 16, 32, 64].map(layer), fine = [32, 64, 128].map(layer)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = broad.reduce((t, f, i) => t + f(x, y) / 2 ** i, 0) / 1.94, g = fine.reduce((t, f, i) => t + f(x, y) / 1.4 ** i, 0) / 2.22
    data.set([r * 255, g * 255, chance() * 255, 255], (y * n + x) * 4)
  }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true
  return t
})()

/** What a shiny surface shows of the sky, by the way it faces. */
export const mirrored = Fn(() => {
  const look = positionWorld.sub(cameraPosition).normalize(), up = look.reflect(normalWorld).y
  return mix(air.haze.mul(0.35), mix(air.haze, air.middle, smoothstep(0.1, 0.6, up)), smoothstep(-0.12, 0.16, up))
})
/** Shine at a shallow angle. */
export const rim = Fn(() => { const f = float(1).sub(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs()); return f.mul(f).mul(f) })

/** False for dots of a thing that stands between the camera and the rider, or right at the lens. `least` is the share that always stays. */
export const clearOfRider = (least: number) => Fn(() => {
  const way = air.rider.sub(cameraPosition), from = positionWorld.sub(cameraPosition), t = clamp(dot(from, way).div(dot(way, way)), 0, 1)
  const beside = smoothstep(0.55, 1.15, from.sub(way.mul(t)).length()), beyond = smoothstep(0.9, 1, t), lens = smoothstep(1, 3.4, from.length())
  const keep = beside.max(beyond).min(lens).max(least), speck = fract(fract(dot(screenCoordinate, vec2(0.06711056, 0.00583715))).mul(52.9829189))
  return keep.greaterThan(speck)
})()

/** True for all of a vehicle but the one the camera is inside: from in there its half-faded walls are a grey veil over everything. */
export const outOfView = Fn(() => { const p = abs(air.inside.mul(vec4(positionWorld, 1)).xyz); return p.x.max(p.y).max(p.z).greaterThan(1) })

/** The one material for small models: colour by corner, with lamps that light up. */
export function modelMaterial(o: { least?: number; leaves?: boolean; /** Seen only from afar: no broken edges, no wind and nothing to see past, which costs far less to draw. */ far?: boolean } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: o.leaves ? THREE.DoubleSide : THREE.FrontSide }), part = attribute<'float'>('part', 'float'), own = attribute<'vec3'>('color', 'vec3')
  const is = (k: number) => part.sub(k).abs().lessThan(0.5).select(float(1), float(0))
  if (o.leaves && o.far) {
    m.colorNode = vec3(mix(float(1), smoothstep(0.3, 0.7, texture(noise, vec2(positionWorld.x.add(positionWorld.z), positionWorld.y).mul(0.3)).g).mul(0.5).add(0.74), is(PART.leaf)))
  } else if (o.leaves) {
    // Broken edges and light and dark patches make a few round shapes read as leaves.
    const p = positionWorld, side = normalWorld.abs(), at = p.mul(0.42), speck = texture(noise, at.xy).g.mul(side.z).add(texture(noise, at.zy).g.mul(side.x)).add(texture(noise, at.xz).g.mul(side.y)).div(side.x.add(side.y).add(side.z)), facing = dot(normalWorld, cameraPosition.sub(p).normalize()).abs(), leaf = is(PART.leaf)
    m.colorNode = vec3(mix(float(1), smoothstep(0.3, 0.7, speck).mul(0.5).add(0.74), leaf))
    m.maskNode = clearOfRider(o.least ?? 0.12).and(facing.greaterThan(smoothstep(0.38, 0.62, speck).mul(0.42).mul(leaf)))
    const wind = positionLocal, gust = time.mul(1.3).add(wind.x.mul(0.21)).add(wind.z.mul(0.17)).sin().add(time.mul(3.1).add(wind.x).add(wind.y).sin().mul(0.35))
    m.positionNode = positionLocal.add(vec3(1, 0, 0.6).mul(gust).mul(leaf).mul(air.sway).mul(0.05))
    m.maskShadowNode = float(1).greaterThan(0)
  } else {
    m.emissiveNode = own.mul(is(PART.lamp)).mul(air.night.mul(1.5))
    if (o.least !== undefined) { m.maskNode = clearOfRider(o.least); m.maskShadowNode = float(1).greaterThan(0) }
  }
  return m
}

/** The dome: haze, blue, sun, clouds that drift, and the bank of fog that waits to the west. */
export function skyDome() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })
  m.colorNode = Fn(() => {
    const d = positionLocal.normalize(), up = d.y.max(0), sunward = dot(d, air.sun).max(0)
    const base = mix(mix(air.haze, air.middle, smoothstep(0, 0.22, up)), air.top, smoothstep(0.18, 0.85, up))
    const lit = base.add(air.sunColour.mul(sunward.pow(6).mul(0.16).add(sunward.pow(900).mul(1.6)).mul(float(1.15).sub(air.cover).max(0))))
    // Clouds lie on a flat ceiling, so they crowd together towards the horizon as real ones do.
    const at = d.xz.div(up.add(0.13)).mul(0.055).add(vec2(0.0011, 0.0004).mul(time).mul(air.drift)), thick = texture(noise, at).r.mul(0.72).add(texture(noise, at.mul(3.7)).r.mul(0.28)), shade = texture(noise, at.add(air.sun.xz.mul(0.012))).r
    const edge = float(0.62).sub(air.cover.mul(0.32)), cloud = smoothstep(edge, edge.add(0.13), thick).mul(smoothstep(0.03, 0.2, up))
    const body = mix(air.cloud, mix(air.middle, air.cloud, 0.45), smoothstep(-0.05, 0.12, shade.sub(edge)))
    const west = smoothstep(0.1, 0.8, d.x.negate()), bank = float(1).sub(smoothstep(0.02, 0.085, up.add(texture(noise, vec2(d.z.mul(1.1).add(time.mul(0.0008).mul(air.drift)), 0.3)).r.sub(0.5).mul(0.11)))).mul(west)
    return mix(mix(lit, body, cloud.mul(0.88)), mix(air.haze, color('#ffffff'), 0.35), bank.mul(0.85).mul(air.bank))
  })()
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), m); mesh.renderOrder = -1; mesh.frustumCulled = false
  return mesh
}
