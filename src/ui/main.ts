import './style.css'
import { Game } from '../app/game.ts'
import { Store } from '../app/save.ts'
import { cityOf, HOME } from '../world/cities.ts'
import { controls } from './controls.ts'
import { h } from './dom.ts'
import { credit } from './facts.ts'
import { home, pause } from './home.ts'
import { HudView } from './hud.ts'
import { drawMap } from './map.ts'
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
  // Behind the title: from here, wherever the seed leads.
  const scene = game.local((CITY.scene ?? CITY.ride.stops)[0]), start = game.local(CITY.wander.at), look = (CITY.wander.look * Math.PI) / 180
  await tell(0.95, 'Painting the road')
  const hud = new HudView(game), shell = new Shell(game), bottom = credit(game)
  game.view.onLost = () => { if (game.state === 'riding') game.setState('paused'); shell.panel('lost', 'The picture stopped', [h('p', {}, 'The graphics device was lost. Your ride is kept. Reload to go on.')], [shell.button('Reload', () => location.reload(), 'main')]) }
  const sky = new SkyMap(game, ui), fit = () => { game.view.resize(innerWidth, innerHeight); game.sky.flight.resize(innerWidth, innerHeight) }
  const refresh = () => { document.documentElement.classList.toggle('big', game.settings.bigText); document.documentElement.classList.toggle('calm', game.settings.calm); fit() }
  addEventListener('resize', fit); refresh()

  const waited = () => { if (shell.name === 'wait' && !game.busy) s.main() /* a later start may still be on its way */ }
  const chart = h('canvas'), cam = { x: 0, y: 0, k: 0.8, turn: 0 }
  // A plain map until the one to fly over is here: drag, scroll, and click a street to start on it.
  let held: [number, number, boolean] | null = null
  const spot = (e: MouseEvent) => [cam.x + (e.clientX - innerWidth / 2) / cam.k, cam.y - (e.clientY - innerHeight / 2) / cam.k] as [number, number]
  chart.onpointerdown = (e) => { held = [e.clientX, e.clientY, false] }
  chart.onpointermove = (e) => { if (!held) return; const dx = e.clientX - held[0], dy = e.clientY - held[1]; if (held[2] || Math.hypot(dx, dy) > 4) { cam.x -= dx / cam.k; cam.y += dy / cam.k; held = [e.clientX, e.clientY, true] } }
  chart.onpointerup = (e) => { if (held && !held[2]) s.go(spot(e), 'Free ride'); held = null }
  chart.onwheel = (e) => { e.preventDefault(); cam.k = Math.min(4, Math.max(0.05, cam.k * Math.exp(-e.deltaY * 0.002))) }
  const s: Screens = {
    game, shell, refresh, move,
    go: (where, name, look) => { shell.wait(); hud.hint(!store.data.rodeBefore || store.data.metres < 300); void game.begin(where, name, false, look).then(waited) },
    wander: () => s.go(start, 'Free ride', look),
    resume: () => { shell.clear(); game.setState('riding') },
    leave: () => { game.keepRide(); game.ride = null; shell.wait(); void game.begin(scene, '', true).then(waited) },
    map: () => { if (game.state === 'riding') game.setState('paused'); [cam.x, cam.y] = game.bike.p; shell.put('map', h('div.map', {}, chart)) },
    main: () => { if (game.state === 'title') home(s); else if (game.state === 'paused') pause(s); else shell.clear() },
    settings: () => settings(s), controls: () => controls(s),
  }
  game.onChange = () => { if (shell.name === '' || shell.name === 'wait') s.main() }
  game.onMenu = (w) => {
    if (game.state === 'map') { sky.close(); return }
    if (w === 'map' && game.state === 'riding' && sky.open()) return
    if (shell.name === 'wait' || shell.name === 'lost') return
    if (shell.name === 'map') { if (game.ride) s.resume(); else s.main() }
    else if (w === 'map') s.map()
    else if (shell.name === 'pause') s.resume(); else s.main()
  }
  addEventListener('pagehide', () => { game.keepRide() })
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'riding') { game.setState('paused') } })

  ui.append(hud.el, shell.layer, bottom); hud.above(bottom)
  const loop = (now: number) => {
    requestAnimationFrame(loop)
    if (shell.name !== 'map') { const t = performance.now(); game.frame(now); game.frames.push(performance.now() - t); if (game.frames.length > 4000) game.frames.shift() } else { game.controls.poll(); chart.width = innerWidth * devicePixelRatio; chart.height = innerHeight * devicePixelRatio; drawMap(chart.getContext('2d')!, game, innerWidth, innerHeight, cam, { names: true }) }
    hud.el.hidden = !(game.state === 'riding' || game.state === 'paused') || shell.name === 'map'; bottom.hidden = shell.name === 'map' || game.state === 'photo' || game.state === 'map'
    if (game.state === 'riding') hud.update(now)
  }
  // For tests and screenshots: ?ride=wiggle is where the city's own ride starts, ?ride=embarcadero another one, ?ride=lon,lat (&look=degrees, 90 is north) any place. &auto lets the bike ride by itself: along that ride, or wherever the seed leads.
  const ride = ask.get('ride')
  Object.assign(window, { game, sky })
  if (ride) {
    const at = ride.split(',').map(Number), place = at.length === 2 && at.every(Number.isFinite) ? game.local([at[0], at[1]]) : null, stops = (CITY.more?.[ride] ?? CITY.ride).stops.map((p) => game.local(p))
    await game.begin(place && game.snap(place) ? place : stops[0], 'Free ride', false, ask.has('look') ? (Number(ask.get('look')) * Math.PI) / 180 : undefined)
    if (ask.has('auto') && !(!place && game.ridePilot(stops))) game.ridePilot()
  } else { // from high over the city down to the street behind the title; without the city from above, straight there
    await game.sky.fetch(); const there = game.sky.arrive(scene, '', true); requestAnimationFrame(loop); loading.remove(); await there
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
