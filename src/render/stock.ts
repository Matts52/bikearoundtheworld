// What other people photographed and we ship (pipeline/stock): surfaces in two stacks, one for the ground and one for walls, and skies.
// A material can be made before anything has arrived: until then every layer is one flat colour, and the ride never waits.
import * as THREE from 'three/webgpu'
import { cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, float, Fn, mat3, normalWorld, positionWorld, texture, uniformArray, vec3 } from 'three/tsl'
import type { Ask, Told } from './stock-worker.ts'

type N = any // a node of three's shading language; its types say less than they cost
export type Stack = 'ground' | 'walls'
/** Layers in the order pipeline/stock/steps/surfaces.ts writes them, each with the metres one picture covers and its mean colour. Those of the bricks are set so that a course is as high as a real one, about 7 cm. */
export const LAYERS = {
  ground: { asphalt: [3, '#5c5c5c'], asphaltOld: [3, '#6a6967'], asphaltCracked: [3, '#5a5a5a'], walk: [3, '#a09b92'], concrete: [2.5, '#a5a19a'], grass: [2.2, '#5d6b35'], soil: [2.2, '#6b5643'], gravel: [1.8, '#8d877d'], leaves: [1.6, '#8a6a3c'], cobbles: [2.5, '#7d7871'], pavers: [2, '#938d84'], hexPavers: [2.4, '#8f8b85'] },
  walls: { brickRed: [1, '#8a4a38'], brickOld: [0.95, '#8c5644'], brickDark: [1.15, '#6a4338'], brickTan: [2, '#9c7a5e'], brickPainted: [2, '#c9c2b6'], stone: [2.4, '#b8a88e'], brownstone: [2.4, '#8d8780'], plaster: [2.5, '#cfc8bb'], stucco: [2.5, '#b9b5ad'], concrete: [3, '#9f9b94'], siding: [2.4, '#c8c4bb'], wood: [1.5, '#c5c0b5'], shingles: [2, '#5d5a57'], metal: [1.5, '#8f9496'], marble: [2, '#cfcac3'] },
} as const satisfies Record<Stack, Record<string, readonly [number, string]>>
export type GroundName = keyof (typeof LAYERS)['ground']
export type WallName = keyof (typeof LAYERS)['walls']
export const groundLayer = (n: GroundName) => Object.keys(LAYERS.ground).indexOf(n)
export const wallLayer = (n: WallName) => Object.keys(LAYERS.walls).indexOf(n)

