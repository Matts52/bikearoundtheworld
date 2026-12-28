// Grows trees: a stem, limbs at the angle of their kind, and branches that reach for the free space inside a crown's outline until it is full (space colonisation).
// Every shape here is INVENTED. Place, height, width and trunk come from src/world/street-trees.ts, and a grown tree is stretched to them.
import { rng } from '../geo/random.ts'

/** Two of each, in the order pipeline/stock/steps/trees.ts writes them. */
export const SPRAYS = ['plane', 'maple', 'oak', 'heart', 'toothed', 'evergreen', 'narrow', 'locust', 'ginkgo', 'pine', 'spruce', 'small', 'ivy', 'grass', 'frond', 'fan', 'litter'] as const
export type Spray = (typeof SPRAYS)[number]
export const BARKS = ['plane', 'zelkova', 'maple', 'oak', 'pine', 'palm', 'cherry', 'gum'] as const
export type Bark = (typeof BARKS)[number]

/** How a kind grows. Metres are those of a middling tree, `high` for its crown and `wide` across. */
export interface Form {
  high: number; wide: number; spray: Spray; bark: Bark
  /** Share of the crown the main stem runs through before it is lost in branches: 1 for a pine, 0.1 for an elm. */
  lead: number; limbs: number
  /** How steeply limbs leave the stem, low down and high up: 0 is level, 1 straight up, less than 0 hangs. */
  rise: [number, number]
  /** Half width at a share of the crown's height, 0 to 1. */
  outline: (t: number) => number
  /** Metres of a spray, and how many there are close by. */
  leaf: number; many: number
  /** 0 fills the crown evenly, 1 leaves large holes. */
  holes: number
  /** Pulls branches up, or down when less than 0. */
  pull?: number
  /** The stem is several stems from the ground. */ stems?: number
  /** Sprays hang down. */ hang?: number
  /** Whorls of flat branches round one stem, as on a spruce. */ tiers?: number
  palm?: 'feather' | 'fan'
}
const egg = (low: number) => (t: number) => Math.sqrt(Math.max(0, 1 - ((t - low) / (t < low ? low + 0.04 : 1.02 - low)) ** 2))
const dome = (t: number) => Math.sqrt(Math.max(0, 1 - t * t * 0.98)) * Math.min(1, 0.55 + t * 3), vase = (t: number) => Math.sin(Math.min(1, 0.16 + t * 1.02) * 2.35) * (t < 0.12 ? 0.4 + t * 5 : 1), cone = (t: number) => (1 - t) ** 0.8 * Math.min(1, 0.5 + t * 6) + 0.03
const form = (high: number, wide: number, spray: Spray, bark: Bark, lead: number, limbs: number, rise: [number, number], outline: Form['outline'], leaf: number, many: number, holes: number, more: Partial<Form> = {}): Form => ({ high, wide, spray, bark, lead, limbs, rise, outline, leaf, many, holes, ...more })
export const FORMS = {
  plane: form(10, 11, 'plane', 'plane', 0.72, 9, [0.35, 0.7], egg(0.5), 0.95, 1500, 0.6),
  locust: form(8, 10, 'locust', 'maple', 0.3, 7, [0.55, 0.75], egg(0.62), 0.8, 1500, 0.75),
  pinOak: form(10, 9, 'oak', 'oak', 0.95, 16, [-0.18, 0.6], egg(0.32), 0.78, 1700, 0.45),
  maple: form(8, 8, 'maple', 'maple', 0.5, 8, [0.4, 0.75], egg(0.45), 0.72, 1700, 0.35),
  linden: form(8, 7, 'heart', 'oak', 0.85, 12, [0.3, 0.65], (t) => egg(0.32)(t) * 0.98, 0.66, 1800, 0.3),
  pear: form(7, 5.5, 'heart', 'cherry', 0.6, 11, [0.6, 0.85], egg(0.4), 0.55, 1700, 0.25),
  ginkgo: form(9, 6, 'ginkgo', 'zelkova', 0.95, 12, [0.4, 0.7], egg(0.35), 0.6, 1500, 0.65),
  elm: form(9, 11, 'toothed', 'oak', 0.12, 6, [0.72, 0.85], vase, 0.75, 1800, 0.5, { pull: -0.06 }),
  zelkova: form(8, 9, 'toothed', 'zelkova', 0.12, 7, [0.75, 0.88], vase, 0.62, 1900, 0.35),
  ash: form(8.5, 8, 'locust', 'oak', 0.55, 8, [0.5, 0.75], egg(0.48), 0.8, 1600, 0.5),
  round: form(6, 6, 'toothed', 'maple', 0.4, 8, [0.45, 0.75], egg(0.45), 0.55, 1600, 0.3),
  cherry: form(5, 6.5, 'toothed', 'cherry', 0.15, 6, [0.55, 0.7], vase, 0.52, 1500, 0.4),
  evergreen: form(6, 6, 'evergreen', 'maple', 0.35, 8, [0.45, 0.7], egg(0.45), 0.5, 2100, 0.2),
  box: form(8, 5, 'evergreen', 'gum', 0.75, 11, [0.55, 0.8], egg(0.42), 0.55, 1900, 0.35),
  magnolia: form(7, 6, 'evergreen', 'plane', 0.85, 11, [0.25, 0.65], egg(0.3), 0.6, 1900, 0.25),
  fig: form(6, 8, 'evergreen', 'plane', 0.2, 7, [0.5, 0.75], dome, 0.52, 2300, 0.12),
  red: form(6, 7, 'small', 'maple', 0.2, 6, [0.5, 0.75], dome, 0.5, 1900, 0.3, { stems: 3 }),
  weeping: form(6, 6.5, 'narrow', 'oak', 0.35, 7, [0.6, 0.75], egg(0.62), 0.75, 1800, 0.35, { hang: 1, pull: -0.12 }),
  olive: form(4.5, 5, 'narrow', 'oak', 0.2, 6, [0.5, 0.75], egg(0.5), 0.42, 1700, 0.5, { stems: 3 }),
  gum: form(12, 9, 'narrow', 'gum', 0.7, 8, [0.5, 0.75], egg(0.6), 0.95, 1500, 0.85, { hang: 0.5 }),
  strawberry: form(5, 5, 'evergreen', 'cherry', 0.2, 6, [0.5, 0.75], egg(0.5), 0.42, 1700, 0.35, { stems: 3 }),
  cypress: form(8, 11, 'spruce', 'oak', 0.45, 8, [0.45, 0.6], (t) => (t < 0.35 ? 0.35 + t : t < 0.8 ? 0.95 : 1 - (t - 0.8) * 2.6), 0.85, 1900, 0.7),
  pine: form(10, 8, 'pine', 'pine', 0.92, 13, [0.05, 0.6], egg(0.45), 0.75, 1700, 0.7),
  spruce: form(12, 6, 'spruce', 'pine', 1, 60, [-0.22, 0.25], cone, 0.58, 2600, 0, { tiers: 17 }),
  narrow: form(9, 3.4, 'toothed', 'cherry', 0.95, 14, [0.75, 0.9], egg(0.35), 0.55, 1500, 0.3),
  feather: form(3, 7, 'frond', 'palm', 0, 0, [0, 0], dome, 1, 44, 0, { palm: 'feather' }),
  fan: form(2.6, 3, 'fan', 'palm', 0, 0, [0, 0], dome, 1, 46, 0, { palm: 'fan' }),
  bush: form(1.5, 2, 'small', 'maple', 0, 7, [0.5, 0.9], dome, 0.42, 190, 0.25, { stems: 5 }),
  hedge: form(1.3, 1.3, 'small', 'maple', 0, 6, [0.5, 0.9], (t) => (t > 0.94 ? 0.85 : 1), 0.3, 210, 0, { stems: 4 }),
  /** Leafy plants of a bed, low and loose. */
  bed: form(0.7, 1.2, 'heart', 'maple', 0, 6, [0.4, 0.9], dome, 0.3, 90, 0.3, { stems: 6 }),
} as const satisfies Record<string, Form>
export type FormName = keyof typeof FORMS
export const FORM_NAMES = Object.keys(FORMS) as FormName[]

