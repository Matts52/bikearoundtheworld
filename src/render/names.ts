// Names in the street: signs on shop fronts, and floating labels for landmarks and for where a route ends. Words only, never logos.
// The names and what is sold are the map's. How a sign looks is INVENTED, by rules for each kind of shop: the map does not say.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { PackTile } from '../world/pack.ts'
import { type Face, facing, type Frame, MADE, moved, behind, openLetters, type Writer, written } from './letters.ts'

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif'
const texture = (c: HTMLCanvasElement, anisotropy = 8) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t }
/** The largest type that fits, then a shorter name with an ellipsis. */
function fit(g: CanvasRenderingContext2D, text: string, width: number, size: number, least: number): string {
  for (let s = size; s >= least; s -= 1) { g.font = `600 ${s}px ${FONT}`; if (g.measureText(text).width <= width) return text }
  let t = text
  while (t.length > 3 && g.measureText(`${t}…`).width > width) t = t.slice(0, -1).trimEnd()
  return `${t}…`
}

type Sign = NonNullable<PackTile['signs']>[number]
/** `board`: painted, in a frame. `letters`: raised ones on a dark band. `lit`: a plastic box with a lamp in it. `awning`: the name on cloth. */
type Form = 'board' | 'letters' | 'lit' | 'awning'
interface Manner { faces: Face[]; forms: Form[]; /** Board and lettering. */ inks: [string, string][]; blade: number; neon?: number }
const MANNERS: Record<string, Manner> = {
  bar: { faces: ['limelight', 'righteous', 'slab', 'lobster', 'bebas'], forms: ['board', 'letters', 'board', 'lit'], inks: [['#1b1a1c', '#e8c46a'], ['#3a1418', '#f1dfb8'], ['#16231f', '#e9e2cf'], ['#20232b', '#ffffff']], blade: 0.55, neon: 0.6 },
  cafe: { faces: ['pacifico', 'dmserif', 'lobster', 'abril', 'poppins'], forms: ['board', 'letters', 'awning', 'board'], inks: [['#2c3a33', '#f2ead6'], ['#efe7d6', '#3a2a22'], ['#5a3626', '#f5e8cf'], ['#1f2a38', '#f3efe4']], blade: 0.5 },
  food: { faces: ['abril', 'lobster', 'yeseva', 'bebas', 'righteous', 'dmserif', 'passion'], forms: ['awning', 'board', 'letters', 'lit', 'awning'], inks: [['#7c1c1f', '#f8e7bd'], ['#1f3a2c', '#f3ead2'], ['#1c1c1e', '#f0eee8'], ['#c4502a', '#fff4dc'], ['#efe6d2', '#7a1f1c'], ['#22314d', '#f4d58a']], blade: 0.4, neon: 0.2 },
  fast: { faces: ['anton', 'archivo', 'passion', 'slab', 'bebas'], forms: ['lit', 'lit', 'awning', 'letters'], inks: [['#c3201f', '#ffffff'], ['#f3c21b', '#b3181a'], ['#f4f1e8', '#c3201f'], ['#1d6b3a', '#fff3c4'], ['#e06a1c', '#ffffff']], blade: 0.3, neon: 0.25 },
  corner: { faces: ['archivo', 'anton', 'passion', 'plain'], forms: ['awning', 'awning', 'lit', 'awning'], inks: [['#1d6b3a', '#ffe14d'], ['#b61f24', '#ffffff'], ['#f0c022', '#b11d1f'], ['#1f3f8a', '#ffffff'], ['#0f4a34', '#ffffff']], blade: 0.25, neon: 0.2 },
  beauty: { faces: ['sacramento', 'righteous', 'poppins', 'yeseva', 'pacifico'], forms: ['letters', 'lit', 'board', 'awning'], inks: [['#f3e4e3', '#8b2e57'], ['#2b1d2f', '#f2cfe0'], ['#f6f3ee', '#1f1d22'], ['#1c1c1e', '#e6c98f'], ['#5d2a5b', '#ffffff']], blade: 0.4, neon: 0.35 },
  bank: { faces: ['poppins', 'plain', 'archivo'], forms: ['lit', 'letters'], inks: [['#173a6b', '#ffffff'], ['#0e4d3c', '#ffffff'], ['#f3f3f0', '#1b2c4a'], ['#7a1420', '#ffffff']], blade: 0.35 },
  cloth: { faces: ['poppins', 'dmserif', 'bebas', 'abril', 'yeseva'], forms: ['letters', 'letters', 'board'], inks: [['#1b1b1d', '#f1efe9'], ['#e9e5dc', '#202022'], ['#30363b', '#e8d9b4'], ['#f5f4f0', '#1d1d1f']], blade: 0.45 },
  wash: { faces: ['archivo', 'plain', 'anton', 'righteous'], forms: ['lit', 'awning', 'lit'], inks: [['#1f57a4', '#ffffff'], ['#f2f4f5', '#1b4e96'], ['#2b7fae', '#ffffff'], ['#f0d23a', '#1c3f80']], blade: 0.3, neon: 0.15 },
  health: { faces: ['plain', 'poppins', 'archivo'], forms: ['lit', 'letters'], inks: [['#f3f5f3', '#17643f'], ['#1c7a4c', '#ffffff'], ['#eef3f7', '#1c4c80'], ['#1a4f86', '#ffffff']], blade: 0.4 },
  other: { faces: ['bebas', 'poppins', 'slab', 'dmserif', 'archivo', 'anton', 'plain'], forms: ['board', 'letters', 'lit', 'awning'], inks: [['#22313f', '#ffffff'], ['#f4efe2', '#22262b'], ['#274b3a', '#f7f3e6'], ['#6d2430', '#fbf3e7'], ['#ece6d6', '#5a2320'], ['#1f3f63', '#ffffff'], ['#33302d', '#f3dfae']], blade: 0.3 },
}
const KINDS: [RegExp, string][] = [[/^(bar|pub|nightclub|liquor|tattoo|casino)/, 'bar'], [/cafe|coffee|bakery|pastry|ice cream|confection|tea|chocolate|florist|bookshop/, 'cafe'], [/fast food/, 'fast'], [/restaurant|food court/, 'food'], [/corner|supermarket|deli|grocer|butcher|seafood|variety|tobacco|convenience|hardware|department/, 'corner'], [/hairdresser|beauty|cosmetic|massage|perfum|nail/, 'beauty'], [/bank|bureau|insurance|estate|hotel|hostel|post office/, 'bank'], [/clothes|jewel|shoe|optician|fashion|furniture|art|gift|boutique|bag|interior|gallery/, 'cloth'], [/laundry|dry clean|phone|electronics|computer|copy|car|fuel|tyres/, 'wash'], [/pharmacy|clinic|dentist|doctor|chemist|hospital|veterinary|social|school/, 'health']]
const kinds = new WeakMap<City, Map<string, string>>()
/** What a place on the map sells, in the map's words: 'restaurant', 'corner shop'. */
export function soldAt(city: City, id: string): string { let m = kinds.get(city); if (!m) kinds.set(city, (m = new Map((city.streets.places ?? []).map((p) => [p.id, p.what])))); return m.get(id) ?? '' }
export const mannerOf = (what: string) => KINDS.find(([r]) => r.test(what))?.[1] ?? 'other'