const SIZE = 1024, FEW = 8
const fill = (stack: Stack, slope: boolean) => {
  const list = Object.values(LAYERS[stack]), n = 8, data = new Uint8Array(n * n * 4 * list.length), c = new THREE.Color()
  list.forEach(([, mean], k) => { const v = c.set(mean).getHex(); for (let i = 0; i < n * n; i++) data.set(slope ? [128, 128, 215, 128] : [v >> 16, (v >> 8) & 255, v & 255, 255], (k * n * n + i) * 4) })
  const t = new THREE.DataArrayTexture(data, n, n, list.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  if (!slope) t.colorSpace = THREE.SRGBColorSpace
  return t
}
/** colour: rgb. slope: r and g the way the surface leans, b how rough, a how high. */
export const stacks: Record<Stack, { colour: THREE.DataArrayTexture; slope: THREE.DataArrayTexture; metres: N; mean: N }> = Object.fromEntries((['ground', 'walls'] as const).map((s) => [s, {
  colour: fill(s, false), slope: fill(s, true), metres: uniformArray(Object.values(LAYERS[s]).map(([m]) => m), 'float'), mean: uniformArray(Object.values(LAYERS[s]).map(([, c]) => new THREE.Color(c)), 'color'),
}])) as never

/** Every place where a stack is read, so that the photographs can take the place of the flat colours. */
const readers: N[] = []
/** Reads a stack's picture. Every read goes through here: one that is not on the list, in a shader built before the photographs came, would show the flat colours for ever, and too bright, for the means are changed under it. */
export const reading = (t: THREE.Texture, at: N): N => { const own: N = texture(t, at); readers.push(own); return own }
/** One surface at a place on it, given in metres. `layer` may be a number or a node. `mean` is the layer's own mean colour, to divide by where a building has a colour of its own. */
export function surface(stack: Stack, layer: N, metres: N, blur?: N): { colour: N; lean: N; rough: N; high: N; mean: N } {
  const s = stacks[stack], k: N = typeof layer === 'number' ? float(layer) : layer, at = metres.div(s.metres.element(k.toInt())), read = (t: THREE.Texture): N => { const n = reading(t, at).depth(k.toInt()); return blur ? n.level(blur) : n }
  const c = read(s.colour), o = read(s.slope)
  return { colour: c.rgb, lean: o.xy.mul(2).sub(1), rough: o.b, high: o.a, mean: s.mean.element(k.toInt()) }
}
/** The normal, in view space, of a surface that leans by `lean` along the directions in which `metres` grows. Works without tangents on any mesh. */
export const leaning = (lean: N, metres: N, strength: N = float(1)): N => Fn(() => {
  const p: N = positionWorld, dx: N = dFdx(p), dy: N = dFdy(p), mx: N = dFdx(metres), my: N = dFdy(metres), n: N = normalWorld, a: N = cross(dy, n), b: N = cross(n, dx)
  const t = a.mul(mx.x).add(b.mul(my.x)), u = a.mul(mx.y).add(b.mul(my.y)), big = t.dot(t).max(u.dot(u)).max(1e-12).inverseSqrt()
  return ((mat3(t.mul(big), u.mul(big), n) as N).mul(vec3(lean.mul(strength), 1)).normalize() as N).transformDirection(cameraViewMatrix)
})()
/** Metres from the eye. */
export const away: N = positionWorld.sub(cameraPosition).length()

let base = ''
/** Fetches a game file made from what others photographed. */
export const pull = async (name: string) => { const r = await fetch(`${base}stock/${name}`); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${name}`); return r }
/** The address game files are served from. The view sets it before anything is asked for. */
export const setBase = (b: string) => { base = b }
export const stockUrl = (name: string) => `${base}stock/${name}`

/** How often something fetched has been put in its place. A picture that stands still is drawn again when this goes up: whoever puts up something late calls `arrived`. */
export const news = { count: 0 }
export const arrived = () => { news.count++ }

/** Fetches the photographs and puts them in place of the flat colours. Rejects only if there are none. `pack`: the graphics card can read colours packed eight to one. */
export async function openSurfaces(pack: boolean) {
  const about = await (await pull('surfaces/surfaces.json')).json() as Record<Stack, { mean: [number, number, number] }[]>, worker = new Worker(new URL('./stock-worker.ts', import.meta.url), { type: 'module' })
  try {
    for (const stack of ['ground', 'walls'] as const) {
      const n = Object.keys(LAYERS[stack]).length, told = await new Promise<Told>((ok, no) => { worker.onmessage = (e: MessageEvent<Told & { error?: string }>) => (e.data.error ? no(new Error(e.data.error)) : ok(e.data)); worker.onerror = () => no(new Error('the worker for surfaces stopped')); worker.postMessage({ base: new URL(base || './', document.baseURI).href, stack, layers: n, size: SIZE, few: FEW, pack } satisfies Ask) })
      const { colour, slope } = stacks[stack]
      slope.dispose(); slope.image = { data: told.slope, width: SIZE, height: SIZE, depth: n } as never; slope.needsUpdate = true
      if (told.packed) {
        const t = new THREE.CompressedArrayTexture(told.colour.map((data, i) => ({ data, width: SIZE >> i, height: SIZE >> i })) as never, SIZE, SIZE, n, THREE.RGB_S3TC_DXT1_Format); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true
        for (const node of readers) if (node.value === colour) node.value = t
        stacks[stack].colour = t as never; colour.dispose()
      } else { colour.dispose(); colour.image = { data: told.colour[0], width: SIZE, height: SIZE, depth: n } as never; colour.needsUpdate = true }
      // What a building's own colour is divided by must be the mean of what was photographed, not of our stand-in.
      about[stack].forEach(({ mean: [r, g, b] }, k) => (stacks[stack].mean.array[k] as THREE.Color).setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)); arrived()
    }
  } finally { worker.terminate() }
}
