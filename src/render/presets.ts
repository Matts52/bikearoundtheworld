// The choices behind the picture: how much to draw, and what light to draw it in. Plain numbers, so tests can read them.
import type { Shown } from '../world/weather.ts'
import type { Ring } from './shade.ts'
export type Quality = 'low' | 'medium' | 'high' | 'film'
export interface Level {
  /** As the player reads it. */ name: string
  /** Millions of dots shown at most, and the share of the width and height that is drawn, at most and at least: `Pace` moves between them. */ dots: number; drawn: number; least: number
  /** Frames are laid over one another: thin things stand still, and a picture drawn small becomes sharp. */ steady: boolean
  /** Darkening where things touch: how many looks around, 0 for none. */ corners: number
  /** Glow round very bright things, and sharpening. */ glow: number; crisp: number
  /** Maps of the sun's shadow, small and sharp first; none for no shadows. */ rings: Ring[]
  /** Share of the usual distance at which small things are drawn. */ reach: number; /** How far detailed trees and cars go, metres. */ fine: number; sway: boolean
}
export const LEVELS: Record<Quality, Level> = {
  low: { name: 'Low', dots: 1.3, drawn: 0.75, least: 0.5, steady: false, corners: 0, glow: 0, crisp: 0, rings: [], reach: 0.6, fine: 0, sway: false },
  medium: { name: 'Standard', dots: 2.1, drawn: 0.67, least: 0.5, steady: true, corners: 0, glow: 0.06, crisp: 0.5, rings: [{ half: 32, dots: 2048, every: 1 }, { half: 210, dots: 2048, every: 6 }], reach: 0.85, fine: 75, sway: true },
  high: { name: 'High', dots: 3.7, drawn: 0.77, least: 0.5, steady: true, corners: 8, glow: 0.07, crisp: 0.5, rings: [{ half: 16, dots: 2048, every: 1 }, { half: 64, dots: 2048, every: 3 }, { half: 280, dots: 2048, every: 12 }], reach: 1, fine: 90, sway: true },
  film: { name: 'Film', dots: 8.3, drawn: 1, least: 0.67, steady: true, corners: 16, glow: 0.07, crisp: 0.35, rings: [{ half: 16, dots: 4096, every: 1 }, { half: 64, dots: 4096, every: 2 }, { half: 320, dots: 4096, every: 6 }], reach: 1.3, fine: 140, sway: true },
}
export const QUALITIES = Object.keys(LEVELS) as Quality[]

