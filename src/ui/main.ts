import './style.css'
import { Game } from '../app/game.ts'
import { ACTIONS, type Action, DEFAULTS, madeIn, type Settings, Store } from '../app/save.ts'
import type { Vec } from '../geo/coords.ts'
import { CITIES, cityOf, HOME } from '../world/cities.ts'
import type { Route } from '../route/router.ts'
import type { Level } from '../route/stress.ts'
import { h, metres, minutes, rise } from './dom.ts'
import { HudView, badge, levelName } from './hud.ts'
import { credit, factTable, levels, Scout } from './scout.ts'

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
  await game.show(canvas, ask.has('webgl'), tell)
  document.title = `Wiggle: ride ${CITY.name}`
  if (store.data.city !== CITY.id) { store.data.city = CITY.id; store.write() }
  const places = CITY.ride.stops.map((p) => game.local(p)), ride1 = game.plan(places, 'calm')!
  await tell(0.95, 'Painting the road')
  game.view.onLost = () => { if (game.state === 'riding') game.setState('paused'); layer.replaceChildren(h('div.shade'), h('div.panel.card', { role: 'alertdialog' }, h('h2', {}, 'The picture stopped'), h('p', {}, 'The graphics device was lost. Your ride is kept. Reload to go on.'), h('button.main', { onclick: () => location.reload() }, 'Reload'))) }

  const hud = new HudView(game), scout = new Scout(game), layer = h('div.layer', { style: 'inset:0' }), bottom = credit(game)
  let menu: 'none' | 'map' | 'panel' = 'none'
  const fit = () => game.view.resize(innerWidth, innerHeight, game.settings.sharpness)
  const looks = () => { document.documentElement.classList.toggle('big', game.settings.bigText); document.documentElement.classList.toggle('calm', game.settings.calm) }
  addEventListener('resize', fit); fit(); looks()

  let stopTaking = () => {} // forgets a key change that was started and not finished
  const clear = () => { stopTaking(); layer.replaceChildren(); menu = 'none' }
  const panel = (...children: (Node | string | null)[]) => { stopTaking(); menu = 'panel'; layer.replaceChildren(h('div.shade'), h('div.panel.card', { role: 'dialog', 'aria-modal': true }, ...children.filter((c) => c !== null))); (layer.querySelector('button.main, button') as HTMLElement | null)?.focus() }
  const button = (label: string, onclick: () => void, main = false) => h(main ? 'button.main' : 'button', { onclick: () => { game.sound.start(); onclick() } }, label)
  const go = async (where: Route | Vec, name: string, look?: number) => { clear(); bottom.hidden = false; hud.hint(!store.data.rodeBefore || (store.data.rides.at(-1)?.metres ?? 0) < 300); await game.begin(where, name, false, look) }
  const resume = () => { clear(); game.setState('riding') }
  let shownFor: Route | null = null // the route the map was last opened on, so changes being made are not lost
  const openMap = (stops?: Vec[]) => { if (game.state === 'riding') game.setState('paused'); menu = 'map'; layer.replaceChildren(scout.el)
    const live = game.state === 'paused' && game.ride !== null
    scout.onChange = live ? (r) => { const ok = game.change(r); if (ok) resume(); return ok } : null
    if (live && !stops && game.planned && shownFor !== game.planned) { shownFor = game.planned; scout.show(game.planned) } else scout.open(stops)
  }
  const title = async () => { game.finish(false); game.ride = null; clear(); await game.begin(ride1, '', true) }
  scout.onRide = (r, name) => void go(r, name)
  scout.onDrop = (p) => void go(p, 'Wander')
  scout.onClose = () => { if (game.state === 'title' || game.state === 'arrived') { clear(); screens() } else resume() }

  function titleScreen() {
    const last = store.data.rides.filter((r) => r.done && madeIn(r, CITY.id)).at(-1), choice = (label: string, detail: string, f: () => void, main = false) => h(main ? 'button.main' : 'button', { onclick: () => { game.sound.start(); f() } }, label, h('span', {}, detail))
    layer.replaceChildren(h('div.title.card', {}, h('h1', {}, 'Wiggle'), h('p', {}, CITY.tagline),
      h('div.cities', { role: 'group', 'aria-label': 'City' }, ...CITIES.map((c) => h('button', { 'aria-pressed': c.id === CITY.id, onclick: () => { if (c.id !== CITY.id) move(c.id) } }, c.name))),
      h('div.choices', {}, choice(CITY.ride.button, CITY.ride.detail(metres(ride1.length, game.units)), () => void go(ride1, CITY.ride.name), true), choice('Plan a route', 'See every street by stress, and compare two ways', () => openMap()), choice('Wander', CITY.wander.detail, () => void go(game.local(CITY.wander.at), 'Wander', (CITY.wander.look * Math.PI) / 180))),
      h('div.row', {}, button('Settings', () => settings()), button('Controls', () => controls())),
      last ? h('p.small', {}, `Last ride: ${last.name}, ${metres(last.metres, game.units)}.`) : null,
      store.problem || store.notice ? h('p.small', { role: 'alert' }, [store.problem, store.notice].filter(Boolean).join(' ')) : null,
      h('p.small', {}, 'Streets, hills and bikeways come from public records; some are old or incomplete. Traffic, light timings and house fronts are invented, and drivers here are more careful than real ones.')))
    menu = 'none'
    ;(layer.querySelector('button.main') as HTMLElement).focus({ preventScroll: true })
  }
  function pause() { panel(h('h2', {}, 'Paused'), h('div.row', {}, button('Keep riding', resume, true), button('Map', () => openMap()), button('Settings', () => settings()), button('Controls', () => controls()), button('End ride', () => void title())), rideFacts()) }
  function rideFacts() {
    const r = game.ride, u = game.units
    if (!r) return null
    const total = Math.max(1, r.metres), by = Object.fromEntries(r.byLevel.map((m, i) => [i + 1, m])) as Record<Level, number>
    return h('div', { style: 'display:grid;gap:.7rem' }, h('div.facts', {}, ...[[metres(r.metres, u), 'ridden'], [rise(r.climb, u), 'climbed'], [minutes(r.seconds), 'riding'], [`${Math.round(((by[1] + by[2]) / total) * 100)}%`, 'calm or easy, by what is known']].map(([v, l]) => h('span.small', {}, h('b', { style: 'color:var(--ink)' }, v), l))), levels({ byLevel: by, length: total }),
      (r.unknown ?? 0) > 30 ? h('div.small', {}, `On ${metres(r.unknown!, u)} of it some facts are missing, so stress may be higher than shown.`) : null)
  }
  function arrived() {
    const r = game.planned, ride = game.ride!, ends = r && [r.stops[0], r.stops[r.stops.length - 1]], other = r && ends ? (r.mode === 'calm' ? game.plan(ends, 'shortest') : game.plan(ends, 'calm')) : null, x = game.explored(), pins = store.data.pins.filter((p) => p.made >= ride.made)
    panel(h('h2', {}, `You made it: ${ride.name}`), rideFacts(),
      r?.worst ? h('div.row', { style: 'flex-wrap:nowrap' }, badge(r.worst), h('div', {}, h('b', {}, `Hardest part: ${r.worst.where}`), h('div.small', {}, `${levelName(r.worst)}. ${r.worst.reason}`))) : null,
      r && other && Math.abs(other.length - r.length) + Math.abs(other.climb - r.climb) > 15 ? h('table', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'This way'), h('th', {}, `${r.mode === 'calm' ? 'Shortest' : 'Lower stress'}${r.stops.length > 2 ? ', start to end' : ''}`)),
        ...([['Distance', (q: Route) => metres(q.length, game.units)], ['Climb', (q: Route) => rise(q.climb, game.units)], ['Steepest', (q: Route) => `${Math.round(q.steepest * 100)}%`], [game.settings.bike === 'electric' ? 'Time by e-bike' : 'Riding time', (q: Route) => minutes(q.seconds)], ['On busy streets', (q: Route) => metres(q.byLevel[3] + q.byLevel[4], game.units)]] as [string, (q: Route) => string][]).map(([k, f]) => h('tr', {}, h('th', {}, k), h('td', {}, f(r)), h('td', {}, f(other))))) : null,
      ride.notes.length ? h('div', {}, h('h3', {}, 'What the street taught'), h('ul', { style: 'margin:.3rem 0 0;padding-left:1.1rem' }, ...ride.notes.slice(0, 4).map((n) => h('li.small', {}, n)))) : null,
      h('p.small', {}, `${pins.length ? `You pinned ${pins.length} place${pins.length > 1 ? 's' : ''}. ` : ''}You have now ridden ${metres(x.done * 1000, game.units)} of streets.${store.problem ? ` ${store.problem}` : ''}`),
      h('p.small', {}, 'Before you ride this for real: drivers here give way more than real ones do, light timings are made up, and streets change. What you see outside wins.'),
      h('div.row', {}, button('Change this route', () => openMap(r ? [...r.stops] : undefined), true), button('Ride it again', () => r && void go(r, ride.name)), r && other ? button(`Try the ${r.mode === 'calm' ? 'shortest' : 'lower-stress'} way${other.worst ? ` (hardest part: ${levelName(other.worst).toLowerCase()})` : ''}`, () => void go(other, `${ride.name.replace(/, (shortest|lower-stress) way$/, '')}, ${r.mode === 'calm' ? 'shortest' : 'lower-stress'} way`)) : null, button('Done', () => void title())))
  }
  function info() {
    if (game.state === 'paused') { if (layer.querySelector('.about-street')) resume(); return }
    if (!game.on) return
    game.setState('paused')
    const s = game.hud.stress
    panel(h('h2.about-street', {}, game.hud.street), s ? h('div.row', { style: 'flex-wrap:nowrap' }, badge(s), h('div', {}, h('b', {}, levelName(s)), h('div.small', {}, s.reason))) : null, factTable(game, game.on.edge, game.dir),
      h('p.small', {}, 'Stress follows Peter Furth\'s published criteria (Level of Traffic Stress, 2012). It does not count hills, tracks or how a junction is built. Streets change: what you see outside wins.'), h('div.row', {}, button('Keep riding', resume, true)))
  }
  function settings() {
    const s = game.settings, back = () => { store.write(); screens() }
    const pick = <K extends keyof Settings>(k: K, label: string, options: [Settings[K], string][]) => { const el = h('select', { id: k, onchange: () => { s[k] = options[el.selectedIndex][0]; changed(k) } }, ...options.map(([v, t]) => h('option', { selected: v === s[k] }, t))); return [h('label', { for: k }, label), el] }
    const tick = (k: 'calm' | 'assist' | 'shadows' | 'bigText', label: string) => [h('label', { for: k }, label), h('input', { id: k, type: 'checkbox', checked: s[k], onchange: (e: Event) => { s[k] = (e.target as HTMLInputElement).checked; changed(k) } })]
    const slide = (k: 'fov' | 'volume', label: string, min: number, max: number, step: number) => [h('label', { for: k }, label), h('input', { id: k, type: 'range', min, max, step, value: s[k], oninput: (e: Event) => { s[k] = Number((e.target as HTMLInputElement).value); changed(k) } })]
    const units = () => { const all = [['mph', 'Miles'], ['km/h', 'Kilometres']] as const, el = h('select', { id: 'units', onchange: () => { store.setUnits(CITY.id, all[el.selectedIndex][0]); changed('units') } }, ...all.map(([v, t]) => h('option', { selected: v === game.units }, t))); return [h('label', { for: 'units' }, 'Units'), el] }
    const changed = (k: string) => { store.write(); looks(); if (k === 'sharpness') fit() }
    panel(h('h2', {}, 'Settings'), h('div.set', {}, ...pick('traffic', 'Traffic, from the next ride', [['none', 'None'], ['light', 'Light'], ['normal', 'Normal'], ['heavy', 'Heavy']]), ...pick('bike', 'Your bike', [['electric', 'Electric'], ['ordinary', 'Ordinary']]), ...pick('effort', 'How strong are you?', [['easy', 'Relaxed'], ['steady', 'Steady'], ['strong', 'Strong']]), ...units(), ...pick('camera', 'Camera', [['behind', 'Behind'], ['near', 'Close behind'], ['eyes', 'Rider\'s eyes']]),
      ...tick('calm', 'Reduced motion'), ...tick('assist', 'Steering help'), ...tick('bigText', 'Larger text'), ...slide('fov', 'Field of view', 50, 85, 1), ...slide('volume', 'Sound', 0, 1, 0.05), ...tick('shadows', 'Shadows'), ...pick('sharpness', 'Picture', [[1, 'Sharp'], [0.75, 'Balanced'], [0.5, 'Fast']])),
      h('div.row', {}, button('Done', back, true), button('Reset', () => { Object.assign(s, { ...DEFAULTS, unitsIn: {}, keys: {} }); store.write(); looks(); fit(); settings() })))
  }
  function controls() {
    const pretty = (c: string) => c.replace(/^Key|^Digit/, '').replace('Escape', 'Esc').replace(/^(Shift|Control)(Left|Right)$/, '$1').replace(/^Arrow/, 'Arrow ')
    panel(h('h2', {}, 'Controls'), h('table', {}, h('tr', {}, h('th', {}, 'Action'), h('th', {}, 'Keys'), h('th', {}, 'Gamepad')), ...(Object.keys(ACTIONS) as Action[]).map((a) => h('tr', {}, h('td', {}, ACTIONS[a].name), h('td', {}, h('button', { style: 'padding:.1rem .5rem', 'aria-label': `Change key for ${ACTIONS[a].name}`, onclick: (e: Event) => {
      const el = e.currentTarget as HTMLButtonElement; el.textContent = 'Press a key'
      stopTaking()
      const take = (k: KeyboardEvent) => { k.preventDefault(); k.stopImmediatePropagation(); if (/^(Control|Alt|Meta)/.test(k.code)) { el.textContent = 'Not that one: press another'; return } stopTaking(); if (k.code !== 'Escape' || a === 'pause') { for (const o of Object.keys(ACTIONS) as Action[]) if (o !== a && game.controls.keysFor(o).includes(k.code)) game.settings.keys[o] = game.controls.keysFor(o).filter((x) => x !== k.code); game.settings.keys[a] = [k.code] } store.write(); controls() }
      addEventListener('keydown', take, true); stopTaking = () => { removeEventListener('keydown', take, true); stopTaking = () => {} }
      el.onblur = () => { if (el.isConnected) { stopTaking(); el.textContent = 'Not changed' } }
    } }, [...new Set(game.controls.keysFor(a).map(pretty))].join(' or ') || 'None')), h('td.small', {}, ACTIONS[a].pad)))), h('div.row', {}, button('Done', () => screens(), true), button('Reset keys', () => { game.settings.keys = {}; store.write(); controls() })))
  }
  function screens() {
    if (game.state === 'title') titleScreen(); else if (game.state === 'paused') pause(); else if (game.state === 'arrived') arrived(); else clear()
  }
  game.onChange = () => { if (menu === 'none' || game.state === 'arrived') screens() }
  game.onMenu = (w) => {
    if (w === 'info') info()
    else if (w === 'map') { if (menu === 'map') scout.onClose(); else openMap() }
    else if (menu === 'map') scout.onClose(); else if (game.state === 'paused') { if (layer.querySelector('h2')?.textContent === 'Paused') resume(); else pause() } else screens()
  }
  // Gamepad in menus: the d-pad moves between buttons.
  game.controls.onMenuPad = (b) => {
    const all = [...layer.querySelectorAll<HTMLElement>('button:not(:disabled), select, input:not([type=file])')].filter((e) => e.offsetParent), i = all.indexOf(document.activeElement as HTMLElement)
    const on = document.activeElement as HTMLElement | null, step = b === 'left' ? -1 : b === 'right' ? 1 : 0
    // Lists and sliders move with left and right. On the map the d-pad moves it, A asks about the middle, and the right shoulder goes to the panel.
    if (step && on instanceof HTMLSelectElement) { on.selectedIndex = Math.min(on.options.length - 1, Math.max(0, on.selectedIndex + step)); on.dispatchEvent(new Event('change')); return }
    if (step && on instanceof HTMLInputElement && on.type === 'range') { if (step > 0) on.stepUp(); else on.stepDown(); on.dispatchEvent(new Event('input')); return }
    if (menu === 'map' && on instanceof HTMLCanvasElement && b !== 'back' && b !== 'next') { on.dispatchEvent(new KeyboardEvent('keydown', { key: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter' }[b] })); if (b === 'ok') layer.querySelector<HTMLElement>('.about:not([hidden]) button')?.focus(); return }
    if (menu === 'map' && b === 'next') { (on instanceof HTMLCanvasElement ? layer.querySelector<HTMLElement>('.side button.main, .side button') : layer.querySelector<HTMLElement>('canvas'))?.focus(); return }
    if (b === 'back') game.onMenu('back'); else if (b === 'ok') (document.activeElement as HTMLElement | null)?.click(); else all[(i + (b === 'up' || b === 'left' ? -1 : 1) + all.length) % all.length]?.focus()
  }
  addEventListener('pagehide', () => { if (game.state !== 'title') game.finish(false) })
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'riding') { game.setState('paused') } })

  ui.append(hud.el, layer, bottom)
  const loop = (now: number) => {
    requestAnimationFrame(loop)
    if (menu !== 'map') { const t = performance.now(); game.frame(now); game.frames.push(performance.now() - t); if (game.frames.length > 4000) game.frames.shift() } else { game.controls.poll(); scout.draw() }
    hud.el.hidden = !(game.state === 'riding' || game.state === 'paused') || menu === 'map'
    if (game.state === 'riding') hud.update(now)
  }
  // For tests and screenshots, with ?city=saskatoon for the other city: ?ride=wiggle (or river: any city's own ride), ?ride=shortest or ?ride=lon,lat (&look=degrees, 90 is north) starts at once; &auto lets the pilot ride it.
  const ride = ask.get('ride')
  Object.assign(window, { game, scout })
  if (ride) {
    const at = ride.split(',').map(Number), where = at.length === 2 && at.every(Number.isFinite) ? game.local([at[0], at[1]]) : ride === 'shortest' ? game.plan([places[0], places[places.length - 1]], 'shortest')! : ride1
    await game.begin('pts' in where || game.router.snap(where) ? where : ride1, CITY.ride.name, false, ask.has('look') ? (Number(ask.get('look')) * Math.PI) / 180 : undefined)
    if (ask.has('auto') && 'pts' in where) game.ridePilot()
  } else await game.begin(ride1, '', true)
  requestAnimationFrame(loop)
  loading.remove()
  document.documentElement.dataset.ready = 'yes'
}
start().catch((error: Error) => {
  console.error(error)
  loading.replaceChildren(h('h1', {}, 'Wiggle'), h('p', { role: 'alert' }, error.message === 'missing-pack' ? 'The city has not been built yet. In the project folder run: npm run data:get, then npm run data:build, and reload.' : error instanceof TypeError && /fetch|network|load failed/i.test(error.message) ? 'The city could not be downloaded. Check your connection and reload.' : `The game could not start: ${error.message}. Try adding ?webgl to the address, or another browser.`),
    // Never stuck in a city that will not open.
    ...(CITY.id === HOME ? [] : [h('button.main', { onclick: () => move(HOME) }, `Open ${cityOf(HOME).name}`)]))
})
