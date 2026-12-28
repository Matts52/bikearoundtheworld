// The ride and the flight over the city together: up from the bike, down to a street, and the arrival from high above. The game holds one of these and asks it in a few places.
import type { FarFiles } from '../render/far.ts'
import type { Look } from '../render/view.ts'
import type { Vec } from '../geo/coords.ts'
import { Flight } from './flight.ts'
import type { Game } from './game.ts'

export class Sky {
  readonly flight: Flight
  private game: Game
  private files: (() => Promise<FarFiles>) | null = null
  private coming: Promise<boolean> | null = null
  private from: 'riding' | 'title' = 'riding'
  constructor(game: Game) { this.game = game; const { city } = game; this.flight = new Flight((x, y) => city.ground.height(x, y), city.info.bounds) }
  /** Says where the city from above is fetched from. */
  source(get: (name: string, seconds: number) => Promise<Response>, open: (r: Response) => Promise<ArrayBuffer>, hash: string) {
    const picture = (n: string) => get(`${n}?${hash}`, 60).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' }))
    this.files = async () => { const [data, near, wide, wet] = await Promise.all([get(`overview.bin?${hash}`, 60).then(open), picture('above-near.avif'), picture('above-wide.avif'), picture('above-wet.webp')]); return { data, near, wide, wet } }
  }
  /** Fetches the city from above, once. It serves the map one flies over and the skyline of every ride. False where there is none. */
  fetch(): Promise<boolean> { return (this.coming ??= (this.files ? this.files().then((f) => this.game.view.overlook(f)).then(() => true) : Promise.resolve(false)).catch((e) => { console.warn('No city from above', e); return false })) }
  get ready() { return this.game.view.far !== null }

  /** Lifts the camera from the rider over the whole city. The ride stands still meanwhile. */
  rise(): boolean {
    const { game, flight } = this
    if (!this.ready || flight.up || game.busy || (game.state !== 'riding' && game.state !== 'title' && game.state !== 'paused')) return false
    this.from = game.state === 'title' ? 'title' : 'riding'; flight.ready = true; flight.rise(game.view.home, game.settings.calm); game.setState('map'); return true
  }
  /** Down again: to where the rider was, or with a place, to the nearest street there. False if there is no street. */
  async land(where: Vec | null = null, name = 'Free ride', look?: number): Promise<boolean> {
    const { game, flight } = this
    if (game.state !== 'map' || flight.way === 'landing' || (where && !game.snap(where))) return false
    flight.ready = !where; flight.land(game.settings.calm)
    if (where) { const begun = game.begin(where, name, false, look ?? flight.pose.turn); game.view.cut(); await begun } else { await flight.landed(); game.view.cut(); game.setState(this.from) }
    return true
  }
  /** Opens a city from over its roofs and glides down to the first street in under three seconds: the world map has flown most of the way already. Any key or press cuts it short.
   * True as soon as the picture can be shown; the ride begins when the eye is down. Without the city from above, or if that is slow to come, it starts at the street. */
  async arrive(where: Vec, name: string, look?: number): Promise<void> {
    const { game, flight } = this, calm = game.settings.calm, there = await Promise.race([this.fetch(), new Promise<boolean>((ok) => setTimeout(() => ok(false), 6000))])
    if (!there || calm) return game.begin(where, name, false, look)
    flight.start(where, look ?? Math.PI / 2, calm, 1300); flight.ready = false; game.setState('map')
    void game.begin(where, name, false, look); game.view.cut(); flight.land(calm, 2.6)
    const cut = () => flight.hurry(); addEventListener('keydown', cut); addEventListener('pointerdown', cut)
    void flight.landed().then(() => { removeEventListener('keydown', cut); removeEventListener('pointerdown', cut) })
  }
  /** Before the ride goes on below: waits until the camera is there. */
  async down() { if (this.flight.up) { this.flight.ready = true; await this.flight.landed(); this.game.view.cut() } }
  /** Where the picture is taken from this frame, if not from the bike. */
  aim(look: Look, dt: number): Look { const above = this.flight.step(dt, this.game.view.home); if (above) look.above = above; return look }
}
