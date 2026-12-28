// The ride: one fixed-step world, the player's place in it, and what the street has to say.
import { Sound } from '../audio/sound.ts'
import { projection, type Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, Line } from '../geo/polyline.ts'
import type { Look, Marker } from '../render/view.ts'
import { View } from '../render/view.ts'
import type { FarFiles } from '../render/far.ts'
import { ASIDE } from '../render/cyclists.ts'
import { firstPick, type Quality, Tuner } from '../render/presets.ts'
import { EDGE, type Mode, type Route, Router, type Step, type Watch } from '../route/router.ts'
import { Search } from '../route/search.ts'
import { gaps, isOpen, nobodyKnows, type Stress, unsaid, whoFirst } from '../route/stress.ts'
import { type Bike, EFFORT, type Input, newBike, REST, stepBike } from '../sim/bike.ts'
import { Pilot } from '../sim/pilot.ts'
import { type Light, light } from '../sim/signals.ts'
import { Traffic } from '../sim/traffic.ts'
import { pullIn } from '../world/area.ts'
import { type City, openCity } from '../world/city.ts'
import { cityOf, HOME, type Suggested } from '../world/cities.ts'
import { type GradeKnown, gradeKnown } from '../world/evidence.ts'
import type { Dir, Edge, OnStreet } from '../world/graph.ts'
import { apart } from '../world/ground.ts'
import { type Mouth, mouthsOf, noLight } from '../world/mouths.ts'
import type { PackInfo, PackTile, Tall } from '../world/pack.ts'
import { foundIds, type Place } from '../world/places.ts'
import { pavementOf } from '../world/pavement.ts'
import { masonryOf } from '../world/masonry.ts'
import { outOfBox, Solid } from '../world/solid.ts'
import { Controls } from './input.ts'
import { Flight } from './flight.ts'
import { Names } from './names.ts'
import { type Fetch, Nearby } from './nearby.ts'
import { type Action, type Amount, type Life, LIFE, madeIn, mark, type Ride, type SavedRoute, Store } from './save.ts'
import { goesUnder, walkAt } from './walking.ts'

const STEP = 1 / 60
const FETCHING = 'Fetching the streets around you'
/** A ride starts when everything this near is there, metres. The rest comes while riding. */
const START = 450, SLOW = 15_000
/** How many are kept near the rider. ASSUMED, not taken from counts. */
const CROWD: Record<Life, Record<Amount, number>> = { cars: { off: 0, light: 35, normal: 80, heavy: 140 }, bikes: { off: 0, light: 8, normal: 14, heavy: 22 }, people: { off: 0, light: 35, normal: 90, heavy: 160 } }
/** Each press turns it down, and from off it starts again at the top. */
const LESS: Record<Amount, Amount> = { heavy: 'normal', normal: 'light', light: 'off', off: 'heavy' }
export type State = 'loading' | 'title' | 'riding' | 'paused' | 'arrived' | 'map'
export interface Hud {
  speed: number; grade: number; /** How far that grade can be trusted here. */ gradeKnown: GradeKnown; legs: number; watts: number; street: string; stress: Stress | null; next: { text: string; turn: string; metres: number; /** The street or place it leads to, as the map names it. */ street: string } | null
  left: { metres: number; seconds: number } | null; signal: { light: Light; metres: number } | null; stopSign: number | null; /** A yield sign, or no record of who must stop. */ giveWay: 'yield' | 'unsure' | null; behind: number | null; /** Metres to someone on foot ahead. */ onFoot: number | null; offRoute: boolean; /** Off the line with no new one to come: no street under the rider, or no way from this one. */ noLine: 'street' | 'none' | null; surface: 'road' | 'off'; waiting: boolean; /** What the rider can do now where a bike is pushed: get off, or back on. */ foot: 'off' | 'on' | null; /** For how many metres, where that is no step of its own. */ pushFor: number | null
  /** At a road crossed from a bikeway at lights, in a city where the map gives such a crossing no light of its own: are its cars held, for long enough to get over? */ cars: 'go' | 'soon' | 'held' | null
}
/** Slow enough to step off a bike, m/s: walking pace. */
const STEP_OFF = 1.8
/** A part of the route to push: metres along it, where one gets off and where one may ride again. Only what is surely pushed: where it may be right to get off, the step says so and the rider decides. */
interface Push { from: number; to: number; step?: Step }
/** Seconds a note stays alone before the next one of its kind may take its place. */
const READ = 5
/** The same when what comes next must be told: two of those can lie close together, and a place passed is a note lost. */
const GLANCE = 3
/** Metres from the start in which a rider can still be told of the street the ride starts on. */
const SETOFF = 30
/** After this many metres on streets of another stress level, the level a rider was told of before is news again. */
const FORGET = 100
const NO_LEVEL = { at: -1, of: '', away: 0 }, levelOf = (w: { level?: number; low?: number }) => `${w.low ?? ''} ${w.level}`
/** Milliseconds a note stays on screen: the longer, the longer. */
export const upFor = (text: string) => 3200 + text.length * 55
/** How often a ride is told in full what to do where nobody knows who must stop. After that a note says only that nobody knows. */
const WHOLE = 2
/** What a rider must act on comes before what is good to know. First the law, a steep way down and which way a bikeway runs, then crossing a road. */
const LESSER = 3, rank = (w: Watch) => (w.kind === 'law' || w.must ? 0 : w.kind === 'crossing' ? 1 : w.kind === 'stress' || w.kind === 'doors' || w.kind === 'tracks' || w.kind === 'turn' ? LESSER : 2)
/** What is said of it while riding: the name, how many lanes where there are more than two, and what to do. The plan has the rest, and nobody reads fifty words on the way to a crossing. */
export function aloud(w: Pick<Watch, 'kind' | 'text' | 'short' | 'once'>): string {
  const cut = ', with no signal on the map. ', at = w.kind === 'crossing' && w.short ? w.text.indexOf(cut) : -1, rest = w.text.slice(at + cut.length)
  if (at < 0) return w.text
  if (/^The bikeway crosses /.test(rest)) return rest // which names the road itself
  return `${w.once ? w.text.slice(0, w.text.indexOf(', ')) : w.short!.slice(0, w.short!.lastIndexOf('. '))}. ${rest}`
}
/** Half the width of someone on foot, metres. ASSUMED. */
const SHOULDERS = 0.25
/** The route writes its lengths in metres. For a player who reads miles they become feet. */
export const inUnits = (text: string, units: string) => (units === 'mph' ? text.replace(/(\d+) m\b/g, (_, m: string) => `${Math.max(10, Math.round((Number(m) * 3.281) / 10) * 10)} ft`) : text)
export interface Note { id: number; text: string; kind: 'info' | 'teach' | 'found' | 'watch' }
interface Moment { bike: Bike; aside: boolean; traffic: ReturnType<Traffic['save']>; ride: Pick<Ride, 'metres' | 'climb' | 'seconds' | 'byLevel' | 'unknown' | 'open' | 'pushed'> | null; path: number; line: number; route: Route | null; life: Record<Life, Amount> }
const totals = (r: Ride) => ({ metres: r.metres, climb: r.climb, seconds: r.seconds, byLevel: [...r.byLevel] as Ride['byLevel'], unknown: r.unknown ?? 0, open: r.open ?? 0, ...(r.pushed ? { pushed: r.pushed } : {}) })

export class Game {
  readonly city: City
  readonly router: Router
  readonly search: Search
  readonly store: Store
  /** The way up over the city and down again. */
  readonly flight: Flight
  /** What to call streets and places on screen. Everything else keeps the map's own names. */
  readonly names: Names
  readonly controls: Controls
  readonly sound = new Sound()
  readonly solid: Solid
  readonly nearby: Nearby
  /** The chosen list of places worth finding. Shops are for search and signs, not for finding. */
  readonly places: Place[]
  private found: Set<string>
  /** The place this ride goes to, when it was chosen by name. */
  goal: Place | null = null
  view!: View
  state: State = 'loading'
  bike: Bike
  traffic: Traffic
  route: Route | null = null
  /** The route as chosen, before any new line drawn on the way. */
  planned: Route | null = null
  hud: Hud = { speed: 0, grade: 0, gradeKnown: { how: 'measured' }, legs: 1, watts: 0, street: '', stress: null, next: null, left: null, signal: null, stopSign: null, giveWay: null, behind: null, onFoot: null, offRoute: false, noLine: null, surface: 'road', waiting: false, foot: null, pushFor: null, cars: null }
  notes: Note[] = []
  ride: Ride | null = null
  on: OnStreet | null = null
  dir: Dir = 1
  /** Share of each street ridden, by edge. */
  readonly ridden = new Map<number, number>()
  frames: number[] = []
  onChange: () => void = () => {}
  private seed: number
  private pilot: Pilot | null = null
  auto = false
  /** Settings are open: the title screen shows the camera being chosen instead of its own. */
  choosing = false
  private bank = 0
  private tick = 0
  private last = 0
  private beat = 0
  private past: Moment[] = []
  /** See `crossed`. Only in a city with the setting `law`. */
  private roads: Mouth[] | undefined
  private guide: { line: Line; s: number; lost: number } | null = null
  private told = new Map<string, number>()
  private cells: Set<string>
  private edgeCells = new Map<number, string[]>()
  private cellEdges = new Map<string, number[]>()
  /** Junctions of this ride where the map does not say who must stop and the rider was told in full. */
  private asked = new Set<number>()
  private wasOn: { edge: number; dir: Dir; to: number } | null = null
  private broke = { red: -99, stop: -99 }
  /** Slowest speed on the way up to the next line, to tell a stop from a roll. */
  private slowest = Infinity
  private noteId = 0
  private lastHit = -99
  private crowded = new Set<number>()
  private cool = 0
  /** Starts asked for, whether the last one is still fetching, and steps spent waiting for streets. */
  private begun = 0
  private starting = false
  private held = 0
  private readonly geo

