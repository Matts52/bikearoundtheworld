// A city, once it is chosen: loading it, the ride's screen, the pause screen and the map to fly over. Fetched only when a city is wanted, for it brings three.js with it.
import { Game, type State } from '../app/game.ts'
import { Rate } from '../app/rest.ts'
import type { Store } from '../app/save.ts'
import type { Vec } from '../geo/coords.ts'
import type { CitySettings } from '../world/cities.ts'
import { h } from './dom.ts'
import { credit } from './facts.ts'
import { HudView } from './hud.ts'
import { drawRider, drawStreets } from './mini.ts'
import type { Shell } from './shell.ts'
import type { Side } from './side.ts'
import { SkyMap } from './skymap.ts'

export interface Wants {
  city: CitySettings; store: Store; base: string; ask: URLSearchParams; ui: HTMLElement; canvas: HTMLCanvasElement; shell: Shell; side: Side
  tell: (part: number, what: string) => Promise<void>
  /** Back to the world map. */
  leave: () => void
}
export async function play({ city, store, base, ask, ui, canvas, shell, side, tell, leave }: Wants): Promise<Game> {
  const game = await Game.load(base, city.id, store, tell, Number(ask.get('seed') ?? 1))
  // For tests and pictures: ?ride=lon,lat (&look=degrees, 90 is north) starts at a place, ?ride=wiggle where the city's own ride begins. &auto lets the bike ride by itself.
  const ride = ask.get('ride') ?? '', at = ride.split(',').map(Number), place = at.length === 2 && at.every(Number.isFinite) ? game.local([at[0], at[1]]) : null
  const own = (city.more?.[ride] ?? city.ride).stops.map((p) => game.local(p)), home = game.local(city.wander.at), look = ask.get('look') ?? (ride ? null : city.wander.look)
  const start = place && game.snap(place) ? place : ride ? own[0] : home, way = look === null ? undefined : (Number(look) * Math.PI) / 180
  game.expect(start) // on their way while the graphics card gets ready
  await game.show(canvas, ask.has('webgl'), base, tell)
  document.title = `Wiggle: ${city.name}`
  if (store.data.city !== city.id) { store.data.city = city.id; store.write() }
  void game.sky.fetch() // early, so that it is there for the arrival
  await tell(0.95, 'Painting the road')

  const paused = () => { if (game.state === 'riding') game.setState('paused') }, on = () => game.setState('riding'), to = (s: 'map' | 'riding') => game.setState(s as State)
  const hud = new HudView(game, paused), by = credit(game), first = h('button.main', { 'data-first': true, onclick: on }, 'Ride on'), where = h('p')
  const screen = h('div.paused', { role: 'dialog', 'aria-label': 'Paused', 'data-zone': 'pause', hidden: true }, h('h2', {}, city.name), where, first,
    h('button', { onclick: () => aloft() }, 'Map'), h('button', { onclick: () => { game.keepRide(); leave() } }, 'Another city'))
  side.desk.game = game
  const fit = () => { game.view.resize(innerWidth, innerHeight); game.sky.flight.resize(innerWidth, innerHeight) }; addEventListener('resize', fit); fit()
  game.view.onLost = () => { paused(); ui.append(h('div.lost', { role: 'alertdialog', 'aria-label': 'The picture stopped' }, h('h2', {}, 'The picture stopped'), h('p', {}, 'The graphics device was lost. Your ride is kept.'), h('button.main', { onclick: () => location.reload() }, 'Reload'))) }

  // ---------- The map one flies over (skymap.ts). Until the city from above has come, or where there is none, a plain map stands in, in the same state 'map'.
  const sky = new SkyMap(game, ui), plain = plainMap(game, ui, (p) => { void game.begin(p, 'Free ride') }), aloft = () => {
    if (sky.open()) return
    // Pressed before the city from above has come: the plain map now, and the city as soon as it is there.
    to('map'); if (!game.sky.ready) void game.sky.fetch().then((there) => { if (there && charted) { game.setState('paused'); if (!sky.open()) to('map') } })
  }
  Object.assign(window, { sky })
  let charted = false
  const chart = (up: boolean) => { if (up === charted) return; charted = up; if (up) plain.open(); else plain.close() }

  let was: State = 'loading'
  game.onChange = () => {
    const s = game.state as string, stopped = s === 'paused'
    chart(s === 'map' && !game.sky.flight.up); screen.hidden = !stopped; side.tab.hidden = !stopped; if (!stopped) side.toggle(false, false)
    hud.el.hidden = s !== 'riding'; by.hidden = s === 'photo' || game.sky.flight.up; document.documentElement.dataset.state = s
    if (stopped && was !== game.state) { where.textContent = [...new Set([game.names.line(game.hud.street), game.names.line(game.hud.area)])].filter(Boolean).join(', '); first.focus({ preventScroll: true }) }
    if (s === 'riding') { (document.activeElement as HTMLElement | null)?.blur(); canvas.focus({ preventScroll: true }) }
    was = game.state
  }
  game.onMenu = (w) => {
    const s = game.state as string
    if (s === 'map' && game.sky.flight.up) sky.close()
    else if (w === 'map') { if (s === 'map') on(); else aloft() }
    else if (s === 'paused' && side.open) side.toggle(false)
    else if (s === 'paused' || s === 'map') on()
  }
  shell.use(game.controls, false); shell.onBack = () => game.onMenu('back')
  addEventListener('pagehide', () => game.keepRide())
  document.addEventListener('visibilitychange', () => { if (document.hidden) paused(); else game.wake() })

  const fresh = !store.data.rodeBefore
  if (ride || ask.has('auto')) await game.begin(start, 'Free ride', false, way); else await game.sky.arrive(start, 'Free ride', way)
  if (ask.has('auto') && !(ride && !place && game.ridePilot(own))) game.ridePilot()
  if (fresh && !ask.has('auto')) hud.teach()

  ui.prepend(hud.el, by, screen); game.onChange()
  const rate = new Rate()
  const loop = (now: number) => {
    requestAnimationFrame(loop)
    if (!rate.due(now, game.settings.rate)) return
    game.every = rate.every
    const t = performance.now(); game.frame(now); game.frames.push(performance.now() - t); if (game.frames.length > 4000) game.frames.shift()
    if (game.state === 'riding') hud.update(now)
    else if (charted) plain.draw()
  }
  requestAnimationFrame(loop)
  return game
}