/** Corners as the shaders in leaves.ts read them. `at`: a place on the tree, across in half widths, and up from -1 (foot) over 0 (lowest leaves) to 1 (top). `arm`: from there to the corner, in metres for leaves and in trunk radii for wood. */
export interface Grown { at: Float32Array; arm: Float32Array; face: Float32Array; uv: Float32Array; /** Leaves: spray, how deep in the crown (0 inside, 1 outside), a number of its own, how far along the spray. Wood: bark, light, sway, 0. */ more: Float32Array; ids: Uint32Array }
class Mesh {
  at: number[] = []; arm: number[] = []; face: number[] = []; uv: number[] = []; more: number[] = []; ids: number[] = []
  corner(at: V, arm: V, face: V, u: number, v: number, a: number, b: number, c: number, d: number) { this.at.push(...at); this.arm.push(...arm); this.face.push(...face); this.uv.push(u, v); this.more.push(a, b, c, d); return this.at.length / 3 - 1 }
  done(): Grown { return { at: new Float32Array(this.at), arm: new Float32Array(this.arm), face: new Float32Array(this.face), uv: new Float32Array(this.uv), more: new Float32Array(this.more), ids: new Uint32Array(this.ids) } }
}
type V = [number, number, number]
const unit = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
interface Knot { p: V; up: number; kids: number[]; r: number; d: V; main: boolean }

