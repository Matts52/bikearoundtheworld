// What the game remembers, kept on this device only. Places are stored as longitude and latitude, so they survive a new city pack.
import { QUALITIES, type Quality } from '../render/presets.ts'
import { CITIES, cityOf, HOME, listed } from '../world/cities.ts'
import { LEAST, type Weather, WEATHERS } from '../world/weather.ts'
import { type Kind, KINDS } from '../world/places.ts'
import type { NamesShown } from './names.ts'
import { type RateChoice, RATES } from './rest.ts'

export { QUALITIES }
export type Action = 'pedal' | 'brake' | 'left' | 'right' | 'stand' | 'hop' | 'wheelie' | 'skid' | 'hands' | 'bell' | 'look' | 'view' | 'hide' | 'photo' | 'map' | 'street' | 'pause' | 'mute'
export const ACTIONS: Record<Action, { name: string; keys: string[]; pad: string }> = {
  pedal: { name: 'Pedal', keys: ['KeyW', 'ArrowUp'], pad: 'Right trigger' },
  brake: { name: 'Brake, then roll back', keys: ['KeyS', 'ArrowDown'], pad: 'Left trigger' },
  left: { name: 'Steer left', keys: ['KeyA', 'ArrowLeft'], pad: 'Left stick' },
  right: { name: 'Steer right', keys: ['KeyD', 'ArrowRight'], pad: 'Left stick' },
  stand: { name: 'Stand up and go faster', keys: ['ShiftLeft', 'ShiftRight'], pad: 'Press the left stick' },
  hop: { name: 'Hop', keys: ['Space'], pad: 'A' },
  wheelie: { name: 'Wheelie; with the brake, the back wheel', keys: ['KeyX'], pad: 'X' },
  skid: { name: 'Skid', keys: ['KeyC'], pad: 'B' },
  hands: { name: 'No hands', keys: ['KeyZ'], pad: 'Right shoulder' },
  bell: { name: 'Bell', keys: ['KeyB'], pad: 'D-pad down' },
  look: { name: 'Glance back', keys: ['KeyQ'], pad: 'Left shoulder' },
  view: { name: 'Handlebars or from behind', keys: ['KeyV'], pad: 'Y' },
  hide: { name: 'Hide names and map', keys: ['KeyH'], pad: 'D-pad left' },
  photo: { name: 'Photo', keys: ['KeyP'], pad: 'D-pad up' },
  map: { name: 'Map', keys: ['KeyM'], pad: 'Back' },
  street: { name: 'Back to the street', keys: ['KeyR'], pad: 'D-pad right' },
  pause: { name: 'Menu', keys: ['Escape'], pad: 'Start' },
  mute: { name: 'Sound on or off', keys: ['KeyN'], pad: '' },
}
/** What an action was called before the ride was free: a key someone chose for it stays theirs. */
const ONCE: Record<string, Action> = { push: 'stand', camera: 'view', rewind: 'street' }

export type Amount = 'off' | 'light' | 'normal' | 'heavy'
export const AMOUNTS: Amount[] = ['off', 'light', 'normal', 'heavy']
/** What can be turned up and down during a ride. */
export const LIFE = { cars: 'Motor traffic', bikes: 'Other cyclists', people: 'People on foot' }
export type Life = keyof typeof LIFE

export interface Settings {
  units: 'mph' | 'km/h'
  /** Units chosen in a city that does not use miles: `units` holds the choice for the first one. */
  unitsIn: Record<string, 'mph' | 'km/h'>
  bike: 'electric' | 'ordinary'
  cars: Amount; bikes: Amount; people: Amount
  /** eyes: over the handlebars. behind: close behind the rider. */
  camera: 'eyes' | 'behind'
  fov: number
  /** Time of day, 0 to 24. */
  hour: number
  /** Weather chosen in a city. One that is not here has its own. */
  weatherIn: Record<string, Weather>
  /** How strong the weather is, up to 1. */
  much: number
  /** Steam from the street, where a city has it. */
  steam: boolean
  /** Less motion: no head bob, little lean, a view that does not widen with speed. */
  calm: boolean
  /** The bike settles parallel to the street when nobody steers. */
  assist: boolean
  /** auto: the game picks for this machine. */
  quality: Quality | 'auto'
  /** How many frames a second: the screen's own, sixty, or half the screen's. */
  rate: RateChoice
  volume: number
  bigText: boolean
  /** Names, map and speed on the screen. H turns them off and on. */
  labels: boolean
  /** Kinds of place shown on the map. */
  kinds: Kind[]
  /** Which names to show, in a city whose map has second ones. */
  names: NamesShown
  keys: Partial<Record<Action, string[]>>
}
export const DEFAULTS: Settings = {
  units: 'mph', unitsIn: {}, bike: 'electric', cars: 'normal', bikes: 'normal', people: 'normal', camera: 'eyes', fov: 75, hour: 14.5, weatherIn: {}, much: 0.6, steam: true, calm: false, assist: true,
  quality: 'auto', rate: 'screen', volume: 0.6, bigText: false, labels: true, kinds: ['sight', 'park', 'food', 'bike', 'water'], names: 'both', keys: {},
}
export interface Ride { id: string; name: string; made: string; metres: number; climb: number; seconds: number; path: [number, number][]; /** Left out in San Francisco, as in every save from before there was a second city. */ city?: string }
export interface Saved {
  version: 2
  settings: Settings
  rides: Ride[]
  /** Metres ridden in all, also in rides no longer kept one by one. */
  metres: number
  /** Places ridden, by longitude and latitude, whatever the city. */
  ridden: string[]
  /** Places found, by map record, whatever the city; by name in the oldest saves. */
  found: string[]
  rodeBefore: boolean
  /** The city last played. */
  city: string
  /** What Automatic came down to on this computer, once a ride has shown it. */ pick?: Quality
}