export type Air = 'day' | 'golden' | 'fog' | 'dusk'
/** The photographed skies, by what they are for. The files are named in air.ts. */
export type Photo = 'noon' | 'low' | 'grey' | 'dusk' | 'night'
export interface Sky {
  name: string
  /** Hour of the day, 0 to 24. */ hour: number
  /** The way to the sun, or by night to the moon: east, up, south, one long. */
  sun: [number, number, number]; sunColour: string
  /** Brightness of the sun beside what the photograph measured, 0 when it is down. */ sunPower: number
  /** The two photographs that make the sky, and how much of the second one shows. */
  photos: [Photo, Photo, number]
  /** Brightness of the sky, 1 by day, and how far the lens is open. */ gain: number; exposure: number
  /** Colours to begin with, until the photographs have come. */
  top: string; middle: string; haze: string
  /** Metres at which the air starts to hide things, and at which nearly nothing is left of them. */
  clear: number; hidden: number
  /** 0 by day; 1 when lamps and windows are lit. */
  night: number
  /** What the weather adds; left out on a clear day. */ weather?: Extra
}
/** What weather does beyond changing the light. */
export interface Extra {
  /** How far up the sky the colour of the horizon climbs, 0 to 1. */ murk: number
  /** What the air does to the colour of the light. */ tint: [number, number, number]
  /** A layer of drifting fog or dust. `thick`: how much a metre of it hides, `foot` and `top` in metres: its underside in the west and in the east, and how high it reaches, over sea level where `sea`, else over the ground in the middle of the city. `over`: from where to where, metres east, its underside climbs; beyond, it thins out. */
  bank: { thick: number; foot: [number, number]; top: number; over: [number, number]; sea: boolean } | null
  /** Snow lying, and flakes in the air, 0 to 1. */ white: number; flakes: number
}
const rad = Math.PI / 180, mixed = (a: number, b: number, t: number) => a + (b - a) * t, share = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)))
/** ASSUMED: one day for every city, early in October, when the sun stands at 45 degrees at midday in New York; summer time, so midday is a little before one. */
const TILT = -5 * rad, MIDDAY = 12.8
/** Where the sun stands: radians above the horizon, and the way to it as east, up, south. */
export function sunAt(hour: number, lat: number): { up: number; way: [number, number, number] } {
  const h = (hour - MIDDAY) * 15 * rad, l = lat * rad, y = Math.sin(l) * Math.sin(TILT) + Math.cos(l) * Math.cos(TILT) * Math.cos(h)
  return { up: Math.asin(y), way: [-Math.cos(TILT) * Math.sin(h), y, Math.sin(l) * Math.cos(TILT) * Math.cos(h) - Math.cos(l) * Math.sin(TILT)] }
}
/** What goes with a height of the sun in degrees. Between two rows everything is blended. */
const STEPS: { at: number; photo: Photo; gain: number; exposure: number; clear: number; hidden: number; colours: [string, string, string] }[] = [
  { at: -13, photo: 'night', gain: 0.012, exposure: 1.5, clear: 60, hidden: 9000, colours: ['#070b18', '#101a33', '#2a3350'] },
  { at: -6, photo: 'dusk', gain: 0.13, exposure: 1.7, clear: 60, hidden: 8000, colours: ['#2c3f6b', '#5d6791', '#a98a92'] },
  { at: 0, photo: 'dusk', gain: 0.42, exposure: 1.4, clear: 60, hidden: 8000, colours: ['#4a5f8f', '#8a8cad', '#d9a48f'] },
  { at: 5, photo: 'low', gain: 0.7, exposure: 0.95, clear: 60, hidden: 9000, colours: ['#4d7fb4', '#a9bccb', '#efd2ae'] },
  { at: 14, photo: 'noon', gain: 0.85, exposure: 0.76, clear: 80, hidden: 11000, colours: ['#4d82bd', '#a3bfd4', '#e8dcc6'] },
  { at: 30, photo: 'noon', gain: 1, exposure: 0.72, clear: 100, hidden: 12000, colours: ['#3f7fc0', '#8dbde0', '#dfe6e6'] },
]
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), blend = (a: string, b: string, t: number) => '#' + hex(a).map((x, i) => Math.round(mixed(x, hex(b)[i], t)).toString(16).padStart(2, '0')).join('')
/** The sky at an hour of the day in a place so far north. The same hour always gives the same sky: it is a choice, not a forecast. */
export function skyAt(hour: number, lat: number): Sky {
  const { up, way } = sunAt(hour, lat), deg = up / rad, i = Math.max(1, STEPS.findIndex((s) => s.at > deg)), last = deg >= STEPS[STEPS.length - 1].at, b = STEPS[last ? STEPS.length - 1 : i], a = STEPS[last ? STEPS.length - 1 : i - 1], t = share(a.at, b.at, deg)
  const down = deg < -6, across = Math.hypot(way[0], way[2]) || 1, red = share(45, 2, deg)
  return {
    name: down ? 'Night' : deg < 2 ? (hour < MIDDAY ? 'Dawn' : 'Dusk') : deg < 17 ? (hour < MIDDAY ? 'Early morning' : 'Late afternoon') : 'Clear day', hour,
    // The moon is INVENTED: always across from the sun, at the height at which it was photographed.
    sun: down ? [(-way[0] / across) * 0.9, 0.436, (-way[2] / across) * 0.9] : way, sunColour: down ? '#a9c0ff' : blend('#ffffff', '#ff9a55', red), sunPower: down ? 0.4 * share(-6, -12, deg) : share(-1, 5, deg),
    photos: [a.photo, b.photo, t], gain: a.gain * (b.gain / a.gain) ** t, exposure: mixed(a.exposure, b.exposure, t),
    top: blend(a.colours[0], b.colours[0], t), middle: blend(a.colours[1], b.colours[1], t), haze: blend(a.colours[2], b.colours[2], t),
    clear: mixed(a.clear, b.clear, t), hidden: mixed(a.hidden, b.hidden, t), night: share(5, -3, deg),
  }
}
const NOTHING: Extra = { murk: 0, tint: [1, 1, 1], bank: null, white: 0, flakes: 0 }, EVERYWHERE: [number, number] = [1e6, 2e6]
/** Metres before the rider in which the drifting layer hides nothing. */
export const NEAR_BANK = 60
/** The same hour in other weather. INVENTED, all numbers tuned by eye; none may hide what a rider must see in time (tests/weather.test.ts). */
/** Darker than this and the bike's lamp comes on. No weather does that by day: one light more means every program is made anew. */
export const DIM = 0.3
export function weathered(s: Sky, { sort, much }: Pick<Shown, 'sort' | 'much'>): Sky {
  if (sort === 'clear') return s
  const m = share(0, 1, much), [a, b, t] = s.photos, main = t < 0.5 ? a : b
  /** So much of the overcast photograph, and of its colours until it has come. */
  const grey = (k: number): Partial<Sky> => (k <= 0 ? {} : { photos: [main, 'grey', k], top: blend(s.top, '#c3ccd0', k), middle: blend(s.middle, '#ced5d7', k), haze: blend(s.haze, '#d6dbdb', k) })
  const air = (clear: number, hidden: number) => ({ clear: Math.min(s.clear, clear), hidden: Math.min(s.hidden, hidden) })
  if (sort === 'cloud') { const k = mixed(0.5, 1, m); return { ...s, ...grey(k), ...air(100, mixed(11000, 6000, m)), name: 'Overcast', sunPower: s.sunPower * (1 - k) ** 1.3, gain: s.gain * mixed(1, 0.85, m), night: Math.max(s.night, 0.2 * m) } }
  // The layer is measured from one height, that of the middle of the city: riders on San Francisco's higher hills are above it and have only the general haze.
  if (sort === 'fog') return { ...s, ...grey(1), ...air(100, mixed(3000, 750, m)), name: 'Fog', sunPower: 0, gain: s.gain * 0.8, exposure: s.exposure * 1.1, night: Math.max(s.night, DIM), weather: { ...NOTHING, murk: mixed(0.4, 1, m), bank: { thick: mixed(0.0004, 0.0022, m), foot: [-60, -60], top: 26, over: EVERYWHERE, sea: false } } }
  if (sort === 'hills') return { ...s, ...air(100, mixed(10000, 5500, m)), name: 'Fog over the hills', sunPower: s.sunPower * mixed(1, 0.8, m), weather: { ...NOTHING, murk: 0.12 * m, bank: { thick: mixed(0.003, 0.0062, m), foot: [mixed(130, 45, m), mixed(210, 95, m)], top: 330, over: [-4200, -450], sea: true } } }
  if (sort === 'snow') { const k = mixed(0.6, 1, m); return { ...s, ...grey(k), ...air(90, mixed(5000, 900, m)), name: 'Snow', sunPower: s.sunPower * (1 - k) ** 1.3, gain: s.gain * 0.85, exposure: s.exposure * 0.94, night: Math.max(s.night, 0.25 * m), weather: { ...NOTHING, murk: mixed(0.15, 0.7, m), tint: [0.97, 1, 1.05], white: mixed(0.6, 1, m), flakes: m } } }
  return { ...s, ...grey(0.45 * m), ...air(70, mixed(6500, 1500, m)), name: 'Dust', sunPower: s.sunPower * mixed(0.9, 0.5, m), sunColour: blend(s.sunColour, '#ffc98a', 0.6 * m),
    haze: blend(s.haze, '#d8c19a', m), weather: { ...NOTHING, murk: mixed(0.3, 0.9, m), tint: [mixed(1.04, 1.12, m), mixed(0.97, 0.91, m), mixed(0.78, 0.52, m)], bank: { thick: mixed(0.0002, 0.0011, m), foot: [-60, -60], top: 70, over: EVERYWHERE, sea: false } } }
}
/** The hour that each of the four named lights stands for. */
export const HOURS: Record<Air, number> = { day: 15, golden: 17, fog: 12, dusk: 18.75 }
/** One of the four named lights, as it is in a place so far north. */
export function named(a: Air, lat: number): Sky {
  const s = skyAt(HOURS[a], lat), name = { day: 'Clear day', golden: 'Late afternoon', fog: 'Fog', dusk: 'Dusk' }[a]
  return a !== 'fog' ? { ...s, name } : { ...s, name, photos: ['grey', 'grey', 0], sunPower: 0, gain: 0.8, exposure: 0.8, top: '#c3ccd0', middle: '#ced5d7', haze: '#d6dbdb', clear: 100, hidden: 1500, night: 0.3 }
}
export const SKIES: Record<Air, Sky> = { day: named('day', 40.7), golden: named('golden', 40.7), fog: named('fog', 40.7), dusk: named('dusk', 40.7) }
export const AIRS = Object.keys(SKIES) as Air[]