/** The city as lines from above: drag, scroll, and click a street to ride there. */
function plainMap(game: Game, ui: HTMLElement, ride: (p: Vec) => void) {
  const canvas = h('canvas', { 'aria-label': 'Map of the city' }), el = h('div.plain', { hidden: true }, canvas, h('p', {}, 'Click a street to ride there'), h('button.main', { onclick: () => game.setState('riding') }, 'Ride on')), cam = { x: 0, y: 0, k: 0.25, turn: 0 }
  /** What the last drawing was made from. The streets do not change, so the same again need not be drawn. */
  let drawn = ''
  let held: [number, number, boolean] | null = null
  canvas.onpointerdown = (e) => { held = [e.clientX, e.clientY, false]; canvas.setPointerCapture(e.pointerId) }
  canvas.onpointermove = (e) => { if (!held) return; const dx = e.clientX - held[0], dy = e.clientY - held[1]; if (held[2] || Math.hypot(dx, dy) > 5) { cam.x -= dx / cam.k; cam.y += dy / cam.k; held = [e.clientX, e.clientY, true] } }
  canvas.onpointerup = (e) => { if (held && !held[2]) ride([cam.x + (e.clientX - innerWidth / 2) / cam.k, cam.y - (e.clientY - innerHeight / 2) / cam.k]); held = null }
  canvas.onwheel = (e) => { e.preventDefault(); cam.k = Math.min(3, Math.max(0.04, cam.k * Math.exp(-e.deltaY * 0.002))) }
  ui.append(el)
  return {
    open() { el.hidden = false; [cam.x, cam.y] = game.bike.p; el.querySelector('button')!.focus({ preventScroll: true }) }, close() { el.hidden = true },
    draw() {
      const { p, heading } = game.bike, now = [cam.x, cam.y, cam.k, p[0], p[1], heading, innerWidth, innerHeight, devicePixelRatio].join(); if (now === drawn) return
      drawn = now; const w = Math.round(innerWidth * devicePixelRatio), t = Math.round(innerHeight * devicePixelRatio); if (canvas.width !== w || canvas.height !== t) { canvas.width = w; canvas.height = t }
      const ctx = canvas.getContext('2d')!, b = game.bike; drawStreets(ctx, game, innerWidth, innerHeight, cam)
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); drawRider(ctx, innerWidth / 2 + (b.p[0] - cam.x) * cam.k, innerHeight / 2 - (b.p[1] - cam.y) * cam.k, Math.PI / 2 - b.heading, 1.3)
    },
  }
}
