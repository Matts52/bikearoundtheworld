// The ride: one fixed-step world, and the player's free place in it. Nothing here tells the player where to go or what not to do.
import { Sound } from '../audio/sound.ts'
import { projection, type Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, Grid, Line } from '../geo/polyline.ts'
import type { Look, Pose } from '../render/view.ts'
import { View } from '../render/view.ts'
import { type Air, firstPick, type Quality, Struggle, Tuner } from '../render/presets.ts'
import { type Bike, glance, type Input, newBike, REST, stepBike } from '../sim/bike.ts'
import { Pilot } from '../sim/pilot.ts'
import { type Light, light } from '../sim/signals.ts'
import { townOf } from '../sim/town.ts'
import { Traffic } from '../sim/traffic.ts'
import { EDGE, snap, wander, type Way, wayThrough } from '../sim/way.ts'
import { pullIn } from '../world/area.ts'
import { cityOf, HOME } from '../world/cities.ts'
import { type City, openCity } from '../world/city.ts'
import type { Dir, Edge, OnStreet } from '../world/graph.ts'
import { apart } from '../world/ground.ts'
import { masonryOf } from '../world/masonry.ts'
import { noLight } from '../world/mouths.ts'
import { type PackInfo, type PackTile, type Tall, unpackGrids } from '../world/pack.ts'
import { foundIds, type Place } from '../world/places.ts'
import { outOfBox, Solid } from '../world/solid.ts'
import { shownIn } from '../world/weather.ts'
import { Controls } from './input.ts'
import { Names } from './names.ts'
import { type Fetch, Nearby } from './nearby.ts'
import { Rest, type Scene } from './rest.ts'
import { type Action, type Amount, type Life, mark, type Ride, Store } from './save.ts'
import { Search } from './search.ts'
import { Sky } from './sky.ts'

const STEP = 1 / 60
const FETCHING = 'Fetching the streets around you'
/** A ride starts when everything this near is there, metres. The rest comes while riding. */
const START = 450, SLOW = 15_000
/** How many are kept near the rider. ASSUMED, not taken from counts. */
const CROWD: Record<Life, Record<Amount, number>> = { cars: { off: 0, light: 35, normal: 80, heavy: 140 }, bikes: { off: 0, light: 8, normal: 14, heavy: 22 }, people: { off: 0, light: 35, normal: 90, heavy: 160 } }
/** INVENTED: what someone on foot says when a bike brushes them. */
const HEY = ['Hey, I\'m walking here!', 'Watch it!', 'Whoa, easy!', 'Excuse me!', 'Mind the bike!']
/** The light the picture falls back on at an hour, until the sky has every hour of its own. */
export const airAt = (hour: number): Air => (hour >= 7.5 && hour < 17 ? 'day' : hour >= 6 && hour < 19 ? 'golden' : 'dusk')
/** Milliseconds a note stays on screen: the longer, the longer. */
export const upFor = (text: string) => 2600 + text.length * 50

export type State = 'loading' | 'title' | 'map' | 'riding' | 'paused' | 'photo'
export interface Hud {
  /** Metres a second; below 0 rolling back. */
  speed: number
  /** As the map names them: put them through `names` before showing. `at`: the nearest cross street. `area`: the neighbourhood. '' where there is none to say. */
  street: string; at: string; area: string
  /** The light ahead, for information: nothing happens to who rides through. */
  signal: { light: Light; metres: number } | null
  /** Places found in this city, of how many. */
  found: number; places: number
}
export interface Note { id: number; text: string; kind: 'info' | 'found' | 'said' }

export class Game {
  readonly city: City
  readonly search: Search
  readonly store: Store
  /** What to call streets and places on screen. Everything else keeps the map's own names. */
  readonly names: Names
  readonly controls: Controls
  readonly sound = new Sound()
  readonly solid: Solid
  /** The flight over the city, up from the bike and down again. */
  readonly sky: Sky
  readonly nearby: Nearby
  /** The chosen list of places worth finding. Shops are for search and signs, not for finding. */
  readonly places: Place[]
  private found: Set<string>
  view!: View
  state: State = 'loading'
  bike: Bike
  traffic: Traffic
  hud: Hud = { speed: 0, street: '', at: '', area: '', signal: null, found: 0, places: 0 }
  notes: Note[] = []
  ride: Ride | null = null
  on: OnStreet | null = null
  dir: Dir = 1
  /** Share of each street ridden, by edge. */
  readonly ridden = new Map<number, number>()
  /** Milliseconds of script in each of the last frames, for the measuring scripts. */
  frames: number[] = []
  /** The state changed, or a street became known. */
  onChange: () => void = () => {}
  onMenu: (what: 'map' | 'back') => void = () => {}
  /** Nobody is at the bars: the ride behind the title. */
  auto = false
  /** Settings are open: the title screen shows the camera being chosen instead of its own. */
  choosing = false
  private seed: number
  private pilot: Pilot | null = null
  private bank = 0
  private tick = 0
  private last = 0
  private beat = 0
  private told = new Map<string, number>()
  private cells: Set<string>
  private edgeCells = new Map<number, string[]>()
  private cellEdges = new Map<string, number[]>()
  private stairs = new Grid<{ line: Line }>(30)
  private rough = 0
  /** Steps spent pedalling without getting anywhere, and the way to turn out of it. */
  private jam = 0
  /** Where the bike last got a foot further while pedalling, and for how many steps it has not since. */
  private foot: Vec = [0, 0]
  private idle = 0
  private out = 1
  private noteId = 0
  private cool = 0
  /** Metres of this ride that the save has counted already. */
  private kept = 0
  /** Starts asked for, whether the last one is still fetching, and steps spent waiting for streets. */
  private begun = 0
  private starting = false
  private held = 0
  private picture = false
  /** Whether there is anything new to draw. */
  private readonly rest = new Rest()
  /** Milliseconds between pictures as the player chose, 0 for the screen's own. The page's loop keeps to it. */
  every = 0
  private readonly geo