/** The skeleton in metres: height 0 is the lowest leaves, the foot is one more trunk below. */
function skeleton(f: Form, chance: () => number): Knot[] {
  const knots: Knot[] = [], half = f.wide / 2, step = Math.max(0.09, Math.max(f.high, f.wide) / 26)
  const add = (p: V, up: number, main = false) => { const q = up < 0 ? null : knots[up]; knots.push({ p, up, kids: [], r: 0, d: q ? unit([p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]]) : [0, 1, 0], main }); if (q) q.kids.push(knots.length - 1); return knots.length - 1 }
  const line = (from: number, d: V, long: number, bend: V, main: boolean) => { let i = from; const n = Math.max(1, Math.round(long / step)), w: V = [chance() * 6, chance() * 6, chance() * 6]; for (let k = 0; k < n; k++) { d = unit([d[0] + bend[0] / n + Math.sin(k * 0.9 + w[0]) * 0.1, d[1] + bend[1] / n + Math.sin(k * 0.7 + w[1]) * 0.05, d[2] + bend[2] / n + Math.sin(k * 0.8 + w[2]) * 0.1]); const p = knots[i].p; i = add([p[0] + d[0] * step, p[1] + d[1] * step, p[2] + d[2] * step], i, main) } return i }
  const root = add([0, 0, 0], -1, true), lead: number[] = [root]
  if (f.stems) for (let k = 0; k < f.stems; k++) { const a = (k / f.stems) * 6.283 + chance() * 0.7; line(root, unit([Math.cos(a) * 0.75, 1, Math.sin(a) * 0.75]), Math.min(f.high * 0.5, half * 0.8), [0, 0.5, 0], true) } else {
    const from = knots.length; line(root, unit([(chance() - 0.5) * 0.12, 1, (chance() - 0.5) * 0.12]), Math.max(step, f.high * f.lead * 0.94), [0, 0.25, 0], true); for (let i = from; i < knots.length; i++) lead.push(i)
  }
  const n = f.limbs, stem = lead.length
  if (!f.stems) for (let k = 0; k < n; k++) {
    const t = f.tiers ? (Math.floor(k / (n / f.tiers)) + chance() * 0.25) / f.tiers : (k + chance() * 0.6) / n, i = lead[Math.min(stem - 1, Math.floor(t * (f.lead < 0.2 ? stem : stem * 0.93)))], y = knots[i].p[1] / f.high, a = k * 2.39996 + chance() * 0.6, up = f.rise[0] + (f.rise[1] - f.rise[0]) * t, flat = Math.sqrt(1 - up * up)
    const reach = half * Math.max(0.12, f.outline(Math.min(0.97, y + up * 0.25))), long = (f.tiers ? 0.96 : 0.62) * (reach / Math.max(0.35, flat)) * (0.85 + chance() * 0.3)
    line(i, [Math.cos(a) * flat, up, Math.sin(a) * flat], Math.min(long, f.high * 0.8), [0, f.tiers ? 0.3 : 0.25, 0], false)
  }
  // Free places the branches reach for: more near the outside, and fewer where chance leaves a hole.
  const goals: V[] = [], waves = Array.from({ length: 5 }, () => [chance() * 2 - 1, chance() * 2 - 1, chance() * 2 - 1, chance() * 6.3]), want = f.tiers ? 500 : Math.min(900, 330 + f.many / 4)
  const thick = (p: V) => waves.reduce((s, [a, b, c, q]) => s + Math.sin((a * p[0] + b * p[1] + c * p[2]) * (9 / Math.max(half * 2, f.high)) + q), 0) / 2.4
  for (let tries = 0; goals.length < want && tries < want * 14; tries++) {
    const t = chance(), a = chance() * 6.283, r = Math.sqrt(chance() * 0.86 + 0.14) * half * f.outline(t), p: V = [Math.cos(a) * r, t * f.high, Math.sin(a) * r]
    if (chance() < f.outline(t) * 1.05 && thick(p) > f.holes * 1.5 - 1.3) goals.push(p)
  }
  const live = new Uint8Array(goals.length).fill(1), near = new Int32Array(goals.length).fill(-1), far = new Float32Array(goals.length).fill(1e9), kill = (step * 1.5) ** 2
  let seen = 0
  for (let round = 0; round < 46; round++) {
    for (; seen < knots.length; seen++) { const { p } = knots[seen]; for (let g = 0; g < goals.length; g++) if (live[g]) { const q = goals[g], d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < kill) live[g] = 0; else if (d < far[g]) { far[g] = d; near[g] = seen } } }
    const pull = new Map<number, V>()
    for (let g = 0; g < goals.length; g++) if (live[g] && near[g] >= 0) { const q = goals[g], k = knots[near[g]].p, d = unit([q[0] - k[0], q[1] - k[1], q[2] - k[2]]), s = pull.get(near[g]); if (s) { s[0] += d[0]; s[1] += d[1]; s[2] += d[2] } else pull.set(near[g], d) }
    if (!pull.size || knots.length > 2600) break
    for (const [i, s] of pull) { const k = knots[i], e = unit(s), d = unit([e[0] + k.d[0] * 0.45 + (chance() - 0.5) * 0.3, e[1] + k.d[1] * 0.45 + (f.pull ?? 0.05) * 2 + (chance() - 0.5) * 0.2, e[2] + k.d[2] * 0.45 + (chance() - 0.5) * 0.3]); if (k.kids.length < 4) add([k.p[0] + d[0] * step, k.p[1] + d[1] * step, k.p[2] + d[2] * step], i) }
  }
  // Each limb is as thick as what it carries (da Vinci's rule), counted from the tips.
  for (let i = knots.length - 1; i >= 0; i--) { const k = knots[i]; k.r = k.kids.length ? k.kids.reduce((s, j) => s + knots[j].r ** 2.3, 0) ** (1 / 2.3) : 1; if (k.kids.length) k.r += 0.02 }
  const base = knots[root].r; for (const k of knots) k.r = (k.r / base) * 0.94
  return knots
}

