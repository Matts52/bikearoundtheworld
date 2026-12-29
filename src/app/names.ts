// Street and place names as the player wants to read them, in a city whose map has a second name for some. Only names the map has: nothing is translated here.
// Everything else in the game, saves too, holds the map's own names. They are changed at the moment they are shown, so the setting works at once, also on a route found before.
import type { City } from '../world/city.ts'
import { begins, plain } from '../world/places.ts'

/** Both, only what stands on the signs, or English where there is one. */
export type NamesShown = 'both' | 'own' | 'english'
/** A run of words. `lang` where it is a name in the city's own language, so that capitals and screen readers treat its letters right. */
export interface Piece { text: string; lang?: string }
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export class Names {
  /** Does this city's map have second names? Without them everything here gives back what it got. */
  readonly two: boolean
  private known: Record<string, { en?: string; alt?: string }>
  private lang: string | undefined
  private any: RegExp | null = null
  private cut = new Map<string, string[]>()
  private choice: () => NamesShown
  constructor(city: City, choice: () => NamesShown) {
    this.choice = choice; this.known = city.streets.names ?? {}; this.two = Object.values(this.known).some((n) => n.en)
    if (!this.two) return
    this.lang = city.settings.language
    // Names that could be plain words of a sentence are left alone, unless they are a street's.
    const streets = new Set([...city.graph.edges.map((e) => e.src.name), ...city.streets.walks.map((w) => w.name ?? '')].filter(Boolean)), all = [...streets, ...city.streets.places.map((p) => p.name).filter((n) => /[^\x00-\x7f]/.test(n))]
    // The longest first, and those without English too: a name inside another one is not that street.
    this.any = new RegExp(`(?<![\\p{L}\\p{N}])(${[...new Set(all)].sort((a, b) => b.length - a.length || (a < b ? -1 : 1)).map(escaped).join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  }
  private en(name: string) { const { en } = this.known[name] ?? {}; return en && en !== name ? en : null }
  /** A sentence cut at the names in it: every second piece is a name. */
  private split(text: string): string[] { let l = this.cut.get(text); if (!l) { if (this.cut.size > 2000) this.cut.clear(); this.cut.set(text, (l = this.known[text] ? ['', text, ''] : text.split(this.any!))) } return l }
  /** `full`: with the second name behind the first, for notes, the names of routes and files. Else one name each, for places with little room. */
  pieces(text: string, full = false): Piece[] {
    if (!this.any) return [{ text }]
    const how = this.choice(), lang = this.lang
    return this.split(text).flatMap((part, i): Piece[] => {
      if (!(i % 2)) return part ? [{ text: part }] : []
      const en = this.en(part)
      return how === 'english' && en ? [{ text: en }] : how === 'both' && full && en ? [{ text: part, lang }, { text: ` (${en})` }] : [{ text: part, lang }]
    })
  }
  line(text: string) { return this.any ? this.pieces(text).map((p) => p.text).join('') : text }
  full(text: string) { return this.any ? this.pieces(text, true).map((p) => p.text).join('') : text }
  /** The English line below a name, or '' where there is none or it is not wanted. */
  under(text: string): string {
    if (!this.any || this.choice() !== 'both') return ''
    const parts = this.split(text), en = parts.map((p, i) => (i % 2 ? this.en(p) ?? p : p)).join('')
    return en === text ? '' : en
  }
  /** What the grey line of a search hit adds: the name that is not in bold, and an old or Russian one if that is what was typed. */
  beside(name: string, typed: string): string {
    if (!this.any) return ''
    const parts = this.split(name).filter((_, i) => i % 2), words = plain(typed).split(' ').filter((w) => w.length > 2), shown = this.choice()
    const has = (text: string, w: string) => plain(text).split(' ').some((x) => begins(x, w))
    const also = parts.flatMap((p) => { const { en = '', alt = '' } = this.known[p] ?? {}; return words.flatMap((w) => (has(p, w) || has(en, w) ? [] : alt.split(';').map((a) => a.trim()).filter((a) => a && has(a, w)).slice(0, 1))) })
    // "İçəri Şəhər (Old City)" says its English itself.
    const said = parts.every((p) => { const en = this.en(p); return !en || plain(name).includes(plain(en)) }), other = said ? '' : shown === 'english' ? (this.line(name) === name ? '' : name) : shown === 'both' ? this.under(name) : ''
    return [other, also.length ? `also ${[...new Set(also)].join(', ')}` : ''].filter(Boolean).join(', ')
  }
}
