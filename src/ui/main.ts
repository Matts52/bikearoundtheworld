import './style.css'
import { Game } from '../app/game.ts'
import { Store } from '../app/save.ts'
import type { Route } from '../route/router.ts'
import { cityOf, HOME } from '../world/cities.ts'
import { controls } from './controls.ts'
import { h } from './dom.ts'
import { credit } from './facts.ts'
import { home } from './home.ts'
import { HudView } from './hud.ts'
import { library } from './library.ts'
import { arrived, pause, street } from './ride.ts'
import { Scout } from './scout.ts'
import { settings } from './settings.ts'
import { SkyMap } from './skymap.ts'
import { type Screens, Shell } from './shell.ts'

const ui = document.getElementById('ui')!, canvas = document.getElementById('view') as HTMLCanvasElement, ask = new URLSearchParams(location.search)
const bar = h('i'), what = h('p', {}, 'Starting'), loading = h('div.loading', {}, h('h1', {}, 'Wiggle'), h('div.bar', {}, bar), what)
ui.append(loading)
const tell = async (part: number, text: string) => { bar.style.width = `${part * 100}%`; what.textContent = text; await new Promise((ok) => setTimeout(ok, 16)) }

let box: Storage | null = null
try { box = localStorage } catch { /* Private windows may refuse. The game still runs; it says it cannot save. */ }
const store = new Store(box)

/** The city in the address, or the one played last. */
const CITY = cityOf(ask.get('city') ?? store.data.city)
/** Opens the game again in another city. */
const move = (id: string) => { store.data.city = id; store.write(); const to = new URL(location.href); to.search = ''; to.searchParams.set('city', id); location.assign(to) }

