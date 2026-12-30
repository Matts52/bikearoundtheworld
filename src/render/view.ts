// The picture: sky, light, camera, and what to draw each frame. Knows nothing of keys, menus or saving.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { clamp } from '../geo/polyline.ts'
import type { Bike } from '../sim/bike.ts'
import type { Traffic } from '../sim/traffic.ts'
import type { City } from '../world/city.ts'
import type { PackTile, Tall } from '../world/pack.ts'
import type { Parked, Solid } from '../world/solid.ts'
import { pavementOf } from '../world/pavement.ts'
import { bridges, viaducts } from './bridges.ts'
import { materials, raise, Trimmings } from './buildings.ts'
import { air, clock, lightOf } from './air.ts'
import { card, letCastIn, news, openSurfaces, setBase } from './stock.ts'
import { Camera } from './camera.ts'
import { Heavens } from './sky.ts'
import { Shade } from './shade.ts'
import { Bounce } from './bounce.ts'
import { Firsts, sentBy } from './firsts.ts'
import { Lens } from './lens.ts'
import { Land } from './land.ts'
import { bayBridge } from './bay-bridge.ts'
import { piers, sea } from './sea.ts'
import { Skyline } from './towers.ts'
import { Far, type FarFiles } from './far.ts'
import { type Label, Labels, shopBoards } from './names.ts'
import { type Air, DIM, type Level, LEVELS, named, Pace, type Quality, type Sky, skyAt, weathered } from './presets.ts'
import { eyeAt, understudies } from './crew.ts'
import { Rider } from './rider.ts'
import { elsewhere, lateSights, sights, type Sights } from './monuments.ts'
import { Movers } from './movers.ts'
import { Slabs } from './pavement.ts'
import { type Block, Signals, Still } from './things.ts'
import { Walkers } from './walkers.ts'
import { Weather } from './weather.ts'
import { CLEAR, type Shown } from '../world/weather.ts'

export interface Look { camera: 'behind' | 'near' | 'eyes'; back: boolean; fov: number; calm: boolean; motor: boolean; quality: Quality; air: Air
  /** Time of day, 0 to 24. When given it wins over `air`. */ hour?: number
  /** Clear when not given. */ weather?: Shown
  /** The player drags to look round: radians left, radians up, and how much nearer (1 is the usual distance). */ orbit?: { yaw: number; pitch: number; near: number }
  /** The world stands still, and the wind and the water with it. */ still?: boolean
  /** What the rider is doing with the bike. */ pose?: Pose; /** For the display on the bars; the city's own when not given. */ units?: 'mph' | 'km/h'
  /** The camera is somewhere of its own, as east, north, up: over the city, or in photo mode. The rider is still drawn. */ above?: { eye: [number, number, number]; at: [number, number, number]; fov: number; /** Only the city from above is to be seen, however near the eye comes: the streets there are not open. */ whole?: boolean } }
/** Each 0 when nothing is done. `hop`: metres off the ground. `wheelie`: radians the front wheel is up, less than 0 for the back wheel. `skid`: radians the bike slides sideways. `stand`, `hands`: 0 to 1, standing on the pedals and letting go of the bars. */
export interface Pose { hop: number; wheelie: number; skid: number; stand: number; hands: number; /** Radians the bars are turned, left more than 0. */ steer: number }
/** Script time for building new tiles in one frame, milliseconds. */
const BUILD = 3, GROW = 1, ASIDE = 6
/** Metres: the start of a ride waits for the houses this near. Those beyond follow in the first seconds of it, nearest first. */
const CLOSE = 300
/** How far off the parked cars, and the kerbs, wires and names, of a tile are drawn, metres. */
const NEAR = 340, MID = 620
interface Standing extends Block { group: THREE.Group; x: number; y: number }