  constructor(city: City, store: Store, seed: number, fetch: Fetch) {
    this.city = city; this.store = store; this.names = new Names(city, () => this.settings.names); this.seed = seed; this.geo = projection(city.info.origin)
    this.places = city.streets.places.filter((p) => p.find)
    if (this.id === HOME) store.data.found = foundIds(store.data.found, this.places) // names alone are from before there was a second city
    this.found = new Set(store.data.found); this.search = new Search(city)
    this.solid = new Solid(city.graph, city.info.tiles.size, undefined, city.ground, city.streets.areas, masonryOf(city), city)
    this.nearby = new Nearby(city, fetch, (key, tile) => this.view.raise(key, tile, this.solid.open(key, tile)), (key) => { this.solid.close(key); this.view.raze(key) })
    this.bike = newBike([0, 0], 0); this.traffic = new Traffic(city.graph, seed, 0, 0, 0, city.ground)
    this.sky = new Sky(this)
    this.controls = new Controls(window, () => store.data.settings)
    this.controls.onAction = (a) => this.act(a); this.controls.onPicture = () => { this.picture = true }
    for (const w of city.streets.walks) if (w.kind === 'steps' && w.pts.length > 1) { const xs = w.pts.map((p) => p[0]), ys = w.pts.map((p) => p[1]); this.stairs.add({ line: new Line(w.pts) }, Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2) }
    this.cells = new Set(store.data.ridden)
    for (const e of city.graph.edges) if (e.src.kind === 'street' || e.src.kind === 'path') {
      const n = Math.max(1, Math.round(e.line.length / 12)), list = Array.from({ length: n }, (_, i) => this.cell(e.line.place(((i + 0.5) * e.line.length) / n).p))
      this.edgeCells.set(e.id, list)
      for (const c of list) { const l = this.cellEdges.get(c); if (!l) this.cellEdges.set(c, [e.id]); else if (!l.includes(e.id)) l.push(e.id) }
    }
    for (const id of this.edgeCells.keys()) this.cover(id)
    this.count()
  }
  static async load(base: string, id: string, store: Store, tell: (part: number, what: string) => Promise<void>, seed?: number): Promise<Game> {
    const get = async (n: string, seconds = 0) => { const r = await fetch(`${base}${id}/${n}`, seconds ? { signal: AbortSignal.timeout(seconds * 1000) } : {}); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error('missing-pack'); return r }
    await tell(0.05, `Fetching ${cityOf(id).name}`)
    // Streets, records and heights are compressed in the pack. Some servers undo that on the way, so look before unpacking.
    const heights = async (r: Response) => { const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b }
    const text = (b: ArrayBuffer) => JSON.parse(new TextDecoder().decode(b))
    const [info, streets, data, ground, far] = await Promise.all([get('pack.json').then((r) => r.json()), get('streets.json').then(heights).then(text), get('city.json').then(heights).then(text), get('ground.bin').then(heights), get('far.bin').then((r) => r.arrayBuffer())])
    await tell(0.35, 'Connecting the lanes')
    // In three pieces, so that the page is never still for long: the heights, the lanes, and what the game makes of them.
    const breath = () => new Promise((done) => setTimeout(done, 0)), grids = unpackGrids(new Int16Array(ground), (info as PackInfo).ground); await breath()
    const city = openCity(info, streets, data, grids, far); await breath()
    const game = new Game(city, store, seed ?? 1, (key) => get(`tiles/${key}.json?${info.hash}`, 10).then((r) => r.json() as Promise<PackTile>))
    game.sky.source(get, heights, info.hash)
    if ((info as PackInfo).skyline) game.tall = () => get(`skyline.json?${info.hash}`, 30).then((r) => r.json() as Promise<Tall[]>)
    return game
  }
  /** Fetches the skyline. It is wanted only once something is on the screen, and a ride without it is still a ride. */
  private tall: (() => Promise<Tall[]>) | null = null
  private async raiseSkyline() {
    const get = this.tall
    this.tall = null
    if (get) try { const tall = await get(); await new Promise((done) => setTimeout(done, 1500)) /* after the first moments of the ride, which have enough to do */; this.view.rise(tall) } catch { this.tall = get }
  }
  async show(canvas: HTMLCanvasElement, webgl: boolean, base: string, tell: (part: number, what: string) => Promise<void>) {
    this.view = new View(this.city, canvas, webgl, base); await this.view.open(tell, this.solid.rails); this.rename()
    this.view.eye.sight = (a, b, z) => this.solid.sight(a, b, z); this.controls.attach(canvas)
    this.tuner = new Tuner(this.store.data.pick ?? this.guess())
  }
  private guess() { return firstPick({ webgpu: this.view.backend === 'WebGPU', cores: navigator.hardwareConcurrency || 4, software: this.view.software, memory: (navigator as { deviceMemory?: number }).deviceMemory, ...this.view.chip }) }
  /** Automatic was chosen anew: forget what it had come down to, and find out again. */
  repick() { delete this.store.data.pick; this.tuner = new Tuner(this.guess()); this.struggle = new Struggle() }
  private struggle = new Struggle()
  /** Riding on a machine that cannot keep up: straight to the lightest picture. One change stops the picture for about a second on a slow machine, and a change to the level between stopped it for fifteen. */
  private ease(gap: number) {
    if (this.starting || this.state !== 'riding' || this.settings.quality !== 'auto' || this.picked === 'low' || !this.struggle.add(gap, this.frames.at(-1) ?? 0)) return
    this.tuner = new Tuner('low'); this.store.data.pick = 'low'; this.store.write()
    this.say('A simpler picture from here on, to keep the ride smooth. Settings has the others.', 'info', 'ease', 0)
  }
  private tuner = new Tuner('high')
  /** How much is drawn: the player's choice, or the game's pick for this machine. */
  get quality(): Quality { return this.settings.quality === 'auto' ? this.picked : this.settings.quality }
  /** What Automatic picks on this machine, whether or not it is chosen. */
  get picked(): Quality { return this.tuner.level }
  get settings() { return this.store.data.settings }
  /** A ride is being made ready: its streets are still being fetched or drawn. */
  get busy() { return this.starting }
  /** The city's id, as saved things are marked with it. */
  get id() { return this.city.settings.id }
  get units() { return this.store.units(this.id) }
  /** Is that street on the level the rider is on? */
  private level = (e: Edge, p: Vec = this.bike.p) => this.city.ground.level(e.id, p, this.bike.z)
  local(at: [number, number]): Vec { return this.geo.toLocal(at[0], at[1]) }
  world(p: Vec): [number, number] { const [lon, lat] = this.geo.toLonLat(p[0], p[1]); return [Number(lon.toFixed(6)), Number(lat.toFixed(6))] }
  /** The nearest street or path to ride on, or null far from any. */
  snap(p: Vec, z?: number) { return snap(this.city, p, z) }

