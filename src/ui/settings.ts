import { type Amount, AMOUNTS, DEFAULTS, type Life, LIFE, QUALITIES, type Settings } from '../app/save.ts'
import { cityOf } from '../world/cities.ts'
import { LEAST, ownWeather, type Weather, WEATHERS } from '../world/weather.ts'
import { h } from './dom.ts'
import type { Desk, Page } from './side.ts'
import { choice, onOff, slider } from './widgets.ts'

/** Hours as a clock shows them, in steps of a quarter. */
export function clock(hour: number, twelve: boolean): string {
  const all = Math.round(hour * 4) * 15, hh = Math.floor(all / 60) % 24, mm = String(all % 60).padStart(2, '0')
  return twelve ? `${hh % 12 || 12}:${mm} ${hh < 12 ? 'am' : 'pm'}` : `${hh}:${mm}`
}
const SKIES: Record<Weather, string> = { clear: 'Clear', cloud: 'Overcast', fog: 'Fog', snow: 'Snow', dust: 'Dust' }
const strength = (x: number) => (x < 0.4 ? 'Light' : x < 0.75 ? 'Medium' : 'Heavy')
const NAMED: Record<string, string> = { low: 'Low', medium: 'Standard', high: 'High', film: 'Film' }

export function settings(d: Desk): Page {
  const { store, game } = d, v = store.data.settings, city = cityOf(d.city()), units = store.units(city.id), twelve = units === 'mph'
  const group = (name: string, ...rows: (Node | null)[]) => h('section.group', { 'aria-label': name }, h('h2', {}, name), ...rows)
  const set = <K extends keyof Settings>(k: K) => (x: Settings[K]) => { v[k] = x; store.write(); d.changed() }
  // Dragging tells the street at once, and the save when the hand lets go.
  const live = (k: 'fov' | 'volume' | 'hour' | 'much') => (x: number) => { v[k] = x; d.changed() }, keep = () => store.write()
  const life = (k: Life) => choice<Amount>(k, LIFE[k], AMOUNTS.map((a) => [a, a[0].toUpperCase() + a.slice(1)]), v[k], set(k))
  const full = document.fullscreenEnabled ? onOff('full', 'Full screen', !!document.fullscreenElement, (on) => { void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {}) }) : null
  const told = h('p.small.runs', {}), runs = () => { told.textContent = game ? runsOn(game.view, NAMED[game.quality] ?? game.quality) : ''; told.hidden = !told.textContent }
  runs(); const beat = game ? setInterval(runs, 1000) : undefined
  const own = ownWeather(city.id), much = slider('much', 'How much', [LEAST, 1, 0.05], v.much, strength, live('much'), keep)
  // On a clear day without steam there is nothing to have more of.
  const matters = () => { much.hidden = (v.weatherIn[city.id] ?? own.sort) === 'clear' && !(own.steam && v.steam) }; matters()
  const el = h('div', {},
    group('Picture', choice('quality', 'Quality', [['auto', 'Automatic'], ...QUALITIES.map((q): [Settings['quality'], string] => [q, NAMED[q] ?? q])], v.quality, (x) => { if (x === 'auto') { if (game) game.repick(); else delete store.data.pick } set('quality')(x) }, 'Automatic starts from what the browser tells of this computer, and goes to Low when a ride cannot keep up.'), told,
      choice('rate', 'Frame rate', [['screen', 'Full'], ['60', '60'], ['half', 'Half']], v.rate, set('rate'), 'Fewer frames a second spare the battery and the fan. Full is as many as your screen shows.'),
      slider('hour', 'Time of day', [0, 23.75, 0.25], v.hour, (x) => clock(x, twelve), live('hour'), keep), full),
    group('Weather', choice<Weather | 'own'>('weather', 'Sky', [['own', `${city.name}’s own`], ...WEATHERS.map((w): [Weather, string] => [w, SKIES[w]])], v.weatherIn[city.id] ?? 'own', (x) => { if (x === 'own') delete v.weatherIn[city.id]; else v.weatherIn[city.id] = x; store.write(); matters(); d.changed() }, `Its own: ${own.said}. Chosen for each city by itself.`), much,
      own.steam ? onOff('steam', 'Steam from the street', v.steam, (x) => { set('steam')(x); matters() }) : null),
    group('View', choice('camera', 'Ride', [['eyes', 'Over the handlebars'], ['behind', 'From behind']], v.camera, (x) => { set('camera')(x); game?.view.cut() }), slider('fov', 'Field of view', [55, 95, 1], v.fov, (x) => `${x}°`, live('fov'), keep),
      onOff('labels', 'Map, street and speed', v.labels, (x) => { set('labels')(x); game?.label() })),
    group('Streets', life('cars'), life('bikes'), life('people'), h('p.small', {}, 'How many there are is invented, not counted.')),
    group('Bike', choice('bike', 'Yours', [['electric', 'Electric'], ['ordinary', 'Ordinary']], v.bike, set('bike')), onOff('assist', 'Steering help', v.assist, set('assist')),
      choice('units', 'Units', [['mph', 'Miles'], ['km/h', 'Kilometres']], units, (x) => { store.setUnits(city.id, x); store.write(); d.changed(); d.again(); document.querySelector<HTMLElement>('input[name=units]:checked')?.focus() }, `In ${city.name}.`),
      city.language ? choice('names', 'Street names', [['both', 'Both'], ['own', 'Azərbaycanca'], ['english', 'English']], v.names, (x) => { set('names')(x); game?.rename() }) : null),
    group('Sound', slider('volume', 'Volume', [0, 1, 0.05], v.volume, (x) => (x ? `${Math.round(x * 100)}%` : 'Off'), live('volume'), () => { keep(); if (game) { game.sound.start(); game.sound.muted = false; game.sound.volume = v.volume; if (v.volume) game.sound.bell() } })),
    group('Comfort', onOff('calm', 'Reduced motion', v.calm, set('calm')), onOff('bigText', 'Larger text', v.bigText, set('bigText'))),
    h('button.quiet', { onclick: () => { const { keys } = v; Object.assign(v, DEFAULTS, { kinds: [...DEFAULTS.kinds], unitsIn: {}, weatherIn: {}, keys }); store.write(); game?.view.cut(); game?.label(); d.changed(); d.again() } }, 'Reset settings'))
  if (game) game.choosing = true
  const screen = () => { const box = el.querySelector<HTMLInputElement>('#full'); if (box) box.checked = !!document.fullscreenElement }
  document.addEventListener('fullscreenchange', screen)
  return { el, leave: () => { clearInterval(beat); document.removeEventListener('fullscreenchange', screen); if (game) game.choosing = false } }
}
/** What draws the picture, as the view itself says it, or else what we can read from it. */
function runsOn(view: object, quality: string): string {
  const v = view as { readout?: unknown; backend?: string }, r = typeof v.readout === 'function' ? (v.readout as () => unknown).call(view) : v.readout
  return typeof r === 'string' && r ? r : `Runs on ${v.backend ?? 'this browser'}, ${quality}`
}
