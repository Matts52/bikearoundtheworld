import { HOME, listed } from '../world/cities.ts'
import type { City } from '../world/city.ts'
import { h, metres } from './dom.ts'
import { uncheckedInShort } from './facts.ts'
import { life } from './settings.ts'
import type { Screens } from './shell.ts'

/** Where the streets, hills, bikeways and trees come from, in a few words. A city with records of its own keeps one sentence for them and the map: both are public records. */
export function origins(city: City) {
  const { facts } = city.settings, { ground, bikeways, trees } = facts, own = Object.values(facts).some((f) => f.kind === 'city record'), surveyed = ground.kind === 'survey'
  const streets = own ? 'public records' : `${bikeways.name}, as it was on ${city.info.sources.streets.taken}`
  const hills = own && surveyed ? '' : surveyed ? ` Hills come from a survey by ${ground.name}.` : ` Hills are estimated from ${ground.name}, not measured.`
  return `${hills ? 'Streets' : 'Streets, hills'} and bikeways come from ${streets}; some are old or incomplete.${hills} ${city.data.treeHeights ? 'Trees stand where a height survey found them; their kinds are not known.' : trees.kind === 'city record' ? 'Street trees stand where the city records them, at sizes estimated from their trunks.' : `Trees stand where ${trees.name} shows them, at assumed sizes.`}`
}
/** What the player has done here so far. */
const sofar = ({ game }: Screens) => { const x = game.explored(), u = game.units; return `${x.places} of ${x.ofPlaces} places found, ${metres(x.done * 1000, u)} of streets ridden, ${metres(game.store.data.metres, u)} in all.` }

export function home(s: Screens) {
  const { game, shell } = s, city = game.city.settings, [first, rest] = uncheckedInShort(game.city), start = (f: () => void) => () => { game.sound.start(); f() }
  shell.put('home', h('div.title.card', {}, h('h1', {}, 'Wiggle'), h('p', {}, city.tagline), first,
    h('div.cities', { role: 'group', 'aria-label': 'City' }, ...listed(city.id).map((c) => h('button', { 'aria-pressed': c.id === city.id, onclick: () => { if (c.id !== city.id) s.move(c.id) } }, c.name))),
    h('div.choices', {}, h('button.main', { onclick: start(() => s.wander()) }, 'Ride', h('span', {}, city.wander.detail)), h('button', { onclick: start(() => s.map()) }, 'Map', h('span', {}, 'Pick a street to start on'))),
    h('div.row', {}, shell.button('Settings', () => s.settings()), shell.button('Controls', () => s.controls())),
    game.store.problem || game.store.notice ? h('p.small', { role: 'alert' }, [game.store.problem, game.store.notice].filter(Boolean).join(' ')) : null,
    rest, game.store.data.rodeBefore ? h('p.small', {}, sofar(s)) : null,
    h('p.small', {}, `${origins(game.city)} Traffic, people, light timings, house fronts${game.city.settings.id === HOME ? ", street furniture and the mural's picture" : ' and street furniture'} are invented.`)))
  shell.focus()
}
export function pause(s: Screens) {
  const { game, shell } = s, r = game.ride, go = shell.button('Keep riding', () => s.resume(), 'main')
  go.classList.add('wide')
  shell.panel('pause', 'Paused', [go, ...life(s), h('div.row', {}, shell.button('Map', () => s.map()), shell.button('Settings', () => s.settings()), shell.button('Controls', () => s.controls())),
    h('p.small', {}, `${r ? `${metres(r.metres, game.units)} this ride. ` : ''}${sofar(s)}`), game.store.problem ? h('p.small', { role: 'alert' }, game.store.problem) : null],
  [shell.button('End ride', () => s.leave(), 'end')])
}