const METAL = '#5b5f62', TRIM = '#b9bcbd'
/** Splits a name into lines of like length. */
function lines(name: string, most: number): string[] {
  const words = name.split(/\s+/), n = Math.min(most, words.length, Math.max(1, Math.round(Math.sqrt(name.length / 3.2)))), out: string[] = [], goal = name.length / n
  for (const w of words) { const last = out[out.length - 1]; if (last === undefined || (out.length < n && last.length + w.length / 2 > goal * 0.8)) out.push(w); else out[out.length - 1] = `${last} ${w}` }
  return out
}
/** A lamp on a bent arm that lights a painted board from above. */
function gooseneck(w: Writer, f: Frame, x: number, y: number) {
  const o = moved(f, x, y); w.box(o, -0.012, 0.1, 0.012, 0.13, 0, 0.42, '#1c1d1f', { gloss: 0.4 }); w.box(o, -0.012, 0.02, 0.012, 0.12, 0.4, 0.425, '#1c1d1f', { gloss: 0.4 }); w.box(o, -0.075, -0.06, 0.075, 0.03, 0.33, 0.49, '#1c1d1f', { gloss: 0.5 })
  w.box(o, -0.05, -0.068, 0.05, -0.058, 0.36, 0.46, '#ffe3b0', { glow: 1.6 })
}
/** One shop's signs. */
function shop(w: Writer, s: Sign, what: string) {
  const chance = rng(hash(`sign${s.id}`)), pick = <T,>(l: readonly T[]) => l[Math.floor(chance() * l.length)], m = MANNERS[mannerOf(what)], face = pick(m.faces), form = pick(m.forms), [board, ink] = pick(m.inks), W = s.width / 2, H = Math.max(0.62, s.height) / 2, f = facing(s.p, s.z + 0.14, s.heading), name = ['anton', 'bebas', 'passion', 'slab'].includes(face) || (['archivo', 'plain'].includes(face) && chance() < 0.6) ? s.name.toLocaleUpperCase() : s.name, room = 2 * W - 0.36
  if (form === 'board') {
    const wood = chance() < 0.55 ? 'wood' as const : 'metal' as const, edge = chance() < 0.5 ? ink : '#2a2a2b'
    w.box(f, -W, -H, W, H, 0, 0.09, board, { layer: wood }); for (const [a, b, c, d] of [[-W, H - 0.045, W, H], [-W, -H, W, -H + 0.045], [-W, -H, -W + 0.045, H], [W - 0.045, -H, W, H]]) w.box(f, a, b, c, d, 0.085, 0.12, edge, { layer: wood })
    w.text(f, name, 0, -H * 0.42, H * 0.84, ink, { face, width: room, out: 0.094 })
    if (chance() < 0.6) for (let k = 0, n = Math.max(2, Math.round(W)); k < n; k++) gooseneck(w, f, -W + ((k + 0.5) * 2 * W) / n, H + 0.05)
  } else if (form === 'letters') {
    const lit = chance() < 0.5 ? 1 : 0, high = H * 0.95
    w.box(f, -W, -H, W, H, 0, 0.06, board, { gloss: 0.2 }); w.box(f, -W, H - 0.03, W, H + 0.03, 0, 0.12, board); w.text(moved(f, 0.02, -0.03), name, 0, -high / 2, high, '#000000', { face, width: room, made: MADE.shadow, out: 0.063 })
    const side = lit ? '#77787a' : '#8f8b80'; for (const d of [0.075, 0.09, 0.105]) w.text(f, name, 0, -high / 2, high, side, { face, width: room, out: d })
    w.text(f, name, 0, -high / 2, high, ink, { face, width: room, made: MADE.raised, metal: lit ? 0 : 0.8, glow: lit * 1.1, out: 0.12 })
  } else if (form === 'lit') {
    w.box(f, -W, -H, W, H, 0, 0.2, TRIM, { gloss: 0.5 }); w.panel(f, -W + 0.035, -H + 0.035, W - 0.035, H - 0.035, 0.203, board, { glow: 0.9, gloss: 0.8 })
    w.text(f, name, 0, -H * 0.46, H * 0.92, ink, { face, width: room, glow: 0.9, out: 0.206 })
  } else {
    // Cloth from the wall out over the sidewalk, with a hanging edge that carries the name.
    const deep = 0.95 + chance() * 0.25, top = 0.55, low = -0.12, drop = 0.34, L = Math.hypot(deep, top - low), slope: Frame = { o: moved(f, 0, (top + low) / 2, deep / 2 + 0.03).o, r: f.r, u: [0, 0, 0] }, n = moved({ ...f, o: [0, 0, 0] }, 0, 0, 1).o
    slope.u = [0, 1, 2].map((k) => (f.u[k] * (top - low) - n[k] * deep) / L) as Frame['u']
    w.panel(slope, -W, -L / 2, W, L / 2, 0, board, { layer: 'plaster' }); w.panel(f, -W, low - drop, W, low, deep + 0.03, board, { layer: 'plaster' })
    for (const x of [-W, W]) { const e: Frame = x < 0 ? { o: moved(f, x, 0).o, r: n, u: f.u } : { o: moved(f, x, 0).o, r: [-n[0], -n[1], -n[2]], u: f.u }, t = x < 0 ? 1 : -1; w.shape(e, t > 0 ? [[0, low], [deep, low], [0, top]] : [[-deep, low], [0, low], [0, top]], 0, board, { layer: 'plaster' }); w.panel(e, t > 0 ? 0 : -deep, low - drop, t > 0 ? deep : 0, low, 0, board, { layer: 'plaster' }) }
    const striped = chance() < 0.3; if (striped) for (let x = -W + 0.15, i = 0; x < W - 0.1; x += 0.3, i++) if (i % 2) w.panel(slope, x, -L / 2, Math.min(W, x + 0.3), L / 2, 0.004, ink, { layer: 'plaster' }) // stripes
    const big = !striped && chance() < 0.6; if (big) w.text(slope, name, 0, -0.2, 0.36, ink, { face, width: room, out: 0.008 })
    w.text(f, name, 0, low - drop + 0.075, 0.185, ink, { face: big ? 'plain' : face, width: room, out: deep + 0.036 })
  }
  if (chance() < m.blade) blade(w, f, name, face, board, ink, W, chance)
}
/** A sign that stands out from the wall, read by those who come along the street. */
function blade(w: Writer, f: Frame, name: string, face: Face, board: string, ink: string, W: number, chance: () => number) {
  const side = (chance() < 0.5 ? -1 : 1) * (W - 0.15), n = moved({ ...f, o: [0, 0, 0] }, 0, 0, 1).o, short = [...name], tall = /^[\p{L}\p{N}&’'. -]+$/u.test(name) && short.length <= 11 && short.length > 2 && chance() < 0.55, lit = chance() < 0.55 ? 1 : 0, gap = 0.18
  const letter = tall ? Math.min(0.34, 3 / short.length) : 0, cut = tall ? [] : lines(name, 3), wide = tall ? 0.52 : 0.95, high = tall ? short.length * letter * 1.22 + 0.3 : Math.max(0.55, cut.length * 0.27 + 0.2), low = 0.42
  const e: Frame = { o: moved(f, side, low + high / 2, gap + wide / 2).o, r: n, u: f.u }, thick = 0.09, front = ['pacifico', 'sacramento', 'lobster'].includes(face) && tall ? 'bebas' : face
  w.box(moved(e, 0, 0, -thick), -wide / 2, -high / 2, wide / 2, high / 2, 0, thick * 2, lit ? TRIM : board, { gloss: 0.3 })
  w.panel(behind(e), -wide / 2, -high / 2, wide / 2, high / 2, thick, lit ? TRIM : board, { gloss: 0.3 })
  for (const y of [high * 0.32, -high * 0.32]) w.box(moved(e, 0, y), -wide / 2 - gap, -0.02, -wide / 2, 0.02, -0.02, 0.02, METAL)
  for (const q of [e, behind(e)]) {
    if (lit) w.panel(q, -wide / 2 + 0.03, -high / 2 + 0.03, wide / 2 - 0.03, high / 2 - 0.03, thick + 0.003, board, { glow: 0.9, gloss: 0.8 })
    const ink1 = { face: front, glow: lit * 0.9, out: thick + 0.007 } as const
    if (tall) short.forEach((c, i) => w.text(q, c.toLocaleUpperCase(), 0, high / 2 - 0.15 - (i + 1) * letter * 1.22 + letter * 0.12, letter, ink, { ...ink1, width: wide - 0.12 }))
    else { const k = (high - 0.16) / cut.length; cut.forEach((t, i) => w.text(q, t, 0, high / 2 - 0.08 - (i + 1) * k + k * 0.24, k * 0.56, ink, { ...ink1, width: wide - 0.12 })) }
  }
}
/** The signs of one tile, in two meshes. Whoever takes them down gives back only their shapes: the materials are shared. */
export function shopBoards(signs: NonNullable<PackTile['signs']>, city: City): THREE.Mesh[] {
  openLetters().catch((e) => console.warn('No letters', e))
  return signs.length ? written((w) => { for (const s of signs) shop(w, s, soldAt(city, s.id)) }) : []
}

export interface Label { id: string; text: string; p: Vec; /** Height above sea level. */ z: number; goal: boolean }
/** A few labels that keep their size on screen and show over the roofs, so a landmark can be steered for. */
export class Labels {
  readonly group = new THREE.Group()
  private was = ''
  set(list: Label[]) {
    const now = list.map((l) => `${l.id}${l.goal}${l.text}`).join('|')
    if (now === this.was) return
    this.was = now
    for (const s of this.group.children as THREE.Sprite[]) { (s.material as THREE.SpriteMaterial).map?.dispose(); s.material.dispose() }
    this.group.clear()
    for (const l of list) {
      const c = document.createElement('canvas'), g = c.getContext('2d')!, H = 72
      g.font = `600 34px ${FONT}`; const w = Math.min(620, Math.ceil(g.measureText(l.text).width) + 44); c.width = w; c.height = H
      g.fillStyle = l.goal ? '#1f6fe5' : 'rgba(251,250,246,.95)'; g.beginPath(); g.roundRect(1, 1, w - 2, 52, 10); g.fill(); g.beginPath(); g.moveTo(w / 2 - 11, 52); g.lineTo(w / 2, H - 2); g.lineTo(w / 2 + 11, 52); g.fill()
      g.fillStyle = l.goal ? '#ffffff' : '#16202b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(fit(g, l.text, w - 28, 34, 24), w / 2, 28)
      const s = new THREE.Sprite(new THREE.SpriteNodeMaterial({ map: texture(c), transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false }))
      const size = 0.05; s.scale.set((size * w) / H, size, 1); s.center.set(0.5, 0); s.position.set(l.p[0], l.z, -l.p[1]); s.renderOrder = 5
      this.group.add(s)
    }
  }
}
