// Keeps the part of the city around the rider open: walls, parked cars and trees come in square tiles, and go again when left behind.
import type { Vec } from '../geo/coords.ts'
import type { City } from '../world/city.ts'
import type { PackTile } from '../world/pack.ts'

/** Metres from the rider: tiles this near must be there before the ride goes on, are fetched, and are let go. */
const MUST = 160 /* a building can reach this far out of its own tile */, FETCH = 950, KEEP = 1250
const AT_ONCE = 4
export type Fetch = (key: string) => PackTile | Promise<PackTile>
const EMPTY: PackTile = { buildings: [], trees: [] }

export class Nearby {
  /** Set while tiles cannot be fetched. */
  trouble = false
  private city: City
  private fetch: Fetch
  private have: Set<string>
  private there = new Set<string>()
  private coming = new Map<string, Promise<void>>()
  private failed = new Map<string, { times: number; again: number }>()
  private open: (key: string, tile: PackTile) => void
  private close: (key: string) => void
  constructor(city: City, fetch: Fetch, open: (key: string, tile: PackTile) => void, close: (key: string) => void) {
    this.city = city; this.fetch = fetch; this.open = open; this.close = close; this.have = new Set(city.info.tiles.have)
  }
  /** Tiles within some metres of a point, nearest first. */
  private around(p: Vec, reach: number): { key: string; d: number }[] {
    const size = this.city.info.tiles.size, [w, s, e, n] = this.city.info.bounds, out: { key: string; d: number }[] = []
    for (let i = Math.floor(Math.max(w - size, p[0] - reach) / size); i <= Math.floor(Math.min(e + size, p[0] + reach) / size); i++) for (let j = Math.floor(Math.max(s - size, p[1] - reach) / size); j <= Math.floor(Math.min(n + size, p[1] + reach) / size); j++) {
      const d = Math.hypot(Math.max(i * size - p[0], 0, p[0] - (i + 1) * size), Math.max(j * size - p[1], 0, p[1] - (j + 1) * size))
      if (d <= reach) out.push({ key: `${i},${j}`, d })
    }
    return out.sort((a, b) => a.d - b.d || a.key.localeCompare(b.key))
  }
  /** Is everything a rider here could touch open? */
  ready(p: Vec) { return this.around(p, MUST).every((t) => this.there.has(t.key)) }
  /** Asks for what is near and drops what is far. `now` in seconds, for trying again after a failure. */
  update(p: Vec, now: number) {
    const keep = new Set(this.around(p, KEEP).map((t) => t.key))
    for (const key of this.there) if (!keep.has(key)) { this.there.delete(key); this.close(key) }
    for (const key of this.failed.keys()) if (!keep.has(key)) this.failed.delete(key)
    this.trouble = this.failed.size > 0
    for (const { key } of this.around(p, FETCH)) {
      if (this.coming.size >= AT_ONCE) return
      if (this.there.has(key) || this.coming.has(key) || (this.failed.get(key)?.again ?? 0) > now) continue
      this.get(key, now)
    }
  }
  private sooner = new Map<string, Promise<PackTile>>()
  /** Asks for the tiles round a place where a ride will start, before there is anything to stand them in. */
  expect(p: Vec, reach: number) {
    for (const { key } of this.around(p, reach)) if (this.have.has(key) && !this.there.has(key) && !this.sooner.has(key)) { const got = this.fetch(key); if (got instanceof Promise) { got.catch(() => {}); this.sooner.set(key, got) } }
  }
  private get(key: string, now: number): Promise<void> | void {
    const put = (tile: PackTile) => { this.there.add(key); this.failed.delete(key); this.trouble = this.failed.size > 0; this.open(key, tile) }
    const got = this.sooner.get(key) ?? (this.have.has(key) ? this.fetch(key) : EMPTY); this.sooner.delete(key)
    if (!(got instanceof Promise)) return put(got)
    const job = got.then(put, () => { const times = (this.failed.get(key)?.times ?? 0) + 1; this.failed.set(key, { times, again: now + Math.min(20, 2 ** times) }); this.trouble = true }).finally(() => this.coming.delete(key))
    this.coming.set(key, job)
    return job
  }
  /** Waits for everything within some metres, trying a few times. False if some of it could not be had. */
  async settle(p: Vec, reach: number): Promise<boolean> {
    const missing = () => this.around(p, reach).filter((t) => !this.there.has(t.key))
    for (let i = 0; i < 4 && missing().length; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 500 * i))
      await Promise.all(missing().map((t) => this.coming.get(t.key) ?? this.get(t.key, performance.now() / 1000)))
    }
    return !missing().length
  }
}
