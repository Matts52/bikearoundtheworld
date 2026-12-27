// Small pieces that say how stressful a street is and how we know.
import type { Game } from '../app/game.ts'
import type { Mode } from '../route/router.ts'
import { type Level, LEVELS, type Stress } from '../route/stress.ts'
import { evidence } from '../world/evidence.ts'
import type { Dir, Edge } from '../world/graph.ts'
import { h } from './dom.ts'

/** What each kind of route is called, and in the middle of a sentence. */
export const WAYS: Record<Mode, { name: string; way: string; about: string }> = {
  calm: { name: 'Lower stress', way: 'lower-stress', about: 'Keeps off busy streets, even if much longer' },
  direct: { name: 'Direct', way: 'direct', about: 'Takes a busy street to save a detour' },
  shortest: { name: 'Shortest', way: 'shortest', about: 'Whatever the street is like' },
}
const ALL: Level[] = [1, 2, 3, 4]
export const badge = (s: Stress) => h(`span.badge.l${s.level}` as 'span', { 'aria-hidden': true }, `${s.level}${s.atLeast ? '+' : ''}`)
export const levelName = (s: Stress) => `${LEVELS[s.level].name}${s.atLeast ? ', at least' : ''}`
export const levels = (r: { byLevel: Record<Level, number>; length: number }) => h('div.levels', { role: 'img', 'aria-label': ALL.map((l) => `${LEVELS[l].name} ${Math.round((r.byLevel[l] / r.length) * 100)}%`).join(', ') }, ...ALL.map((l) => h(`i.l${l}` as 'i', { style: `width:${(r.byLevel[l] / r.length) * 100}%` })))
export const factTable = (game: Game, e: Edge, dir: Dir) => h('table', {}, ...evidence(game.city, e, dir).map((f) => h('tr', {}, h('th', {}, f.what), h('td', {}, f.value, h('div.small', {}, h(`span.how.${f.how}` as 'span', {}, { recorded: 'City record', mapped: 'Mapped', assumed: 'Assumed', unknown: 'Unknown' }[f.how]), f.source && f.how !== 'assumed' ? ` ${f.source}, ${f.date}` : '')))))
export const credit = (game: Game) => h('div.credit', {}, h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noreferrer' }, '© OpenStreetMap contributors'), `. City data: ${game.city.settings.records}. ${game.city.info.sources.parkTrees ? 'Ground and park trees' : 'Ground'}: ${game.city.settings.ground}.`, ...(game.city.info.sources.ground.licence.startsWith('Open Government') ? [' ', h('a', { href: game.city.info.sources.ground.url, target: '_blank', rel: 'noreferrer' }, 'Contains information licensed under the Open Government Licence \u2013 Canada.')] : []))