/** How much a thing keeps of its own colour through the air at a distance, 0 to 1. The same sum as `veil` in air.ts. */
export const seen = (s: Sky, metres: number) => Math.exp((-3 * Math.max(0, metres - s.clear)) / (s.hidden - s.clear))

/** Graphics built into the processor, by what WebGPU says of them: Intel's own but its separate cards, and AMD's older kind. ASSUMED from the names; anything else is found out by riding (`Struggle`). */
const builtIn = (vendor = '', architecture = '') => (vendor === 'intel' && !/hpg|12hp/.test(architecture)) || (vendor === 'amd' && /^gcn/.test(architecture))
/** `memory`: GB, where the browser says it, 8 at most. */
/** A first pick for a machine nobody has asked about, from the little a browser tells. */
export function firstPick(about: { webgpu: boolean; cores: number; software: boolean; memory?: number; vendor?: string; architecture?: string }): Quality {
  if (about.software || about.cores <= 2 || (about.memory ?? 8) <= 4) return 'low'
  if (builtIn(about.vendor, about.architecture)) return 'medium'
  return about.webgpu && about.cores >= 8 ? 'high' : 'medium'
}
/** Watches frame times and steps down when a machine cannot keep up. It never steps up, so it cannot swing to and fro. */
export class Tuner {
  level: Quality
  private times: number[] = []
  constructor(level: Quality) { this.level = level }
  /** Takes one frame's time in milliseconds. Returns true when the level has just changed. */
  add(ms: number): boolean {
    if (ms > 250) return false // the tab was hidden, or something was loading
    this.times.push(ms)
    if (this.times.length < 90) return false
    const middle = this.times.slice(20).sort((a, b) => a - b)[35]
    this.times = []
    if (middle <= 21 || this.level === 'low') return false
    this.level = this.level === 'film' ? 'high' : this.level === 'high' ? 'medium' : 'low'
    return true
  }
}
/** Whether a machine cannot keep up while riding: about 12 seconds without a rest at under 28 frames a second, or at under 36 where script is what takes the time.
 * A browser that saves the battery holds a fast machine at 30, and that is not a struggle. `Pace` has drawn as small as it may by then. */
