// Places by name: what kinds there are, and how a typed name finds one.
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'

/** Every kind of place, with the letter that marks it on the map: never colour alone. */
export const KINDS = {
  sight: { name: 'Sights and art', mark: '★', colour: '#6a4a8c' }, park: { name: 'Parks', mark: 'P', colour: '#3f6b2c' },
  food: { name: 'Food and drink', mark: 'F', colour: '#a1480f' }, shop: { name: 'Shops', mark: 'S', colour: '#8a3466' },
  bike: { name: 'Bike shops, parking, rental', mark: 'B', colour: '#0d6a6a' }, water: { name: 'Water and toilets', mark: 'W', colour: '#1f5fae' },
  learn: { name: 'Schools and libraries', mark: 'L', colour: '#6b5a12' }, culture: { name: 'Arts, worship, community', mark: 'C', colour: '#5b4bb0' },
  service: { name: 'Health, sport, services', mark: 'H', colour: '#52606d' }, stop: { name: 'Transit stops', mark: 'T', colour: '#33475b' },
} as const
export type Kind = keyof typeof KINDS

export interface Place {
  /** The record in OpenStreetMap: n, w or r for node, way or relation, then its number. Two shops of one name differ here. */
  id: string
  name: string; alt?: string; kind: Kind
  /** In plain words, from the map tag: cafe, bicycle parking. */
  what: string
  p: Vec
  /** Where a rider can stop for it: on a street that can be reached and left again by bike. Null when there is none near. */
  door: Vec | null
  street: string; address?: string
  /** When the record was last changed or checked. It does not say the place is still there. */
  date: string
  /** On the chosen list of places worth finding. */
  find?: true
  why?: { text: string; source: string }
}

/** Letters of their own, with no accent to drop: what people type for them. The second ә is the Cyrillic one, which some mappers use. */
const ALONE: Record<string, string> = { ə: 'e', ә: 'e', ı: 'i', ø: 'o', ł: 'l', đ: 'd', ß: 'ss', æ: 'ae', œ: 'oe' }
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[əәıøłđßæœ]/g, (c) => ALONE[c]).replace(/['’‘`.]/g, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** Azerbaijani as English spells it: Xətai is Khatai, Cabbarlı is Jabbarli, İçərişəhər is Icherisheher. Letters that stand in for each other become one, in the name and in what was typed. Only for names that `spelled` picks. */
export const sound = (text: string) => plain(text).replace(/sh/g, 's').replace(/ch|j/g, 'c').replace(/kh/g, 'x').replace(/gh|q/g, 'g').replace(/e/g, 'a')
/** Names with a letter only Azerbaijani and its neighbours have. Every other name is matched as it is written, so a church stays a church. */
export const spelled = (name: string) => /[əƏәӘıİğĞşŞ]/.test(name.normalize('NFC'))
/** `alts` are the other names one by one. */
interface Text { name: string; alt: string; alts: string[]; rest: string }
const texts = new WeakMap<Place, { as: Text; heard: Text | null }>()
const textOf = (p: Place) => {
  let t = texts.get(p)
  if (!t) { const rest = `${p.what} ${KINDS[p.kind].name} ${p.street} ${p.address ?? ''}`, alt = p.alt ?? '', read = (f: (s: string) => string): Text => ({ name: f(p.name), alt: f(alt), alts: alt.split(/[,;]/).map(f), rest: f(rest) }); texts.set(p, (t = { as: read(plain), heard: spelled(`${p.name} ${alt} ${rest}`) ? read(sound) : null })) }
  return t
}
/** Does the name begin with what was typed, or is it all of it? As it is written, or as English spells it. */
export function begins(name: string, typed: string): 'whole' | 'start' | null {
  const how = (f: (s: string) => string) => { const n = f(name), t = f(typed); return n === t ? 'whole' : n.startsWith(t) ? 'start' : null }
  return how(plain) ?? (spelled(name) ? how(sound) : null)
}
const starts = (text: string, w: string) => ` ${text}`.includes(` ${w}`)
/** How well a place fits, 0 the best, or null. */
function fit(t: Text, want: string): number | null {
  const words = want.split(' ')
  return t.name === want || t.alt === want || t.alts.includes(want) ? 0 : t.name.startsWith(want) ? 1 : words.every((w) => starts(t.name, w)) ? 2 : words.every((w) => starts(`${t.name} ${t.alt}`, w)) ? 3 : words.every((w) => starts(`${t.name} ${t.alt} ${t.rest}`, w)) ? 4 : want.length > 2 && t.name.includes(want) ? 5 : null
}

/** Places that fit every typed word, best first: the name, then other names, then what and where it is. Equal ones by distance. */
export function findPlaces(places: Place[], typed: string, near: Vec, most = 8): Place[] {
  const want = plain(typed), heard = sound(typed), hits: { p: Place; score: number; d: number }[] = []
  if (!want) return []
  for (const p of places) {
    const t = textOf(p), as = fit(t.as, want), by = as === 0 || !t.heard ? null : fit(t.heard, heard)
    if (as === null && by === null) continue
    // As it is written goes before as it sounds, where both fit equally well.
    hits.push({ p, score: Math.min(as ?? 9, (by ?? 9) + 0.25) + (p.door ? 0 : 0.5), d: dist(p.p, near) })
  }
  return hits.sort((a, b) => a.score - b.score || a.d - b.d || (a.p.id < b.p.id ? -1 : 1)).slice(0, most).map((h) => h.p)
}

/** Finds were once saved by name alone. Turns those into record numbers; what this pack does not know is kept as it is. */
export function foundIds(saved: string[], places: Place[]): string[] {
  const byName = new Map<string, string[]>()
  for (const p of places) if (p.find) byName.set(p.name, [...(byName.get(p.name) ?? []), p.id])
  return [...new Set(saved.flatMap((s) => byName.get(s) ?? [s]))]
}
