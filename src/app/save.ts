// What the game remembers, kept on this device only. Places are stored as longitude and latitude, so they survive a new city pack.
import { type Air, AIRS, QUALITIES, type Quality, SKIES } from '../render/presets.ts'
import { type Mode, MODES } from '../route/router.ts'
import { EFFORT } from '../sim/bike.ts'
import { CITIES, cityOf, HOME, listed } from '../world/cities.ts'
import { type Kind, KINDS } from '../world/places.ts'
import type { NamesShown } from './names.ts'

export type Action = 'pedal' | 'brake' | 'left' | 'right' | 'push' | 'look' | 'camera' | 'map' | 'like' | 'dislike' | 'info' | 'rewind' | 'pause' | 'mute' | 'cars' | 'bikes' | 'people' | 'foot'
export const ACTIONS: Record<Action, { name: string; keys: string[]; pad: string }> = {
  pedal: { name: 'Pedal', keys: ['KeyW', 'ArrowUp'], pad: 'Right trigger' }, brake: { name: 'Brake, or walk back', keys: ['KeyS', 'ArrowDown'], pad: 'Left trigger' },
  left: { name: 'Steer left', keys: ['KeyA', 'ArrowLeft'], pad: 'Left stick' }, right: { name: 'Steer right', keys: ['KeyD', 'ArrowRight'], pad: 'Left stick' },
  push: { name: 'Push harder', keys: ['ShiftLeft', 'ShiftRight'], pad: 'A' }, look: { name: 'Look behind', keys: ['KeyQ'], pad: 'Left shoulder' },
  camera: { name: 'Change camera', keys: ['KeyC'], pad: 'X' }, map: { name: 'Map', keys: ['KeyM'], pad: 'Back' },
  like: { name: 'Pin: I like this', keys: ['Digit1'], pad: 'D-pad up' }, dislike: { name: 'Pin: I do not', keys: ['Digit2'], pad: 'D-pad down' },
  info: { name: 'About this street', keys: ['KeyI'], pad: 'Y' }, rewind: { name: 'Go back 5 seconds', keys: ['KeyR'], pad: 'B' },
  pause: { name: 'Pause', keys: ['Escape', 'KeyP'], pad: 'Start' }, mute: { name: 'Sound on or off', keys: ['KeyN'], pad: '' },
  cars: { name: 'Less motor traffic, then off', keys: ['KeyT'], pad: 'D-pad left' }, bikes: { name: 'Fewer cyclists, then off', keys: ['KeyY'], pad: 'D-pad right' }, people: { name: 'Fewer people on foot, then off', keys: ['KeyU'], pad: 'Right shoulder' },
  // Last, so that a key someone gave to another action before there was this one stays with that. Only in a city whose law asks for pushing.
  foot: { name: 'Get off, or back on', keys: ['KeyF'], pad: 'Press the right stick' },
}
export type Amount = 'off' | 'light' | 'normal' | 'heavy'
export const AMOUNTS: Amount[] = ['off', 'light', 'normal', 'heavy']
/** What can be turned up and down during a ride. */
export const LIFE = { cars: 'Motor traffic', bikes: 'Other cyclists', people: 'People on foot' }
export type Life = keyof typeof LIFE
export interface Settings {
  units: 'mph' | 'km/h'; bike: 'electric' | 'ordinary'; effort: keyof typeof EFFORT; cars: Amount; bikes: Amount; people: Amount; camera: 'behind' | 'near' | 'eyes'
  fov: number; calm: boolean; assist: boolean; /** auto: the game picks for this machine. */ quality: Quality | 'auto'; light: Air; volume: number; bigText: boolean; /** Names of landmarks over the roofs while riding. */ labels: boolean; /** Kinds of place shown on the map. */ kinds: Kind[]
  /** Units chosen in a city that does not use miles: `units` holds the choice for the first one. */
  unitsIn: Record<string, 'mph' | 'km/h'>
  /** The kind of route picked last, offered first next time. */
  way: Mode; /** Which names to show, in a city whose map has second ones. */ names: NamesShown; keys: Partial<Record<Action, string[]>>
}
/** The light to ride in, with its name for the menu. */
export const LIGHTS = AIRS.map((a): [Air, string] => [a, SKIES[a].name])
export const DEFAULTS: Settings = { units: 'mph', bike: 'electric', effort: 'steady', cars: 'normal', bikes: 'normal', people: 'normal', camera: 'behind', fov: 62, calm: false, assist: true, quality: 'auto', light: 'day', volume: 0.6, bigText: false, way: 'calm', labels: true, kinds: ['sight', 'park', 'food', 'bike', 'water'], unitsIn: {}, names: 'both', keys: {} }
export interface SavedRoute { id: string; name: string; mode: Mode; stops: [number, number][]; made: string; /** The place it goes to, by record. */ to?: string; /** The pack it was made in. Left out in San Francisco, as in every save from before there was a second city. */ city?: string }
export interface Pin { at: [number, number]; kind: 'liked' | 'disliked'; street: string; made: string; city?: string }
export interface Ride { id: string; name: string; made: string; metres: number; climb: number; seconds: number; byLevel: [number, number, number, number]; /** Metres where some fact behind the level is missing. */ unknown?: number; /** Metres whose level is not known, and so in none of the four. Missing in older rides, which had none. */ open?: number; /** Metres on foot beside the bike: part of `metres`, and in no level. */ pushed?: number; path: [number, number][]; notes: string[]; done: boolean; /** The route it followed. Missing when wandering, and in rides saved before 2026-12-27. */ route?: Pick<SavedRoute, 'mode' | 'stops' | 'to'>; city?: string }
export interface Saved { version: 1; settings: Settings; routes: SavedRoute[]; pins: Pin[]; rides: Ride[]; /** Places ridden, by longitude and latitude, whatever the city. */ ridden: string[]; /** Places found, by map record, whatever the city; by name in saves from before. */ found: string[]; rodeBefore: boolean; /** The player has been told what dots mean. */ dots?: true; /** The city last played. */ city: string; /** Routes thrown away, so another tab does not bring them back. */ gone: string[] }

