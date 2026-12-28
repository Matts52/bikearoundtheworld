// What the streets of each city are like: how full, how many vans and buses, how quick drivers are with the horn, and whether people stand about.
// ALL OF IT IS ASSUMED: judged from what these cities are known for, not counted. It changes the look of a ride and never the stress of a street.
export interface Town {
  /** Times the number the player asked for in Settings. */
  cars: number; bikes: number; people: number
  /** Shares of the motor traffic. Buses only on busy streets. Taxis are a matter of paint, and are chosen by the drawing (src/render/vehicles.ts). */
  vans: number; buses: number
  /** Seconds that a driver waits behind a rider who is in the way before using the horn. */
  horn: number
  /** Share of the people on foot who stand or sit rather than walk. */
  standing: number
  /** People sit on the steps of the houses. */
  steps: boolean
}
const USUAL: Town = { cars: 1, bikes: 1, people: 1, vans: 0.17, buses: 0.05, horn: 5, standing: 0.2, steps: false }
const TOWNS: Record<string, Partial<Town>> = {
  'new-york': { cars: 1.15, people: 1.4, vans: 0.24, buses: 0.06, horn: 2.5, standing: 0.28, steps: true },
  saskatoon: { cars: 0.7, bikes: 0.6, people: 0.5, vans: 0.12, buses: 0.04, horn: 8, standing: 0.12 },
  baku: { cars: 1.1, bikes: 0.5, people: 1.2, vans: 0.14, buses: 0.07, horn: 2.5, standing: 0.3 },
}
/** A city by its id. One that is not listed, or a made one in a test, is like San Francisco. */
export const townOf = (id?: string): Town => ({ ...USUAL, ...(id ? TOWNS[id] : undefined) })
