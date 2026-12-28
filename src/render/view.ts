// The picture: sky, light, camera, and what to draw each frame. Knows nothing of keys, menus or saving.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp } from '../geo/polyline.ts'
import type { Bike } from '../sim/bike.ts'
import type { Traffic } from '../sim/traffic.ts'
import type { City } from '../world/city.ts'
import type { PackTile, Tall } from '../world/pack.ts'
import type { Parked, Solid } from '../world/solid.ts'
import { pavementOf } from '../world/pavement.ts'
import type { Route } from '../route/router.ts'
import { bridges, viaducts } from './bridges.ts'
import { ASIDE } from './cyclists.ts'
import { materials, raise } from './buildings.ts'
import { air, setAir, skyDome } from './air.ts'
import { openSky, openSurfaces, setBase } from './stock.ts'
import { shineAt } from './finish.ts'
import { Land } from './land.ts'
import { landmarks } from './landmarks.ts'
import { bayBridge } from './bay-bridge.ts'
import { piers, sea } from './sea.ts'
import { Skyline } from './towers.ts'
import { Far, type FarFiles } from './far.ts'
import { type Label, Labels, shopBoards } from './names.ts'
import { type Air, type Level, LEVELS, type Quality, SKIES } from './presets.ts'
import { Rider } from './rider.ts'
import { sights, type Sights } from './monuments.ts'
import { Movers } from './movers.ts'
import { Slabs } from './pavement.ts'
import { type Block, Signals, Still } from './things.ts'
import { Walkers } from './walkers.ts'

export interface Look { camera: 'behind' | 'near' | 'eyes'; back: boolean; fov: number; calm: boolean; motor: boolean; quality: Quality; air: Air
  /** Time of day, 0 to 24. When given it wins over `air`. */ hour?: number
  /** The player drags to look round: radians left, radians up, and how much nearer (1 is the usual distance). */ orbit?: { yaw: number; pitch: number; near: number }
  /** What the rider is doing with the bike. */ pose?: Pose
  /** The camera is somewhere of its own, as east, north, up: over the city, or in photo mode. The rider is still drawn. */ above?: { eye: [number, number, number]; at: [number, number, number]; fov: number } }
/** Each 0 when nothing is done. `hop`: metres off the ground. `wheelie`: radians the front wheel is up, less than 0 for the back wheel. `skid`: radians the bike slides sideways. `stand`, `hands`: 0 to 1, standing on the pedals and letting go of the bars. */
export interface Pose { hop: number; wheelie: number; skid: number; stand: number; hands: number; /** Radians the bars are turned, left more than 0. */ steer: number }
export interface Marker { p: Vec; kind: 'liked' | 'disliked' | 'end' }
/** Script time for building new tiles in one frame, milliseconds. */
const BUILD = 3, GROW = 1
/** How far off the parked cars, and the kerbs, wires and names, of a tile are drawn, metres. */
const NEAR = 340, MID = 620
interface Standing extends Block { group: THREE.Group; x: number; y: number }

