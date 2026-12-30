// What other people photographed and we ship (pipeline/stock): surfaces in two stacks, one for the ground and one for walls, and skies.
// A material can be made before anything has arrived: until then every layer is one flat colour, and the ride never waits.
import * as THREE from 'three/webgpu'
import { cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, float, Fn, mat3, normalWorld, positionWorld, texture, uniformArray, vec3 } from 'three/tsl'
import type { Ask, Told } from './stock-worker.ts'
import type { Answers, Wish } from './sheet-worker.ts'
import type { FormName } from './grow.ts'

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
/** Hangs one picture where another was, for all who read it, and lets go of the old one. */
export function swap(old: THREE.Texture, now: THREE.Texture) { for (const n of readers) if (n.value === old) n.value = now; old.dispose() }
/** Sends a picture to the graphics card now and not in the frame that first shows it. The view gives it the renderer; without one, as in tests, nothing is sent. */
export const card: { upload: ((t: THREE.Texture) => void) | null; /** Whether it takes some layers of a stack without the rest: WebGL 2 does not. */ parts: boolean } = { upload: null, parts: false }
const turn = () => new Promise((ok) => setTimeout(ok))
/** Lets go of the bytes of a picture that the graphics card has and nobody changes again. Its size stays. */
export function spend(t: THREE.Texture) { const { mipmaps } = t; if (mipmaps?.length) t.mipmaps = (mipmaps as { width: number; height: number }[]).map(({ width, height }) => ({ data: null, width, height })) as never; (t.image as { data: unknown }).data = null }
/** Sends a stack of pictures a few at a time, about 8 MB in one turn of the page: all at once they would hold up a frame. Then script lets go of them. */
export async function send(t: THREE.DataArrayTexture | THREE.CompressedArrayTexture, layers = t.image.depth) {
  if (!card.upload) { t.needsUpdate = true; return }
  const some = card.parts ? Math.max(1, Math.floor(8e6 / (t.image.width * t.image.height * 4))) : layers
  for (let k = 0; k < layers;) { for (const end = Math.min(layers, k + some); k < end; k++) t.addLayerUpdate(k); t.needsUpdate = true; card.upload(t); await turn() }
  spend(t)
}

/** Opens when a start has all that it needs of the city: people and vehicles, about 10 MB and the same in every city, are fetched after that. Plain shapes stand in for them meanwhile. */
let come!: () => void
export const castMayCome = new Promise<void>((ok) => { come = ok })
export const letCastIn = () => come()

/** The worker that opens pictures and paints trees, off the page's thread. Made when first wanted. */
let desk: Worker | null = null, wishes = 0
const waits = new Map<number, { ok: (a: never) => void; no: (e: Error) => void }>()
function wish<K extends keyof Answers>(w: Extract<Wish, { kind: K }>, give: Transferable[] = []): Promise<Answers[K]> {
  if (typeof Worker === 'undefined') return Promise.reject(new Error('no workers here'))
  if (!desk) {
    desk = new Worker(new URL('./sheet-worker.ts', import.meta.url), { type: 'module' })
    desk.onmessage = (e: MessageEvent<{ id: number; error?: string; answer: never }>) => { const { id, error, answer } = e.data, w = waits.get(id); waits.delete(id); if (error) w?.no(new Error(error)); else w?.ok(answer) }
    desk.onerror = () => { desk?.terminate(); desk = null; for (const w of waits.values()) w.no(new Error('the worker for pictures stopped')); waits.clear() }
  }
  const id = ++wishes; return new Promise((ok, no) => { waits.set(id, { ok, no }); desk!.postMessage({ id, base: new URL(`${base || './'}stock/`, document.baseURI).href, ...w }, give) })
}
export const sheets = {
  /** A picture, with how solid each dot is taken from the red of another. */
  joined: (colour: string, solid: string) => wish<'joined'>({ kind: 'joined', colour, solid }),
  /** The same for one twice as fine as the other, which holds several under one another; and a second picture as it is. */
  own: (colour: string, slope: string, solid: string, row: number) => wish<'own'>({ kind: 'own', colour, slope, solid, row }),
  trees: (n: { sprays: number; barks: number }) => wish<'trees'>({ kind: 'trees', ...n }),
  ovals: (data: Uint8Array, n: number) => void wish<'ovals'>({ kind: 'ovals', data, n }).catch(() => {}),
  portrait: (form: FormName, look: number) => wish<'portrait'>({ kind: 'portrait', form, look }),
}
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
      const like = (t: THREE.DataArrayTexture | THREE.CompressedArrayTexture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; return t }
      const lean = like(new THREE.DataArrayTexture(told.slope, SIZE, SIZE, n)) as THREE.DataArrayTexture; lean.generateMipmaps = true; await send(lean)
      let t: THREE.DataArrayTexture | THREE.CompressedArrayTexture
      if (told.packed) {
        t = like(new THREE.CompressedArrayTexture(told.colour.map((data, i) => ({ data, width: SIZE >> i, height: SIZE >> i })) as never, SIZE, SIZE, n, THREE.RGB_S3TC_DXT1_Format))
      } else { t = like(new THREE.DataArrayTexture(told.colour[0], SIZE, SIZE, n)); t.generateMipmaps = true }
      t.colorSpace = THREE.SRGBColorSpace; await send(t); swap(slope, lean); swap(colour, t); stacks[stack].slope = lean; stacks[stack].colour = t as never
      // What a building's own colour is divided by must be the mean of what was photographed, not of our stand-in.
      about[stack].forEach(({ mean: [r, g, b] }, k) => (stacks[stack].mean.array[k] as THREE.Color).setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)); arrived()
    }
  } finally { worker.terminate() }
}
