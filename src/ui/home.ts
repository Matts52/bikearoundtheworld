import type { Game } from '../app/game.ts'
import { madeIn, type Ride } from '../app/save.ts'
import { mapDate, unchecked } from './facts.ts'
import { gaps, isOpen } from '../route/stress.ts'
import { HOME, listed } from '../world/cities.ts'
import type { City } from '../world/city.ts'
import type { Dir } from '../world/graph.ts'
import { h, metres } from './dom.ts'
import { day } from './library.ts'
import type { Screens } from './shell.ts'

/** The newest ride that can be ridden again, with its route. */
function lastRide({ game }: Screens) {
  const tries: Ride[] = game.store.data.rides.filter((r) => madeIn(r, game.id) && (r.route || r.done)).slice(-3).reverse()
  for (const ride of tries) { const route = game.again(ride); if (route) return { ride, route } }
  return null
}
/** Where the streets, hills, bikeways and trees come from, in a few words. A city with records of its own keeps one sentence for them and the map: both are public records. */
export function origins(city: City) {
  const { facts } = city.settings, { ground, bikeways, trees } = facts, own = Object.values(facts).some((f) => f.kind === 'city record'), surveyed = ground.kind === 'survey'
  const streets = own ? 'public records' : `${bikeways.name}, as it was on ${city.info.sources.streets.taken}`
  const hills = own && surveyed ? '' : surveyed ? ` Hills come from a survey by ${ground.name}.` : ` Hills are estimated from ${ground.name}, not measured.`
  return `${hills ? 'Streets' : 'Streets, hills'} and bikeways come from ${streets}; some are old or incomplete.${hills} ${city.data.treeHeights ? 'Trees stand where a height survey found them; their kinds are not known.' : trees.kind === 'city record' ? 'Street trees stand where the city records them, at sizes estimated from their trunks.' : `Trees stand where ${trees.name} shows them, at assumed sizes.`}`
}
/** How much of the city has no level, in a city read from a map with gaps. */
function unscored({ city, router }: Game): string {
  if (!gaps(city.graph)) return ''
  let open = 0, all = 0
  for (const e of city.graph.edges) if (e.src.kind === 'street' && e.src.bikeOk && !e.inner) { all += e.line.length; if (([1, -1] as Dir[]).some((d) => city.graph.bikeMay(e, d) && isOpen(router.stressOf(e, d)))) open += e.line.length }
  return open > 0 ? ` About ${Math.max(5, 5 * Math.round((open / all) * 20))}% of the streets cannot be scored, because no speed limit is on the map.` : ''
}
export function home(s: Screens) {
  const { game, shell, suggested } = s, city = game.city.settings, mine = <T extends { city?: string }>(all: T[]) => all.filter((x) => madeIn(x, city.id)).length, u = game.units, last = lastRide(s)
  const choose = (label: string, detail: string, f: () => void, main = false) => h(main ? 'button.main' : 'button', { onclick: () => { game.sound.start(); f() } }, label, h('span', {}, detail))
  const again = last && last.ride.name === city.ride.name && last.route.mode === suggested.mode && Math.abs(last.route.length - suggested.length) < 30 // then one button says it all
  const count = (n: number, what: string) => (n ? `${n} ${what}${n > 1 ? 's' : ''}` : ''), kept = [count(mine(game.store.data.routes), 'saved route'), count(mine(game.store.data.rides), 'past ride')].filter(Boolean).join(', ')
  shell.put('home', h('div.title.card', {}, h('h1', {}, 'Wiggle'), h('p', {}, city.tagline),
    h('div.cities', { role: 'group', 'aria-label': 'City' }, ...listed(city.id).map((c) => h('button', { 'aria-pressed': c.id === city.id, onclick: () => { if (c.id !== city.id) s.move(c.id) } }, c.name))),
    h('div.choices', {},
      last && !again ? choose(`Ride again: ${game.names.full(last.ride.name)}`, `${metres(last.route.length, u)}, last ridden ${day(last.ride.made)}`, () => s.go(last.route, last.ride.name, game.goalOf(last.ride)), true) : null,
      choose(`${city.ride.button}${again ? ' again' : ''}`, city.ride.detail(metres(suggested.length, u)), () => s.go(suggested, city.ride.name), !last || !!again),
      ...Object.values(city.more ?? {}).flatMap((r) => { const way = game.suggest(r); return way ? [choose(r.button, r.detail(metres(way.length, u)), () => s.go(way, r.name))] : [] }),
      kept ? choose('Your routes and rides', kept, () => s.library()) : null,
      choose('Plan a route', 'Search or click, and compare three ways by stress', () => s.map()), choose('Wander', city.wander.detail, () => s.wander())),
    h('div.row', {}, shell.button('Settings', () => s.settings()), shell.button('Controls', () => s.controls())),
    game.store.problem || game.store.notice ? h('p.small', { role: 'alert' }, [game.store.problem, game.store.notice].filter(Boolean).join(' ')) : null,
    unchecked(game.city, `The map is from ${mapDate(game.city)}.`),
    h('p.small', {}, `${origins(game.city)}${unscored(game)} Traffic, people, light timings, house fronts${game.city.settings.id === HOME ? ", street furniture and the mural's picture" : ' and street furniture'} are invented, ${game.city.info.sources.parkTrees ? 'kinds of park tree and heights of fences' : 'heights of fences'} are assumed, and drivers here are more careful than real ones.`)))
  shell.focus()
}
