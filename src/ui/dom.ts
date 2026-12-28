import type { Piece } from '../app/names.ts'

type Child = Node | string | null | false | undefined
type Tags = HTMLElementTagNameMap
type Made<T extends string> = (T extends `${infer Name}.${string}` ? Name : T) extends infer N extends keyof Tags ? Tags[N] : never
/** Builds an element: h('button.main', { onclick }, 'Ride'). Text is always set as text, never as markup. */
export function h<T extends keyof Tags | `${keyof Tags}.${string}`>(tag: T, props: Record<string, unknown> = {}, ...children: Child[]): Made<T> {
  const [name, ...classes] = tag.split('.'), el = document.createElement(name) as Made<T>
  if (classes.length) el.className = classes.join(' ')
  for (const [k, v] of Object.entries(props)) { if (v === undefined) continue; if (k.startsWith('aria-')) { el.setAttribute(k, String(v)); continue } if (v === false) continue; if (k.startsWith('on')) (el as unknown as Record<string, unknown>)[k] = v; else if (k === 'value' || k === 'checked' || k === 'open') (el as unknown as Record<string, unknown>)[k] = v; else el.setAttribute(k, v === true ? '' : String(v)) }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== false && c !== undefined))
  return el
}
/** A name in a sentence, marked with its language where it is not English. */
export const spoken = (pieces: Piece[]) => pieces.map((p) => (p.lang ? h('span', { lang: p.lang }, p.text) : p.text))
/** A date as people write it: 10 July 2026. */
export const written = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
export const metres = (m: number, units: string) => units === 'mph' ? (m < 160 ? `${Math.max(0, Math.round((m * 3.281) / 10) * 10)} ft` : `${(m / 1609.34).toFixed(1)} mi`) : m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`
export const rise = (m: number, units: string) => units === 'mph' ? `${Math.round(m * 3.281)} ft` : `${Math.round(m)} m`
export const pace = (v: number, units: string) => Math.round(v * (units === 'mph' ? 2.237 : 3.6))
export const minutes = (s: number) => `${Math.max(1, Math.round(s / 60))} min`
const NS = 'http://www.w3.org/2000/svg'
export function icon(path: string, width = 2.6, box = '0 0 24 24') {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path')
  s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', path); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', String(width)); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'round'); s.append(p)
  return s
}
export const TURNS: Record<string, string> = { left: 'M18 21v-8a4 4 0 0 0-4-4H5M9 4 4 9l5 5', right: 'M6 21v-8a4 4 0 0 1 4-4h9M15 4l5 5-5 5', on: 'M12 21V4M6 10l6-6 6 6', back: 'M7 21V9a5 5 0 0 1 10 0v9M12 13l5 5 5-5', end: 'M6 21V4h12l-3 4 3 4H6' }