export class View {
  readonly renderer: THREE.WebGPURenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(62, 1, 0.15, 7000)
  private sun = new THREE.DirectionalLight('#fff0d2', 2.6)
  private city: City
  private land!: Land
  private slabs!: Slabs
  /** How far the bike has been lifted on to a sidewalk. */
  private step = 0
  private rider = new Rider()
  private movers!: Movers
  private walkers!: Walkers
  private signals!: Signals
  private still!: Still
  private looks!: ReturnType<typeof materials>
  /** Sights seen from far away, there from the start. */
  private stand!: Sights
  private tiles = new Map<string, Standing>()
  /** Tiles being built, a little in every frame. */
  private work = new Map<string, Generator<void, Standing>>()
  /** How sharp pictures stay at a slant. */
  private slant = 1
  private sky: THREE.Mesh
  private dome = new THREE.HemisphereLight()
  private lamp = new THREE.SpotLight('#fff0cf', 0, 34, 0.5, 0.7, 1)
  private haze = new THREE.Fog('#ffffff')
  private shown: { quality: Quality | null; air: Air | null } = { quality: null, air: null }
  private size: [number, number] = [1, 1]
  private line: THREE.Mesh | null = null
  private arrow: THREE.Mesh
  private markers = new THREE.Group()
  private labels = new Labels()
  private aim = 0
  private height = 0
  private at = new THREE.Vector3()
  /** Height at the end of the route, which may be on a bridge. */
  private end: number | null = null
  private fresh = true
  private world = 0
  constructor(city: City, canvas: HTMLCanvasElement, webgl: boolean, base = '') {
    setBase(base)
    this.city = city; air.bank.value = city.settings.fogBank ? 1 : 0
    this.renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: webgl, powerPreference: 'high-performance' })
    const lost = this.renderer.onDeviceLost.bind(this.renderer)
    this.renderer.onDeviceLost = (why) => { lost(why); this.onLost() }
    this.scene.fog = this.haze
    this.renderer.toneMapping = THREE.AgXToneMapping; this.renderer.toneMappingExposure = 0.95
    this.scene.add(this.dome, this.sun, this.sun.target, this.rider.group, this.markers, this.labels.group, this.lamp, this.lamp.target)
    this.sun.shadow.bias = -0.00023; this.sun.shadow.normalBias = 0.05
    const c = this.sun.shadow.camera; c.left = c.bottom = -75; c.right = c.top = 75; c.near = -300; c.far = 420 // a tower behind the sun's own place still throws its shadow here
    this.sky = skyDome(); this.scene.add(this.sky)
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.5, 4).rotateX(Math.PI), new THREE.MeshBasicNodeMaterial({ color: '#1f6fe5' })); this.arrow.visible = false; this.scene.add(this.arrow)
  }
  /** Builds the city. `tell` is called between steps so a loading bar can move. */
  async open(tell: (part: number, what: string) => Promise<void>, rails: Solid['rails'] = []) {
    await this.renderer.init()
    // Photographs come when they come: the ride starts in plain colours and sharpens.
    openSurfaces().catch((e) => console.warn('No photographed surfaces', e)); openSky('kloofendal_48d_partly_cloudy_puresky').then((t) => { this.scene.environment = t; this.scene.environmentIntensity = 0.55 }, (e) => console.warn('No photographed sky', e))
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap
    const a = Math.min(16, this.renderer.getMaxAnisotropy())
    await tell(0.45, 'Laying out the streets'); this.land = new Land(this.city, a); this.slabs = new Slabs(this.city); this.scene.add(this.land.group, this.slabs.group)
    await tell(0.55, 'Mixing the paint'); this.looks = materials(a, this.city.settings.walls); this.slant = a; this.still = new Still(this.city, a)
    // Bridges are few and seen from afar, so they stand from the start and not tile by tile.
    if (this.city.ground.decks.size) { await tell(0.58, 'Building the bridges'); this.scene.add(bridges(this.city, rails, this.land.painter, a)); if (this.city.info.core) this.scene.add(viaducts(this.city)) }
    // Open water where the pack says low ground is the sea. A mapped shore is drawn with the ground (land.ts).
    if (this.city.info.sea === true) for (const m of [sea(this.city), piers(this.city), bayBridge(this.city)]) if (m) this.scene.add(m)
    // The sights are built a piece at a time, and the page gets a turn whenever a few milliseconds are used up.
    for (let work = sights(this.city), since = performance.now(); ; ) { const s = work.next(); if (s.done) { this.stand = s.value; break } if (performance.now() - since > 8) { await new Promise((ok) => setTimeout(ok)); since = performance.now() } }
    for (const m of this.stand.meshes) this.scene.add(m)
    await tell(0.6, 'Timing the lights'); this.signals = new Signals(this.city); this.movers = new Movers(this.city); this.walkers = new Walkers(this.city); this.scene.add(this.movers.group, this.walkers.group, this.still.group)
  }
  /** Puts up the tall buildings of the whole city. They come after the ride has begun. */
  rise(tall: Tall[]) { if (!this.far) this.rising = Skyline.build(tall) }
  /** The city from above. Until it is there, or where a pack has none, the skyline of tall buildings does. */
  far: Far | null = null
  /** Where the rider's own camera stands, also while the picture is taken from somewhere else. */
  home: NonNullable<Look['above']> = { eye: [0, 0, 0], at: [1, 0, 0], fov: 62 }
  async overlook(files: FarFiles) { const far = await Far.make(this.city, files); if (this.skyline) { this.scene.remove(this.skyline.group); this.skyline = null } this.rising = null; for (const key of this.tiles.keys()) far.hide(key, true); this.far = far; this.scene.add(far.group) }
  /** Takes the camera away from the rider, up over the city, and leaves out what cannot be seen from there. */
  private lift(above: Look['above'], dt: number) {
    const c = this.camera, h = this.home; h.eye = [c.position.x, -c.position.z, c.position.y]; h.at = [this.at.x, -this.at.z, this.at.y]; h.fov = c.fov
    if (above) { c.position.set(above.eye[0], above.eye[2], -above.eye[1]); c.lookAt(above.at[0], above.at[2], -above.at[1]); c.fov = above.fov }
    const up = above ? above.eye[2] - this.city.ground.height(above.eye[0], above.eye[1]) : null, aloft = this.far?.show(up, dt) ?? false, near = up !== null && up > 60 ? 3 : 0.15, far = up !== null ? 40000 : 7000
    if (above || c.near !== near || c.far !== far) { c.near = near; c.far = far; c.updateProjectionMatrix() }
    for (const o of [this.land.group, this.slabs.group, this.rider.group, this.movers.group, this.walkers.group, this.still.group, this.labels.group, this.markers, ...[...this.tiles.values()].map((t) => t.group)]) o.visible = !aloft
    if (this.line) this.line.visible = !aloft
    if (up !== null) { const s = SKIES[this.shown.air ?? 'day'], k = Math.min(1, up / 900); this.haze.near = s.clear + k * 1500; this.haze.far = s.hidden + k * 12000; this.away = true } else if (this.away) { this.away = false; this.shown.air = null }
  }
  private away = false
  private rising: Generator<void, Skyline> | null = null
  private skyline: Skyline | null = null
  /** Starts building what stands on a tile. It appears when it is done, a few frames later. */
  raise(key: string, tile: PackTile, parked: Parked[]) { this.raze(key); this.slabs.open(key, tile); this.land.open(key, tile); this.work.set(key, this.build(key, tile, parked)) }
  private *build(key: string, tile: PackTile, parked: Parked[]): Generator<void, Standing> {
    const marks = landmarks(this.city, tile.buildings, this.stand.skip), houses = yield* raise(this.city, tile, this.looks, this.slant, marks.skip), boards = shopBoards(tile.signs ?? [], this.slant), { near, mid } = yield* this.still.build(key, tile, parked), lights = this.signals.build(key), group = new THREE.Group(), size = this.city.info.tiles.size, [i, j] = key.split(',').map(Number)
    for (const m of [...houses, ...marks.meshes, ...boards, ...near, ...mid, ...lights]) group.add(m)
    group.matrixAutoUpdate = false
    return { group, near, mid: [...mid, ...boards], x: (i + 0.5) * size, y: (j + 0.5) * size }
  }
  /** Takes a tile down and gives its memory back. */
  raze(key: string) {
    this.work.delete(key); this.land.close(key); this.slabs.close(key)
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
      if (step.done) { this.work.delete(key); this.tiles.set(key, step.value); this.scene.add(step.value.group); this.skyline?.hide(key, true); this.far?.hide(key, true); break }
    }
    while (this.rising) {
      if (performance.now() >= end) return false
      const step = this.rising.next()
      if (step.done) { this.rising = null; this.skyline = step.value; for (const key of this.tiles.keys()) this.skyline.hide(key, true); this.scene.add(this.skyline.group) }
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
  /** Draw calls and triangles of the last frame. */
  info = { calls: 0, triangles: 0, painted: 0 }
  resize(w: number, h: number) { this.size = [w, h]; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.sharpen(this.shown.quality ?? 'high') }
  private sharpen(q: Quality) { this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * LEVELS[q].sharpness); this.renderer.setSize(...this.size, false) }
  /** Changes how much is drawn and in what light. Costs nothing when neither has changed. */
  private dress(q: Quality, a: Air) {
    if (q !== this.shown.quality) {
      this.shown.quality = q; this.sharpen(q)
      const n = LEVELS[q].shadow; this.sun.castShadow = n > 0
      if (n && this.sun.shadow.mapSize.x !== n) { this.sun.shadow.mapSize.set(n, n); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null }
    }
    if (a !== this.shown.air) {
      this.shown.air = a
      const s = SKIES[a]; setAir(s); shineAt(s.night)
      this.haze.color.set(s.haze); this.haze.near = s.clear; this.haze.far = s.hidden
      this.sun.color.set(s.sunColour); this.sun.intensity = s.sunPower * 1.5; this.dome.color.set(s.above); this.dome.groundColor.set(s.below); this.dome.intensity = s.ambient * 0.1 // the photographed sky does the rest
      this.lamp.visible = s.night > 0.3; this.lamp.intensity = s.night * 26
    }
  }
  /** Builds and paints everything asked for around a place at once, for the start of a ride. `ms`: how much of each turn it may take, less while a flight is on the screen. */
  async settle(p: Vec, ms = 40) { while (!this.toil(ms) || !this.still.tend(p, 1, ms)) await new Promise((ok) => setTimeout(ok)); while (this.land.update(p[0], p[1], ms < 40 ? 1 : 6) + this.slabs.update(p[0], p[1], within(ms))) await new Promise((ok) => setTimeout(ok)); this.fresh = true }
  /** The graphics device went away: nothing more can be drawn until the page is loaded again. */
  onLost: () => void = () => {}
  setRoute(route: Route | null) {
    const pts = route?.pts; this.end = null
    if (this.line) { this.scene.remove(this.line); this.line.geometry.dispose(); const old = this.line.material as THREE.MeshBasicMaterial; old.map?.dispose(); old.dispose(); this.line = null }
    if (!route || !pts || pts.length < 2) return
    const pos: number[] = [], uv: number[] = [], ids: number[] = [], w = 0.17
    let s = 0
    const path: Vec[] = []
    pts.forEach((p, i) => { if (i) { const q = pts[i - 1], L = Math.hypot(p[0] - q[0], p[1] - q[1]), n = Math.max(1, Math.ceil(L / 2.5)); for (let k = 1; k <= n; k++) path.push([q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n]) } else path.push(p) })
    const z = this.city.ground.follow(path, route.z0); this.end = z[z.length - 1]
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L
      if (i) s += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1])
      for (const o of [w, -w]) { const x = p[0] + nx * o, y = p[1] + ny * o; pos.push(x, this.city.ground.height(x, y, z[i]) + pavementOf(this.city).lift(x, y, z[i]) + 0.05, -y); uv.push(o > 0 ? 0 : 1, s / 2.4) }
      if (i) { const k = i * 2; ids.push(k - 2, k - 1, k + 1, k - 2, k + 1, k) }
    })
    const c = document.createElement('canvas'); c.width = 32; c.height = 128
    const g = c.getContext('2d')!; g.fillStyle = '#1f6fe5'; g.fillRect(0, 0, 32, 128); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(4, 60); g.lineTo(16, 34); g.lineTo(28, 60); g.lineTo(16, 50); g.fill()
    const map = new THREE.CanvasTexture(c); map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ids)
    this.line = new THREE.Mesh(geo, new THREE.MeshBasicNodeMaterial({ map, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide }))
    this.line.frustumCulled = false; this.line.renderOrder = 2; this.scene.add(this.line)
  }
  setMarkers(list: Marker[]) {
    for (const m of this.markers.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
    this.markers.clear()
    for (const m of list) {
      const on = m.kind === 'end' && this.end !== null ? this.end : this.city.ground.height(m.p[0], m.p[1], Infinity), z = on + pavementOf(this.city).lift(m.p[0], m.p[1], on), tint = { liked: '#2f9e5b', disliked: '#d1493b', end: '#1f6fe5' }[m.kind]
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, m.kind === 'end' ? 7 : 3.4), new THREE.MeshStandardNodeMaterial({ color: '#f5f3ec' })); pole.position.set(m.p[0], z + (m.kind === 'end' ? 3.5 : 1.7), -m.p[1])
      // Shape as well as colour: a ball for liked, a cube for disliked, a flag for the finish.
      const head = new THREE.Mesh(m.kind === 'liked' ? new THREE.SphereGeometry(0.4, 12, 8) : m.kind === 'disliked' ? new THREE.BoxGeometry(0.62, 0.62, 0.62) : new THREE.BoxGeometry(2, 1.2, 0.06).translate(1, 0, 0), new THREE.MeshStandardNodeMaterial({ color: tint })); head.position.set(m.p[0], z + (m.kind === 'end' ? 6.3 : 3.7), -m.p[1])
      this.markers.add(pole, head)
    }
  }
  /** Changes the names on the street signs. `say` gives the name to show for the map's own. Call it after `open`, and again when the player chooses other names. */
  setNames(say: (name: string) => string) { this.still.setNames(say) }
  /** Names that float over places far off. */
  setLabels(list: Label[]) { this.labels.set(list) }
  /** The camera jumps to its place on the next frame instead of gliding there. */
  cut() { this.fresh = true }

  draw(b: Bike, traffic: Traffic, alpha: number, look: Look, dt: number, turn: Vec | null, clock: number) {
    const g = this.city.ground, eyes = look.camera === 'eyes', calm = look.calm
    this.dress(look.quality, look.air)
    const level = LEVELS[look.quality], sky = SKIES[look.air]
    // Bodies and wheels go by the world's own time, so nothing stirs while the game is paused.
    const world = traffic.time + alpha / 30, passed = clamp(world - this.world, 0, 0.1); this.world = world
    const up = pavementOf(this.city).lift(b.p[0], b.p[1], b.z); this.step = this.fresh ? up : this.step + (up - this.step) * (1 - Math.exp(-dt * 12))
    this.rider.update(b, g.height(b.p[0], b.p[1], b.z) + this.step, passed, calm, eyes, look.motor)
    this.movers.update(traffic, alpha, b.p, passed, level, calm); this.walkers.update(traffic.people.list, alpha); this.signals.update(traffic.time)
    this.toil(BUILD); this.still.tend(b.p, level.reach, GROW); this.still.pools.update(b.p, level, this.fresh); this.still.parked.update(b.p, level); this.cull(b.p, level)
    air.sway.value = level.sway && !calm ? 1 : 0; air.drift.value = calm ? 0 : 1
    // Chase camera: heading follows gently, height is smoothed so kerbs and bumps do not shake it.
    const ground = g.height(b.p[0], b.p[1], b.z) + this.step, rate = this.fresh ? 1 : 1 - Math.exp(-dt * (calm ? 2.6 : 3.6)), lift = this.fresh ? 1 : 1 - Math.exp(-dt * 7)
    this.aim = this.fresh ? b.heading : this.aim + angleDiff(b.heading, this.aim) * rate; this.height += (ground - this.height) * lift
    const h = (eyes ? b.heading : this.aim) + (look.back ? Math.PI : 0), cos = Math.cos(h), sin = Math.sin(h)
    const slope = clamp(g.grade(b.p[0], b.p[1], h, 14, b.z), -0.3, 0.3)
    if (eyes) {
      const back = 0.12 - 0.2 * this.rider.beside, left = ASIDE * this.rider.beside; this.camera.position.set(b.p[0] - Math.cos(b.heading) * back - Math.sin(b.heading) * left, this.height + 1.68, -(b.p[1] - Math.sin(b.heading) * back + Math.cos(b.heading) * left))
      this.at.set(b.p[0] + cos * 12, this.height + 1.25 + slope * 12, -(b.p[1] + sin * 12))
    } else {
      const far = look.camera === 'near' ? 3.6 : 5.6, up = look.camera === 'near' ? 1.95 : 2.55, x = b.p[0] - cos * far, y = b.p[1] - sin * far
      this.camera.position.set(x, Math.max(this.height + up - slope * far * 0.8, g.height(x, y, b.z) + 1.2), -y)
      this.at.set(b.p[0] + cos * 7, this.height + 1.15 + slope * 6, -(b.p[1] + sin * 7))
    }
    this.camera.lookAt(this.at); this.movers.lookFrom(this.camera.position); this.still.parked.lookFrom(this.camera.position)
    // In the rider's own eyes nothing can stand in the way, so nothing is faded.
    if (eyes) air.rider.value.copy(this.camera.position); else air.rider.value.set(b.p[0], this.height + 1.15, -b.p[1])
    if (this.lamp.visible) { const lx = Math.cos(b.heading), ly = Math.sin(b.heading); this.lamp.position.set(b.p[0] + lx * 0.6, ground + 1.05, -(b.p[1] + ly * 0.6)); this.lamp.target.position.set(b.p[0] + lx * 13, g.height(b.p[0] + lx * 13, b.p[1] + ly * 13), -(b.p[1] + ly * 13)) }
    // The view widens a little with speed, so speed can be felt.
    const wide = look.calm ? 0 : Math.min(9, Math.max(0, b.v - 4) * 1.3), fov = Math.round((look.fov + wide) * 10) / 10
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    this.fresh = false
    this.land.update(b.p[0], b.p[1], 1); this.slabs.update(b.p[0], b.p[1], within(1.5))
    // The sun moves in whole shadow texels, so shadow edges do not crawl.
    const cell = 150 / Math.max(1024, level.shadow) * 8, sx = Math.round((b.p[0] + cos * 35) / cell) * cell, sy = Math.round((b.p[1] + sin * 35) / cell) * cell
    this.sun.target.position.set(sx, ground, -sy); this.sun.position.set(sx + sky.sun[0], ground + sky.sun[1], -sy + sky.sun[2])
    if (look.above || this.far || this.away) this.lift(look.above, dt)
    this.sky.position.copy(this.camera.position)
    this.arrow.visible = turn !== null
    if (turn) this.arrow.position.set(turn[0], g.height(turn[0], turn[1], b.z) + 4.4 + (calm ? 0 : Math.sin(clock * 3) * 0.18), -turn[1])
    this.renderer.render(this.scene, this.camera)
    const r = this.renderer.info.render; this.info.calls = r.drawCalls; this.info.triangles = r.triangles; this.info.painted = this.land.painted
  }
}
/** Says when so many milliseconds have gone. */
const within = (ms: number) => { const end = performance.now() + ms; return () => performance.now() > end }
