// Small pieces that say where the city on screen comes from and how sure it is.
import type { Game } from '../app/game.ts'
import type { FactSource } from '../world/cities.ts'
import type { City } from '../world/city.ts'
import { h, spoken, written } from './dom.ts'

/** The day the map was taken, as people write it. */
export const mapDate = (city: City) => { const { taken } = city.info.sources.streets; return /^\d{4}-\d{2}-\d{2}$/.test(taken) ? written(taken) : taken }
/** In a city nobody could check against the street: says so, at the size of plain text. */
export const unchecked = ({ settings }: City) => (settings.unchecked ? h('p.unchecked', { role: 'note' }, settings.unchecked) : null)
/** The same for the title, in two: the one line that has to be seen without scrolling, with the day of the map, and the rest of the words for below. */
export function uncheckedInShort(city: City): [HTMLElement, HTMLElement] | [null, null] {
  const words = city.settings.unchecked; if (!words) return [null, null]
  const cut = words.indexOf('. ') + 1
  return [h('p.unchecked', { role: 'note' }, `${words.slice(0, cut)} Map of ${mapDate(city)}.`), h('p.unchecked', { role: 'note' }, words.slice(cut + 1))]
}
/** What of the drawing no source gives, in small print. */
export const drawn = ({ settings }: City) => (settings.drawn ? h('p.small', {}, settings.drawn) : null)
/** A street or place at the top of a panel, with its English name below where the player wants both. */
export const titled = (game: Game, name: string) => { const under = game.names.under(name), head = h('h3', {}, ...spoken(game.names.pieces(name))); return under ? h('div', {}, head, h('div.small', {}, under)) : head }
/** Who made what is on screen: the city's own records, then the ground, then buildings and trees where someone else counted them. The map has its link. */
function makers({ settings, info }: City): string {
  const { usual: _, ground, ...rest } = settings.facts, names = (of: FactSource[]) => [...new Set(of.map((f) => f.name))], cities = names(Object.values(rest).filter((f) => f.kind === 'city record'))
  const others = (['buildings', 'trees'] as const).filter((k) => !['map', 'city record'].includes(rest[k].kind) && rest[k].name !== ground.name).map((k) => ` ${k === 'trees' ? 'Trees' : 'Buildings'}: ${rest[k].name}.`)
  return `${cities.length ? ` City data: ${cities.join(', ')}.` : ''} ${info.sources.parkTrees && !info.sources.parkTrees.notice ? 'Ground and park trees' : 'Ground'}${ground.kind === 'survey' ? '' : ', estimated'}: ${ground.name}.${others.join('')}${info.sources.parkTrees?.notice ? ` Where it is green: ${info.sources.parkTrees.name}.` : ''}`
}
/** Words a licence asks to be shown as they stand, from the pack: never write them here. None in a city whose sources ask for none. */
const noticesOf = ({ info }: City) => Object.values(info.sources).flatMap((s) => (s.notice ? [s.notice] : []))
/** Those words in full, for below a table of facts. */
export const notices = (city: City) => noticesOf(city).map((n) => h('p.small.notice', {}, n))
/** Whose map it is, always there; everyone else, in the words their licences ask for, at one press. The credits page has them too, each with its date. */
export const credit = (game: Game) => h('div.credit', {}, h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noreferrer' }, '© OpenStreetMap contributors'),
  h('details', {}, h('summary', {}, 'More sources'), h('p', {}, makers(game.city).trim(), ...(game.city.info.sources.ground.licence.startsWith('Open Government') ? [' ', h('a', { href: game.city.info.sources.ground.url, target: '_blank', rel: 'noreferrer' }, 'Contains information licensed under the Open Government Licence \u2013 Canada.')] : []), ...noticesOf(game.city).map((n) => ` ${n}`))))