const KEY = 'bike-game', BEFORE = `${KEY}-before-free-roam`
/** The four lights there once were, as hours. */
const HOURS: Record<string, number> = { day: 14.5, golden: 18, fog: 9, dusk: 19.5 }
const fresh = (): Saved => ({ version: 2, settings: { ...DEFAULTS, kinds: [...DEFAULTS.kinds], unitsIn: {}, weatherIn: {}, keys: {} }, rides: [], metres: 0, ridden: [], found: [], rodeBefore: false, city: HOME })
type Old = Partial<Record<string, unknown>>

/** Settings from a save, with anything the game would choke on put back to normal, and what no longer exists left out. */
function checked(from: unknown, version: number): Settings {
  const was = (from && typeof from === 'object' ? from : {}) as Old, s = fresh().settings
  const one = <K extends keyof Settings>(k: K, ok: readonly Settings[K][]) => { if (ok.includes(was[k] as Settings[K])) s[k] = was[k] as Settings[K] }
  const within = (k: 'fov' | 'volume' | 'hour' | 'much', lo: number, hi: number) => { if (Number.isFinite(was[k])) s[k] = Math.min(hi, Math.max(lo, was[k] as number)) }
  // Saves from before people came had one choice for motor traffic and cyclists together. None of it meant an empty street.
  const old = (was.traffic === 'none' ? 'off' : was.traffic) as Amount
  if (AMOUNTS.includes(old)) { s.cars = s.bikes = old; if (old === 'off') s.people = old }
  one('units', ['mph', 'km/h']); one('bike', ['electric', 'ordinary']); for (const k of Object.keys(LIFE) as Life[]) one(k, AMOUNTS)
  one('names', ['both', 'own', 'english']); one('quality', ['auto', ...QUALITIES]); one('rate', RATES); for (const k of ['calm', 'assist', 'bigText', 'labels', 'steam'] as const) one(k, [true, false])
  // Saves from before the picture had one choice: keep what someone turned down for speed.
  const sharp = typeof was.sharpness === 'number' ? was.sharpness : 1
  if (was.quality === undefined && (was.shadows === false || sharp < 1)) s.quality = was.shadows === false || sharp <= 0.5 ? 'low' : 'medium'
  within('volume', 0, 1); within('hour', 0, 24); within('much', LEAST, 1)
  if (was.hour === undefined && typeof was.light === 'string') s.hour = HOURS[was.light] ?? s.hour
  // The view and its width were made for another camera before: everyone starts with the new one.
  if (version >= 2) { one('camera', ['eyes', 'behind']); within('fov', 55, 95) }
  if (Array.isArray(was.kinds)) s.kinds = was.kinds.filter((k): k is Kind => typeof k === 'string' && k in KINDS)
  const units = (was.unitsIn ?? {}) as Old, skies = (was.weatherIn ?? {}) as Old, keys = (was.keys ?? {}) as Old
  for (const c of CITIES) { const u = units[c.id]; if (u === 'mph' || u === 'km/h') s.unitsIn[c.id] = u; const w = skies[c.id] as Weather; if (WEATHERS.includes(w)) s.weatherIn[c.id] = w }
  for (const [k, list] of Object.entries(keys)) { const a = k in ACTIONS ? k as Action : ONCE[k]; if (a && Array.isArray(list) && list.every((x) => typeof x === 'string')) s.keys[a] = list }
  return s
}
/** A save of this version or the one before, holding only what the game can use. */
function read(was: Old): Saved {
  const version = Number(was.version), list = (k: string) => (Array.isArray(was[k]) ? was[k] as unknown[] : []), words = (k: string) => list(k).filter((x): x is string => typeof x === 'string')
  if (version !== 1 && version !== 2) throw new Error('version')
  const spot = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite), n = (x: unknown) => (Number.isFinite(x) ? x as number : 0)
  const rides = (list('rides') as (Partial<Ride> | null)[]).flatMap((r): Ride[] => (r && [r.id, r.name, r.made].every((x) => typeof x === 'string') && Array.isArray(r.path) && r.path.every(spot)
    ? [{ id: r.id!, name: r.name!, made: r.made!, metres: n(r.metres), climb: n(r.climb), seconds: n(r.seconds), path: r.path, ...(typeof r.city === 'string' ? { city: r.city } : {}) }] : []))
  const sum = rides.reduce((t, r) => t + r.metres, 0)
  // A hidden city opens from the address bar only. What was saved there stays, under its own mark.
  const city = listed().some((c) => c.id === was.city) ? was.city as string : HOME
  return { version: 2, settings: checked(was.settings, version), rides, metres: Math.max(sum, n(was.metres)), ridden: words('ridden'), found: words('found'), rodeBefore: was.rodeBefore === true, city, ...(QUALITIES.includes(was.pick as Quality) ? { pick: was.pick as Quality } : {}) }
}
/** Was this made in that city? */
export const madeIn = (x: { city?: string }, city: string) => (x.city ?? HOME) === city
/** The mark to put on something made in a city. */
export const mark = (city: string): { city?: string } => (city === HOME ? {} : { city })