async function start() {
  const game = await Game.load(import.meta.env.BASE_URL, CITY.id, store, tell, Number(ask.get('seed') ?? 1))
  await game.show(canvas, ask.has('webgl'), import.meta.env.BASE_URL, tell)
  document.title = `Wiggle: ride ${CITY.name}`
  if (store.data.city !== CITY.id) { store.data.city = CITY.id; store.write() }
  const stops = CITY.ride.stops.map((p) => game.local(p)), suggested = game.plan(stops, 'calm')!
  // Behind the title: ridden round and round.
  const scene = CITY.scene ? game.plan(CITY.scene.map((p) => game.local(p)), 'calm') ?? suggested : suggested
  await tell(0.95, 'Painting the road')
  const hud = new HudView(game), scout = new Scout(game), shell = new Shell(game), bottom = credit(game)
  game.view.onLost = () => { if (game.state === 'riding') game.setState('paused'); shell.panel('lost', 'The picture stopped', [h('p', {}, 'The graphics device was lost. Your ride is kept. Reload to go on.')], [shell.button('Reload', () => location.reload(), 'main')]) }
  const sky = new SkyMap(game, ui), fit = () => { game.view.resize(innerWidth, innerHeight); game.flight.resize(innerWidth, innerHeight) }
  const refresh = () => { document.documentElement.classList.toggle('big', game.settings.bigText); document.documentElement.classList.toggle('calm', game.settings.calm); fit() }
  addEventListener('resize', fit); refresh()

  let shownFor: Route | null = null // the ridden route the map was last opened on, so changes being made are not lost. It leaves the map when the ride ends
  const waited = () => { if (shell.name === 'wait' && !game.busy) s.main() /* a later start may still be on its way */ }
  const s: Screens = {
    game, shell, suggested, refresh, move,
    go: (where, name, goal = null, look) => { shell.wait(); shownFor = null; hud.hint(!store.data.rodeBefore || (store.data.rides.at(-1)?.metres ?? 0) < 300); void game.begin(where, name, false, look, goal).then(waited) },
    wander: () => s.go(game.local(CITY.wander.at), 'Wander', null, (CITY.wander.look * Math.PI) / 180),
    resume: () => { shell.clear(); game.setState('riding') },
    leave: () => { game.finish(false); game.ride = null; shell.wait(); if (shownFor) { shownFor = null; scout.reset() } void game.begin(scene, '', true).then(waited) },
    map: (on, back, goal = null) => {
      const riding = game.state === 'riding'
      if (riding) game.setState('paused')
      shell.put('map', scout.el)
      const live = game.state === 'paused' && game.ride !== null
      scout.onChange = live ? (r, name, to) => {
        const was = game.ride!.route, ok = game.change(r, to)
        if (ok && JSON.stringify(was) !== JSON.stringify(game.ride!.route)) game.ride!.name = name // another route, so not the city's own ride any more
        if (ok) s.resume()
        return ok
      } : null
      scout.onClose = back ?? (riding ? s.resume : s.main)
      if (on && 'runs' in on) scout.show(on, goal)
      else if (live && !on && game.planned && shownFor !== game.planned) { shownFor = game.planned; scout.show(game.planned, game.goal) } else scout.open(on, goal)
    },
    main: () => { if (game.state === 'title') home(s); else if (game.state === 'paused') pause(s); else if (game.state === 'arrived') arrived(s); else shell.clear() },
    settings: () => settings(s), controls: () => controls(s), library: () => library(s),
  }
  scout.home = stops[0]
  scout.onRide = (r, name, goal) => s.go(r, name, goal)
  scout.onDrop = (p) => s.go(p, 'Wander')
  game.onChange = () => { if (shell.name === '' || shell.name === 'wait' || game.state === 'arrived') s.main() }
  game.onMenu = (w) => {
    if (game.state === 'map') { sky.close(); return }
    if (w === 'map' && game.state === 'riding' && game.canFly) { sky.open(); return }
    if (shell.name === 'wait') return
    if (w === 'info') { if (game.state === 'riding' && game.on) { game.setState('paused'); street(s) } else if (shell.name === 'street') s.resume() }
    else if (shell.name === 'lost') return
    else if (shell.name === 'map') { if (w === 'map' || !scout.back()) scout.onClose() }
    else if (w === 'map') s.map()
    else if (shell.name === 'pause') s.resume(); else s.main()
  }
  addEventListener('pagehide', () => { if (game.state !== 'title') game.finish(false) })
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'riding') { game.setState('paused') } })

  ui.append(hud.el, shell.layer, bottom); hud.above(bottom)
  const loop = (now: number) => {
    requestAnimationFrame(loop)
    if (shell.name !== 'map') { const t = performance.now(); game.frame(now); game.frames.push(performance.now() - t); if (game.frames.length > 4000) game.frames.shift() } else { game.controls.poll(); scout.draw() }
    hud.el.hidden = !(game.state === 'riding' || game.state === 'paused') || shell.name === 'map'; bottom.hidden = shell.name === 'map'
    if (game.state === 'riding') hud.update(now)
  }
  // For tests and screenshots: ?ride=wiggle, ?ride=embarcadero, ?ride=shortest or ?ride=lon,lat (&look=degrees, 90 is north) starts at once; &auto lets the pilot ride it.
  const ride = ask.get('ride')
  Object.assign(window, { game, scout, sky })
  if (ride) {
    const other = CITY.more?.[ride], at = ride.split(',').map(Number), where = at.length === 2 && at.every(Number.isFinite) ? game.local([at[0], at[1]]) : ride === 'shortest' ? game.plan([stops[0], stops[stops.length - 1]], 'shortest')! : other ? game.suggest(other)! : suggested
    await game.begin('pts' in where || game.router.snap(where) ? where : suggested, (other ?? CITY.ride).name, false, ask.has('look') ? (Number(ask.get('look')) * Math.PI) / 180 : undefined)
    if (ask.has('auto') && 'pts' in where) game.ridePilot()
  } else { // from high over the city down to the first street: what is fetched meanwhile is not waited for
    await game.overlook(); const there = game.arrive(scene, '', true); requestAnimationFrame(loop); loading.remove(); await there
  }
  if (ride) { requestAnimationFrame(loop); loading.remove() }
  document.documentElement.dataset.ready = 'yes'
}
start().catch((error: Error) => {
  console.error(error)
  loading.replaceChildren(h('h1', {}, 'Wiggle'), h('p', { role: 'alert' }, error.message === 'missing-pack' ? 'The city has not been built yet. In the project folder run: npm run data:get, then npm run data:build, and reload.' : error instanceof TypeError && /fetch|network|load failed/i.test(error.message) ? 'The city could not be downloaded. Check your connection and reload.' : `The game could not start: ${error.message}. Try adding ?webgl to the address, or another browser.`),
    // Never stuck in a city that will not open.
    ...(CITY.id === HOME ? [] : [h('button.main', { onclick: () => move(HOME) }, `Open ${cityOf(HOME).name}`)]))
})