/** A tree near by and a little further off, from the same skeleton. */
export interface Tree3 { near: { wood: Grown; leaves: Grown }; mid: { wood: Grown; leaves: Grown }; form: Form }
export function grow(name: FormName, look = 0): Tree3 {
  const f: Form = FORMS[name], chance = rng(1000 + FORM_NAMES.indexOf(name) * 17 + look * 101)
  if (f.palm) return { near: palm(f, chance, 1), mid: palm(f, rng(7 + look), 0.5), form: f }
  const knots = skeleton(f, chance), half = f.wide / 2
  // Stretched so that the leaves, not the twigs, end where the tree's own size says.
  let out = 0, top = 0; for (const { p } of knots) { out = Math.max(out, Math.hypot(p[0], p[2])); top = Math.max(top, p[1]) }
  const kx = (1 - (0.5 * f.leaf) / half) / out, ky = (1 - (f.hang ? 0.3 : 0.6) * (f.leaf / f.high)) / top, place = (p: V): V => [p[0] * kx, p[1] * ky, p[2] * kx]
  const wood = (fine: boolean): Grown => {
    const m = new Mesh(), bark = BARKS.indexOf(f.bark); if (!fine && f.many < 400) return m.done() // the stalks of a shrub cannot be seen from afar
    const least = f.many < 400 ? (fine ? 0.2 : 0.4) : fine ? 0.055 : 0.13
    const ring = (at: V, d: V, r: number, n: number, v: number, light: number, sway: number, flare = 0): number => {
      const u = unit(Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])), w = cross(u, d); let first = 0
      for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, c = Math.cos(a), s = Math.sin(a), k = r * (1 + flare * (0.6 + 0.4 * Math.sin(a * 4 + 1))), o: V = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s], j = m.corner(at, [o[0] * k, o[1] * k, o[2] * k], o, (i / n) * (flare || r > 0.95 ? 2 : 1), v, bark, light, sway, r); if (!i) first = j }
      return first
    }
    const join = (a: number, b: number, n: number) => { for (let i = 0; i < n; i++) m.ids.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i) }
    // The trunk below the lowest leaves is a little crooked, and spreads at the foot.
    const sides = fine ? 12 : 6, bend = [chance() * 6, chance() * 6], spots = f.stems && f.high < 2 ? [] : fine ? [-1.06, -0.97, -0.88, -0.6, -0.3, 0] : [-1.06, -0.85, 0]
    let last = -1; for (const t of spots) { const off = Math.sin(-t * Math.PI) * 0.012, r = 1 + (0.1 * -t), now = ring([Math.cos(bend[0]) * off, t, Math.sin(bend[0]) * off], [0, 1, 0], r, sides, (t + 1) * 2, 1, 0, t < -0.9 ? (-t - 0.86) * 2.2 : 0); if (last >= 0) join(last, now, sides); last = now }
    // Chains of knots from fork to tip, each a tube that narrows.
    const starts: [number, number][] = [[0, -1]]
    while (starts.length) {
      const [from, parent] = starts.pop()!, chain = parent < 0 ? [from] : [parent, from]; let i = from
      for (;;) { const kids = knots[i].kids.filter((j) => knots[j].r > least).sort((a, b) => knots[b].r - knots[a].r); if (!kids.length) break; for (const j of kids.slice(1)) starts.push([j, i]); i = kids[0]; chain.push(i) }
      const thick = knots[chain[Math.min(1, chain.length - 1)]].r, n = fine ? (thick > 0.5 ? 9 : thick > 0.2 ? 6 : thick > 0.1 ? 4 : 3) : thick > 0.4 ? 5 : 3, every = fine ? (thick > 0.2 ? 1 : 2) : 4; let prev = -1, v = 2
      chain.forEach((k, q) => {
        if (q && q < chain.length - 1 && q % every) return
        const a = knots[chain[Math.max(0, q - 1)]].p, b = knots[chain[Math.min(chain.length - 1, q + 1)]].p, d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), r = parent >= 0 && q === 0 ? Math.min(knots[k].r, thick * 1.25) : q === chain.length - 1 ? knots[k].r * 0.5 : knots[k].r
        const p = place(knots[k].p), inner = Math.min(1, Math.hypot(p[0], p[2]) * 0.9 + Math.max(0, p[1]) * 0.3), now = ring(p, d, r, n, v, 0.62 + 0.38 * inner, (1 - knots[k].r) * p[1]); if (prev >= 0) join(prev, now, n); prev = now; v += f.high * 0.05 * (q ? 1 : 0) * every
      })
    }
    return m.done()
  }
  // Leaves sit on the thin ends. Near by there are many small sprays, further off fewer and larger ones that cover as much.
  const thin = knots.map((k, i) => ({ k, i })).filter(({ k }) => !k.main && k.r < 0.2 && (f.tiers || k.r < 0.14 || k.kids.length === 0)), all: { p: V; u: V; v: V; n: V; size: number; layer: number; deep: number; own: number }[] = [], kind = SPRAYS.indexOf(f.spray) * 2
  for (let q = 0; q < f.many; q++) {
    const { k } = thin[Math.floor(((q + chance()) / f.many) * thin.length)], c = (): number => chance() * 2 - 1, out = unit([k.p[0], (k.p[1] - f.high * 0.42) * 0.7, k.p[2]]), t = k.p[1] / f.high, wide = half * Math.max(0.15, f.outline(Math.min(0.98, Math.max(0.02, t))))
    let u = unit(f.tiers ? [k.d[0] + c() * 0.5, k.d[1] * 0.5 - 0.12 + c() * 0.12, k.d[2] + c() * 0.5] : [k.d[0] * 0.8 + out[0] * 0.6 + c() * 0.75, k.d[1] * 0.6 + out[1] * 0.35 + 0.1 + c() * 0.6, k.d[2] * 0.8 + out[2] * 0.6 + c() * 0.75])
    if (f.hang) u = unit([u[0] * (1 - 0.55 * f.hang), u[1] * (1 - f.hang) - 1.1 * f.hang, u[2] * (1 - 0.55 * f.hang)])
    const level = unit(Math.abs(u[1]) > 0.97 ? [1, 0, c()] : cross(u, [0, 1, 0])), roll = f.tiers ? c() * 0.35 : c() * 1.25, other = cross(level, u), v: V = [level[0] * Math.cos(roll) + other[0] * Math.sin(roll), level[1] * Math.cos(roll) + other[1] * Math.sin(roll), level[2] * Math.cos(roll) + other[2] * Math.sin(roll)]
    const n = cross(v, u), face = unit([out[0] * 0.95 + n[0] * Math.sign(n[1] || 1) * 0.4, out[1] * 0.7 + 0.32 + Math.abs(n[1]) * 0.35, out[2] * 0.95 + n[2] * Math.sign(n[1] || 1) * 0.4]), deep = Math.min(1, Math.max(Math.hypot(k.p[0], k.p[2]) / wide, t > 0.6 ? (t - 0.6) * 2.6 : 0))
    all.push({ p: place(k.p), u, v, n: face, size: f.leaf * (0.75 + chance() * 0.5), layer: kind + (chance() < 0.5 ? 0 : 1), deep, own: chance() })
  }
  const leaves = (list: typeof all, bigger: number, fold: boolean): Grown => {
    const m = new Mesh()
    for (const c of list) {
      const s = c.size * bigger, w = s / 2, sag = f.tiers ? 0.06 : 0.14 + c.own * 0.12, rows = fold ? [0, 0.55, 1] : [0, 1], [ux, uy, uz] = c.u, back = -0.06; let last = -1
      for (const t of rows) {
        const drop = fold ? sag * s * t * t : 0, y: V = [ux * s * (t + back), uy * s * (t + back) - drop, uz * s * (t + back)], a = m.corner(c.p, [y[0] - c.v[0] * w, y[1] - c.v[1] * w, y[2] - c.v[2] * w], unit([c.n[0] - c.v[0] * 0.25, c.n[1] - c.v[1] * 0.25, c.n[2] - c.v[2] * 0.25]), 0, t, c.layer, c.deep, c.own, t)
        m.corner(c.p, [y[0] + c.v[0] * w, y[1] + c.v[1] * w, y[2] + c.v[2] * w], unit([c.n[0] + c.v[0] * 0.25, c.n[1] + c.v[1] * 0.25, c.n[2] + c.v[2] * 0.25]), 1, t, c.layer, c.deep, c.own, t); if (last >= 0) m.ids.push(last, last + 1, a, last + 1, a + 1, a); last = a
      }
    }
    return m.done()
  }
  const few = Math.max(20, Math.round(f.many * (f.many < 400 ? 0.3 : 0.24)))
  return { form: f, near: { wood: wood(true), leaves: leaves(all, 1, f.many > 400) }, mid: { wood: wood(false), leaves: leaves(all.filter((_, i) => Math.floor((i * few) / all.length) !== Math.floor(((i - 1) * few) / all.length)), 1.78, false) } }
}
/** A trunk with a head of fronds: date palms and fan palms. Fronds are as long as the head is wide, so their arms are in half widths and not in metres. */
function palm(f: Form, chance: () => number, fine: number): Tree3['near'] {
  const wood = new Mesh(), leaves = new Mesh(), n = fine === 1 ? 12 : 7, rings = fine === 1 ? 7 : 2, bark = BARKS.indexOf('palm'), feather = f.palm === 'feather', heart = feather ? 0.46 : 0.42, layer = SPRAYS.indexOf(f.spray) * 2; let last = -1
  for (let q = 0; q <= rings; q++) { const t = q / rings, y = t < 0.999 ? -1.04 + t * (1.04 + heart * 0.7) : heart * 0.8, r = (1.12 - 0.2 * Math.min(1, t * 1.4)) * (q === 0 ? 1.25 : 1) * (t > 0.9 && feather ? 1.25 : 1), first = wood.at.length / 3; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, o: V = [Math.cos(a), 0, -Math.sin(a)]; wood.corner([0, y, 0], [o[0] * r, 0, o[2] * r], o, i / n, t * 5, bark, 0.8 + 0.2 * (1 - t), 0, r) } if (last >= 0) for (let i = 0; i < n; i++) wood.ids.push(last + i, last + i + 1, first + i, last + i + 1, first + i + 1, first + i); last = first }
  const many = Math.round(f.many * (fine === 1 ? 1 : 0.6))
  for (let i = 0; i < many; i++) {
    const a = i * 2.39996 + chance() * 0.3, t = i / many, own = chance(), c = Math.cos(a), s = Math.sin(a), side: V = [-s, 0, c], rise = feather ? 1.15 - 1.75 * t : 1.35 - 2.5 * t, wide = (feather ? 0.27 : 0.42) * (fine === 1 ? 1 : 1.25), long = (feather ? 1 : 0.92) * (0.9 + chance() * 0.12), rows = feather ? (fine === 1 ? 5 : 3) : 2; let first = -1, x = 0.03, y = heart
    let e = rise
    for (let q = 0; q < rows; q++) {
      const v = q / (rows - 1), w = wide, tilt = feather ? 0 : (own - 0.5) * 0.8, face = unit([c * 0.6, 0.75 + v * 0.1, s * 0.6]), at = (g: number): V => [c * x + side[0] * w * g, y + (feather ? -Math.abs(g) * w * 0.35 : tilt * g * w), s * x + side[2] * w * g], j = leaves.corner(at(-1), [0, 0, 0], face, 0, v, layer + (i % 2), 0.55 + 0.45 * (1 - t), own, v); leaves.corner(at(1), [0, 0, 0], face, 1, v, layer + (i % 2), 0.55 + 0.45 * (1 - t), own, v)
      if (first >= 0) leaves.ids.push(first, first + 1, j, first + 1, j + 1, j); first = j
      const d = long / (rows - 1), flat = Math.cos(e); x += flat * d; y += Math.sin(e) * d * 0.55 * (feather ? 1.25 : 1.35); e -= feather ? (1.05 + own * 0.25) * d * 1.15 : 0.2
    }
  }
  return { wood: wood.done(), leaves: leaves.done() }
}