export class View {
  readonly renderer: THREE.WebGPURenderer
  private scene = new THREE.Scene()
  private firsts = new Firsts(this.scene, (l) => sentBy(this.renderer)(l))
  /** Where the picture is taken from: camera.ts. */
  readonly eye: Camera
  private camera: THREE.PerspectiveCamera
  private sun = new THREE.DirectionalLight('#fff0d2', 2.6)
  private city: City
  private land!: Land
  private slabs!: Slabs
  /** How far the bike has been lifted on to a sidewalk. */
  private step = 0
  private rider = new Rider()
  private movers!: Movers
  private walkers!: Walkers
  private weather!: Weather
  private signals!: Signals
  private still!: Still
  private looks!: ReturnType<typeof materials>
  private trims!: Trimmings
  /** Sights seen from far away, there from the start. */
  private stand!: Sights
  private tiles = new Map<string, Standing>()
  /** Tiles being built, a little in every frame. */
  private work = new Map<string, Generator<void, Standing>>()
  /** How sharp pictures stay at a slant. */
  private slant = 1
  private heavens = new Heavens()
  private shade: Shade | null = null
  private bounce!: Bounce
  private lens: Lens | null = null
  private pace = new Pace()
  private beat = { was: 0, gap: 16.7, script: 0 }
  /** The light that is shown. */
  sky!: Sky
  private lamp = new THREE.SpotLight('#fff0cf', 0, 34, 0.5, 0.7, 1)
  private shown: { quality: Quality | null; air: Air | null; hour: number; weather: Shown } = { quality: null, air: null, hour: -1, weather: CLEAR }
  /** Metres above the sea of the streets, for fog that lies on them. */
  private streets = 0
  private size: [number, number] = [1, 1]
  private labels = new Labels()
  private ahead = new THREE.Vector3()
  private fresh = true
  /** Something was put up, taken down or resized since the last picture; and something is still being painted or grown, a little in every picture. */
  private stale = true
  private making = false
  /** How much of what is fetched the last picture could show. */
  private heard = 0
  /** There is more to show than the last picture did. Tiles being built count when they are done: see `aside`. */
  get busy() { return this.stale || this.fresh || this.making || this.heard !== news.count || this.bounce.changed }
  get building() { return this.work.size > 0 || this.rising !== null }
  /** Goes on building tiles for some milliseconds in a turn without a picture. Nobody rides then, so it may take more of the turn. */
  aside() { if (this.building) this.toil(ASIDE) }
  /** Milliseconds between pictures as meant, 0 for the screen's own. */
  every = 0
  private world = 0
  constructor(city: City, canvas: HTMLCanvasElement, webgl: boolean, base = '') {
    setBase(base)
    this.streets = city.ground.height(0, 0)
    this.city = city; this.eye = new Camera(city.ground); this.camera = this.eye.eye
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: false /* lens.ts smooths */, alpha: false, forceWebGL: webgl, powerPreference: 'high-performance' })
    const lost = this.renderer.onDeviceLost.bind(this.renderer)
    this.renderer.onDeviceLost = (why) => { lost(why); this.onLost() }
    this.scene.fogNode = this.heavens.fog; this.scene.environment = lightOf.value
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.bounce = new Bounce(city)
    this.scene.add(this.bounce, this.heavens.dome, this.sun, this.sun.target, this.rider.group, this.labels.group, this.lamp, this.lamp.target)
  }
  /** Builds the city. `tell` is called between steps so a loading bar can move. */
  async open(tell: (part: number, what: string) => Promise<void>, rails: Solid['rails'] = []) {
    await this.renderer.init(); card.parts = this.backend === 'WebGPU'; card.upload = (t) => this.renderer.initTexture(t)
    // Photographs come when they come: the ride starts in plain colours and sharpens.
    openSurfaces(this.packs).catch((e) => console.warn('No photographed surfaces', e));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap
    const a = Math.min(16, this.renderer.getMaxAnisotropy())
    await tell(0.45, 'Laying out the streets'); this.land = new Land(this.city, a); this.slabs = new Slabs(this.city); this.scene.add(this.land.group, this.slabs.group); this.firsts.watch(this.land.group); this.firsts.watch(this.slabs.group)
    await tell(0.55, 'Mixing the paint'); this.looks = materials(); this.trims = new Trimmings(this.city, this.looks.solid); this.scene.add(this.trims.group); this.firsts.watch(this.trims.group); this.slant = a; this.still = new Still(this.city, a)
    // Bridges are few and seen from afar, so they stand from the start and not tile by tile.
    if (this.city.ground.decks.size) { await tell(0.58, 'Building the bridges'); this.scene.add(bridges(this.city, rails, this.land.painter, a)); if (this.city.info.core) this.scene.add(viaducts(this.city)) }
    // Open water where the pack says low ground is the sea. A mapped shore is drawn with the ground (land.ts).
    if (this.city.info.sea === true) for (const m of [sea(this.city), piers(this.city), bayBridge(this.city)]) if (m) this.scene.add(m)
    // The sights are built a piece at a time, and the page gets a turn whenever a few milliseconds are used up.
    for (let work = sights(this.city), since = performance.now(); ; ) { const s = work.next(); if (s.done) { this.stand = s.value; break } if (performance.now() - since > 8) { await new Promise((ok) => setTimeout(ok)); since = performance.now() } }
    for (const m of this.stand.meshes) { this.scene.add(m); this.firsts.add(m) }
    await tell(0.6, 'Timing the lights'); this.signals = new Signals(this.city); this.movers = new Movers(this.city); this.walkers = new Walkers(this.city); this.weather = new Weather(this.city); this.scene.add(this.weather.group, this.movers.group, this.walkers.group, this.still.group); for (const g of [this.movers.group, this.movers.people.group, this.walkers.group, this.still.group, this.still.parked.group]) this.firsts.watch(g)
  }
  /** Puts up the tall buildings of the whole city. They come after the ride has begun. */
  rise(tall: Tall[]) { if (this.far) return; const late = new Set([...this.stand.late.values()].flat().flatMap((l) => [l.building, ...(l.also ?? []).map((o) => o.building)])); this.rising = Skyline.build(this.city, tall.filter((b) => !this.stand.skip.has(b.id) || late.has(b.id))) }
  /** The city from above. Until it is there, or where a pack has none, the skyline of tall buildings does. */
  far: Far | null = null
  /** Where the rider's own camera stands, also while the picture is taken from somewhere else. */
  home: NonNullable<Look['above']> = { eye: [0, 0, 0], at: [1, 0, 0], fov: 62 }
  private way = new THREE.Vector3()
  /** The graphics card reads colours packed eight to one. */
  private get packs() { return this.backend === 'WebGPU' && this.renderer.hasFeature('texture-compression-bc') }
  async overlook(files: FarFiles) { const far = await Far.make(this.city, files, this.packs, this.stand.outlines); if (this.skyline) { this.scene.remove(this.skyline.group); this.skyline = null } this.rising = null; for (const key of this.tiles.keys()) far.hide(key, true); this.far = far; this.stale = true; this.scene.add(far.group); this.firsts.add(far.group) }
  /** With the camera up over the city, leaves out what cannot be seen from there and reaches further. */
  private lift(above: Look['above'], dt: number) {
    const c = this.camera, up = above ? above.eye[2] - this.city.ground.height(above.eye[0], above.eye[1]) : null, aloft = this.far?.show(up, dt, above?.whole, c.position) ?? false, near = up !== null && up > 60 ? 3 : 0.15, far = up !== null && up > 60 ? 40000 : 7000
    // From high up the city must be plain to see: the layer melts away, and the air clears.
    const high = clamp(((up ?? 0) - 60) / 500, 0, 1), { bank } = this.sky.weather ?? {}
    air.bankThick.value = bank ? bank.thick * (1 - high) : 0; air.hidden.value = this.sky.hidden + Math.max(0, 9000 - this.sky.hidden) * high
    if (c.near !== near || c.far !== far) { c.near = near; c.far = far; c.updateProjectionMatrix() }
    for (const o of [this.land.group, this.slabs.group, this.trims.group, this.rider.group, this.movers.group, this.walkers.group, this.still.group, this.labels.group, this.weather.group]) o.visible = !aloft
    for (const t of this.tiles.values()) t.group.visible = !aloft
  }
  private rising: Generator<void, Skyline> | null = null
  private skyline: Skyline | null = null
  /** Starts building what stands on a tile. It appears when it is done, a few frames later. */
  raise(key: string, tile: PackTile, parked: Parked[]) { this.raze(key); this.slabs.open(key, tile); this.land.open(key, tile); this.work.set(key, this.build(key, tile, parked)) }
  private *build(key: string, tile: PackTile, parked: Parked[]): Generator<void, Standing> {
    const gone = elsewhere(this.city, tile.buildings, this.stand.skip); this.trims.open(key, tile, gone); const houses = yield* raise(this.city, tile, this.looks, this.slant, gone, (walls) => this.bounce.open(key, walls)), boards = shopBoards(tile.signs ?? [], this.city), marks = yield* lateSights(this.city, this.stand.late.get(key)), { near, mid } = yield* this.still.build(key, tile, parked), lights = this.signals.build(key), /* these two put things up at once, so no pause may follow them: raze() would not know of them */ group = new THREE.Group(), size = this.city.info.tiles.size, [i, j] = key.split(',').map(Number)
    for (const m of [...houses, ...boards, ...near, ...mid, ...lights, ...marks]) group.add(m)
    group.matrixAutoUpdate = false
    return { group, near, mid: [...mid, ...boards], x: (i + 0.5) * size, y: (j + 0.5) * size }
  }
  /** Takes a tile down and gives its memory back. */
  raze(key: string) {
    this.stale = true; this.work.delete(key); this.trims.close(key); this.bounce.close(key); this.land.close(key); this.slabs.close(key)
    const t = this.tiles.get(key)
    if (!t) return
    this.scene.remove(t.group); this.signals.drop(key); this.still.drop(key); this.tiles.delete(key); this.skyline?.hide(key, false); this.far?.hide(key, false)
    for (const m of t.group.children as THREE.Mesh[]) { if (!m.geometry.userData.shared) m.geometry.dispose(); m.dispose?.() /* the renderer remembers each mesh until told */; const own = m.userData.own as THREE.MeshBasicNodeMaterial | undefined; own?.map?.dispose(); own?.dispose() }
  }
  /** Goes on building for some milliseconds. True when nothing is left to do. */
  private toil(ms: number): boolean {
    const end = performance.now() + ms
    for (const [key, job] of this.work) for (;;) {
      if (performance.now() >= end) return false
      const step = job.next()
      if (step.done) { this.work.delete(key); this.tiles.set(key, step.value); this.scene.add(step.value.group); this.firsts.add(step.value.group); this.skyline?.hide(key, true); this.far?.hide(key, true); this.stale = true; break }
    }
    while (this.rising) {
      if (performance.now() >= end) return false
      const step = this.rising.next()
      if (step.done) { this.rising = null; this.skyline = step.value; for (const key of this.tiles.keys()) this.skyline.hide(key, true); this.scene.add(this.skyline.group); this.stale = true }
    }
    return true
  }
  /** Small things far away cost nothing. */
  private cull(p: Vec, level: Level) {
    const half = this.city.info.tiles.size / 2
    for (const t of this.tiles.values()) {
      const d = Math.hypot(Math.max(0, Math.abs(p[0] - t.x) - half), Math.max(0, Math.abs(p[1] - t.y) - half))
      for (const [list, far] of [[t.near, NEAR], [t.mid, MID]] as const) for (const m of list) { const at = m.userData.at, reach = far * level.reach; m.visible = d < reach && (!at || Math.hypot(at[0] - p[0], at[1] - p[1]) < reach + m.userData.r) }
    }
  }
  get backend() { return (this.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2' }
  /** Whether the browser draws without a graphics chip. */
  get software() { const b = this.renderer.backend as unknown as { device?: { adapterInfo?: { isFallbackAdapter?: boolean; architecture?: string; description?: string } }; gl?: WebGL2RenderingContext }, i = b.device?.adapterInfo, x = b.gl?.getExtension('WEBGL_debug_renderer_info'); return i?.isFallbackAdapter === true || /swiftshader|llvmpipe|software/i.test(`${i?.architecture} ${i?.description} ${x ? b.gl!.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''}`) }
  /** Who made the graphics chip and of which family it is, where WebGPU says so. */
  get chip(): { vendor?: string; architecture?: string } { const i = (this.renderer.backend as unknown as { device?: { adapterInfo?: { vendor?: string; architecture?: string } } }).device?.adapterInfo; return { vendor: i?.vendor, architecture: i?.architecture } }
  /** Draw calls and triangles of the last frame. */
  info = { calls: 0, triangles: 0, painted: 0 }
  /** For the settings page: what draws, at what level, dots drawn and dots shown, frames a second, and an estimate of the graphics memory in use, MB. */
  get readout(): { backend: string; level: string; drawn: [number, number]; shown: [number, number]; fps: number; memoryMB: number } {
    const c = this.renderer.domElement, k = this.pace.share
    return { backend: this.backend, level: LEVELS[this.shown.quality ?? 'high'].name, drawn: [Math.floor(c.width * k), Math.floor(c.height * k)], shown: [c.width, c.height], fps: Math.round(1000 / this.beat.gap), memoryMB: Math.round((this.renderer.info.memory as unknown as { total: number }).total / 1e6) }
  }
  resize(w: number, h: number) { this.stale = true; this.size = [w, h]; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.sharpen(this.shown.quality ?? 'high') }
  private sharpen(q: Quality) { const [w, h] = this.size; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt((LEVELS[q].dots * 1e6) / Math.max(1, w * h)))); this.renderer.setSize(w, h, false) }
  /** Changes how much is drawn and in what light. Costs nothing when neither has changed. */
  private dress(q: Quality, a: Air, hour?: number, w: Shown = CLEAR) {
    if (q !== this.shown.quality) {
      this.shown.quality = q; this.sharpen(q); this.pace.set(LEVELS[q]); this.lens?.dispose(); this.lens = new Lens(this.renderer, this.scene, this.camera, LEVELS[q])
      this.shade?.dispose(); this.shade = null; const rings = LEVELS[q].rings; this.sun.castShadow = rings.length > 0
      if (rings.length) { this.shade = new Shade(this.sun, rings); (this.sun.shadow as unknown as { shadowNode: Shade }).shadowNode = this.shade }
    }
    const h = hour ?? -1, first = this.sky === undefined
    if (a !== this.shown.air || Math.abs(h - this.shown.hour) > 0.004 || w.sort !== this.shown.weather.sort || w.much !== this.shown.weather.much) {
      this.shown.air = a; this.shown.hour = h; this.shown.weather = w
      const { lat } = this.city.info.origin, s = this.sky = weathered(hour === undefined ? named(a, lat) : skyAt(((hour % 24) + 24) % 24, lat), w), bank = s.weather?.bank; this.heavens.set(s); air.bank.value = this.city.settings.fogBank && w.sort === 'hills' ? 1 : 0
      if (bank) { const z = bank.sea ? 0 : this.streets; air.bed.value.set(bank.foot[0] + z, bank.foot[1] + z, bank.top + z, bank.over[1]); air.slope.value = bank.over[1] - bank.over[0] }
      this.renderer.toneMappingExposure = s.exposure; if (first) this.fresh = true
      this.sun.color.copy(this.heavens.sun.colour)
      this.lamp.visible = s.night > DIM; this.lamp.intensity = s.night * 26
    }
    this.sun.intensity = this.heavens.sun.power; this.sun.color.copy(this.heavens.sun.colour)
  }
  /** Gets everything round a place ready for the start of a ride: builds and paints it and has the graphics card make its programs. Then people and vehicles may be fetched. `ms`: how much of each turn it may take, less while a flight is on the screen. `fetched`: when the last tile has come; what comes before is built meanwhile. Stops when no longer `wanted`. */
  async settle(b: Bike, traffic: Traffic, look: Look, ms: number, fetched: Promise<unknown>, wanted: () => boolean) {
    const { p } = b; let there = false; void fetched.then(() => { there = true })
    while (!there && wanted()) { this.toil(ms); await turn() }
    if (wanted()) await this.surround(p, ms, wanted)
    if (wanted()) await this.rehearse(b, look)
    if (!wanted()) return
    // The first picture of all makes what cannot be made without one. It is taken behind the loading screen, unless a flight is on it.
    if (!look.above) { this.draw(b, traffic, 0, look, 0); this.fresh = true }
    letCastIn()
  }
  private async surround(p: Vec, ms: number, wanted: () => boolean) {
    const size = this.city.info.tiles.size, off = (key: string) => { const [i, j] = key.split(',').map(Number); return Math.hypot(Math.max(i * size - p[0], 0, p[0] - (i + 1) * size), Math.max(j * size - p[1], 0, p[1] - (j + 1) * size)) }
    const rest = [...this.work].sort((a, b) => off(a[0]) - off(b[0])); this.work.clear(); for (const [key, job] of rest) this.work.set(key, job)
    for (;;) {
      const spent = within(ms); let left = 0
      // The ground first: workers draw it meanwhile.
      this.land.update(p[0], p[1], ms < 40 ? 1 : 6); left += this.land.lacking
      if ([...this.work.keys()].some((key) => off(key) < CLOSE)) { this.toil(Math.max(1, ms / 2)); left++ }
      if (!this.trims.tend(p, 0, 1, ms / 4) || !this.still.tend(p, 1, ms / 4)) left++
      if ((left += this.slabs.update(p[0], p[1], spent)) === 0) break
      await turn(); if (!wanted()) return
    }
    this.fresh = true
  }
  /** Plain nobodies, for the programs that draw people. They leave once those are made. */
  private extras: THREE.Group | null = understudies()
  /** Has the graphics card make its programs for everything that can come into the picture, hidden things too, while the start is still being built: made at first sight, they held a cold browser up for seconds (BUG-42). Three leaves shadows and the lens out of this: the first picture makes those. */
  private async rehearse(b: Bike, look: Look) {
    this.dress(look.quality, look.air, look.hour, look.weather); this.still.pools.update(b.p, LEVELS[look.quality], true); if (this.extras) this.scene.add(this.extras); await turn()
    if (!look.above) { const ground = this.city.ground.height(b.p[0], b.p[1], b.z); this.eye.update(b, ground, look, 0, true) }
    const met = new Set<string>(), hidden: THREE.Object3D[] = [], culled: THREE.Object3D[] = []
    this.scene.traverse((o) => {
      const { geometry: g, material: m } = o as THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>; if (!m) { if (!o.visible && !(o as THREE.Light).isLight) hidden.push(o); return } // another lamp would be another program
      const key = `${m.uuid} ${o.castShadow} ${o.receiveShadow} ${(o as THREE.InstancedMesh).isInstancedMesh === true} ${Object.entries(g.attributes).map(([k, a]) => k + a.itemSize)}`; if (met.has(key)) return
      met.add(key); if (!o.visible) hidden.push(o); if (o.frustumCulled) culled.push(o)
    })
    // Three takes its list before it first waits, so all is hidden again before any picture is drawn: some of it has nothing to draw yet, and that is an error.
    for (const o of hidden) o.visible = true; for (const o of culled) o.frustumCulled = false
    const made = this.lens!.ready(this.renderer)
    for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true
    await made.catch((e) => console.warn('The first pictures may stall', e))
    this.extras?.removeFromParent(); this.extras = null
  }
  /** The graphics device went away: nothing more can be drawn until the page is loaded again. */
  onLost: () => void = () => {}
  /** Changes the names on the street signs. `say` gives the name to show for the map's own. Call it after `open`, and again when the player chooses other names. */
  setNames(say: (name: string) => string) { this.stale = true; this.still.setNames(say) }
  /** Names that float over places far off. */
  setLabels(list: Label[]) { this.stale = true; this.labels.set(list) }
  /** The camera jumps to its place on the next frame instead of gliding there. */
  cut() { this.fresh = true }

  draw(b: Bike, traffic: Traffic, alpha: number, look: Look, dt: number) {
    const began = performance.now(), gap = began - this.beat.was; this.beat.was = began; if (gap < 250) { this.beat.gap += (gap - this.beat.gap) * 0.05; this.pace.add(gap, this.beat.script, this.every) }
    this.stale = false; this.heard = news.count; if (!look.still) clock.now += Math.min(gap, 100) / 1000
    const g = this.city.ground, eyes = look.camera === 'eyes' && !look.above, calm = look.calm
    this.dress(look.quality, look.air, look.hour, look.weather)
    const level = LEVELS[look.quality]
    air.beat.value = level.steady && this.backend === 'WebGPU' ? (air.beat.value + 1) % 64 : 0
    // Bodies and wheels go by the world's own time, so nothing stirs while the game is paused.
    const world = traffic.time + alpha / 30, passed = clamp(world - this.world, 0, 0.1); this.world = world
    const up = pavementOf(this.city).lift(b.p[0], b.p[1], b.z); this.step = this.fresh ? up : this.step + (up - this.step) * (1 - Math.exp(-dt * 12))
    eyeAt.copy(this.camera.position); this.rider.update(b, g.height(b.p[0], b.p[1], b.z) + this.step, passed, calm, eyes && !look.above, look.motor, look.pose, look.units ?? this.city.settings.units)
    this.movers.update(traffic, alpha, b.p, passed, level, calm); this.walkers.update(traffic.people.list, alpha, world, this.camera); this.signals.update(traffic.time)
    this.toil(BUILD); const trimmed = this.trims.tend(this.fresh ? b.p : [this.camera.position.x, -this.camera.position.z], this.fresh ? 0 : Math.max(0, this.camera.position.y - g.height(b.p[0], b.p[1], b.z) - 25), level.reach, GROW), grown = this.still.tend(b.p, level.reach, GROW); this.still.pools.update(b.p, level, this.fresh); this.still.parked.update(b.p, level); this.cull(b.p, level)
    air.sway.value = level.sway && !calm ? 1 : 0; air.drift.value = calm ? 0 : 1
    const ground = g.height(b.p[0], b.p[1], b.z) + this.step
    this.eye.update(b, ground, look.above ? { ...look, above: undefined } : look, dt, this.fresh)
    const p = this.camera.position, d = this.camera.getWorldDirection(this.way); this.home = { eye: [p.x, -p.z, p.y], at: [p.x + d.x * 5, -p.z - d.z * 5, p.y + d.y * 5], fov: this.camera.fov }
    if (look.above) this.eye.update(b, ground, look, 0, false)
    this.lift(look.above, dt)
    // Falling snow is motion all over the screen: with reduced motion it only lies.
    this.weather.update(b.p, calm ? 0 : this.sky.weather?.flakes ?? 0, look.weather?.steam ? 0.45 + 0.55 * look.weather.much : 0)
    this.movers.lookFrom(this.camera.position); this.still.parked.lookFrom(this.camera.position, this.camera.getWorldDirection(this.ahead))
    // In the rider's own eyes nothing can stand in the way, so nothing is faded.
    if (eyes) air.rider.value.copy(this.camera.position); else air.rider.value.set(b.p[0], ground + 1.15, -b.p[1])
    if (this.lamp.visible) { const lx = Math.cos(b.heading), ly = Math.sin(b.heading); this.lamp.position.set(b.p[0] + lx * 0.6, ground + 1.05, -(b.p[1] + ly * 0.6)); this.lamp.target.position.set(b.p[0] + lx * 13, g.height(b.p[0] + lx * 13, b.p[1] + ly * 13), -(b.p[1] + ly * 13)) }
    const cut = this.fresh; this.fresh = false
    const left = this.land.update(b.p[0], b.p[1], 1) + this.slabs.update(b.p[0], b.p[1], within(1.5)); this.making = !trimmed || !grown || left > 0 || this.land.pending
    const way = this.heavens.sun.way; this.sun.target.position.set(b.p[0], ground, -b.p[1]); this.sun.position.copy(this.sun.target.position).addScaledVector(way, 100)
    if (this.shade && this.heavens.sun.power > 0) { this.camera.getWorldDirection(this.ahead).setY(0).normalize(); this.shade.follow(this.scene, this.sun.target.position, this.ahead, way, cut) }
    this.bounce.update(look.above ? [this.camera.position.x, -this.camera.position.z] : b.p, way, this.heavens.sun.colour, look.quality === 'low' || this.sky.night >= 1 ? 0 : this.heavens.sun.power)
    this.heavens.dome.position.copy(this.camera.position)
    const c = this.renderer.domElement; this.firsts.before(this.camera, this.beat.script); try { this.lens!.draw(c.width, c.height, this.pace.share, this.sky.exposure) } finally { this.firsts.after() } this.beat.script = performance.now() - began
    const r = this.renderer.info.render; this.info.calls = r.drawCalls; this.info.triangles = r.triangles; this.info.painted = this.land.painted
  }
}
const turn = () => new Promise((ok) => setTimeout(ok))
/** Says when so many milliseconds have gone. */
const within = (ms: number) => { const end = performance.now() + ms; return () => performance.now() > end }