export class Struggle {
  private gaps: number[] = []; private work: number[] = []; private slow = 0
  /** Takes the time since the last frame and the script's part of it, milliseconds. */
  add(gap: number, script: number): boolean {
    if (gap > 250) return false
    this.gaps.push(gap); this.work.push(script); if (this.gaps.length < 90) return false
    const middle = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1], g = middle(this.gaps), s = middle(this.work); this.gaps = []; this.work = []
    this.slow = g > 35 || (g > 28 && s > 18) ? this.slow + 1 : 0
    if (this.slow < 4) return false
    this.slow = 0; return true
  }
}
/** Shares of the width and height a picture is drawn at. */
export const SHARES = [0.5, 0.58, 0.67, 0.77, 0.88, 1]
/** Holds the frame rate by drawing smaller, and goes back up when there is time to spare. Going up again waits longer each time it was wrong, so the picture does not swing. */
export class Pace {
  share = 1
  private gaps: number[] = []; private work: number[] = []; private calm = 0; private wait = 4; private rose = false
  private least = 0.5; private most = 1
  /** Starts at the best a level allows. */
  set(level: Level) { this.least = level.least; this.most = this.share = level.drawn; this.gaps = []; this.work = []; this.calm = 0; this.wait = 4; this.rose = false }
  /** Takes the time since the last frame and the script's part of it, milliseconds. `every`: the time between frames as the player chose it, when that is longer than a sixtieth of a second. True when the share has just changed. */
  add(gap: number, script: number, every = 0): boolean {
    if (gap > 250) return false
    const slack = Math.max(1, every / (1000 / 60)); gap /= slack; script /= slack
    this.gaps.push(gap); this.work.push(script); if (this.gaps.length < 60) return false
    const middle = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1], g = middle(this.gaps), s = middle(this.work), i = SHARES.indexOf(this.share); this.gaps = []; this.work = []
    // A slow script is not mended by drawing fewer dots.
    if (g > 18.5 && s < g * 0.7) { if (this.rose) this.wait = Math.min(64, this.wait * 2); this.rose = false; this.calm = 0; if (this.share <= this.least) return false; this.share = SHARES[i - 1]; return true }
    if (g < 17.4) { if (++this.calm < this.wait) return false; this.calm = 0; if (this.share >= this.most) { this.rose = false; return false } this.share = SHARES[i + 1]; this.rose = true; return true }
    this.calm = 0; return false
  }
}