  constructor(city: City, store: Store, seed: number, fetch: Fetch) {
    this.city = city; this.store = store; this.names = new Names(city, () => this.settings.names); this.seed = seed; this.geo = projection(city.info.origin)
    this.places = city.streets.places.filter((p) => p.find); if (this.id === HOME) store.data.found = foundIds(store.data.found, this.places) // names alone are from before there was a second city
    this.found = new Set(store.data.found); this.router = new Router(city); this.router.pace = () => ({ watts: EFFORT[this.settings.effort], motor: this.settings.bike === 'electric' }); this.solid = new Solid(city.graph, city.info.tiles.size, undefined, city.ground, city.streets.areas, masonryOf(city)); this.search = new Search(city, this.router)
    this.nearby = new Nearby(city, fetch, (key, tile) => this.view.raise(key, tile, this.solid.open(key, tile)), (key) => { this.solid.close(key); this.view.raze(key) })
    this.flight = new Flight((x, y) => city.ground.height(x, y), city.info.bounds)
    this.bike = newBike([0, 0], 0); this.traffic = new Traffic(city.graph, seed, 0, 0, 0, city.ground)
    this.controls = new Controls(window, () => store.data.settings)
    this.controls.onAction = (a) => this.act(a); if (!this.law) this.controls.unused.add('foot')
    this.cells = new Set(store.data.ridden)
    for (const e of city.graph.edges) if (e.src.kind === 'street' || e.src.kind === 'path') {
      const n = Math.max(1, Math.round(e.line.length / 12)), list = Array.from({ length: n }, (_, i) => this.cell(e.line.place(((i + 0.5) * e.line.length) / n).p))
      this.edgeCells.set(e.id, list)
      for (const c of list) { const l = this.cellEdges.get(c); if (!l) this.cellEdges.set(c, [e.id]); else if (!l.includes(e.id)) l.push(e.id) }
    }
    for (const id of this.edgeCells.keys()) this.cover(id)
  }
  static async load(base: string, id: string, store: Store, tell: (part: number, what: string) => Promise<void>, seed?: number): Promise<Game> {
    const get = async (n: string, seconds = 0) => { const r = await fetch(`${base}${id}/${n}`, seconds ? { signal: AbortSignal.timeout(seconds * 1000) } : {}); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error('missing-pack'); return r }
    await tell(0.05, `Fetching ${cityOf(id).name}`)
    // Heights are compressed in the pack. Some servers undo that on the way, so look before unpacking.
    const heights = async (r: Response) => { const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b }
    const [info, streets, data, ground, far] = await Promise.all([get('pack.json').then((r) => r.json()), get('streets.json').then((r) => r.json()), get('city.json').then((r) => r.json()), get('ground.bin').then(heights), get('far.bin').then((r) => r.arrayBuffer())])
    await tell(0.35, 'Connecting the lanes')
    const game = new Game(openCity(info, streets, data, ground, far), store, seed ?? 1, (key) => get(`tiles/${key}.json?${info.hash}`, 10).then((r) => r.json() as Promise<PackTile>))
    if ((info as PackInfo).skyline) game.tall = () => get(`skyline.json?${info.hash}`, 30).then((r) => r.json() as Promise<Tall[]>)
    game.above = async () => { const pic = (n: string) => get(`${n}?${info.hash}`, 60).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })), [data, near, wide, wet] = await Promise.all([get(`overview.bin?${info.hash}`, 60).then(heights), pic('above-near.avif'), pic('above-wide.avif'), pic('above-wet.webp')]); return { data, near, wide, wet } }
    return game
  }
  /** Fetches the skyline. It is wanted only once something is on the screen, and a ride without it is still a ride. */
  private tall: (() => Promise<Tall[]>) | null = null
  private async raiseSkyline() { const get = this.tall; this.tall = null; if (get) try { const tall = await get(); await new Promise((done) => setTimeout(done, 1500)) /* after the first moments of the ride, which have enough to do */; this.view.rise(tall) } catch { this.tall = get } }
  async show(canvas: HTMLCanvasElement, webgl: boolean, base: string, tell: (part: number, what: string) => Promise<void>) {
    this.view = new View(this.city, canvas, webgl, base); await this.view.open(tell, this.solid.rails); this.rename()
    this.tuner = new Tuner(firstPick({ webgpu: this.view.backend === 'WebGPU', cores: navigator.hardwareConcurrency || 4, software: this.view.software }))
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

  private known = new Map<string, Route | null>()
  /** One of the city's own rides, planned once. */
  suggest(r: Suggested): Route | null { let way = this.known.get(r.name); if (way === undefined) this.known.set(r.name, (way = this.plan(r.stops.map((p) => this.local(p)), 'calm'))); return way }
  // ---------- Starting and stopping
  /** Puts the rider at the start of a route, or on the nearest street to a point, facing nearest to `look` if given. */
  async begin(where: Route | Vec, name: string, auto = false, look?: number, goal: Place | null = null) {
    const route = 'runs' in where ? where : null, graph = this.city.graph
    let p: Vec, heading: number, z: number
    if (route) { const l = new Line(route.pts), q = l.place(Math.min(2, l.length / 3)); p = q.p; heading = q.heading; z = this.city.ground.on(route.runs[0].edge, p) } else {
      const s = this.router.snap(where as Vec)
      if (!s) return
      const along = look === undefined || Math.cos(s.edge.line.place(s.s).heading - look) > 0 ? 1 : -1, dir: Dir = graph.bikeMay(s.edge, along) ? along : along === 1 ? -1 : 1, q = s.edge.line.place(clamp(s.s, s.edge.trimA, Math.max(s.edge.trimA, s.edge.line.length - s.edge.trimB)), graph.rideSide(s.edge, dir))
      p = q.p; heading = q.heading + (dir === 1 ? 0 : Math.PI); z = this.city.ground.on(s.edge.id, p)
    }
    if (this.ride && !this.ride.done) this.keepRide()
    const call = ++this.begun // a later start wins over one that is still fetching
    this.starting = true; this.held = 0; this.goal = goal; if (gaps(graph)) this.target = null; this.auto = auto; this.bike = newBike(p, angleDiff(heading, 0), z); this.past = []; this.notes = []; this.told.clear(); this.asked.clear(); this.wasOn = null; this.lastTold = this.gone = -Infinity; this.lastRank = LESSER; this.lastLevel = NO_LEVEL; this.crossing = this.holding = null; this.whole = 0; this.heldTold = false; this.cool = 0; this.bank = 0; this.tick = 0; this.broke = { red: -99, stop: -99 }; this.slowest = Infinity; this.lastHit = -99; this.wrongFor = 0; this.hud.waiting = false; this.hud.foot = null; this.aside = this.asks = false; this.offFor = this.onFor = 0; this.planned = route
    this.traffic = new Traffic(graph, this.seed, 0, 0, 0, this.city.ground); this.crowded.clear(); this.crowd(); this.traffic.fill(this.bike)
    for (let i = 0; i < 90; i++) this.traffic.step(1 / 30, { ...this.bike, v: 0 })
    this.follow(route); this.pilot = auto && route ? this.pilotFor(route) : null
    this.ride = auto ? null : { id: `${Date.now()}`, name, made: new Date().toISOString(), metres: 0, climb: 0, seconds: 0, byLevel: [0, 0, 0, 0], unknown: 0, open: 0, path: [this.world(p)], notes: [], done: false, route: route ? this.wish(route, goal) : undefined, ...mark(this.id) }
    this.locate(); this.nearby.update(p, performance.now() / 1000)
    if (!this.nearby.ready(p)) this.say(FETCHING, 'info', 'fetch', 0)
    // On a very slow line, start anyway: the ride waits where walls are missing, and says so.
    let late: ReturnType<typeof setTimeout> | undefined
    await Promise.race([this.nearby.settle(p, START), new Promise((ok) => { late = setTimeout(ok, SLOW) })])
    clearTimeout(late)
    if (call === this.begun) await this.view.settle(p, this.flight.up ? 5 : 40)
    if (call === this.begun && this.flight.up) { this.flight.ready = true; await this.flight.landed() }
    if (call !== this.begun) return
    this.starting = false; if (this.nearby.ready(p)) this.notes = this.notes.filter((n) => n.text !== FETCHING)
    this.view.cut(); this.setState(auto ? 'title' : 'riding'); void this.overlook().then((up) => { if (!up) void this.raiseSkyline() })
    if (!auto) { this.store.data.rodeBefore = true; this.store.write() }
  }
  // ---------- Over the city
  /** Fetches the city from above. It is wanted for the map one flies over, and as the skyline of every ride. */
  private above: (() => Promise<FarFiles>) | null = null
  private overlooking: Promise<boolean> | null = null
  overlook(): Promise<boolean> { return (this.overlooking ??= (this.above ? this.above().then((f) => this.view.overlook(f)).then(() => true) : Promise.resolve(false)).catch((e) => { console.warn('No city from above', e); return false })) }
  /** Can the player go up? */
  get canFly() { return this.view.far !== null }
  /** Lifts the camera from the rider over the whole city. The ride stands still meanwhile. */
  fly() { if (!this.canFly || this.flight.up || this.starting) return false; this.flight.ready = true; this.flight.rise(this.view.home, this.settings.calm); this.cameFrom = this.state === 'title' ? 'title' : 'riding'; this.setState('map'); return true }
  private cameFrom: 'riding' | 'title' = 'riding'
  /** Down again: to where the rider was, or with a place, to the nearest street there. */
  async land(where: Vec | null = null, name = 'Wander', look?: number) {
    if (this.state !== 'map' || this.flight.way === 'landing' || (where && !this.router.snap(where))) return
    if (!where) { this.flight.land(this.settings.calm); await this.flight.landed(); this.view.cut(); this.setState(this.cameFrom); return }
    this.flight.ready = false; this.flight.land(this.settings.calm)
    const begun = this.begin(where, name, false, look ?? this.flight.pose.turn); this.view.cut(); await begun
  }
  /** Opens a city from high over it and glides down to the first street, while its tiles are fetched. Without the city from above it starts at the street. */
  async arrive(where: Route | Vec, name: string, auto = false, look?: number) {
    const p = 'pts' in where ? where.pts[0] : where
    if (await this.overlook()) { this.flight.start(p, look ?? Math.PI / 2, this.settings.calm); this.flight.ready = false; this.setState('map') }
    const begun = this.begin(where, name, auto, look)
    if (this.flight.up) { await new Promise((ok) => setTimeout(ok, this.settings.calm ? 0 : 900)); this.flight.land(this.settings.calm) }
    await begun
  }
  /** Tells the streets how full to be. The settings can change at any moment, here or in another tab, and count as part of what the player does. */
  private crowd() { const s = this.settings; this.traffic.cars = CROWD.cars[s.cars]; this.traffic.bikes = CROWD.bikes[s.bikes]; this.traffic.people.want = CROWD.people[s.people] }
  /** What is switched off, in words, or nothing. */
  missing(): string { return (Object.keys(LIFE) as Life[]).filter((k) => this.settings[k] === 'off').map((k) => LIFE[k].toLowerCase()).join(', ') }
  /** Lets the pilot ride the current route, with everything else as in a normal ride. */
  ridePilot() { if (this.route) this.pilot = this.pilotFor(this.route) }
  private pilotFor(route: Route) {
    const { graph, ground } = this.city, line = new Line(route.pts), n = Math.max(1, Math.ceil(line.length / 4)), z = ground.follow(Array.from({ length: n + 1 }, (_, i) => line.place((line.length * i) / n).p), route.z0)
    const pilot = new Pilot(graph, route.pts, (e, p, s) => ground.level(e, p, z[Math.min(n, Math.round((s / line.length) * n))])); pilot.pushes = this.pushes; pilot.crosses = this.roads; return pilot
  }
  follow(route: Route | null) {
    this.crossing = this.holding = null; this.lastLevel = { ...this.lastLevel, away: this.route && this.guide ? this.away(this.route, this.guide.s) : this.lastLevel.away, at: -1 }; this.route = route; this.guide = route ? { line: new Line(route.pts), s: 0, lost: 0 } : null
    this.pushes = this.law ? (route?.steps ?? []).flatMap((step) => (step.push === 'yes' && step.over ? [{ ...step.over, step }] : [])) : [];
    // A note may tell to push along a street, with no turn there. What a step asks for already is not asked for twice.
    if (this.law) this.pushes.push(...(route?.watch ?? []).flatMap((w) => (w.over && !this.pushes.some((p) => p.from <= w.over!.from + 5 && p.to >= w.over!.to - 5) ? [w.over] : []))); this.pushes.sort((a, b) => a.from - b.from)
    this.over = null; this.roads = route && this.law ? this.crossed(route) : undefined
    if (this.pilot && route) this.pilot = this.pilotFor(route)
    this.view.setRoute(this.auto ? null : route); this.marks()
  }
  /** The roads this route crosses at lights where one goes while their cars are held: from a bikeway, and wherever a step or a note has the rider push, also from a street whose green those cars share. */
  private crossed(route: Route): Mouth[] {
    const line = this.guide!.line, mouths = mouthsOf(this.city.graph), out = [...mouths.on(line)]
    for (const x of [...route.steps, ...route.watch]) if (x.over) for (const j of mouths.lit) {
      const { from, to } = x.over, near = line.nearest(j.p, Math.max(0, from - 5), Math.min(line.length, to + 5)); if (near.d > j.radius + 12) continue
      for (const m of mouths.cut(line, j, Math.max(0, from - 5))) if (m.from < to + 2 && !out.some((o) => o.junction === m.junction && o.from < m.to && o.to > m.from)) out.push({ ...m, foot: true })
    }
    return out.sort((a, b) => a.from - b.from)
  }
  marks() {
    const list: Marker[] = this.store.data.pins.filter((p) => madeIn(p, this.id)).map((p) => ({ p: this.local(p.at), kind: p.kind }))
    if (this.route && !this.auto) list.push({ p: this.route.pts[this.route.pts.length - 1], kind: 'end' })
    this.view.setMarkers(list)
  }
  setState(s: State) { this.state = s; this.controls.riding = s === 'riding'; if (s !== 'riding') { this.controls.release(); this.sound.quiet() } this.onChange() }
  /** Ends the ride and keeps it. */
  finish(done: boolean) {
    if (!this.ride) return
    this.ride.done ||= done; this.keepRide()
    if (done) { this.setState('arrived'); this.sound.arrive() }
  }
  private keepRide() {
    const r = this.ride
    if (!r || r.metres < 40) return
    const list = this.store.data.rides, i = list.findIndex((x) => x.id === r.id)
    if (i < 0) list.push(r); else list[i] = r
    this.store.data.ridden = [...this.cells]; this.store.write()
    if (this.store.problem && this.state === 'riding') this.say(this.store.problem, 'info', 'save', 1e6)
  }

  // ---------- What the player asks for
  act(a: Action) {
    this.sound.start()
    if (this.starting) return
    if (a === 'pause') { if (this.state === 'riding') this.setState('paused'); else this.onMenu('back'); return }
    if (a === 'map') { this.onMenu('map'); return }
    if (a === 'info' && this.state === 'paused') { this.onMenu('info'); return }
    if (this.state !== 'riding') return
    const s = this.settings
    if (a === 'camera') { s.camera = s.camera === 'behind' ? 'near' : s.camera === 'near' ? 'eyes' : 'behind'; this.view.cut(); this.store.write() }
    if (a === 'mute') { this.sound.muted = !this.sound.muted; this.say(this.sound.muted ? 'Sound off' : 'Sound on', 'info', 'mute', 0) }
    if (a === 'rewind') this.rewind(5)
    if (a === 'cars' || a === 'bikes' || a === 'people') { this.setLife(a, LESS[s[a]]); this.say(`${LIFE[a]}: ${s[a]}`, 'info', 'life', 0) }
    if (a === 'info') this.onMenu('info')
    if (a === 'foot') this.dismount()
    if (a === 'like' || a === 'dislike') {
      const kind = a === 'like' ? 'liked' : 'disliked', street = this.hud.street
      this.store.data.pins.push({ at: this.world(this.bike.p), kind, street, made: new Date().toISOString(), ...mark(this.id) }); this.store.write(); this.marks(); this.sound.pin()
      this.say(a === 'like' ? `Pinned: you like ${street || 'this spot'}` : `Pinned: you do not like ${street || 'this spot'}`, 'info', 'pin', 0)
    }
  }
  /** The player may move over the city now, or a landing has begun. */
  onSky: (up: boolean) => void = () => {}
  onMenu: (what: 'map' | 'info' | 'back') => void = () => {}
  /** When the last note on what to watch for is gone from the screen. */
  private gone = -Infinity
  say(text: string, kind: Note['kind'], key: string, again = 60) {
    const now = this.traffic.time
    if (now - (this.told.get(key) ?? -1e9) < again && again > 0) return
    this.told.set(key, now); if (kind === 'watch') this.gone = now + upFor(text) / 1000
    const queue = gaps(this.city.graph) // where notes show one at a time, a second one waits for the first
    this.notes = [...this.notes.filter((n) => n.kind !== kind || (queue && kind === 'info' && n.text !== text)), { id: ++this.noteId, text, kind }].filter((n, i, all) => i >= all.length - (queue ? 3 : 2) || n.id === this.holding)
    if (this.ride && kind === 'teach' && !this.ride.notes.includes(text)) this.ride.notes.push(text)
  }
  rewind(seconds: number) {
    const m = this.past[Math.max(0, this.past.length - 1 - Math.round(seconds / 0.5))]
    if (!m) return
    this.bike = { ...m.bike, p: [...m.bike.p], v: 0, yaw: 0, lean: 0, watts: 0 }; this.aside = m.aside; this.asks = false; this.over = null; this.traffic.restore(m.traffic)
    // The streets go back to how full they were, and the settings with them.
    const back = (Object.keys(LIFE) as Life[]).filter((k) => this.settings[k] !== m.life[k])
    if (back.length) { Object.assign(this.settings, m.life); this.store.write(); this.crowd(); this.say(`${back.map((k) => `${LIFE[k]}: ${m.life[k]}`).join('. ')}, as it was then.`, 'watch', 'life', 0) }
    if (this.ride && m.ride) { Object.assign(this.ride, m.ride, { byLevel: [...m.ride.byLevel] }); if (!m.ride.pushed) delete this.ride.pushed; this.ride.path.length = Math.min(this.ride.path.length, m.path) }
    // Times are measured by the traffic clock, which has just gone back: what is taught there can be taught again.
    for (const [k, t] of this.told) if (t > this.traffic.time && t < 1e8 && !/^(hit|f)/.test(k)) this.told.delete(k)
    for (const k of ['red', 'stop'] as const) if (this.broke[k] > this.traffic.time) this.broke[k] = -99
    this.slowest = Infinity; this.wrongFor = 0
    this.past.splice(this.past.indexOf(m) + 1); this.hud.waiting = true; this.cool = 1; this.wasOn = null
    if (this.guide) { this.guide.s = m.route === this.route ? m.line : 0 /* the route changed since: the new line starts after this place */; this.guide.lost = 0 }
    this.view.cut(); this.locate()
  }

  // ---------- Every frame
  frame(now: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000 || STEP)
    // The pick is only made easier behind the title screen, where a change of picture surprises nobody.
    if (this.state === 'title' && this.settings.quality === 'auto') this.tuner.add(now - this.last)
    this.last = now
    this.controls.poll()
    const live = !this.starting && (this.state === 'riding' || this.state === 'title')
    let input: Input = REST
    if (live) {
      this.bank += dt
      while (this.bank >= STEP) { this.bank -= STEP; input = this.pilot ? this.pilot.input(this.bike, this.traffic, STEP) : this.controls.read(STEP); this.step(input) }
      if (this.auto && this.pilot?.done) void this.begin(this.route!, '', true)
    }
    else if (this.state === 'paused') this.traffic.fade(dt, this.bike) // turned down on the pause screen: seen at once
    const s = this.settings, look: Look = { camera: this.auto && this.state === 'title' && !this.choosing ? 'behind' : s.camera, back: this.controls.look(), fov: s.fov, calm: s.calm, motor: s.bike === 'electric', quality: this.quality, air: s.light }
    const above = this.flight.step(dt, this.view.home); if (above) look.above = above
    const next = this.route && this.guide && !this.auto ? this.route.steps.find((x) => x.at > this.guide!.s + 3 && x.turn !== 'on' && x.turn !== 'start') : null
    // The world moves in whole steps; the picture shows the moment in between, so motion is smooth at any screen rate.
    const b = this.bike, ahead = live && !this.hud.waiting ? this.bank : 0, shown: Bike = { ...b, p: [b.p[0] + Math.cos(b.heading) * b.v * ahead, b.p[1] + Math.sin(b.heading) * b.v * ahead], heading: b.heading + b.yaw * ahead, odometer: b.odometer + Math.abs(b.v) * ahead }
    this.view.draw(shown, this.traffic, (this.tick % 2 ? 0.5 : 0) + ahead / STEP / 2, look, dt, next && next.turn !== 'end' ? next.p : null, now / 1000)
    if (this.state === 'riding') { this.sound.volume = s.volume; this.sound.update(this.bike, input, this.traffic, dt) }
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
    this.held = 0
    if (this.hud.waiting) { if (input.pedal > 0.1 || Math.abs(input.steer) > 0.2) this.hud.waiting = false; else return }
    this.tick++
    const surface = this.surface(b.p), o = this.on; if (this.law) input = this.afoot(input, surface)
    const straight = o && o.s > o.edge.trimA + 2 && o.s < o.edge.line.length - o.edge.trimB - 2 && o.d < o.edge.section.left + 1
    const along = this.settings.assist && straight && !this.pilot ? (this.dir === 1 ? o.heading : o.heading + Math.PI) : null
    const before: Vec = [b.p[0], b.p[1]], level = b.z, climb = b.climb
    stepBike(b, input, STEP, this.city.ground, surface, EFFORT[this.settings.effort], along, this.settings.bike === 'electric')
    this.stay(b); this.touch(b, before, level)
    if (this.tick % 2 === 0) { this.crowd(); this.traffic.step(STEP * 2, b); if (this.meet()) return }
    this.cool = Math.max(0, this.cool - STEP)
    if (this.ride) {
      const d = dist(b.p, before), stress = this.hud.stress
      this.ride.metres += d; this.ride.climb += b.climb - climb; this.ride.seconds += STEP
      if (b.walking) this.ride.pushed = (this.ride.pushed ?? 0) + d // on foot is in no level of stress for bikes
      // What is not known is in none of the four levels.
      else if (stress && isOpen(stress)) this.ride.open = (this.ride.open ?? 0) + d
      else { if (stress) this.ride.byLevel[stress.level - 1] += d; if (!stress || stress.atLeast) this.ride.unknown = (this.ride.unknown ?? 0) + d }
    }
    if (this.tick % 6 === 0) { this.locate(); this.watch(surface); this.yielding() }
    if (this.tick % 30 === 0) { this.past.push({ bike: { ...b, p: [...b.p] }, aside: this.aside, traffic: this.traffic.save(), ride: this.ride && totals(this.ride), path: this.ride?.path.length ?? 0, line: this.guide?.s ?? 0, route: this.route, life: { cars: this.settings.cars, bikes: this.settings.bikes, people: this.settings.people } }); if (this.past.length > 24) this.past.shift() }
    if (this.ride && this.tick % 120 === 0) { const at = this.world(b.p), l = this.ride.path[this.ride.path.length - 1]; if (dist(this.local(l), b.p) > 6) this.ride.path.push(at) }
    if (this.ride && this.tick % 600 === 0) this.keepRide()
  }
  private wrongFor = 0
  private surface(p: Vec): 'road' | 'off' {
    for (const e of this.city.graph.around(p, 0)) if (e.src.kind !== 'freeway' && this.level(e, p) && e.line.nearest(p).d < e.section.left + 0.15) return 'road'
    // The middle of a junction is road too, between the streets that meet there.
    if (this.city.graph.junctions.some((j) => j.approaches.length > 2 && dist(j.p, p) < j.radius)) return 'road'
    // So is the ground a rounded corner gives to it, and the gaps between the links inside one.
    const walk = pavementOf(this.city), spot = walk.at(p[0], p[1])
    return !walk.above(p[0], p[1], this.bike.z) && (spot.cut || spot.open) ? 'road' : 'off'
  }
  /** On a freeway or its ramp, and not on a street or path that shares the ground with it. */
  private freeway(p: Vec): boolean {
    let on = false
    for (const e of this.city.graph.around(p, 0)) if (e.src.kind === 'freeway' && this.level(e, p) && e.line.nearest(p).d < e.section.left) { on = true; break }
    return on && this.surface(p) === 'off'
  }
  private stay(b: Bike) {
    const [x, y] = pullIn(this.city.info, b.p, EDGE)
    if (x !== b.p[0] || y !== b.p[1]) { b.p[0] = x; b.p[1] = y; b.v = Math.min(b.v, 0.5); this.say('This is the edge of the map for now. Turn around, or press M to pick another place.', 'info', 'edge', 8) }
  }
  private touch(b: Bike, before: Vec, level: number) {
    const dry = this.city.ground.sea(b.p[0], b.p[1], b.z)
    if (dry !== false) { const [x, y] = dry ?? before; b.p[0] = x; b.p[1] = y; if (!dry) b.z = level; b.v = Math.min(b.v, 1); this.say('That is the water. Turn back towards the street.', 'info', 'shore', 12) }
    if (this.freeway(b.p) && !this.freeway(before)) { b.p[0] = before[0]; b.p[1] = before[1]; b.z = level; b.v = 0; this.say('That leads to a freeway, and bikes are not allowed on it. Turn back to the street.', 'teach', 'freeway', 12) }
    // Front and back of the bike, and whoever walks on its left.
    for (const [r, left, wide] of [[0.45, 0, 0.32], [-0.45, 0, 0.32], ...(b.walking ? [[0, ASIDE, SHOULDERS]] : [])]) {
      const cos = Math.cos(b.heading), sin = Math.sin(b.heading), at: Vec = [b.p[0] + cos * r - sin * left, b.p[1] + sin * r + cos * left], hit = this.solid.push(at, wide, b.z)
      if (!hit) continue
      b.p[0] += hit.p[0] - at[0]; b.p[1] += hit.p[1] - at[1]
      const into = -(Math.cos(b.heading) * hit.nx + Math.sin(b.heading) * hit.ny) * b.v
      if (into > 1.6 && this.cool <= 0) { this.sound.bump(); this.cool = 1; b.v *= 0.15; if (hit.what === 'parked car') this.say(`You hit a parked car. Ride about a car door's width, ${this.city.settings.doors}, away from them.`, 'teach', 'parked', 20) } else b.v *= into > 0.3 ? 0.9 : 1
      if (dist(b.p, before) > 1) { b.p[0] = before[0]; b.p[1] = before[1]; b.v = 0 }
    }
  }
  /** True if they touched and the ride went back. */
  private meet(): boolean {
    const b = this.bike
    if (this.cool > 0) return false
    for (const v of this.traffic.vehicles) {
      if (v.going || Math.abs(v.p[0] - b.p[0]) > 8 || Math.abs(v.p[1] - b.p[1]) > 8 || apart(v.z, b.z)) continue
      if (!outOfBox(b.p, 0.3, v.p, v.heading, v.len, v.width) || (b.v < 0.3 && v.v < 0.3)) continue
      if (this.pilot) { this.cool = 2; return false }
      this.sound.bump()
      const t = this.traffic.time, one = v.kind === 'bike' ? 'another cyclist' : v.kind === 'bus' ? 'a bus' : 'a car', o = this.on
      // Along the street, not across it or at a corner, where "against" means nothing.
      const against = !b.walking && (gaps(this.city.graph) ? this.city.graph.against(b.p, b.heading, (e) => this.level(e)) !== null : !!o && !this.city.graph.bikeMay(o.edge, this.dir))
      const dx = v.p[0] - b.p[0], dy = v.p[1] - b.p[1], fore = dx * Math.cos(b.heading) + dy * Math.sin(b.heading), along = Math.cos(angleDiff(v.heading, b.heading)) > 0.8
      // Steady, on your own side, and they came past or across from behind: that is theirs, and the game says so.
      const steady = Math.abs(b.yaw) < 0.35 && !against && t - this.broke.red >= 6 && t - this.broke.stop >= 6
      // Who was in front three seconds ago tells an overtaking driver from one you rode up beside.
      const was = this.past[Math.max(0, this.past.length - 6)], then = was?.traffic.vehicles.find((o) => o.id === v.id)
      const overtook = then !== undefined && (then.p[0] - was.bike.p[0]) * Math.cos(was.bike.heading) + (then.p[1] - was.bike.p[1]) * Math.sin(was.bike.heading) < 0
      const theirs = steady && ((along && v.v > b.v + 0.5 && fore < v.len / 2 + 1) || ((v.passing || v.lat > 0.4) && v.v > b.v && fore < v.len / 2 + 1) || (v.blink === -1 && (fore < 1 || overtook)))
      const why = theirs ? (v.blink === -1 ? 'It turned right across you. That was the driver\'s mistake, not yours, but a common one: slow down when a car is level with you near a corner.' : 'It came too close from behind. That was the driver\'s mistake, not yours.')
        : t - this.broke.red < 6 ? 'The light was red for you, so the cross traffic was not expecting you.' : t - this.broke.stop < 6 ? (v.leg.approach?.control === 'stop' ? 'You did not stop at the sign, so it was their turn.' : 'You had a stop sign and they did not.') : against ? 'You were riding against the traffic, where drivers do not look.'
        : v.blink === -1 && Math.cos(angleDiff(v.heading, b.heading)) > 0 ? 'It was turning right across you. Do not pass a turning vehicle on its right: wait behind it.' : v.v < 1 && Math.abs(angleDiff(v.heading, b.heading)) >= 0.6 ? 'It had stopped across your way. Cars turn and queue across bike lanes even when your light is green: be ready to stop.' : Math.abs(angleDiff(v.heading, b.heading)) < 0.6 ? 'Leave more room ahead, and look behind (Q) before moving over.' : 'Slow down where streets cross, and look both ways.'
      const again = t - this.lastHit < 20
      this.say(`You and ${one} touched. ${why} ${again ? 'Back five seconds, without them this time.' : 'Back five seconds: try it again.'}`, theirs ? 'info' : 'teach', `hit${this.noteId}`, 0)
      this.rewind(5); this.lastHit = this.traffic.time
      // Never the same crash twice in a row.
      if (again || theirs) this.traffic.remove(v.id)
      return true
    }
    if (this.pilot || b.v < 0.5 || b.walking) return false // two people on foot step round each other
    for (const w of this.traffic.people.list) {
      if (w.going || apart(w.z, b.z) || !outOfBox(w.p, 0.22, b.p, b.heading, 1.8, 0.5)) continue
      this.sound.bump()
      const t = this.traffic.time, again = t - this.lastHit < 20
      const why = this.hud.surface === 'off' ? 'The sidewalk is theirs: walk the bike there, and give them room.' : t - this.broke.red < 6 ? 'The light was red for you, and they were crossing on it.' : t - this.broke.stop < 6 ? 'You did not stop at the sign, and they were crossing.' : w.way.cross ? 'People crossing go first, painted crosswalk or not. Slow down as you come to a corner, and wait until they are past.' : 'Slow down where people stand close to the road, and give them room.'
      this.say(`You and someone on foot touched. ${why} ${again ? 'Back five seconds, without them this time.' : 'Back five seconds: try it again.'}`, 'teach', `hit${this.noteId}`, 0)
      this.rewind(5); this.lastHit = this.traffic.time
      if (again) this.traffic.people.remove(w.id)
      return true
    }
    return false
  }
  /** Riding on close in front of, or behind, someone who is crossing. */
  private yielding() {
    const b = this.bike
    if (this.pilot || b.v < 2) return
    for (const l of this.traffic.people.on.values()) for (const w of l) {
      if (w.going || !w.way.cross || apart(w.z, b.z) || this.crowded.has(w.id) || dist(w.p, b.p) > 2.2) continue
      const dx = w.p[0] - b.p[0], dy = w.p[1] - b.p[1]
      if (Math.abs(dx * Math.cos(b.heading) + dy * Math.sin(b.heading)) > 1) continue
      this.crowded.add(w.id)
      this.say('Someone was crossing. They go first: slow down early and pass well behind them.', 'teach', 'foot', 25)
    }
  }

  // ---------- Where am I, and what should I know?
  private locate() {
    let nobody: { id: number; to: number; text: string } | null = null as { id: number; to: number; text: string } | null
    const b = this.bike, g = this.city.graph, on = g.locate(b.p, b.heading, (e) => e.src.bikeOk && this.level(e))
    this.on = on && on.d < Math.max(on.edge.section.left, 3) + 7 ? on : null
    const h = this.hud, over = this.traffic.crossing(b, this.guide?.line, this.guide?.s, this.roads)
    /** The junction of the road crossed next, where what counts is whether its cars are held, and not the light of the rider's street. */
    const crossed = over && over.to < 40 ? this.roads?.find((m) => m.id === over.id)?.junction.id : undefined
    h.speed = b.v; h.grade += (b.grade - h.grade) * 0.12; h.legs = b.legs; h.watts = b.watts
    if (!this.on?.edge.inner) h.gradeKnown = gradeKnown(this.city, this.on?.edge.id) // inside a junction the street before still holds
    if (!this.on) { h.street = ''; h.stress = null; h.signal = null; h.stopSign = null; h.giveWay = null } else {
      const { edge, s, heading } = this.on
      this.dir = Math.cos(angleDiff(heading, b.heading)) >= 0 ? 1 : -1
      if (!edge.inner || !h.street) h.street = edge.src.name || (edge.src.kind === 'path' ? 'Bike path' : 'Unnamed street')
      if (!edge.inner) h.stress = this.router.stressOf(edge, this.dir)
      const ap = g.approachOf(edge.id, this.dir), left = this.dir === 1 ? edge.line.length - edge.trimB - s : s - edge.trimA, j = ap && g.junctions[ap.junction]
      const to = left - (j?.marked ? 4.2 : 1.2)
      h.signal = null; h.stopSign = null; h.giveWay = null
      if (ap && j && j.approaches.length > 2 && to < 70 && to > -6) {
        if (ap.control === 'signal' && !noLight(g, ap) && j.id !== crossed) { const l = light(j, ap.group, this.traffic.time); h.signal = { light: l.light, metres: Math.max(0, to) } }
        if (ap.control === 'stop' && to > -1) h.stopSign = Math.max(0, to)
        if (to < 40 && to > -1 && (ap.control === 'yield' || this.unsure(edge))) h.giveWay = ap.control === 'yield' && !ap.unsure ? 'yield' : 'unsure'
        if (h.giveWay === 'unsure' && gaps(g)) nobody = { id: j.id, to, text: whoFirst(g, edge, this.dir) }
        // Crossing the line.
        const w = this.wasOn
        if (!w || w.edge !== edge.id || w.dir !== this.dir) this.slowest = Infinity
        if (to < 9) this.slowest = Math.min(this.slowest, b.v)
        if (w && w.edge === edge.id && w.dir === this.dir && w.to > 0 && to <= 0 && !this.pilot) {
          if (h.signal?.light === 'red' && b.v > 0.5 && !(b.walking && this.pushing(this.guide?.s ?? -1, 5))) { // who pushes over their own street goes while its cars are held
             this.broke.red = this.traffic.time; this.say('That light was red. Wait behind the line: drivers with a green are not expecting you.', 'teach', `red${j.id}`, 15) }
          else if (ap.control === 'stop' && this.slowest > 1 && !b.walking) { this.broke.stop = this.traffic.time; this.say('You had a stop sign. Stop, look both ways, then go when it is your turn.', 'teach', `stop${j.id}`, 40) }
        }
      }
      this.wasOn = { edge: edge.id, dir: this.dir, to }
    }
    h.cars = !over || over.to > 40 || (over.on && !over.held) ? null : !over.held ? 'go' : over.on || over.left >= over.need ? 'held' : 'soon'
    h.onFoot = this.traffic.people.ahead(b, 10 + b.v * 3)
    // Something coming up behind: shown, because not everyone can hear it.
    h.behind = null
    for (const v of this.traffic.vehicles) {
      if (v.kind === 'bike' || apart(v.z, b.z)) continue
      const dx = v.p[0] - b.p[0], dy = v.p[1] - b.p[1], fore = dx * Math.cos(b.heading) + dy * Math.sin(b.heading), side = -dx * Math.sin(b.heading) + dy * Math.cos(b.heading)
      if (fore < -1 && fore > -32 && Math.abs(side) < 5 && Math.cos(angleDiff(v.heading, b.heading)) > 0.7 && v.v > 1 && (h.behind === null || -fore < h.behind)) h.behind = -fore - v.len / 2
    }
    if (this.tick % 30 === 0) this.label()
    this.progress(); if (this.law && !this.auto) this.offer(this.route && !h.offRoute ? this.guide?.s ?? null : null)
    // In full at the first two of a ride: at most junctions here it is so, and a card that nags is not read. A note on how to cross here says it already.
    const s = this.guide?.s ?? 0, now = this.traffic.time
    if (nobody && !this.auto && this.whole < WHOLE && this.crossing === null && !this.asked.has(nobody.id) && (now - this.lastTold >= READ || this.lastRank === LESSER) && !this.route?.watch.some((w) => (w.short || (w.text === nobody!.text && w.text !== unsaid(g))) && Math.abs(w.at - s - nobody!.to) < 10)) { this.asked.add(nobody.id); this.whole++; this.lastTold = now; this.lastRank = 1; this.say(nobody.text, 'watch', `who${nobody.id}`, 1e6) }
  }
  /** Does nobody know who must stop at the end of this street, going this way? */
  private unsure(e: Edge): boolean { const g = this.city.graph; return gaps(g) ? nobodyKnows(g, e, this.dir) : !!g.approachOf(e.id, this.dir)?.unsure && e.src.cls !== 'service' }
  /** Puts the names the player wants on the street signs and over the roofs. */
  rename() { if (!this.names.two) return; this.view.setNames((name) => this.names.line(name)); this.label() }
  /** Names over the roofs: the place a ride goes to, and the two nearest landmarks ahead. Few, so the street stays clear. */
  label() {
    const b = this.bike, near: { p: Place; way: number }[] = [], way = (p: Place) => Math.atan2(p.p[1] - b.p[1], p.p[0] - b.p[0])
    if (this.settings.labels && !this.auto) for (const { p, d } of this.places.filter((p) => p.why && p !== this.goal).map((p) => ({ p, d: dist(p.p, b.p) })).sort((x, y) => x.d - y.d)) {
      // Close up the thing itself is enough. Two names in one direction would cover each other.
      if (d < 80 || d > 600 || Math.cos(angleDiff(way(p), b.heading)) < 0.3 || near.some((o) => Math.abs(angleDiff(o.way, way(p))) < 0.25)) continue
      if (near.push({ p, way: way(p) }) === 2) break
    }
    const list = [...near.map(({ p }) => ({ p, goal: false })), ...(this.goal && !this.auto && dist(this.goal.p, b.p) < 250 ? [{ p: this.goal, goal: true }] : [])]
    this.view.setLabels(list.map(({ p, goal }) => ({ id: p.id, text: this.names.line(p.name), p: p.p, z: this.city.ground.height(p.p[0], p.p[1]) + (goal ? 6 : p.kind === 'park' ? 12 : 20), goal })))
  }
  /** Off the line, and the last look for a new one found none. */
  private stuck = false
  private progress() {
    const h = this.hud, g = this.guide, r = this.route
    h.next = null; h.left = null; h.offRoute = false
    if (!g || !r) { if (!this.auto) this.wander(); return }
    // Look only near where we were, so a route that crosses itself does not jump ahead.
    let best = { d: Infinity, s: g.s }
    for (let s = Math.max(0, g.s - 15); s <= Math.min(g.line.length, g.s + 60); s += 2) { const d = dist(g.line.place(s).p, this.bike.p); if (d < best.d) best = { d, s } }
    if (best.d < 18) { g.s = Math.max(g.s, best.s); g.lost = 0 } else {
      const anywhere = g.line.nearest(this.bike.p)
      if (anywhere.d < 9 && anywhere.s > g.s && anywhere.s < g.s + 400 && Math.cos(angleDiff(anywhere.heading, this.bike.heading)) > 0.5) { g.s = anywhere.s; g.lost = 0 } else g.lost += 0.1
    }
    // Beside every street, or where no way leads back, no new line can come: then the card does not promise one.
    if (!g.lost) this.stuck = false
    h.offRoute = g.lost > 1.5; h.noLine = !h.offRoute || !gaps(this.city.graph) ? null : !this.on ? 'street' : this.stuck ? 'none' : null
    if (g.lost > 5 && !this.auto && this.on) { // A new line from here, by the same rule. Not every wrong turn is wrong.
      g.lost = gaps(this.city.graph) ? 1.6 : 0 // still off the line, and still told so
      const fresh = this.router.find([this.bike.p, ...r.stops.filter((_, i) => i > 0 && (i === r.stops.length - 1 || r.stopsAt[i] > g.s + 5))], r.mode, this.bike.z)
      this.stuck = !fresh; if (fresh) { this.follow(fresh); this.say('New line from here', 'info', 'reroute', 0) }
      return
    }
    const here = this.pushing(g.s, 4)?.step, step = here ?? r.steps.find((x) => x.at > g.s + 3 && x.turn !== 'start')
    this.showing = step ?? null
    if (step) h.next = { street: step.turn === 'end' ? this.goal?.name ?? '' : step.street, text: step.turn === 'end' && this.goal ? `Arrive at ${this.goal.name}` : step.turn === 'end' && step.at - g.s > 25 && gaps(this.city.graph) ? 'Ride on to the end of your route' : step.text, turn: step.turn, metres: here ? -1 : step.at - g.s }
    h.left = { metres: g.line.length - g.s, seconds: (r.seconds * (g.line.length - g.s)) / g.line.length }
    if (gaps(this.city.graph)) this.tell(r, g.s)
    else if (!this.auto) r.watch.forEach((w, i) => {
      const key = `w${w.at}${w.kind}`, second = r.watch.findIndex((o) => o.at === w.at && o.kind === w.kind) < i
      if (!second ? w.at > g.s - 5 && w.at < g.s + 45 : this.told.has(key) && w.at > g.s - 150 && this.traffic.time > this.gone) this.say(inUnits(this.ahead(w), this.units), 'watch', second ? key + w.text : key, 1e6) // two of one kind at one place: the second when the first has been read
    })
    if (this.state === 'riding' && this.ride && (g.line.length - g.s < 9 || (g.line.length - g.s < 40 && dist(this.bike.p, r.pts[r.pts.length - 1]) < 9))) this.finish(true)
  }
  // ---------- On foot, where the law asks for it
  /** Does this city's law ask riders to get off and push? */
  private get law() { return !!this.city.settings.law }
  private pushes: Push[] = []
  /** The rider got off without asking, on a sidewalk, and gets back on the same way. */
  private aside = false
  /** The rider asked to get off while riding: the bike brakes first. */
  private asks = false
  /** The step on the turn card. */
  private showing: Step | null = null
  private offFor = 0
  private onFor = 0
  /** The place to push that the rider is at, and whether they have been off the bike there. */
  private over: { at: Push; walked: boolean } | null = null
  /** The part of the route to push that lies here, or begins within `before` metres. */
  private pushing(s: number, before = 0) { return this.pushes.find((p) => s >= p.from - before && s < p.to) }
  private dismount() {
    if (!this.law) return
    const b = this.bike
    if (b.walking) { if (this.hud.surface === 'off') this.say('Get back on when you are on the road.', 'info', 'remount', 5); else b.walking = this.aside = false } else if (b.v < STEP_OFF) b.walking = true
    else this.asks = !this.asks
  }
  /** Before each step: who gets off by themselves, and who asked to. */
  private afoot(input: Input, surface: 'road' | 'off'): Input {
    const b = this.bike
    if (this.pilot) { if (b.v < STEP_OFF) b.walking = !!input.walk; return input }
    this.offFor = surface === 'off' ? this.offFor + STEP : 0; this.onFor = surface === 'road' ? this.onFor + STEP : 0
    if (!b.walking && this.offFor > 0.3 && b.v > 0.3 && b.v < 2.2) {
      const asked = this.asks; b.walking = true; this.aside = !asked; this.asks = false
      const on = walkAt(this.city, b.p, 5, (w) => w.kind === 'street' || w.kind === 'square')?.on
      if (!asked) this.say(on ? `${on.walk.name ?? 'This'} is a ${on.kind} for walking. Get off and push.` : `Off the road you walk the bike. ${this.city.settings.sidewalk}`, 'info', on ? `foot${on.walk.name}` : 'walk', 90)
    }
    if (b.walking && this.aside && this.onFor > 0.4 && input.pedal > 0.1 && this.mayRide() && !this.pushing(this.guide?.s ?? -99, 15)) b.walking = this.aside = false
    if (!this.asks) return input
    if (b.v < STEP_OFF) { b.walking = true; this.asks = false }
    return { ...input, pedal: 0, push: false, brake: Math.max(input.brake, 0.6) }
  }
  /** Is the rider on a street or path where bikes may go this way? */
  private mayRide() { return !!this.on && this.on.d < this.on.edge.section.left + 0.5 && this.city.graph.bikeMay(this.on.edge, this.dir) }
  /** What the turn card offers, and one word to who rode over: no blame, no reward. */
  private offer(s: number | null) {
    const b = this.bike, near = s === null ? undefined : this.pushing(s, Math.max(30, b.v * 5)), // whoever comes fast down a hill needs longer to stop
      at = near && s! >= near.from ? near : undefined
    this.hud.foot = !b.walking ? (near && (!near.step || near.step === this.showing) ? 'off' : null) : near || this.aside || this.hud.surface === 'off' || !this.mayRide() ? null : 'on'
    this.hud.pushFor = this.hud.foot === 'off' && !near!.step ? near!.to - Math.max(s!, near!.from) : null
    if (at) this.over = { at, walked: b.walking || (this.over?.at === at && this.over.walked) }
    else if (this.over) { const { at: was, walked } = this.over; this.over = null; if (!walked && !this.pilot && s !== null && s >= was.to && s < was.to + 20) this.say('That was a place to get off and push the bike.', 'info', 'rode', 1e6) }
  }
  private target: Place | null = null
  /** Where to ride to for a place: a park at its edge, not its middle. */
  private toward(p: Place): Vec { return p.door ?? p.p }
  /** With no route, point to the nearest place not found yet, and keep to it until it is found or left far behind. */
  private wander() {
    const b = this.bike
    let near: { place: Place; p: Vec; d: number } | null = null
    // Not one behind the rider, where another is not much farther: turning round is no way to begin.
    let least = Infinity; const turning = gaps(this.city.graph), behind = (p: Vec) => turning && Math.cos(angleDiff(Math.atan2(p[1] - b.p[1], p[0] - b.p[0]), b.heading)) < -0.3
    for (const place of this.places) { const p = this.toward(place), d = dist(p, b.p), cost = d * (behind(p) ? 3 : 1); if (place.door && !this.found.has(place.id) && d < 900 && cost < least) { near = { place, p, d }; least = cost } }
    if (!near) return
    const kept = this.target && !this.found.has(this.target.id) ? this.target : null, there = kept && dist(this.toward(kept), b.p)
    if (kept && there! < near.d + 250) near = { place: kept, p: this.toward(kept), d: there! }
    this.target = near.place
    const a = angleDiff(Math.atan2(near.p[1] - b.p[1], near.p[0] - b.p[0]), b.heading), side = Math.abs(a) < 0.6 ? 'ahead' : Math.abs(a) > 2.4 ? 'behind you' : a > 0 ? 'to your left' : 'to your right'
    this.hud.next = { street: near.place.name, text: `To find: ${near.place.name}, ${side}`, turn: Math.abs(a) < 0.6 ? 'on' : Math.abs(a) > 2.4 ? 'back' : a > 0 ? 'left' : 'right', metres: near.d }
  }
  /** Changes the route without starting again: from here, by the places still ahead. */
  change(route: Route, goal: Place | null = this.goal): boolean {
    const along = new Line(route.pts).nearest(this.bike.p), ahead = along.d < 30 ? along.s : 0
    const fresh = this.router.find([this.bike.p, ...route.stops.filter((_, i) => i === route.stops.length - 1 || (i > 0 && route.stopsAt[i] > ahead + 5) || (i === 0 && !ahead && along.d >= 30))], route.mode, this.bike.z)
    if (!fresh) return false
    this.planned = route; this.goal = goal; this.follow(fresh); this.locate()
    if (this.ride) this.ride.route = this.wish(route, goal)
    return true
  }
  /**
   * What to watch for in a city read from the map, where there is much of it: one note at a time, each long enough to be read, and none once its place is behind.
   * What matters more goes first, and takes the place of a lesser note when it could not wait for it. How to cross a road stays until the rider is over.
   */
  private tell(r: Route, s: number) {
    if (this.auto) return
    const now = this.traffic.time, v = Math.max(this.bike.v, 3), key = (w: Watch) => `w${w.at}${w.kind}${w.text}`, near = Math.max(45, v * 9), far = Math.max(near, v * 4 * READ)
    if (this.crossing !== null && (s > this.crossing + 5 || s < this.crossing - far)) this.crossing = this.holding = null
    let cross: Watch | null = null, other: Watch | null = null
    for (const w of r.watch) {
      // A ride starts a little way along its line. What is said of the street it starts on still holds for the first metres.
      if (w.at < (s < SETOFF && w.at < 5 && w.kind !== 'crossing' ? 0 : s - 1) || w.at > s + far || this.told.has(key(w)) || w.text === unsaid(this.city.graph)) continue // that one is said where it is so, at the junction
      if (w.once && this.whole >= WHOLE) continue // a small road like the last ones: the sign on screen says that nobody knows who must stop
      if (w.kind === 'stress' && (w.at < this.lastLevel.at || (levelOf(w) === this.lastLevel.of && this.away(r, w.at) <= FORGET))) continue // the level is on screen all the time, so a word only when it is another one
      if (w.kind === 'crossing') cross ??= w
      else if ((rank(w) < LESSER || w.at < 5 || (w.at - s > v * 1.5 && w.at - s < v * 3 * READ)) && (!other || rank(w) < rank(other))) other = w // the lesser ones not when it is too late to be of use
    }
    if (this.crossing !== null) return
    // The crossing comes last, to stay: until it has to come, there is time for what else is to be known there.
    const time = cross ? (cross.at - s) / v : Infinity, next = cross && (!other || time < (rank(other) < LESSER ? READ + 2 : 2 * READ)) ? (cross.at < s + near ? cross : null) : other
    if (!next || (now - this.lastTold < (rank(next) ? READ : GLANCE) && !(rank(next) < this.lastRank && next.at - s < v * READ))) return
    this.lastTold = now; this.lastRank = rank(next)
    this.say(inUnits(next.at < s ? next.text : this.ahead({ ...next, text: next.held ? (this.heldTold ? next.short! : next.text) : next.short && this.whole >= WHOLE ? next.short : aloud(next) }), this.units), 'watch', key(next), 1e6); if (next.held) this.heldTold = true; else if (next.short) this.whole++
    if (next.kind === 'crossing') { this.crossing = next.at; this.holding = this.noteId }
    if (next.level) this.lastLevel = { at: next.at, of: levelOf(next), away: 0 }
  }
  /** Metres on streets of another stress level since the last one told, up to `s` along the route. */
  private away(r: Route, s: number): number {
    const g = this.city.graph; let sum = this.lastLevel.away, at = 0, end = -1
    for (const run of r.runs) {
      const edge = g.edges[run.edge], from = g.start(edge, run.dir), a = end < 0 || end === from ? at : at + dist(g.nodes[end], g.nodes[from]), b = a + Math.abs(run.s1 - run.s0)
      if (a >= s) break
      if (!edge.inner && levelOf(this.router.stressOf(edge, run.dir)) !== this.lastLevel.of) sum += Math.max(0, Math.min(b, s) - Math.max(a, this.lastLevel.at))
      at = b; end = g.end(edge, run.dir)
    }
    return sum
  }
  private lastTold = -Infinity
  private lastRank = LESSER
  /** The last stress level told in this ride, where it starts, and the metres on other levels before this route began. */
  private lastLevel = NO_LEVEL
  /** Where the road is that the note on screen tells how to cross. */
  private crossing: number | null = null
  /** How often this ride has been told that in full. */
  private whole = 0
  /** Has it been told that a green beside a bikeway is for cars too? */
  private heldTold = false
  /** The note that stays on screen for as long as it takes, at a red light too. */
  holding: number | null = null
  private ahead(w: Watch) { return `${w.kind === 'hill' ? '' : 'Ahead: '}${w.text}` }
  private watch(surface: 'road' | 'off') {
    this.hud.surface = surface
    if (this.auto) return
    // Also in the middle of one, far from any street for bikes.
    const b = this.bike
    const riding = surface === 'off' && b.v > 0.5 && !this.law // where the law asks riders to push, they get off by themselves there, and are told then
    const foot = riding ? walkAt(this.city, b.p, 5, (w) => w.kind === 'street' || w.kind === 'square')?.on : null
    if (foot) this.say(`${foot.walk.name ?? 'This'} is a ${foot.kind} for walking. Get off and push.`, 'info', `foot${foot.walk.name}`, 90)
    if (!this.on) return
    const { edge } = this.on, { stress } = this.hud
    const under = goesUnder(this.city, edge), end = under?.ends.find((p) => dist(p, b.p) < 35 && Math.cos(angleDiff(Math.atan2(p[1] - b.p[1], p[0] - b.p[0]), b.heading)) > 0.5)
    if (end) this.say(under!.text, 'info', `under${edge.id}`, 90)
    if (stress && isOpen(stress) && surface === 'road' && !this.store.data.dots) { this.store.data.dots = true; this.store.write(); this.say(`Dots mean the map does not say. ${edge.src.kind === 'path' ? 'What parts you from the cars' : 'The speed sign on the street'} decides how it feels.`, 'info', 'dots', 1e6) }
    if (!foot && riding) this.say(`Off the road you walk the bike. ${this.city.settings.sidewalk}`, 'info', 'walk', 90)
    const wrong = b.v > 1 && !b.walking ? this.city.graph.against(b.p, b.heading, (e) => this.level(e)) : null
    // Where the route says to get off and push, or that it may be right to, the rider is on foot, and nobody on foot rides the wrong way.
    const pushed = !!wrong && !!this.guide && !!this.route?.steps.some((x) => (x.push || x.walk) && Math.abs(x.at - this.guide!.s) < 15)
    this.wrongFor = wrong && !pushed ? this.wrongFor + 0.1 : 0
    if (wrong && this.wrongFor > 1.5) this.say(`${wrong.src.name || 'This street'} is one-way, and you are riding against it.`, 'teach', `way${wrong.id}`, 60)
    if (b.legs < 0.05) this.say('Your legs are empty. Ease off and they come back.', 'info', 'legs', 60)
    const list = this.edgeCells.get(edge.id), cell = list?.[Math.min(list.length - 1, Math.floor((this.on.s / edge.line.length) * list.length))]
    if (cell && !this.cells.has(cell) && surface === 'road' && !b.walking && this.city.graph.bikeMay(edge, this.dir)) {
      this.cells.add(cell)
      let more = false
      for (const id of this.cellEdges.get(cell) ?? []) { const was = this.ridden.get(id) ?? 0; if (this.cover(id) >= 0.6 && was < 0.6) more = true }
      if (more) this.onChange()
    }
    for (const p of this.places) if (!this.found.has(p.id) && (dist(p.p, b.p) < (p.kind === 'park' ? 60 : 32) || (p.door && dist(p.door, b.p) < 15))) {
      this.found.add(p.id); this.store.data.found.push(p.id); this.store.write(); this.sound.found(); this.say(`Found: ${p.name}${p.why ? `. ${p.why.text}` : ''}`, 'found', `f${p.id}`, 1e6); break
    }
  }
  private cell(p: Vec) { const [lon, lat] = this.geo.toLonLat(p[0], p[1]); return `${Math.round(lon * 5000)},${Math.round(lat * 6500)}` }
  private cover(id: number): number {
    const list = this.edgeCells.get(id)
    if (!list) return 0
    const share = list.filter((c) => this.cells.has(c)).length / list.length
    if (share > 0) this.ridden.set(id, share)
    return share
  }
  /** Kilometres of street ridden, out of those there are. */
  explored() {
    let done = 0, all = 0
    for (const id of this.edgeCells.keys()) { const e = this.city.graph.edges[id]; if (!e.src.bikeOk) continue; all += e.line.length; if ((this.ridden.get(id) ?? 0) >= 0.6) done += e.line.length }
    return { done: done / 1000, all: all / 1000, places: this.places.filter((p) => this.found.has(p.id)).length, ofPlaces: this.places.length }
  }
  wasFound(p: Place) { return this.found.has(p.id) }
  wasRidden(e: Edge) { return (this.ridden.get(e.id) ?? 0) >= 0.6 }
  /** How much there is of one kind, at once and during a ride too. */
  setLife(kind: Life, level: Amount) {
    this.settings[kind] = level; this.store.write(); this.crowd()
    const t = this.traffic; t.setLevel(t.cars, t.bikes, t.people.want, this.bike)
  }
  /** What to keep of a route, to find it again in a later city pack. */
  wish(r: Route, goal: Place | null) { return { mode: r.mode, stops: r.stops.map((p) => this.world(p)), ...(goal ? { to: goal.id } : {}) } }
  /** The place a past ride or a saved route went to, if this map still has it. */
  goalOf(was: Ride | SavedRoute): Place | null { const id = 'path' in was ? was.route?.to : was.to; return (id && this.city.streets.places.find((p) => p.id === id)) || null }
  /** The route of a past ride or a saved route. Rides without one, such as wandering, give the streets that were ridden. Null if the streets no longer allow it. */
  again(was: Ride | SavedRoute): Route | null {
    const kept = 'path' in was ? was.route : was
    if (kept) return this.plan(kept.stops.map((p) => this.local(p)), kept.mode)
    return 'path' in was && was.path.length > 1 ? this.router.match(was.path.map((p) => this.local(p)))?.route ?? null : null
  }
  plan(stops: Vec[], mode: Mode) { return this.router.find(stops, mode) }
}
