// Small pieces that say how stressful a street is and how we know.
import type { Game } from '../app/game.ts'
import type { Mode, Route } from '../route/router.ts'
import type { Round } from '../app/walking.ts'
import { gaps, isOpen, type Level, LEVELS, type Stress, stressName } from '../route/stress.ts'
import type { FactSource } from '../world/cities.ts'
import type { City } from '../world/city.ts'
import { evidence, gradeKnown, sourceOf } from '../world/evidence.ts'
import type { Dir, Edge } from '../world/graph.ts'
import { h, metres, spoken, written } from './dom.ts'
import { blockGrade } from './grade.ts'

/** What each kind of route is called, and in the middle of a sentence. */
export const WAYS: Record<Mode, { name: string; way: string; about: string }> = {
  calm: { name: 'Lower stress', way: 'lower-stress', about: 'Keeps off busy streets, even if much longer' },
  direct: { name: 'Direct', way: 'direct', about: 'Takes a busy street to save a detour' },
  shortest: { name: 'Shortest', way: 'shortest', about: 'Whatever the street is like' },
}
const ALL: Level[] = [1, 2, 3, 4]
/** Dots mean one thing everywhere: not known. */
export const badge = (s: Stress) => isOpen(s) ? h('span.badge.open', { 'aria-hidden': true }, '?') : h(`span.badge.l${s.level}` as 'span', { 'aria-hidden': true }, `${s.level}${s.atLeast ? '+' : ''}`)
/** "Hard+" where only the limit is missing and no usual one makes a difference. */
export const levelName = (s: Stress) => s.low !== undefined ? stressName(s) : `${LEVELS[s.level].name}${s.atLeast ? ', at least' : ''}`
/** `open`: metres whose level is not known. They come last, as dots, and are said. */
export const levels = (r: { byLevel: Record<Level, number>; length: number; open?: number }) => {
  const part = (m: number) => (m / r.length) * 100
  return h('div.levels', { role: 'img', 'aria-label': [...ALL.map((l) => `${LEVELS[l].name} ${Math.round(part(r.byLevel[l]))}%`), r.open ? `not known ${Math.round(part(r.open))}%` : ''].filter(Boolean).join(', ') }, ...ALL.map((l) => h(`i.l${l}` as 'i', { style: `width:${part(r.byLevel[l])}%` })), r.open ? h('i.open', { style: `width:${part(r.open)}%` }) : null)
}
/** What a way does not know, in a city whose limits come from a map with gaps. Only what is missing: that all is known would sound like a promise, and a ride on paths has no limits to know. */
export function unknowns(game: Game, { missing: m, length }: Route): string {
  if (!gaps(game.city.graph)) return ''
  // "1.6 of 3.6 km" where both are in the same unit.
  const u = game.units, some = metres(m.noLimit, u), all = metres(length, u), [, unit] = all.split(' ')
  const limit = m.noLimit < 5 ? '' : `${some.endsWith(` ${unit}`) ? some.slice(0, -unit.length - 1) : some} of ${all} have no known speed limit.`
  return `${limit}${!m.nobodyKnows ? '' : ` At ${m.nobodyKnows} of ${m.junctions} junction${m.junctions > 1 ? 's' : ''} the map does not say who must stop.`}`.trim()
}
/** How far the dots reach, and the most they could be. */
export function openPart(game: Game, { missing: m }: Pick<Route, 'missing'>): string {
  const top = ([4, 3, 2] as Level[]).find((l) => m.couldBe[l] > 0)
  return m.open > 15 ? `${metres(m.open, game.units)} not known${top ? `, and could be ${LEVELS[top].name}` : ''}` : ''
}
/** A way round a street for walking, in a sentence. */
export const roundWords = (r: Round, u: string) => `Goes round ${r.name}, a street for walking: about ${metres(r.metres, u)} further. ${r.no ? 'No bikes there, says the map.' : 'The map does not say whether bikes may ride there.'}`
/** The day the map was taken, as people write it. */
export const mapDate = (city: City) => { const { taken } = city.info.sources.streets; return /^\d{4}-\d{2}-\d{2}$/.test(taken) ? written(taken) : taken }
/** How steep a street is and how that is known, where hills are not surveyed. Empty where they are. */
function gradeRow(city: City, e: Edge): HTMLElement[] {
  const known = gradeKnown(city, e.id), { name, date } = sourceOf(city, 'ground')
  if (known.how === 'measured') return []
  const a = city.ground.on(e.id, e.line.place(0).p), b = city.ground.on(e.id, e.line.place(e.line.length).p), said = blockGrade((b - a) / Math.max(1, e.line.length), known), sure = said !== 'Grade not known'
  return [h('tr', {}, h('th', {}, 'Grade'), h('td', {}, said, h('div.small', {}, h(`span.how.${sure ? 'assumed' : 'unknown'}` as 'span', {}, sure ? 'Estimated' : 'Unknown'), sure ? ` Fitted to the street from heights measured from orbit. ${name}, ${date}` : ' The heights here disagree, or see only roofs')))]
}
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

export const factTable = (game: Game, e: Edge, dir: Dir) => h('table', {}, ...evidence(game.city, e, dir).map((f) => h('tr', {}, h('th', {}, f.what), h('td', {}, f.value, h('div.small', {}, h(`span.how.${f.how}` as 'span', {}, { recorded: 'City record', mapped: 'Mapped', assumed: 'Assumed', unknown: 'Unknown' }[f.how]), f.source && f.how !== 'assumed' ? ` ${f.source}, ${f.date}` : '')))), ...gradeRow(game.city, e))
/** Who made what is on screen: the city's own records, then the ground, then buildings and trees where someone else counted them. The map has its link. */
function makers({ settings, info }: City): string {
  const { usual: _, ground, ...rest } = settings.facts, names = (of: FactSource[]) => [...new Set(of.map((f) => f.name))], cities = names(Object.values(rest).filter((f) => f.kind === 'city record'))
  const others = (['buildings', 'trees'] as const).filter((k) => !['map', 'city record'].includes(rest[k].kind) && rest[k].name !== ground.name).map((k) => ` ${k === 'trees' ? 'Trees' : 'Buildings'}: ${rest[k].name}.`)
  return `${cities.length ? ` City data: ${cities.join(', ')}.` : ''} ${info.sources.parkTrees ? 'Ground and park trees' : 'Ground'}${ground.kind === 'survey' ? '' : ', estimated'}: ${ground.name}.${others.join('')}`
}
/** Words a licence asks to be shown as they stand, from the pack: never write them here. None in a city whose sources ask for none. */
const noticesOf = ({ info }: City) => Object.values(info.sources).flatMap((s) => (s.notice ? [s.notice] : []))
/** Those words in full, for below a table of facts. */
export const notices = (city: City) => noticesOf(city).map((n) => h('p.small.notice', {}, n))
export const credit = (game: Game) => h('div.credit', {}, h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noreferrer' }, '© OpenStreetMap contributors'), `.${makers(game.city)}`, ...(game.city.info.sources.ground.licence.startsWith('Open Government') ? [' ', h('a', { href: game.city.info.sources.ground.url, target: '_blank', rel: 'noreferrer' }, 'Contains information licensed under the Open Government Licence \u2013 Canada.')] : []), ...(noticesOf(game.city).length ? [h('details', {}, h('summary', {}, 'Licence notice'), ...notices(game.city))] : []))