  // ---------- Starting and stopping
  /** On the nearest street to a place, on the side where one rides, facing nearest to `look`, radians, if given. */
  private onStreet(at: Vec, look?: number, z?: number): { p: Vec; heading: number; z: number } | null {
    const { graph, ground } = this.city, s = this.snap(at, z)
    if (!s) return null
    const { edge: e } = s, along: Dir = look === undefined || Math.cos(e.line.place(s.s).heading - look) > 0 ? 1 : -1, dir: Dir = graph.bikeMay(e, along) || look !== undefined ? along : along === 1 ? -1 : 1
    const q = e.line.place(clamp(s.s, e.trimA, Math.max(e.trimA, e.line.length - e.trimB)), graph.rideSide(e, dir))
    return { p: q.p, heading: angleDiff(q.heading + (dir === 1 ? 0 : Math.PI), 0), z: ground.on(e.id, q.p) }
  }
  /** Sends for the streets round a place where a ride will soon begin, while the rest of the game gets ready. */
  expect(at: Vec) { const s = this.onStreet(at); if (s) this.nearby.expect(s.p, START) }
  /** Puts the rider on the nearest street to a place and lets them go. With `auto` the bike rides by itself, as behind the title. */
  async begin(at: Vec, name: string, auto = false, look?: number) {
    const start = this.onStreet(at, look)
    if (!start) return
    const { p, heading, z } = start
    this.keepRide()
    const call = ++this.begun // a later start wins over one that is still fetching
    this.starting = true; this.held = 0; this.auto = auto; this.bike = newBike(p, heading, z); this.notes = []; this.told.clear(); this.cool = this.bank = this.tick = this.kept = this.rough = this.jam = this.idle = 0
    this.traffic = new Traffic(this.city.graph, this.seed, 0, 0, 0, this.city.ground); this.crowd(); this.traffic.fill(this.bike)
    const moving = this.warmUp(this.traffic, { ...this.bike, v: 0 }, () => call === this.begun)
    this.pilot = null; if (auto) this.ridePilot()
    this.ride = auto ? null : { id: `${Date.now()}`, name, made: new Date().toISOString(), metres: 0, climb: 0, seconds: 0, path: [this.world(p)], ...mark(this.id) }
    this.controls.resetView(); this.locate(); this.nearby.update(this.bike.p, performance.now() / 1000)
    if (!this.nearby.ready(this.bike.p)) this.say(FETCHING, 'info', 'fetch', 0)
    // On a very slow line, start anyway: the ride waits where walls are missing, and says so.
    let late: ReturnType<typeof setTimeout> | undefined
    const wanted = () => call === this.begun, { up } = this.sky.flight, seen: Look = { ...this.look(), ...(up ? { above: this.view.home } : {}) }
    const fetched = Promise.race([this.nearby.settle(this.bike.p, START), new Promise((ok) => { late = setTimeout(ok, SLOW) })]).then(() => clearTimeout(late))
    await Promise.all([fetched, moving, this.view.settle(this.bike, this.traffic, seen, up ? 5 : 40, fetched, wanted)])
    if (wanted()) await this.sky.down()
    if (call !== this.begun) return
    this.starting = false; if (this.nearby.ready(this.bike.p)) this.notes = this.notes.filter((n) => n.text !== FETCHING)
    this.setState(auto ? 'title' : 'riding'); void this.sky.fetch().then((up) => { if (!up) void this.raiseSkyline() })
    if (!auto) { this.store.data.rodeBefore = true; this.store.write() }
  }
  /** Lets traffic drive for three seconds before anybody sees it, a few steps in each turn of the page. Always the same steps, so the same seed gives the same ride. */
  private async warmUp(traffic: Traffic, bike: Bike, wanted: () => boolean) {
    for (let i = 0; i < 90 && wanted(); i++) { traffic.step(1 / 30, bike); if (i % 10 === 9) await new Promise((ok) => setTimeout(ok)) }
  }
  /** Lets the bike ride by itself: through some places, or wherever the seed leads. False where the streets do not join the places. */
  ridePilot(stops?: Vec[]): boolean {
    const b = this.bike, way = stops ? wayThrough(this.city, stops) : wander(this.city, b.p, b.heading, this.seed + this.tick, 2500, b.z)
    if (!way) return false
    this.pilot = this.pilotFor(way)
    if (stops) { const q = this.pilot.line.place(1); this.bike = newBike(q.p, q.heading, way.z0); this.traffic.fill(this.bike); this.view.cut(); this.locate() }
    return true
  }
  private pilotFor({ pts, z0 }: Way) {
    const { graph, ground } = this.city, line = new Line(pts), n = Math.max(1, Math.ceil(line.length / 4)), z = ground.follow(Array.from({ length: n + 1 }, (_, i) => line.place((line.length * i) / n).p), z0)
    return new Pilot(graph, pts, (e, p, s) => ground.level(e, p, z[Math.min(n, Math.round((s / line.length) * n))]))
  }
  /** Tells the streets how full to be. The settings can change at any moment, here or in another tab, and count as part of what the player does. */
  private crowd() { const s = this.settings, t = townOf(this.id); this.traffic.cars = Math.round(CROWD.cars[s.cars] * t.cars); this.traffic.bikes = Math.round(CROWD.bikes[s.bikes] * t.bikes); this.traffic.people.want = Math.round(CROWD.people[s.people] * t.people) }
  setState(s: State) {
    this.state = s; this.controls.riding = s === 'riding'; this.controls.photo = s === 'photo'
    if (s !== 'riding') { this.controls.release(); this.sound.quiet() }
    this.onChange()
  }
  /** Keeps the ride so far. Call it when the page closes or the player leaves; riding on is still possible. */
  keepRide() {
    const r = this.ride
    if (!r || r.metres < 40) return
    const { data } = this.store, i = data.rides.findIndex((x) => x.id === r.id)
    if (i < 0) data.rides.push(r); else data.rides[i] = r
    data.metres += r.metres - this.kept; this.kept = r.metres
    data.ridden = [...this.cells]; this.store.write()
    if (this.store.problem && this.state === 'riding') this.say(this.store.problem, 'info', 'save', 1e6)
  }

