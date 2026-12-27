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

export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’‘`.]/g, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const texts = new WeakMap<Place, { name: string; alt: string; rest: string }>()
const textOf = (p: Place) => { let t = texts.get(p); if (!t) texts.set(p, (t = { name: plain(p.name), alt: plain(p.alt ?? ''), rest: plain(`${p.what} ${KINDS[p.kind].name} ${p.street} ${p.address ?? ''}`) })); return t }

/** Places that fit every typed word, best first: the name, then other names, then what and where it is. Equal ones by distance. */
export function findPlaces(places: Place[], typed: string, near: Vec, most = 8): Place[] {
  const want = plain(typed), words = want.split(' ').filter(Boolean)
  if (!words.length) return []
  const starts = (text: string, w: string) => ` ${text}`.includes(` ${w}`), hits: { p: Place; score: number; d: number }[] = []
  for (const p of places) {
    const t = textOf(p)
    let score: number
    if (t.name === want || t.alt === want) score = 0
    else if (t.name.startsWith(want)) score = 1
    else if (words.every((w) => starts(t.name, w))) score = 2
    else if (words.every((w) => starts(`${t.name} ${t.alt}`, w))) score = 3
    else if (words.every((w) => starts(`${t.name} ${t.alt} ${t.rest}`, w))) score = 4
    else if (want.length > 2 && t.name.includes(want)) score = 5
    else continue
    if (!p.door) score += 0.5
    hits.push({ p, score, d: dist(p.p, near) })
  }
  return hits.sort((a, b) => a.score - b.score || a.d - b.d || (a.p.id < b.p.id ? -1 : 1)).slice(0, most).map((h) => h.p)
}

/** Finds were once saved by name alone. Turns those into record numbers; what this pack does not know is kept as it is. */
export function foundIds(saved: string[], places: Place[]): string[] {
  const byName = new Map<string, string[]>()
  for (const p of places) if (p.find) byName.set(p.name, [...(byName.get(p.name) ?? []), p.id])
  return [...new Set(saved.flatMap((s) => byName.get(s) ?? [s]))]
}