const KEY = 'bike-game'
/** Settings from a save, with anything the game would choke on put back to normal. */
function checked(was: (Partial<Settings> & { traffic?: string; shadows?: boolean; sharpness?: number }) | undefined): Settings {
  // Saves from before people came had one choice for motor traffic and cyclists together. None of it meant an empty street.
  const { traffic: old, shadows, sharpness, ...rest } = was ?? {}, before = (old === 'none' ? 'off' : old) as Amount
  const s = { ...DEFAULTS, ...(AMOUNTS.includes(before) ? { cars: before, bikes: before, ...(before === 'off' ? { people: before } : {}) } : {}), ...rest, kinds: Array.isArray(rest.kinds) ? rest.kinds.filter((k) => typeof k === 'string' && k in KINDS) : [...DEFAULTS.kinds], keys: {} as Settings['keys'], unitsIn: {} as Settings['unitsIn'] }, one = <K extends keyof Settings>(k: K, ok: Settings[K][]) => { if (!ok.includes(s[k])) s[k] = DEFAULTS[k] }, within = (k: 'fov' | 'volume', lo: number, hi: number) => { s[k] = Number.isFinite(s[k]) ? Math.min(hi, Math.max(lo, s[k])) : DEFAULTS[k] }
  one('units', ['mph', 'km/h']); one('bike', ['electric', 'ordinary']); one('effort', Object.keys(EFFORT) as Settings['effort'][]); for (const k of Object.keys(LIFE) as Life[]) one(k, AMOUNTS); one('camera', ['behind', 'near', 'eyes'])
  // Saves from before the picture had one choice: keep what someone turned down for speed.
  if (rest.quality === undefined && (shadows === false || (sharpness ?? 1) < 1)) s.quality = shadows === false || sharpness! <= 0.5 ? 'low' : 'medium'
  one('way', [...MODES]); one('names', ['both', 'own', 'english']); one('quality', ['auto', ...QUALITIES]); one('light', AIRS)
  for (const k of ['calm', 'assist', 'bigText', 'labels'] as const) one(k, [true, false])
  within('fov', 50, 85); within('volume', 0, 1)
  for (const c of CITIES) { const u = rest.unitsIn?.[c.id]; if (u === 'mph' || u === 'km/h') s.unitsIn[c.id] = u }
  for (const a of Object.keys(ACTIONS) as Action[]) { const k = was?.keys?.[a]; if (Array.isArray(k) && k.every((x) => typeof x === 'string')) s.keys[a] = k }
  return s
}
const fresh = (): Saved => ({ version: 1, settings: { ...DEFAULTS, kinds: [...DEFAULTS.kinds], unitsIn: {}, keys: {} }, routes: [], pins: [], rides: [], ridden: [], found: [], rodeBefore: false, city: HOME, gone: [] })
/** Lists that are lists, holding only entries the game can use. */
function tidy(d: Saved): Saved {
  for (const k of ['routes', 'pins', 'rides', 'ridden', 'found', 'gone'] as const) if (!Array.isArray(d[k])) d[k] = []
  const text = (...x: unknown[]) => x.every((v) => typeof v === 'string')
  const spot = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite), way = (r: Partial<SavedRoute> | undefined) => !!r && Array.isArray(r.stops) && r.stops.every(spot)
  // A kind of route this version does not know becomes the lower-stress one.
  const known = <T extends { mode: Mode }>(r: T): T => (MODES.includes(r.mode) ? r : { ...r, mode: 'calm' })
  d.routes = d.routes.filter((r) => r && text(r.id, r.name, r.made) && way(r)).map(known); d.pins = d.pins.filter((p) => p && text(p.kind, p.made) && Array.isArray(p.at))
  d.rides = d.rides.filter((r) => r && text(r.id, r.name, r.made) && Array.isArray(r.path) && Array.isArray(r.notes) && Array.isArray(r.byLevel) && r.path.every(spot))
  for (const r of d.rides) if (r.route) { if (way(r.route)) r.route = known(r.route); else delete r.route }
  for (const x of [...d.routes, ...d.pins, ...d.rides]) if (typeof x.city !== 'string') delete x.city
  for (const r of d.rides) if (r.open !== undefined && !Number.isFinite(r.open)) delete r.open
  for (const r of d.rides) if (r.pushed !== undefined && !Number.isFinite(r.pushed)) delete r.pushed
  if (d.dots !== true) delete d.dots
  // A hidden city opens from the address bar only. What was saved there stays, under its own mark.
  if (!listed().some((c) => c.id === d.city)) d.city = HOME
  return d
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
    if (!box) this.problem = 'This browser is not letting the game save, so rides and routes will be lost when you close it. A normal window, not a private one, usually fixes that.'
    let text: string | null = null
    try { text = box?.getItem(KEY) ?? null } catch { this.box = null; this.problem = 'This browser is not letting the game save.' }
    this.last = text
    if (text) try {
      const was = JSON.parse(text)
      if (was.version !== 1) throw new Error('version')
      this.data = { ...fresh(), ...was, settings: checked(was.settings) }
      tidy(this.data)
    } catch { try { let k = `${KEY}-unreadable`; for (let n = 2; box!.getItem(k) !== null && n < 5; n++) k = `${KEY}-unreadable-${n}`; box!.setItem(k, text); this.notice = 'Saved rides could not be read. A copy was kept and a new save started.' } catch { this.notice = 'Saved rides could not be read, and there was no room to keep a copy. A new save was started.' } }
    if (!this.data.settings.calm && typeof matchMedia !== 'undefined' && !text && matchMedia('(prefers-reduced-motion: reduce)').matches) this.data.settings.calm = true
    this.set = JSON.stringify(this.data.settings)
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
    } catch { this.problem = 'This browser will not save any more. Export routes you want to keep.' }
  }
  forget(id: string) { this.data.gone = [...this.data.gone, id].slice(-200); this.data.routes = this.data.routes.filter((r) => r.id !== id); this.write() }
  /** Another tab saved since we did: keep what both know. */
  private merge(text: string) {
    let theirs: Saved
    try { theirs = JSON.parse(text); if (theirs.version !== 1) return; theirs = tidy({ ...fresh(), ...theirs }) } catch { return }
    const join = <T>(a: T[], b: T[], key: (x: T) => string) => { const have = new Set(b.map(key)); return [...a.filter((x) => !have.has(key(x))), ...b] }
    const d = this.data
    if (theirs.dots) d.dots = true
    d.gone = [...new Set([...theirs.gone, ...d.gone])].slice(-200)
    if (JSON.stringify(d.settings) === this.set) Object.assign(d.settings, checked(theirs.settings))
    d.routes = join(theirs.routes ?? [], d.routes, (r) => r.id).filter((r) => !d.gone.includes(r.id))
    d.rides = join(theirs.rides ?? [], d.rides, (r) => r.id).sort((a, b) => a.made.localeCompare(b.made))
    d.pins = join(theirs.pins ?? [], d.pins, (p) => `${p.made}${p.at}`)
    d.ridden = [...new Set([...(theirs.ridden ?? []), ...d.ridden])]; d.found = [...new Set([...(theirs.found ?? []), ...d.found])]
  }
}
