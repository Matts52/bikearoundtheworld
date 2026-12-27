// Saved routes and past rides, to ride again or look at on the map.
import type { Game } from '../app/game.ts'
import { madeIn, type Ride, type SavedRoute } from '../app/save.ts'
import { h, metres, minutes } from './dom.ts'
import { WAYS } from './facts.ts'
import type { Screens } from './shell.ts'

export const day = (made: string) => { const d = new Date(made); return Number.isNaN(d.getTime()) ? 'some time ago' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }) }
const FIRST = 8

/** The saved routes, each with a way to open it and to delete it. Deleting can be undone. */
export function routeList(game: Game, open: { label: string; f: (r: SavedRoute) => void }[], changed: (said: Node) => void) {
  return game.store.data.routes.filter((r) => madeIn(r, game.id)).reverse().map((r) => h('div.item', {}, h('button', { onclick: () => open[0].f(r) }, game.names.full(r.name), h('span', {}, `${WAYS[r.mode].name}, saved ${day(r.made)}`)),
    ...open.slice(1).map((o) => h('button', { 'aria-label': `${o.label}: ${game.names.full(r.name)}`, onclick: () => o.f(r) }, o.label)),
    h('button', { 'aria-label': `Delete ${game.names.full(r.name)}`, onclick: () => {
      game.store.forget(r.id)
      // Under a new number, or another tab would delete it once more.
      changed(h('p.said', { role: 'status' }, `Deleted ${game.names.full(r.name)}. `, h('button', { onclick: () => { game.store.data.routes.push({ ...r, id: `${Date.now()}` }); game.store.write(); changed(h('p.said', { role: 'status' }, `${game.names.full(r.name)} is back.`)) } }, 'Undo')))
    } }, 'Delete')))
}
export function library(s: Screens, said: Node | null = null, all = false) {
  const { game, shell } = s, routes = game.store.data.routes.filter((r) => madeIn(r, game.id)), u = game.units, back = () => library(s, null, all)
  const lost = h('p.said', { role: 'status' }, 'The streets on this map no longer allow that ride. Try planning it again.')
  const ride = (was: Ride | SavedRoute) => { const r = game.again(was); if (r) s.go(r, was.name, game.goalOf(was)); else library(s, lost, all) }
  const look = (was: Ride | SavedRoute) => { const r = game.again(was); if (r) s.map(r, back, game.goalOf(was)); else library(s, lost, all) }
  const rides = game.store.data.rides.filter((r) => madeIn(r, game.id)).reverse(), shown = all ? rides : rides.slice(0, FIRST)
  const calm = (r: Ride) => Math.round(((r.byLevel[0] + r.byLevel[1]) / Math.max(1, r.metres)) * 100)
  shell.panel('library', 'Your routes and rides', [said, h('p.small', {}, 'Press one to ride it again.'),
    h('h3', {}, 'Saved routes'), routes.length ? h('div.list', { 'data-first': true }, ...routeList(game, [{ label: 'Ride', f: ride }, { label: 'Map', f: look }], (n) => { library(s, n, all); shell.layer.querySelector<HTMLElement>('.said button')?.focus() })) : h('p.small', {}, 'None yet. Plan a route, then choose Save.'),
    h('h3', {}, 'Past rides'), rides.length ? h('div.list', { 'data-first': !routes.length }, ...shown.map((r) => h('div.item', {}, h('button', { onclick: () => ride(r) }, game.names.full(r.name), h('span', {}, `${day(r.made)}, ${metres(r.metres, u)}, ${minutes(r.seconds)}, ${calm(r)}% calm or easy${(r.unknown ?? 0) + (r.open ?? 0) > 30 ? ' by what is known' : ''}${(r.open ?? 0) > 30 ? `, ${Math.round((r.open! / Math.max(1, r.metres)) * 100)}% not known` : ''}${r.done ? '' : ', not finished'}`)), h('button', { 'aria-label': `Map: ${game.names.full(r.name)}, ${day(r.made)}`, onclick: () => look(r) }, 'Map')))) : h('p.small', {}, 'None yet.'),
    rides.length > shown.length ? shell.button(`Show all ${rides.length} rides`, () => library(s, null, true)) : null],
  [shell.button('Done', () => s.main(), 'main')])
}
