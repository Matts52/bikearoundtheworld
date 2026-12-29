// What the weather can be, and what each city has of its own. Only drawing reads it: nothing here slows the bike or changes who else is on the street.
// JUDGED from general knowledge of each city, not from weather records. It is a choice, not a forecast.
import type { Vec } from '../geo/coords.ts'
import { inside } from '../geo/polyline.ts'

/** What the player may choose in any city. */
export const WEATHERS = ['clear', 'cloud', 'fog', 'snow', 'dust'] as const
export type Weather = (typeof WEATHERS)[number]
/** hills: fog that comes in high from the west and spills over the hills, while the streets below stay clear. */
export type Sort = Weather | 'hills'
export interface OwnWeather {
  sort: Sort
  /** As the settings say it. */ said: string
  /** The part of the city with steam pipes under its streets: corners by longitude and latitude. */ steam?: Vec[]
}
/** What is to be drawn. `much`: how strong, 0 to 1. */
export interface Shown { sort: Sort; much: number; steam: boolean }
export const CLEAR: Shown = { sort: 'clear', much: 0, steam: false }
export const LEAST = 0.2

export const OWN: Record<string, OwnWeather> = {
  'sf-wiggle': { sort: 'hills', said: 'fog rolls in from the ocean and over the hills' },
  // ASSUMED: all of Manhattan on this map. The steam company serves it from the Battery to 96th Street; which streets here have a pipe we have not looked up. None in Brooklyn.
  'new-york': { sort: 'clear', said: 'clear, with steam from the streets of Manhattan', steam: [[-74.03, 40.695], [-73.9995, 40.7035], [-73.9895, 40.7078], [-73.9765, 40.7093], [-73.971, 40.72], [-73.9705, 40.75], [-74.03, 40.75]] },
  saskatoon: { sort: 'snow', said: 'winter, with snow on the ground and in the air' },
  baku: { sort: 'dust', said: 'dusty haze off the dry land' },
}
export const ownWeather = (city: string): OwnWeather => OWN[city] ?? { sort: 'clear', said: 'clear' }
/** What to draw in a city, from what the player chose there, or its own weather when they chose nothing. */
export const shownIn = (city: string, choice: Weather | undefined, much: number, steam: boolean): Shown => { const own = ownWeather(city); return { sort: choice ?? own.sort, much, steam: steam && own.steam !== undefined } }
export const steams = (city: string, at: Vec): boolean => { const { steam } = ownWeather(city); return steam !== undefined && inside(at, steam) }
