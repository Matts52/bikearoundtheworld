// Contrast between two colours, as WCAG 2 works it out, and what a see-through colour looks like over another. For the checks of text and lines.
export type Colour = [r: number, g: number, b: number, a: number]
/** #rgb, #rrggbb, rgb(1 2 3 / .5) and rgba(1, 2, 3, 0.5). */
export function colour(text: string): Colour {
  if (text[0] === '#') { const h = text.length === 4 ? [...text.slice(1)].map((c) => c + c).join('') : text.slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Colour }
  const [r, g, b, a = 1] = (text.match(/[\d.]+/g) ?? []).map(Number); if (b === undefined) throw new Error(`not a colour: ${text}`)
  return [r, g, b, a]
}
export const over = ([r, g, b, a]: Colour, [x, y, z]: Colour): Colour => [r * a + x * (1 - a), g * a + y * (1 - a), b * a + z * (1 - a), 1]
export const light = (c: Colour) => { const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
/** Of two solid colours. */
export const contrast = (a: Colour, b: Colour) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
/** Text of this colour on see-through grounds, the nearest first, over the worst picture that can lie behind them. */
export function worst(ink: Colour, grounds: Colour[]): number {
  return Math.min(...([[255, 255, 255, 1], [0, 0, 0, 1]] as Colour[]).map((behind) => { const ground = grounds.reduceRight((under, g) => over(g, under), behind); return contrast(over(ink, ground), ground) }))
}
