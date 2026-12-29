// The sky: photographs to look at, the light they give, the haze that things far off sink into, and the sun that goes with them.
// Two photographs are blended for every hour. Each is turned so that its own sun stands where the lamp for the sun shines from.
import * as THREE from 'three/webgpu'
import { cameraPosition, equirectUV, exp, float, Fn, If, mix, output, positionLocal, positionWorld, screenCoordinate, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { air, banked, lightOf, noise, shared, time } from './air.ts'
import type { Photo, Sky } from './presets.ts'
import { arrived, pull } from './stock.ts'

type N = any // a node of three's shading language; its types say less than they cost
const FILES: Record<Photo, string> = { noon: 'kloofendal_48d_partly_cloudy_puresky', low: 'table_mountain_1_puresky', grey: 'kloofendal_overcast_puresky', dusk: 'qwantani_dusk_2_puresky', night: 'qwantani_moonrise_puresky' }
interface Plate { wide: THREE.Texture; small: Float32Array; w: number; h: number; /** Where its sun stands: share of the way round, degrees up. */ turn: number; up: number; /** What its sun gives where the mean of its sky is 1. */ sun: number[]; under: number }
/** The other way round from `squeeze` in pipeline/stock/steps/skies.ts. */
const loosen = (e: number) => { const x = Math.min(0.996, e ** 2.2); return x / (1 - x) }
const LOOSE = Float32Array.from({ length: 256 }, (_, i) => loosen(i / 255))
const RING = 64, W = 512, H = 256
/** Lit house fronts and the road, as shares of what falls on them. INVENTED: the same all round, not the real street. */
const FRONTS = [0.3, 0.24, 0.2], ROAD = [0.17, 0.165, 0.16]
/** What the lamps of the city give by night, from all round. INVENTED. */
const GLOW = [0.15, 0.115, 0.085]

const plain = (s: Sky): Plate => {
  const w = 8, h = 94, small = new Float32Array(w * h * 3), dots = new Uint8Array(w * h * 4), c = new THREE.Color(), top = new THREE.Color(s.top), middle = new THREE.Color(s.middle), haze = new THREE.Color(s.haze)
  for (let y = 0; y < h; y++) { const up = Math.max(0, 1 - y / 90); c.copy(haze).lerp(middle, Math.min(1, up / 0.25)).lerp(top, Math.max(0, up - 0.25) / 0.75).multiplyScalar(1.5); for (let x = 0; x < w; x++) { small.set([c.r, c.g, c.b], (y * w + x) * 3); dots.set([...[c.r, c.g, c.b].map((v) => 255 * (v / (1 + v)) ** (1 / 2.2)), 255], (y * w + x) * 4) } }
  return { wide: sharp(new THREE.DataTexture(dots, w, h)), small, w, h, turn: 0, up: 45, sun: [9, 8.6, 7.4], under: 4 }
}
const sharp = (t: THREE.Texture) => { t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; return t }

/** How much of a thing the air hides, from its distance. `thin` above 1 is clearer air. Goes with `seen` in presets.ts. */
export const veil = (metres: N, thin: N = float(1)): N => float(1).sub(exp(metres.sub(air.clear).max(0).mul(-3).div(air.hidden.sub(air.clear)).div(thin)))

export class Heavens {
  readonly dome: THREE.Mesh
  readonly fog: N
  /** The way to the sun and what it gives, for the lamp. */
  readonly sun = { way: new THREE.Vector3(0, 1, 0), colour: new THREE.Color(), power: 0 }
  private ring = new THREE.DataTexture(new Uint16Array(RING * 4), RING, 1, THREE.RGBAFormat, THREE.HalfFloatType)
  private plates = new Map<Photo, Plate>()
  private asked = new Map<Photo, Promise<void>>()
  private about: Promise<{ under: number; skies: Record<string, { turn: number; up: number; sun: number[] }> }> | null = null
  /** Kept apart even while both hold the same picture: three would make them one for good, and the second photograph would never be seen. */
  private slots = [0, 1].map(() => ({ map: Object.assign(texture(plain(START).wide) as N, { mergeable: false }), /** Turn, then where the sun stands here and in the photograph, 0 to 1 of the way up. */ how: uniform(new THREE.Vector3(0, 0.5, 0.5)), share: uniform(1), size: uniform(94) }))
  /** Brightness and colour of the photographs as they are shown. */
  private gain = shared(new THREE.Vector3(1, 1, 1)); private murk = shared(0)
  private now: Sky | null = null
  private baked = ''
  constructor() {
    this.ring.wrapS = THREE.RepeatWrapping; this.ring.minFilter = this.ring.magFilter = THREE.LinearFilter; this.ring.colorSpace = THREE.LinearSRGBColorSpace
    const round = (d: N): N => texture(this.ring, vec2(equirectUV(d).x, 0.5)).rgb
    // Things far off sink into the sky that stands behind them, bright towards the sun.
    const way: N = positionWorld.sub(cameraPosition), far: N = way.length(), high = float(1).add(cameraPosition.y.max(0).add(positionWorld.y.max(0)).div(900))
    this.fog = Fn(() => vec4(banked(mix((output as N).rgb, round(way.div(far)), veil(far, high)), positionWorld), (output as N).a))()
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })
    m.colorNode = Fn(() => {
      const d: N = positionLocal.normalize().toVar(), at: N = equirectUV(d).toVar(), up: N = at.y.sub(0.5).mul(2).toVar() // -1 to 1, even in degrees
      // Grain put on before the picture is loosened hides its 256 steps, which are wide apart in the bright parts.
      const speck: N = texture(noise, screenCoordinate.div(256)).b.sub(0.5).toVar()
      const look = (s: (typeof this.slots)[0]): N => {
        const here: N = s.how.y, there: N = s.how.z, e: N = mix(up.div(here).mul(there), up.sub(here).div(float(1).sub(here)).mul(float(1).sub(there)).add(there), up.greaterThan(here).select(float(1), float(0)))
        // Below the horizon the last row above it goes on.
        const v: N = float(1).sub(e.max(0.004)).mul(90).div(s.size), x: N = s.map.sample(vec2(at.x.add(s.how.x), v)).level(0).rgb.add(speck.mul(0.012)).max(0).pow(2.2).min(0.985)
        return x.div(float(1).sub(x))
      }
      const sky: N = look(this.slots[0]).toVar()
      If(this.slots[1].share.greaterThan(0.001), () => { sky.assign(mix(sky, look(this.slots[1]), this.slots[1].share)) })
      // Air thickens towards the horizon, so that streets and sky meet in one colour.
      sky.assign(mix(sky.mul(this.gain), round(d), smoothstep(this.murk.mul(0.55).add(0.09), 0, up)))
      const west: N = smoothstep(0.1, 0.8, d.x.negate()), bank: N = float(1).sub(smoothstep(0.02, 0.085, up.mul(1.5).add(texture(noise, vec2(d.z.mul(1.1).add(time.mul(0.0008).mul(air.drift)), 0.3)).r.sub(0.5).mul(0.11)))).mul(west)
      return banked(mix(sky, air.haze.mul(1.1), bank.mul(0.8).mul(air.bank)), cameraPosition.add(d.mul(6000))).max(vec3(0))
    })()
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(6000, 32, 20), m); this.dome.renderOrder = -1; this.dome.frustumCulled = false; this.dome.castShadow = false
  }
  /** Fetches the photographs an hour needs. Until they are there, and if they never come, the sky is plain colours. */
  private ask(p: Photo) {
    if (this.asked.has(p)) return
    const get = async () => {
      const id = FILES[p], about = await (this.about ??= pull('skies/skies.json').then((r) => r.json())), how: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
      const [wide, little] = await Promise.all([`${id}.avif`, `${id}-light.webp`].map(async (n) => createImageBitmap(await (await pull(`skies/${n}`)).blob(), how)))
      const c = new OffscreenCanvas(little.width, little.height), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(little, 0, 0); const dots = g.getImageData(0, 0, c.width, c.height).data, small = new Float32Array(c.width * c.height * 3)
      for (let i = 0, o = 0; i < dots.length; i += 4, o += 3) { small[o] = LOOSE[dots[i]]; small[o + 1] = LOOSE[dots[i + 1]]; small[o + 2] = LOOSE[dots[i + 2]] }
      little.close(); this.plates.set(p, { wide: sharp(new THREE.Texture(wide)), small, w: c.width, h: c.height, under: about.under, ...about.skies[id] }); this.baked = ''; if (this.now) this.set(this.now); arrived()
    }
    this.asked.set(p, get().catch((e) => { console.warn('No photographed sky', e) }))
  }
  /** Sets the light of an hour. Cheap when little has changed. */
  set(s: Sky) {
    this.now = s; const [pa, pb, t] = s.photos, blank = this.plates.has(pa) && (t === 0 || this.plates.has(pb)) ? null : plain(s)
    this.ask(pa); if (t > 0) this.ask(pb)
    const a = blank ?? this.plates.get(pa)!, b = blank ?? (t > 0 ? this.plates.get(pb)! : a), way = this.sun.way.set(...s.sun).normalize(), here = Math.asin(way.y) / (Math.PI / 2), round = Math.atan2(way.z, way.x) / (2 * Math.PI) + 0.5
    const hung = [a, b].map((p, i) => { const slot = this.slots[i], there = p.up / 90, h = here > 0.03 ? here : there; if (slot.map.value !== p.wide) { slot.map.value = p.wide }; slot.how.value.set(p.turn - round, h, there); slot.size.value = 90 + p.under; return { p, turn: p.turn - round, h, there } })
    this.slots[1].share.value = t; const { murk, tint, white } = s.weather ?? CALM; this.murk.value = murk; this.gain.value.set(...tint).multiplyScalar(s.gain); air.white.value = white
    const c = [0, 1, 2].map((i) => (a.sun[i] * (1 - t) + b.sun[i] * t) * s.gain * s.sunPower), power = Math.max(...c); this.sun.power = power; this.sun.colour.set(s.sunColour); if (power > 0) this.sun.colour.multiply(new THREE.Color(c[0] / power, c[1] / power, c[2] / power))
    air.night.value = s.night; air.clear.value = s.clear; air.hidden.value = s.hidden; air.sun.value.copy(way); air.sunColour.value.copy(this.sun.colour)
    // The light is baked afresh only when the sun has moved by a third of a degree or the photographs change.
    const key = `${(way.x * 170) | 0} ${(way.y * 170) | 0} ${(way.z * 170) | 0} ${pa} ${pb} ${t.toFixed(2)} ${s.gain.toFixed(3)} ${blank !== null} ${s.sunPower.toFixed(2)} ${tint.map((x) => x.toFixed(2))} ${white.toFixed(2)} ${murk.toFixed(2)}`; if (key === this.baked) return
    this.baked = key; this.bake(hung, t, s, power)
  }
  private bake(hung: { p: Plate; turn: number; h: number; there: number }[], t: number, s: Sky, power: number) {
    // By night fog glows with the lamps under it.
    const { tint, white, murk } = s.weather ?? CALM, lamps = GLOW.map((x) => x * s.night * murk * 0.45)
    const out = lightOf.value.image.data as Uint16Array, half = THREE.DataUtils.toHalfFloat, ring = this.ring.image.data as Uint16Array, sums = { haze: [0, 0, 0], middle: [0, 0, 0], top: [0, 0, 0] }, dot = [0, 0, 0]
    const read = (u: number, up: number) => { // up: 0 to 1
      dot[0] = dot[1] = dot[2] = 0
      hung.forEach(({ p, turn, h, there }, i) => { const k = i ? t : 1 - t; if (!k) return; const e = up < h ? (up / h) * there : ((up - h) / (1 - h)) * (1 - there) + there, y = Math.min(p.h - 1, Math.floor(((1 - e) * 90 / (90 + p.under)) * p.h)), x = Math.floor((((u + turn) % 1) + 1) % 1 * p.w), o = (y * p.w + x) * 3; for (let c = 0; c < 3; c++) dot[c] += p.small[o + c] * k * s.gain * tint[c] })
    }
    for (let x = 0; x < RING; x++) { const sum = [0, 0, 0]; for (let j = 0; j < 8; j++) for (let e = 1; e <= 4; e++) { read((x + j / 8) / RING, e / 45); for (let c = 0; c < 3; c++) sum[c] += dot[c] / 32 }; for (let c = 0; c < 3; c++) { sum[c] += lamps[c]; ring[x * 4 + c] = half(sum[c]); sums.haze[c] += sum[c] / RING }; ring[x * 4 + 3] = half(1) }
    for (const [name, from, to] of [['middle', 0.2, 0.45], ['top', 0.6, 1]] as const) for (let i = 0; i < 256; i++) { read((i % 32) / 32, from + ((i >> 5) / 8) * (to - from)); for (let c = 0; c < 3; c++) sums[name][c] += dot[c] / 256 }
    air.haze.value.setRGB(...(sums.haze as [number, number, number])); air.middle.value.setRGB(...(sums.middle as [number, number, number])); air.top.value.setRGB(...(sums.top as [number, number, number]))
    // What falls on the road and the walls: the sky, and the sun on the half of the street it reaches.
    const sun = [this.sun.colour.r, this.sun.colour.g, this.sun.colour.b].map((x) => (x * power) / Math.PI), sky = [0, 1, 2].map((c) => (sums.haze[c] + sums.middle[c] + sums.top[c]) / 3)
    // Fog in the sun is whiter than the sky behind it.
    air.lit.value.setRGB(...([0, 1, 2].map((c) => sky[c] * 0.8 + sun[c] * tint[c] * Math.max(0.15, this.sun.way.y) * 0.5 + GLOW[c] * s.night * 0.4) as [number, number, number]))
    const road = ROAD.map((bare) => bare + (0.55 - bare) * white * 0.7).map((k, c) => k * (sky[c] * 0.8 + sun[c] * Math.max(0, this.sun.way.y) * 0.3)), wall = FRONTS.map((k, c) => k * (sky[c] * 0.6 + sun[c] * 0.2)), glow = GLOW.map((x) => x * s.night)
    for (let y = 0; y < H; y++) { const up = ((y + 0.5) / H) * 2 - 1; for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4, u = (x + 0.5) / W, roof = 0.17 + 0.05 * Math.sin(u * 44) * Math.sin(u * 19 + 1) + 0.03 * Math.sign(Math.sin(u * 120))
      // Under so blue a sky a camera turns its white towards blue: the light keeps half of the colour that the picture shows.
      if (up > roof) { read(u, up); const grey = dot[0] * 0.2126 + dot[1] * 0.7152 + dot[2] * 0.0722; for (let c = 0; c < 3; c++) out[o + c] = half((dot[c] + grey) / 2 + glow[c]) } else { const k = Math.min(1, Math.max(0, (up + 0.12) / 0.1)); for (let c = 0; c < 3; c++) out[o + c] = half(road[c] + (wall[c] - road[c]) * k + glow[c]) }
      out[o + 3] = 15360 // one
    } }
    this.ring.needsUpdate = true; lightOf.value.needsUpdate = true; lightOf.value.needsPMREMUpdate = true
  }
}
const CALM = { murk: 0, tint: [1, 1, 1] as [number, number, number], white: 0 }
const START = { top: '#3f7fc0', middle: '#8dbde0', haze: '#dfe6e6' } as Sky
