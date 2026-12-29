// The first thing that runs: the world map and its menu. It stays small. The game itself, three.js and a city are fetched when a city is chosen, or quietly before that once the map is up.
import './style.css'
import { Controls } from '../app/input.ts'
import { Store } from '../app/save.ts'
import { CITIES, cityOf, HOME, listed } from '../world/cities.ts'
import { h } from './dom.ts'
import { Shell } from './shell.ts'
import { Side } from './side.ts'
import { WorldMap } from './world/map.ts'

const root = document.documentElement, ui = document.getElementById('ui')!, canvas = document.getElementById('view') as HTMLCanvasElement, ask = new URLSearchParams(location.search), base = import.meta.env.BASE_URL
let box: Storage | null = null
try { box = localStorage } catch { /* Private windows may refuse. The game still runs; it says it cannot save. */ }
const store = new Store(box), { settings } = store.data
const named = CITIES.some((c) => c.id === ask.get('city')) ? ask.get('city')! : null

let map: WorldMap | null = null, going = false
const changed = () => { root.classList.toggle('big', settings.bigText); root.classList.toggle('calm', settings.calm); map?.light() }
const shell = new Shell(ui), keys = new Controls(window, () => settings)
const side = new Side({ store, base, city: () => map?.chosen ?? chosen, game: null, changed, again: () => {} })
let chosen = named ?? store.data.city
changed()

const what = h('p', { role: 'status' }), bar = h('i'), title = h('h2')
const progress = h('div.loading', { hidden: true }, title, h('div.bar', { 'aria-hidden': true }, bar), what)
const tell = async (part: number, text: string) => { bar.style.transform = `scaleX(${part})`; what.textContent = text; await new Promise((ok) => setTimeout(ok, 16)) }

/** The program of the game, asked for once. */
let program: Promise<typeof import('./play.ts')> | null = null
const code = () => (program ??= import('./play.ts').catch((e: Error) => { program = null; throw e }))

async function go(id: string) {
  if (going) return
  going = true; chosen = id; side.toggle(false, false); side.tab.hidden = true
  const city = cityOf(id); title.textContent = city.name; progress.hidden = false; root.classList.add('leaving')
  map?.fly(id)
  try {
    await tell(0.02, 'Fetching the game')
    const { play } = await code(), game = await play({ city, store, base, ask, ui, canvas, shell, side, tell, leave })
    Object.assign(window, { game }); keys.riding = false; polling = false
    progress.classList.add('done'); setTimeout(() => progress.remove(), 600)
    root.dataset.ready = 'yes'; void map?.land(); map = null
  } catch (e) { failed(e as Error, city.name) }
}
function failed(error: Error, name: string) {
  console.error(error)
  const text = error.message === 'missing-pack' ? `${name} has not been built yet. In the project folder run: npm run data:get, then npm run data:build, and reload.`
    : error instanceof TypeError && /fetch|network|load failed|import/i.test(error.message) ? `${name} could not be downloaded. Check your connection and try again.` : `${name} could not start: ${error.message}. Try adding ?webgl to the address, or another browser.`
  progress.hidden = false; progress.replaceChildren(h('h2', {}, 'That did not work'), h('p', { role: 'alert' }, text), h('button.main', { onclick: leave }, 'Back to the map')); progress.querySelector('button')!.focus()
}
/** The world map again, from the start: it is there in a moment, and the last city leaves nothing behind. */
function leave() { const to = new URL(location.href); for (const k of ['city', 'ride', 'look', 'auto']) to.searchParams.delete(k); location.assign(to) }

// ---------- The gamepad works on the map too, before there is a game to ask for it.
let polling = true
/** At every turn of the screen once there is a gamepad; before that now and then, for asking keeps an idle page awake. */
const poll = () => { if (!polling) return; keys.poll(); if (navigator.getGamepads?.().some((p) => p)) requestAnimationFrame(poll); else setTimeout(poll, 50) }
shell.use(keys, true); shell.onBack = () => { if (going) return; if (side.open) side.toggle(false); else map?.focus() }

if (store.problem || store.notice) ui.append(h('p.alert', { role: 'alert' }, [store.problem, store.notice].filter(Boolean).join(' ')))
ui.append(side.tab, side.el, progress)
if (ask.has('ride')) void go(chosen)
else {
  map = new WorldMap({ cities: listed(named ?? undefined), chosen: listed(named ?? undefined).some((c) => c.id === chosen) ? chosen : HOME, base, hour: () => settings.hour, calm: () => settings.calm, pick: (id) => void go(id) })
  map.el.querySelectorAll('.pins').forEach((e) => e.setAttribute('data-zone', 'cities'))
  ui.prepend(map.el); side.restore(); if (!side.open) map.focus(); poll()
  // Once the map is up and the page is idle: the program, and the pictures and streets of the city chosen, so that the flight is short. Not for someone who saves data.
  const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  const quietly = (files: string[]) => Promise.all(files.map((f) => fetch(base + f, { priority: 'low' } as RequestInit).then((r) => r.blob()).catch(() => {})))
  const soon = async () => {
    if (going || thrifty) return
    map?.warm(); void code().catch(() => {}); const id = map?.chosen ?? chosen
    await quietly(['pack.json', 'streets.json', 'city.json', 'ground.bin', 'far.bin'].map((f) => `${id}/${f}`))
    // Then the people and the vehicles, the same in every city. A start that has begun by now has better use for the line.
    for (const f of ['people/people.json', 'people/people.bin', 'vehicles/models.bin']) if (!going) await quietly([`stock/${f}`])
  }
  const wait = setInterval(() => { if (root.dataset.map === 'yes' || map?.el.classList.contains('plain')) { clearInterval(wait); (window.requestIdleCallback ?? setTimeout)(() => setTimeout(() => void soon(), 900)) } }, 100)
}