  // ---------- What the player asks for
  act(a: Action) {
    this.sound.start()
    if (this.starting) return
    if (this.state === 'photo') { if (a === 'photo' || a === 'pause') this.photo(false); return }
    if (a === 'pause') { if (this.state === 'riding') this.setState('paused'); else this.onMenu('back'); return }
    if (a === 'map') { this.onMenu('map'); return }
    if (this.state !== 'riding') return
    const s = this.settings
    if (a === 'view') { s.camera = s.camera === 'eyes' ? 'behind' : 'eyes'; this.controls.resetView(); this.view.cut(); this.store.write() }
    if (a === 'hide') { s.labels = !s.labels; this.label(); this.store.write(); this.onChange() }
    if (a === 'mute') { this.sound.muted = !this.sound.muted; this.say(this.sound.muted ? 'Sound off' : 'Sound on', 'info', 'mute', 0) }
    if (a === 'bell') this.sound.bell()
    if (a === 'photo') this.photo(true)
    if (a === 'street') this.back()
  }
  /** Back on the nearest street, facing the way one was going. */
  back() {
    const b = this.bike, to = this.onStreet(b.p, b.heading, b.z) ?? this.onStreet(b.p, b.heading)
    if (!to) return
    this.bike = { ...newBike(to.p, to.heading, to.z), odometer: b.odometer, climb: b.climb, crank: b.crank }
    this.controls.resetView(); this.view.cut(); this.locate()
  }
  /** Photo mode: the world stands still and the camera goes round the rider. */
  private photo(on: boolean) {
    if (on) this.controls.orbit.pitch = Math.min(this.controls.orbit.pitch, -0.12)
    else { this.controls.resetView(); this.view.cut() }
    this.setState(on ? 'photo' : 'riding')
  }
  say(text: string, kind: Note['kind'], key: string, again = 60) {
    const now = this.traffic.time
    if (now - (this.told.get(key) ?? -1e9) < again && again > 0) return
    this.told.set(key, now); this.notes = [...this.notes.filter((n) => n.kind !== kind), { id: ++this.noteId, text, kind }]
  }