export class Store {
  data: Saved
  /** Set when saving stops working, so the game can say so instead of losing work quietly. */
  problem = ''
  /** Something about the save worth telling once. */
  notice = ''
  private box: Storage | null
  private last: string | null = null
  /** The settings as last read or written, to tell a change made here from one made in another tab. */
  private set = ''
  constructor(box: Storage | null) {
    this.box = box; this.data = fresh()
    if (!box) this.problem = 'This browser is not letting the game save, so what you find and ride will be lost when you close it. A normal window, not a private one, usually fixes that.'
    let text: string | null = null
    try { text = box?.getItem(KEY) ?? null } catch { this.box = null; this.problem = 'This browser is not letting the game save.' }
    this.last = text
    if (text) try {
      const was = JSON.parse(text) as Old
      this.data = read(was)
      // Planned routes and pins have no place in this game any more. They were someone's work, so one copy of the old save stays in the browser.
      if (was.version === 1 && ['routes', 'pins'].some((k) => Array.isArray(was[k]) && (was[k] as unknown[]).length) && this.box!.getItem(BEFORE) === null) try { this.box!.setItem(BEFORE, text) } catch { /* No room for a copy: the ride goes on. */ }
    } catch { this.keepUnread(text) }
    if (!this.data.settings.calm && typeof matchMedia !== 'undefined' && !text && matchMedia('(prefers-reduced-motion: reduce)').matches) this.data.settings.calm = true
    this.set = JSON.stringify(this.data.settings)
  }
  private keepUnread(text: string) {
    try {
      let k = `${KEY}-unreadable`
      for (let n = 2; this.box!.getItem(k) !== null && n < 5; n++) k = `${KEY}-unreadable-${n}`
      this.box!.setItem(k, text); this.notice = 'Saved rides could not be read. A copy was kept and a new save started.'
    } catch { this.notice = 'Saved rides could not be read, and there was no room to keep a copy. A new save was started.' }
  }
  /** Units on screen in a city: what the player chose there, or what its signs use. Someone who chose kilometres in San Francisco keeps them everywhere. */
  units(city: string): Settings['units'] { const s = this.data.settings; return city === HOME ? s.units : s.unitsIn[city] ?? (s.units === 'km/h' ? s.units : cityOf(city).units) }
  setUnits(city: string, units: Settings['units']) { if (city === HOME) this.data.settings.units = units; else this.data.settings.unitsIn[city] = units }
  write() {
    if (!this.box) return
    try {
      const now = this.box.getItem(KEY)
      if (now && now !== this.last) this.merge(now)
      // The last sixty of each city, so playing one does not push out the other.
      const left = new Map<string, number>(), keep = this.data.rides.slice().reverse().filter((r) => { const c = r.city ?? HOME, n = left.get(c) ?? 0; left.set(c, n + 1); return n < 60 })
      this.data.rides = keep.reverse()
      const text = JSON.stringify(this.data)
      this.box.setItem(KEY, text); this.last = text; this.set = JSON.stringify(this.data.settings); this.problem = ''
    } catch { this.problem = 'This browser will not save any more, so what you ride from now on is lost when you close it.' }
  }
  /** Another tab saved since we did: keep what both know. */
  private merge(text: string) {
    let theirs: Saved
    try { theirs = read(JSON.parse(text)) } catch { return }
    const d = this.data, mine = new Set(d.rides.map((r) => r.id)), both = (a: string[], b: string[]) => [...new Set([...a, ...b])]
    if (JSON.stringify(d.settings) === this.set) Object.assign(d.settings, theirs.settings)
    d.rides = [...theirs.rides.filter((r) => !mine.has(r.id)), ...d.rides].sort((a, b) => a.made.localeCompare(b.made))
    d.metres = Math.max(d.metres, theirs.metres); d.ridden = both(theirs.ridden, d.ridden); d.found = both(theirs.found, d.found)
  }
}
