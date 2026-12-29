// What the air and the light do, shared by every material: time of day, wind, reflections, and seeing past what hides the rider. The sky itself is in sky.ts.
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, clamp, dot, equirectUV, float, Fn, fract, mix, normalWorld, positionLocal, positionWorld, renderGroup, screenCoordinate, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { rng } from '../geo/random.ts'

/** What a part is made of, kept on each corner of the small models. */
export const PART = { matt: 0, lamp: 1, leaf: 3 } as const

/** Seconds that the wind has blown and the water has run. The view moves it on, and stops it with the world: three's own `time` goes on while the game is paused. */
export const clock = { now: 0 }
export const time = uniform(0).setGroup(renderGroup).onRenderUpdate(() => clock.now)
/** Values every material reads. The view sets them; materials never need rebuilding when the light changes. */
export const air = {
  night: uniform(0), sway: uniform(1), rider: uniform(new THREE.Vector3()), top: uniform(new THREE.Color()), middle: uniform(new THREE.Color()), haze: uniform(new THREE.Color()),
  /** The way to the sun, or by night to the moon, and what it gives. */ sun: uniform(new THREE.Vector3(0, 1, 0)), sunColour: uniform(new THREE.Color()), drift: uniform(1), bank: uniform(1), clear: uniform(100), hidden: uniform(12000),
  /** Takes a place in the world to a box from -1 to 1 round the vehicle the camera is inside, or to nowhere. */
  inside: uniform(new THREE.Matrix4()),
}
/** The sky with the ground below it, all round and without the sun, as sky.ts bakes it: it lights the city, and shiny things show it. */
export const lightOf = (() => { const t = new THREE.DataTexture(new Uint16Array(512 * 256 * 4), 512, 256, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.LinearSRGBColorSpace; return { value: t } })()
/** Nothing is inside this one. */
export const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(9, 9, 9); air.inside.value.copy(NOWHERE)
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

/** What a shiny surface shows, by the way it faces: the photographed sky, a line of house fronts that is the same everywhere, and the road. */
export const mirrored = Fn(() => texture(lightOf.value, equirectUV(positionWorld.sub(cameraPosition).normalize().reflect(normalWorld))).rgb)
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