  // ---------- Every frame
  frame(now: number) {
    const began = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000 || STEP)
    // The pick is only made easier behind the title screen, where a change of picture surprises nobody.
    if (this.state === 'title' && this.settings.quality === 'auto') this.tuner.add((now - this.last) / Math.max(1, this.every / (1000 / 60)))
    this.ease((now - this.last) / Math.max(1, this.every / (1000 / 60)))
    this.last = now
    this.controls.poll(); this.controls.turnView(dt, this.state === 'riding' && this.bike.v > 1, this.settings.calm)
    const live = !this.starting && (this.state === 'riding' || this.state === 'title')
    let input: Input = REST
    if (live) {
      this.bank += dt
      while (this.bank >= STEP) { this.bank -= STEP; input = this.pilot ? this.pilot.input(this.bike, this.traffic, STEP) : this.controls.read(STEP); this.step(input) }
      if (this.pilot?.done) this.ridePilot()
    } else if (this.state === 'paused') this.traffic.fade(dt, this.bike) // turned down on the pause screen: seen at once
    // The world moves in whole steps; the picture shows the moment in between, so motion is smooth at any screen rate.
    const b = this.bike, ahead = live && !this.held ? this.bank : 0, shown: Bike = { ...b, p: [b.p[0] + Math.cos(b.heading) * b.v * ahead, b.p[1] + Math.sin(b.heading) * b.v * ahead], heading: b.heading + b.yaw * ahead, odometer: b.odometer + Math.abs(b.v) * ahead }
    const look = this.sky.aim(this.look(), dt), scene = this.scene
    if (this.rest.due(scene, scene === 'live' ? '' : this.sign(), this.view.busy || (scene === 'still' && this.traffic.fading), this.view.building)) {
      this.view.every = this.every
      this.view.draw(shown, this.traffic, (this.tick % 2 ? 0.5 : 0) + ahead / STEP / 2, look, dt)
    } else this.view.aside()
    // In the same turn as the drawing: afterwards the canvas may be empty.
    if (this.picture) { this.picture = false; this.savePicture() }
    if (this.state === 'riding') { this.sound.volume = this.settings.volume; this.sound.update(this.bike, input, this.traffic, dt) }
    this.frames.push(performance.now() - began); if (this.frames.length > 4000) this.frames.splice(0, 2000)
  }
  /** What there is to see of the city. A start is always drawn: it readies the graphics card for the ride, also where the plain map lies over it. */
  private get scene(): Scene {
    if (this.starting || this.sky.flight.up) return 'live'
    return this.state === 'paused' ? 'still' : this.state === 'map' ? 'covered' : 'live'
  }
  /** All that a picture without a ride in it depends on, except what the view itself knows. */
  private sign() { return `${JSON.stringify(this.settings)} ${this.quality}` }
  /** Draws for a moment, for a script that changed the world behind the game's back. */
  wake() { this.rest.wake() }
  private look(): Look {
    const s = this.settings, b = this.bike, { orbit } = this.controls, title = this.state === 'title' && !this.choosing
    // Stairs are felt, one tread after the other, about 30 cm deep.
    const pose: Pose = { ...b.pose, hop: b.pose.hop + this.rough * (0.5 - 0.5 * Math.cos((b.odometer / 0.3) * 2 * Math.PI)) * (s.calm ? 0.012 : 0.035) }
    const look: Look = { camera: title ? 'behind' : s.camera, back: this.controls.look(), fov: title ? 62 : s.camera === 'behind' ? s.fov - 10 : s.fov, calm: s.calm, motor: s.bike === 'electric', quality: this.quality, air: airAt(s.hour), hour: s.hour, weather: shownIn(this.id, s.weatherIn[this.id], s.much, s.steam), still: this.state === 'paused', orbit: title ? undefined : { ...orbit }, pose }
    if (this.state === 'photo') {
      const h = b.heading + orbit.yaw, far = 5 / orbit.near ** 1.8, z = b.z + 1.1, out = Math.cos(orbit.pitch) * far, x = b.p[0] - Math.cos(h) * out, y = b.p[1] - Math.sin(h) * out
      look.above = { eye: [x, y, Math.max(z - Math.sin(orbit.pitch) * far, this.city.ground.height(x, y, b.z) + 0.3)], at: [b.p[0], b.p[1], z], fov: 50 }
    }
    return look
  }
  private savePicture() {
    this.view.renderer.domElement.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a'), url = URL.createObjectURL(blob)
      a.href = url; a.download = `${this.city.settings.name}, ${this.hud.street || 'street'}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000)
      this.say('Picture saved', 'info', 'picture', 0)
    }, 'image/png')
  }
  /** One sixtieth of a second. The same seed and inputs always give the same ride. */
  step(input: Input) {
    const b = this.bike
    if (this.beat++ % 24 === 0) this.nearby.update(b.p, performance.now() / 1000)
    // Never ride where the walls are not there yet: a slow line must not change what can be hit.
    if (!this.nearby.ready(b.p)) {
      const why = this.nearby.trouble ? 'The next streets could not be fetched. Check your connection: the ride goes on when they arrive.' : 'Fetching the next streets'
      // Said again for as long as it lasts. The traffic clock stands still, so count steps.
      if (this.held++ % 270 === 0 || !this.notes.some((n) => n.text === why)) this.say(why, 'info', 'fetch', 0)
      b.v = 0; return
    }
    this.held = 0; this.tick++
    const o = this.on, straight = o && o.s > o.edge.trimA + 2 && o.s < o.edge.line.length - o.edge.trimB - 2 && o.d < o.edge.section.left + 1
    const along = this.settings.assist && straight && !this.pilot && this.cool <= 0 ? (this.dir === 1 ? o.heading : o.heading + Math.PI) : null
    const before: Vec = [b.p[0], b.p[1]], level = b.z, climb = b.climb, air = b.pose.hop
    stepBike(b, input, STEP, this.city.ground, along, this.settings.bike === 'electric')
    if (air > 0.05 && b.pose.hop === 0) this.sound.land()
    this.touch(b, before, level)
    if (this.tick % 2 === 0) { this.crowd(); this.traffic.step(STEP * 2, b); if (!this.pilot) this.meet() }
    this.cool = Math.max(0, this.cool - STEP)
    this.unjam(input, before)
    if (this.ride) { this.ride.metres += dist(b.p, before); this.ride.climb += b.climb - climb; this.ride.seconds += STEP }
    if (this.tick % 6 === 0) { this.locate(); this.explore() }
    if (this.tick % 30 === 0) { this.label(); if (!this.auto) this.warn() }
    if (this.ride && this.tick % 120 === 0) { const l = this.ride.path[this.ride.path.length - 1]; if (dist(this.local(l), b.p) > 6) this.ride.path.push(this.world(b.p)) }
    if (this.ride && this.tick % 600 === 0) this.keepRide()
  }
  /** Walls, trees, parked cars, the water and the edge of the map. The bike slides along whatever it meets. */
  private touch(b: Bike, before: Vec, level: number) {
    const [x, y] = pullIn(this.city.info, b.p, EDGE), off = Math.hypot(x - b.p[0], y - b.p[1])
    if (off > 1e-6) { this.against((x - b.p[0]) / off, (y - b.p[1]) / off); b.p[0] = x; b.p[1] = y; this.say('This is the edge of the map for now.', 'info', 'edge', 12) }
    const dry = this.city.ground.sea(b.p[0], b.p[1], b.z)
    if (dry !== false) {
      const to = dry ?? before, d = Math.hypot(to[0] - b.p[0], to[1] - b.p[1])
      if (d > 1e-6) this.against((to[0] - b.p[0]) / d, (to[1] - b.p[1]) / d)
      b.p[0] = to[0]; b.p[1] = to[1]; if (!dry) b.z = level
    }
    // The front and the back of the bike, a few times over: out of one wall can be into the next.
    for (let round = 0, hit = true; hit && round < 4; round++) {
      hit = false
      for (const r of [0.45, -0.45]) {
        const at: Vec = [b.p[0] + Math.cos(b.heading) * r, b.p[1] + Math.sin(b.heading) * r], out = this.solid.push(at, 0.3, b.z)
        if (!out) continue
        hit = true; b.p[0] += out.p[0] - at[0]; b.p[1] += out.p[1] - at[1]
        if (!round) this.against(out.nx, out.ny)
      }
    }
    // Never through anything: a gap too narrow leads back to where it was.
    if (dist(b.p, before) > 0.8 + Math.abs(b.v) * STEP) { b.p[0] = before[0]; b.p[1] = before[1]; b.z = level }
  }
  /** In a corner, or nose to nose with a car, the handlebars go round by themselves until there is a way on. */
  private unjam(input: Input, before: Vec) {
    const b = this.bike
    // Rocking to and fro between two things is no way on either: a second of it without getting a foot further counts too.
    if (input.pedal < 0.2 || dist(b.p, this.foot) > 0.3) { this.foot = [b.p[0], b.p[1]]; this.idle = 0 } else this.idle++
    if (input.pedal < 0.2 || this.pilot || (dist(b.p, before) > 0.006 && this.idle < 75)) { this.jam = Math.max(0, this.jam - 1); return }
    if (!this.jam) this.out = Math.sign(input.steer) || (this.tick % 2 ? 1 : -1)
    if (++this.jam > 20) { this.jam = 60; b.heading = angleDiff(b.heading + this.out * 0.035, 0) }
  }
  private against(nx: number, ny: number) {
    const fast = glance(this.bike, nx, ny, this.jam <= 20)
    if (fast > 2 && this.cool <= 0) { this.sound.bump(Math.min(1, fast / 7)); this.bike.pose.wheelie -= Math.min(0.12, fast * 0.015); this.cool = 0.5 }
  }
  /** Bumping into someone: a small jolt for both, a word or a horn, and on it goes. */
  private meet() {
    const b = this.bike
    for (const v of this.traffic.vehicles) {
      if (v.going || Math.abs(v.p[0] - b.p[0]) > 8 || Math.abs(v.p[1] - b.p[1]) > 8 || apart(v.z, b.z)) continue
      const out = outOfBox(b.p, 0.35, v.p, v.heading, v.len, v.width)
      if (!out) continue
      // Eased out of the way over a few steps, so nothing jumps.
      const dx = out.p[0] - b.p[0], dy = out.p[1] - b.p[1], d = Math.hypot(dx, dy), k = Math.min(1, 0.3 / Math.max(d, 1e-6))
      b.p[0] += dx * k; b.p[1] += dy * k; this.against(out.nx, out.ny)
      if (this.told.get('horn') === undefined || this.traffic.time - this.told.get('horn')! > 2.5) { this.told.set('horn', this.traffic.time); if (v.kind === 'bike') this.sound.bell(); else this.sound.horn(v, b) }
    }
    for (const w of this.traffic.people.list) {
      if (w.going || apart(w.z, b.z) || !outOfBox(w.p, 0.22, b.p, b.heading, 1.8, 0.5)) continue
      const side = -(w.p[0] - b.p[0]) * Math.sin(b.heading) + (w.p[1] - b.p[1]) * Math.cos(b.heading) >= 0 ? 1 : -1
      // They step aside: up to a tenth of a metre at each step, until the bike is past.
      w.p = [w.p[0] - Math.sin(b.heading) * side * 0.1, w.p[1] + Math.cos(b.heading) * side * 0.1]; w.v = 0
      if (Math.abs(b.v) < 1 || this.traffic.time - (this.told.get(`hey${w.id}`) ?? -99) < 8) continue
      this.told.set(`hey${w.id}`, this.traffic.time); this.sound.bump(0.25); b.v *= 0.8; b.pose.wheelie -= 0.04
      this.say(`“${HEY[w.id % HEY.length]}”`, 'said', 'hey', 3)
    }
  }

  // ---------- Where am I?
  private locate() {
    const b = this.bike, g = this.city.graph, h = this.hud, on = g.locate(b.p, b.heading, (e) => e.src.kind !== 'freeway' && this.level(e))
    this.on = on && on.d < Math.max(on.edge.section.left, 3) + 12 ? on : null
    h.speed = b.v; h.signal = null
    const step = [...this.stairs.around(b.p, 0)].some(({ line }) => line.nearest(b.p).d < 1.6)
    this.rough = step && b.pose.hop < 0.05 ? 1 : 0
    if (this.on) {
      const { edge, s, heading } = this.on
      this.dir = Math.cos(angleDiff(heading, b.heading)) >= 0 ? 1 : -1
      if (!edge.inner || !h.street) h.street = edge.src.name || (edge.src.kind === 'path' ? 'Bike path' : '')
      const ap = g.approachOf(edge.id, this.dir), j = ap && g.junctions[ap.junction], to = (this.dir === 1 ? edge.line.length - edge.trimB - s : s - edge.trimA) - (j?.marked ? 4.2 : 1.2)
      if (ap?.control === 'signal' && this.facing(this.on) && j && j.approaches.length > 2 && !noLight(g, ap) && to < 70 && to > -6) h.signal = { light: light(j, ap.group, this.traffic.time).light, metres: Math.max(0, to) }
    }
    if (this.tick % 30 && h.at) return
    // The nearest junction with a street of another name.
    let near = 260; h.at = ''
    for (const e of g.around(b.p, 130)) for (const node of [e.a, e.b]) {
      const d = dist(g.nodes[node], b.p)
      if (d >= near || !this.level(e, g.nodes[node])) continue
      const names = g.at[node].map((id) => g.edges[id].src).filter((o) => o.name && o.kind === 'street').map((o) => o.name)
      if (h.street && !names.includes(h.street)) continue
      const other = names.find((n) => n !== h.street)
      if (other) { near = d; h.at = other }
    }
    const spots = this.city.streets.spots ?? []; let area = 1200; h.area = ''
    for (const s of spots) if (s.rank < 3 && dist(s.p, b.p) < area) { area = dist(s.p, b.p); h.area = s.name }
  }
  /** On that street or its sidewalk, and going along it: only then is its light the rider's. Not from the grass beside it, nor while crossing it. */
  private facing({ edge, d, heading }: OnStreet) { const c = edge.section; return d < Math.max(c.left + c.sidewalkL, c.right + c.sidewalkR) + 0.5 && Math.abs(Math.cos(angleDiff(heading, this.bike.heading))) > 0.7 }
  /** Puts the names the player wants on the street signs and over the roofs. */
  rename() { if (!this.names.two) return; this.view.setNames((name) => this.names.line(name)); this.label() }
  /** Names over the roofs: the two nearest landmarks ahead. Few, so the street stays clear. */
  label() {
    const b = this.bike, near: { p: Place; way: number }[] = [], way = (p: Place) => Math.atan2(p.p[1] - b.p[1], p.p[0] - b.p[0])
    if (this.settings.labels && !this.auto) for (const { p, d } of this.places.filter((p) => p.why).map((p) => ({ p, d: dist(p.p, b.p) })).sort((x, y) => x.d - y.d)) {
      // Close up the thing itself is enough. Two names in one direction would cover each other.
      if (d < 80 || d > 600 || Math.cos(angleDiff(way(p), b.heading)) < 0.3 || near.some((o) => Math.abs(angleDiff(o.way, way(p))) < 0.25)) continue
      if (near.push({ p, way: way(p) }) === 2) break
    }
    this.view.setLabels(near.map(({ p }) => ({ id: p.id, text: this.names.line(p.name), p: p.p, z: this.city.ground.height(p.p[0], p.p[1]) + (p.kind === 'park' ? 12 : 20), goal: false })))
  }
  /** A word at a place where the drawing shows more than anybody knows. */
  private warn() { for (const { at, text } of this.city.settings.words ?? []) if (dist(this.local(at), this.bike.p) < 25) this.say(text, 'info', text, 600) }
  /** Which streets were ridden, and which places found. */
  private explore() {
    if (this.auto) return
    const b = this.bike, o = this.on, list = o && o.d < o.edge.section.left + 6 ? this.edgeCells.get(o.edge.id) : undefined, cell = list?.[Math.min(list.length - 1, Math.floor((o!.s / o!.edge.line.length) * list.length))]
    if (cell && !this.cells.has(cell)) {
      this.cells.add(cell)
      for (const id of this.cellEdges.get(cell) ?? []) this.cover(id)
    }
    for (const p of this.places) if (!this.found.has(p.id) && (dist(p.p, b.p) < (p.kind === 'park' ? 60 : 32) || (p.door && dist(p.door, b.p) < 15))) {
      this.found.add(p.id); this.store.data.found.push(p.id); this.store.write(); this.count(); this.sound.found()
      this.say(`Found: ${p.name}${p.why ? `. ${p.why.text}` : ''}`, 'found', `f${p.id}`, 1e6); break
    }
  }
  private count() { this.hud.places = this.places.length; this.hud.found = this.places.filter((p) => this.found.has(p.id)).length }
  private cell(p: Vec) { const [lon, lat] = this.geo.toLonLat(p[0], p[1]); return `${Math.round(lon * 5000)},${Math.round(lat * 6500)}` }
  private cover(id: number): number {
    const list = this.edgeCells.get(id)
    if (!list) return 0
    const share = list.filter((c) => this.cells.has(c)).length / list.length
    if (share > 0) this.ridden.set(id, share)
    return share
  }
  /** Kilometres of street ridden, out of those there are, and places found. */
  explored() {
    let done = 0, all = 0
    for (const id of this.edgeCells.keys()) { const e = this.city.graph.edges[id]; if (!e.src.bikeOk) continue; all += e.line.length; if (this.wasRidden(e)) done += e.line.length }
    return { done: done / 1000, all: all / 1000, places: this.hud.found, ofPlaces: this.hud.places }
  }
  wasFound(p: Place) { return this.found.has(p.id) }
  wasRidden(e: Edge) { return (this.ridden.get(e.id) ?? 0) >= 0.6 }
  /** How much there is of one kind, at once and during a ride too. */
  setLife(kind: Life, level: Amount) {
    this.settings[kind] = level; this.store.write(); this.crowd()
    const t = this.traffic; t.setLevel(t.cars, t.bikes, t.people.want, this.bike)
  }
}
