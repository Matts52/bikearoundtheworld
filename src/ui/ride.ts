// The screens around a ride: paused, about this street, and arrived.
import type { Game } from '../app/game.ts'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import type { Route } from '../route/router.ts'
import type { Level } from '../route/stress.ts'
import { gaps } from '../route/stress.ts'
import { h, metres, minutes, spoken } from './dom.ts'
import { badge, drawn, factTable, levelName, levels, notices, unchecked, unknowns, WAYS } from './facts.ts'
import { climbed, estimated, steepest, vague } from './grade.ts'
import { record, story } from './places.ts'
import { life } from './settings.ts'
import type { Screens } from './shell.ts'

function rideFacts({ game }: Screens) {
  const r = game.ride, u = game.units
  if (!r || r.metres < 5) return null
  const pushed = r.pushed ?? 0, total = Math.max(1, r.metres - pushed), open = r.open ?? 0, by = Object.fromEntries(r.byLevel.map((m, i) => [i + 1, m])) as Record<Level, number>
  return h('div.stack', {}, h('div.facts', {}, ...[[metres(r.metres - pushed, u), 'ridden'], ...(pushed >= 1 ? [[metres(pushed, u), 'pushed']] : []), [climbed(r.climb, u, estimated(game.city)), 'climbed'], [minutes(r.seconds), 'riding'], [`${Math.round(((by[1] + by[2]) / total) * 100)}%`, 'calm or easy, by what is known'], ...(open > 0 ? [[`${Math.round((open / total) * 100)}%`, 'not known']] : [])].map(([v, l]) => h('span.small', {}, h('b', {}, v), l))), levels({ byLevel: by, length: total, open }),
    (r.unknown ?? 0) > 30 ? h('div.small', {}, `On ${metres(r.unknown!, u)} of it some facts are missing, so stress may be higher than shown.`) : null)
}
export function pause(s: Screens) {
  const { game, shell } = s, r = game.ride, go = shell.button('Keep riding', () => s.resume(), 'main')
  go.classList.add('wide')
  shell.panel('pause', 'Paused', [go, ...life(s), h('div.row', {}, shell.button('Map', () => s.map(undefined, () => pause(s))), shell.button('Settings', () => s.settings()), shell.button('Controls', () => s.controls())), rideFacts(s)],
    [h('span.small', {}, game.store.problem || (r && r.metres < 40 ? 'This ride is too short to keep yet.' : 'Your ride so far is kept.')), shell.button('End ride', () => s.leave(), 'end')])
}
export function street(s: Screens) {
  const { game, shell } = s, x = game.hud.stress, { names } = game, under = names.under(game.hud.street)
  shell.panel('street', names.line(game.hud.street), [under ? h('p.small', {}, under) : null, x ? h('div.told', {}, badge(x), h('div', {}, h('b', {}, levelName(x)), h('div.small', {}, ...spoken(names.pieces(x.reason))))) : null, unchecked(game.city), factTable(game, game.on!.edge, game.dir), drawn(game.city), ...notices(game.city),
    h('p.small', {}, 'Stress follows Peter Furth\'s published criteria (Level of Traffic Stress, 2012). It does not count hills, tracks or how a junction is built. Streets change: what you see outside wins.')], [shell.button('Keep riding', () => s.resume(), 'main')])
}
/** What the city says at the end of its own suggested ride, and of no other. */
export function toldAtEnd({ city, ride, planned, local }: Pick<Game, 'city' | 'ride' | 'planned'> & { local: (at: [number, number]) => Vec }): string | null {
  const { arrive, name, stops } = city.settings.ride, end = planned?.stops.at(-1)
  return arrive && ride?.done && ride.name === name && end && dist(end, local(stops[stops.length - 1])) < 40 ? arrive : null
}
export function arrived(s: Screens) {
  const { game, shell } = s, told = toldAtEnd({ city: game.city, ride: game.ride, planned: game.planned, local: (at) => game.local(at) }), r = game.planned, ride = game.ride!, { names } = game, guess = estimated(game.city), map = gaps(game.city.graph), u = game.units, ends = r && [r.stops[0], r.stops[r.stops.length - 1]], others = r && ends ? (r.mode === 'calm' ? ['direct', 'shortest'] as const : ['calm'] as const).map((m) => game.plan(ends, m)) : [], other = others.find((o) => o && Math.abs(o.length - r!.length) > 15) ?? null
  const x = game.explored(), pins = game.store.data.pins.filter((p) => p.made >= ride.made), way = other ? WAYS[other.mode].way : ''
  const rows: [string, (q: Route) => string][] = [['Distance', (q) => metres(q.length, u)], ['Climb', (q) => climbed(q.climb, u, guess)], [guess ? 'Steepest known' : 'Steepest', (q) => steepest(q.steepest, guess, vague(game.city, q), q.length)], [game.settings.bike === 'electric' ? 'Time by e-bike' : 'Riding time', (q) => minutes(q.seconds)], ['On busy streets', (q) => metres(q.byLevel[3] + q.byLevel[4], u)], ...(map ? [['Not known how busy', (q) => metres(q.missing.open, u)] as [string, (q: Route) => string]] : [])]
  shell.panel('arrived', `You made it: ${names.full(ride.name)}`, [told ? h('p.arrive', { role: 'note' }, ...spoken(names.pieces(told))) : null, game.goal ? h('div.goal', {}, story(game.goal), record(game.goal)) : null, rideFacts(s),
    r?.worst ? h('div.told', {}, badge(r.worst), h('div', {}, h('b', {}, ...spoken(names.pieces(`Hardest ${map ? 'known ' : ''}part: ${r.worst.where}`))), h('div.small', {}, ...spoken(names.pieces(`${levelName(r.worst)}. ${r.worst.reason}`))))) : null,
    r && unknowns(game, r) ? h('p.small', {}, unknowns(game, r)) : null,
    r && other && Math.abs(other.length - r.length) + Math.abs(other.climb - r.climb) > 15 ? h('table', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'This way'), h('th', {}, `${WAYS[other.mode].name}${r.stops.length > 2 ? ', start to end' : ''}`)), ...rows.map(([k, f]) => h('tr', {}, h('th', {}, k), h('td', {}, f(r)), h('td', {}, f(other))))) : null,
    ride.notes.length ? h('div', {}, h('h3', {}, 'What the street taught'), h('ul', {}, ...ride.notes.slice(0, 4).map((n) => h('li.small', {}, ...spoken(names.pieces(n, true)))))) : null,
    h('p.small', {}, `${pins.length ? `You pinned ${pins.length} place${pins.length > 1 ? 's' : ''}. ` : ''}You have now ridden ${metres(x.done * 1000, u)} of streets.${game.store.problem ? ` ${game.store.problem}` : ''}`),
    game.missing() ? h('p.small', {}, `Switched off when you arrived: ${game.missing()}. The real streets have them.`) : null,
    h('p.small', {}, 'Before you ride this for real: drivers here give way more than real ones do, light timings are made up, and streets change. What you see outside wins.')],
  [shell.button('Change this route', () => s.map(r ? [...r.stops] : undefined, undefined, game.goal), 'main'), shell.button('Ride it again', () => r && s.go(r, ride.name, game.goal)),
    r && other ? shell.button(`Try the ${way} way${other.worst ? ` (hardest ${map ? 'known ' : ''}part: ${levelName(other.worst).toLowerCase()})` : ''}`, () => s.go(other, `${ride.name.replace(/, (shortest|direct|lower-stress) way$/, '')}, ${way} way`, game.goal)) : null, shell.button('Done', () => s.leave())])
}
