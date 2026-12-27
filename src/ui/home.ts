import type { Ride } from '../app/save.ts'
import { h, metres } from './dom.ts'
import { day } from './library.ts'
import type { Screens } from './shell.ts'

/** The newest ride that can be ridden again, with its route. */
function lastRide({ game }: Screens) {
  const tries: Ride[] = game.store.data.rides.filter((r) => r.route || r.done).slice(-3).reverse()
  for (const ride of tries) { const route = game.again(ride); if (route) return { ride, route } }
  return null
}
export function home(s: Screens) {
  const { game, shell, wiggle } = s, d = game.store.data, u = game.settings.units, last = lastRide(s)
  const choose = (label: string, detail: string, f: () => void, main = false) => h(main ? 'button.main' : 'button', { onclick: () => { game.sound.start(); f() } }, label, h('span', {}, detail))
  const again = last && last.ride.name === 'The Wiggle' && last.route.mode === wiggle.mode && Math.abs(last.route.length - wiggle.length) < 30 // then one button says it all
  const count = (n: number, what: string) => (n ? `${n} ${what}${n > 1 ? 's' : ''}` : ''), kept = [count(d.routes.length, 'saved route'), count(d.rides.length, 'past ride')].filter(Boolean).join(', ')
  shell.put('home', h('div.title.card', {}, h('h1', {}, 'Wiggle'), h('p', {}, 'Ride the real streets of San Francisco. Find your own calmer way across town.'),
    h('div.choices', {},
      last && !again ? choose(`Ride again: ${last.ride.name}`, `${metres(last.route.length, u)}, last ridden ${day(last.ride.made)}`, () => s.go(last.route, last.ride.name, game.goalOf(last.ride)), true) : null,
      choose(again ? 'Ride the Wiggle again' : 'Ride the Wiggle', `Market Street to the Panhandle, ${metres(wiggle.length, u)}`, () => s.go(wiggle, 'The Wiggle'), !last || !!again),
      kept ? choose('Your routes and rides', kept, () => s.library()) : null,
      choose('Plan a route', 'Search or click, and compare two ways by stress', () => s.map()), choose('Wander', 'Start by Duboce Park, go anywhere, find places', () => s.wander())),
    h('div.row', {}, shell.button('Settings', () => s.settings()), shell.button('Controls', () => s.controls())),
    game.store.problem || game.store.notice ? h('p.small', { role: 'alert' }, [game.store.problem, game.store.notice].filter(Boolean).join(' ')) : null,
    h('p.small', {}, 'Streets, hills and bikeways come from public records; some are old or incomplete. Street trees stand where the city records them, at sizes estimated from their trunks. Traffic, people, light timings, house fronts, street furniture and the mural\'s picture are invented, kinds of park tree and heights of fences are assumed, and drivers here are more careful than real ones.')))
  shell.focus()
}
