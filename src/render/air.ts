// What the air and the light do, shared by every material: time of day, wind, reflections, and seeing past what hides the rider. The sky itself is in sky.ts.
import * as THREE from 'three/webgpu'
import { abs, attribute, cameraPosition, clamp, dot, equirectUV, exp, float, Fn, fract, If, Loop, mix, normalWorld, positionLocal, positionWorld, renderGroup, screenCoordinate, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { rng } from '../geo/random.ts'
import { NEAR_BANK } from './presets.ts'

/** What a part is made of, kept on each corner of the small models. */
export const PART = { matt: 0, lamp: 1, leaf: 3 } as const

/** Seconds that the wind has blown and the water has run. The view moves it on, and stops it with the world: three's own `time` goes on while the game is paused. */
export const clock = { now: 0 }
export const time = uniform(0).setGroup(renderGroup).onRenderUpdate(() => clock.now)
/** A value that is the same for the whole picture. Without this, three compares and sends it again for every object drawn: a dozen of them cost most of a millisecond a frame. */
export const shared = ((v: any) => (uniform(v) as any).setGroup(renderGroup)) as unknown as typeof uniform
/** Values every material reads. The view sets them; materials never need rebuilding when the light changes. */
export const air = {
  night: shared(0), sway: shared(1), rider: shared(new THREE.Vector3()), top: shared(new THREE.Color()), middle: shared(new THREE.Color()), haze: shared(new THREE.Color()),
  /** The way to the sun, or by night to the moon, and what it gives. */ sun: shared(new THREE.Vector3(0, 1, 0)), sunColour: shared(new THREE.Color()), drift: shared(1), bank: shared(1), clear: shared(100), hidden: shared(12000),
  /** Weather. `bed`: the underside of the drifting layer in the west and in the east, its top, and where the east begins; `slope`: metres over which its underside climbs. `lit`: its colour. `beat` moves the grain of each frame, 0 where frames are not laid over one another. */
  bankThick: shared(0), bed: shared(new THREE.Vector4()), slope: shared(1), lit: shared(new THREE.Color()), beat: shared(0), white: shared(0),
  /** Takes a place in the world to a box from -1 to 1 round the vehicle the camera is inside, or to nowhere. */
  inside: shared(new THREE.Matrix4()),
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

/** What stands at `p`, or in the far sky, as the drifting layer of fog or dust leaves it: a few looks along the way there, scattered from dot to dot, so that few are enough. */
export const banked = (Fn as any)(([colour, p]: any[]) => {
  const out: any = vec3(colour).toVar()
  If(air.bankThick.greaterThan(0), () => {
    const way: any = p.sub(cameraPosition).toVar(), long: any = way.length().toVar(), y0: any = cameraPosition.y, up: any = way.y.div(long).toVar(), slant: any = up.abs().max(1e-4).mul(up.lessThan(0).select(float(-1), float(1)))
    // Only the part of the way that lies between the lowest underside and the highest top.
    const low: any = air.bed.x.min(air.bed.y).sub(60).sub(y0).div(slant), high: any = air.bed.z.add(60).sub(y0).div(slant), from: any = low.min(high).max(NEAR_BANK).toVar(), to: any = low.max(high).min(long).min(5000).toVar()
    If(to.greaterThan(from), () => {
      const grain: any = fract(fract(dot(screenCoordinate.add(air.beat.mul(5.588)), vec2(0.06711056, 0.00583715))).mul(52.9829189)), hid: any = float(0).toVar(), light: any = float(0).toVar(), ray: any = way.div(long)
      Loop(LOOKS, ({ i: n0 }: { i: any }) => {
        // Closer together near the eye.
        const at = (k: any): any => from.add(to.sub(from).mul(k.mul(k))), i: any = float(n0).toVar(), t: any = at(grain.add(i).div(LOOKS)), step: any = at(i.add(1).div(LOOKS)).sub(at(i.div(LOOKS))), q: any = cameraPosition.add(ray.mul(t)).toVar()
        const n: any = (texture(noise, q.xz.add(vec2(q.y.mul(0.8), q.y.mul(-0.5))).sub(vec2(9, 2.5).mul(time.mul(air.drift))).mul(0.00062)) as any).level(0).r.toVar(), swell: any = n.sub(0.5).mul(air.bed.z.sub(air.bed.y).mul(0.75).min(190))
        const east: any = smoothstep(air.bed.w.sub(air.slope), air.bed.w, q.x), foot: any = mix(air.bed.x, air.bed.y, east).sub(swell), soft = 28
        const here: any = smoothstep(foot.sub(soft), foot.add(soft), q.y).mul(smoothstep(air.bed.z.add(swell).add(soft), air.bed.z.add(swell).sub(soft), q.y)).mul(smoothstep(0.3, 0.46, n)).mul(smoothstep(air.bed.w.add(500), air.bed.w.sub(500), q.x.add(swell.mul(5)))).mul(air.bankThick).mul(step)
        hid.addAssign(here); light.addAssign(here.mul(smoothstep(foot.sub(soft), air.bed.z, q.y)))
      })
      const shade: any = light.div(hid.max(1e-5)).mul(0.42).add(0.7)
      out.assign(mix(out, air.lit.mul(shade), float(1).sub(exp(hid.negate()))))
    })
  })
  return out
})
const LOOKS = 6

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

