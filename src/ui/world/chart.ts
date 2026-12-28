// Where things are on the world map. The whole earth is one wide in Mercator's projection, x to the east and y to the south; longitude 180 west is x 0.
/** What is on the screen: its middle, and the share of the earth that its width shows. */
export interface Cam { x: number; y: number; w: number }
export const xOf = (lon: number) => lon / 360 + 0.5
export const yOf = (lat: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)
/** How wide the three closer pictures of a city are, in degrees of longitude, and as many kilometres high (pipeline/stock/steps/world.ts). */
export const BOXES = [['wide', 36], ['near', 6], ['close', 0.8]] as const
/** The middle of those pictures. A city that has none flies down through the world picture and cloud. */
export const MIDDLES: Record<string, [number, number]> = { 'sf-wiggle': [-122.4331, 37.77], saskatoon: [-106.657, 52.126], 'new-york': [-73.985, 40.715], baku: [49.845, 40.375] }

const TOP = yOf(80), LOW = yOf(-62)
/** Keeps the earth over the whole window. `tall`: height by width. */
export function held(c: Cam, tall: number): Cam {
  const w = Math.min(Math.max(c.w, 0.03), 1, (LOW - TOP) / tall), half = (w * tall) / 2
  return { x: ((c.x % 1) + 1) % 1, y: Math.min(LOW - half, Math.max(TOP + half, c.y)), w }
}
/** The view that holds all these places, with room around them. */
export function around(places: [number, number][], tall: number): Cam {
  const xs = places.map((p) => xOf(p[0])), ys = places.map((p) => yOf(p[1])), wide = Math.max(...xs) - Math.min(...xs), high = Math.max(...ys) - Math.min(...ys)
  // A little north of the middle: more land.
  return held({ x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 + 0.035, w: Math.max(wide * 1.42, (high * 2.2) / tall, 0.2) }, tall)
}
/** Where a place is on the screen, as shares of its width and height from the top left. The copy of the earth nearest to the middle counts. */
export function seen(c: Cam, tall: number, lon: number, lat: number): [number, number] {
  let dx = xOf(lon) - c.x; dx -= Math.round(dx)
  return [0.5 + dx / c.w, 0.5 + (yOf(lat) - c.y) / (c.w * tall)]
}
/** How far apart two pins at the edge stand, in pixels: enough for a thumb. */
const APART = 44
/** Where each pin stands on the screen. A place out of view waits at the edge on its side, so that every city can be pressed whatever the window shows. `room`: left, top, right and bottom of the space for pins. */
export function stand(places: { x: number; y: number }[], [left, top, right, bottom]: [number, number, number, number]): { x: number; y: number; away: boolean }[] {
  const all = places.map(({ x, y }) => { const u = Math.min(right, Math.max(left, x)), v = Math.min(bottom, Math.max(top, y)); return { x: u, y: v, away: u !== x || v !== y } })
  const put = all.filter((p) => !p.away)
  for (const p of all) if (p.away) {
    // Along the edge, towards its middle, until it is clear of the others.
    const side = p.x === left || p.x === right, k = side ? 'y' : 'x', way = p[k] < (side ? top + bottom : left + right) / 2 ? 1 : -1
    for (let hit; (hit = put.find((o) => Math.hypot(o.x - p.x, o.y - p.y) < APART - 0.01)); ) p[k] = hit[k] + way * APART
    put.push(p)
  }
  return all
}
/** Where the sun stands overhead when a clock at `lon` shows `hour`, by the sun and not by time zones. */
export const sunAt = (lon: number, hour: number) => ((((lon - (hour - 12) * 15 + 180) % 360) + 360) % 360) - 180

/** The way down: seconds until most of it is done, and how wide the last view is. */
const SECONDS = 5.2, LAST = 0.42 / 360
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10))
/** The view `t` seconds into a flight from `from` to a city. It never quite arrives: loading may take longer than the way. */
export function flight(from: Cam, lon: number, lat: number, t: number): Cam & { tilt: number } {
  const part = 0.93 * ease(t / SECONDS) + 0.07 * (1 - Math.exp(-Math.max(0, t - SECONDS * 0.7) / 9))
  const w = Math.exp(Math.log(from.w) + (Math.log(LAST) - Math.log(from.w)) * part), off = (w / from.w) * (1 - ease(t / (SECONDS * 0.62)))
  let dx = from.x - xOf(lon); dx -= Math.round(dx)
  return { x: xOf(lon) + dx * off, y: yOf(lat) + (from.y - yOf(lat)) * off, w, tilt: ease((part - 0.45) / 0.55) }
}
