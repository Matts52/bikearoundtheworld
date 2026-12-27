// Repeating pictures of stone paving, laid over a flat colour: setts for streets the map says are sett or cobbles, slabs for streets and squares for walking.
// The size of the stones and the way they are laid are INVENTED, after dated photos on Wikimedia Commons: Boyuk Qala Street 2019, Nizami Street, and the Boulevard 2016. No photo is stored or copied.
import { rng } from '../geo/random.ts'

type Kind = 'setts' | 'slabs'
const METRES = 4
/** Metres: a stone's length and width, and the joint. The picture is four metres square, so stones must fit it. */
const LAID: Record<Kind, [number, number, number]> = { setts: [0.25, METRES / 24, 0.03], slabs: [0.5, 0.25, 0.02] }
const made = new Map<Kind, HTMLCanvasElement>()
/** A pattern fixed to the ground, for a canvas scaled to metres. */
export function blocks(ctx: CanvasRenderingContext2D, kind: Kind): CanvasPattern {
  let c = made.get(kind)
  if (!c) {
    const n = 512, k = n / METRES, [long, wide, gap] = LAID[kind], chance = rng(kind === 'setts' ? 31 : 32), tone = kind === 'setts' ? 0.16 : 0.045; c = document.createElement('canvas'); c.width = c.height = n; made.set(kind, c)
    const g = c.getContext('2d')!; g.fillStyle = kind === 'setts' ? 'rgba(34,32,32,.5)' : 'rgba(60,52,44,.42)'; g.fillRect(0, 0, n, n)
    for (let j = 0; j < METRES / wide; j++) for (let i = 0; i <= METRES / long; i++) {
      // The stone cut by the right edge goes on at the left in the same shade.
      const x = (i - (j % 2) / 2) * long, light = chance()
      if (j % 2 && i === METRES / long) continue
      for (const at of j % 2 && !i ? [x, x + METRES] : [x]) { const box: [number, number, number, number] = [(at + gap / 2) * k, (j * wide + gap / 2) * k, (long - gap) * k, (wide - gap) * k]; g.clearRect(...box); g.fillStyle = light < 0.5 ? `rgba(30,28,30,${tone * (0.5 - light) * 2})` : `rgba(255,250,240,${tone * (light - 0.5) * 2})`; g.fillRect(...box) }
    }
  }
  const p = ctx.createPattern(c, 'repeat')!; p.setTransform(new DOMMatrix().scale(METRES / c.width)); return p
}
