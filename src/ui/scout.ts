// The scout map: look at the city by stress, choose two places, compare three ways, ride one.
import { type Game, inUnits } from '../app/game.ts'
import { madeIn, mark, type SavedRoute } from '../app/save.ts'
import { goesUnder, goesRound, type OnFoot, pathBeside, walkAt } from '../app/walking.ts'
import type { Vec } from '../geo/coords.ts'
import { fromGpx, toGpx } from '../route/gpx.ts'
import { type Mode, MODES, type Route } from '../route/router.ts'
import type { Named } from '../route/search.ts'
import { gaps, type Level, LEVELS } from '../route/stress.ts'
import { gradeKnown, sourceOf } from '../world/evidence.ts'
import type { Dir, Edge } from '../world/graph.ts'
import { type Place, plain } from '../world/places.ts'
import { dist, inside } from '../geo/polyline.ts'
import { h, metres, minutes, rise, spoken, written } from './dom.ts'
import { badge, credit, drawn, factTable, levelName, levels, mapDate, notices, openPart, roundWords, titled, unchecked, unknowns, WAYS } from './facts.ts'
import { blockGrade, climbed, estimated, steepest, unknownGrade, vague } from './grade.ts'
import { routeList } from './library.ts'
import { type Camera, drawMap, LINE, type Mark, type Seen, strokeOpen } from './map.ts'
import { PlaceBox } from './placebox.ts'
import { kindSwitches, placeFacts, record, story } from './places.ts'

/** Two ways that come to the same thing. */
const alike = (a: Route, b: Route) => a.runs.length === b.runs.length && a.runs.every((r, i) => r.edge === b.runs[i].edge && r.dir === b.runs[i].dir)
const roadName = (e: Edge) => e.src.name || (e.src.kind === 'path' ? 'a bike path' : 'an unnamed street')

/** What became of a file that was read. A ride cut short must not look like the whole of it. */
export function partly(file: string, u: string, { missed, before, after, outside }: { missed: number; before: number; after: number; outside: number }): string {
  const ends = [before > 40 ? `the first ${metres(before, u)}` : '', after > 40 ? `the last ${metres(after, u)}` : ''].filter(Boolean).join(' and '), off = outside > 40 ? ` About ${metres(outside, u)} of it lies off this map.` : ''
  return ends ? `Matched ${file}, but ${ends} of this file could not be followed here.${off}` : missed > 40 ? `Matched ${file}, except about ${metres(missed, u)} that could not be followed here.${off}` : `Matched ${file} to these streets.${off}`
}

type Held = 'from' | 'to' | number
export class Scout {
  readonly el = h('div.map', { role: 'application', 'aria-label': 'Scout map' })
  private canvas = h('canvas', { tabindex: 0, 'aria-label': 'Map. Arrow keys move, plus and minus zoom, Enter asks about the street in the middle.' })
  private side = h('div.side.card'); private about = h('div.about.card'); private legend: HTMLElement
  private game: Game
  private cam: Camera
  private from: Vec | null = null
  private to: Vec | null = null
  private via: Vec[] = []
  /** Ends chosen by name keep it, and the place. Others are named by the nearest crossing. One that is dragged away is a new point, and no longer that place. */
  private called = new WeakMap<Vec, { name: string; place: Place | null }>()
  private place: Place | null = null
  private seen: Seen[] = []
  /** Where a route starts when only its end was chosen. */
  home: Vec = [0, 0]
  private kinds: HTMLElement
  private fromBox: PlaceBox
  private toBox: PlaceBox
  private found: Partial<Record<Mode, Route>> = {}
  private mode: Mode
  /** An end or stop that cannot be used, and a point near it that can. */
  private fix: { stop: number; p: Vec; name: string } | null = null
  private imported: Route | null = null
  private picked: Edge | null = null
  private message = ''
  private said: Node | null = null
  private more = false
  private placed = false
  private drag: { mark: Held; x: number; y: number; moved: boolean } | { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null
  /** Set while a ride is under way: change it from here instead of starting over. */
  onChange: ((r: Route, name: string, goal: Place | null) => boolean) | null = null
  onRide: (r: Route, name: string, goal: Place | null) => void = () => {}
  onDrop: (p: Vec) => void = () => {}
  onClose: () => void = () => {}

  constructor(game: Game) {
    this.game = game; this.mode = game.settings.way
    const [w, s, e, n] = game.city.info.bounds
    this.cam = { x: (w + e) / 2, y: (s + n) / 2, k: 0.4, turn: 0 }
    this.kinds = kindSwitches(game)
    // Distances tell two branches of one shop apart.
    const near = () => this.from ?? (game.ride ? game.bike.p : this.world(...(this.middle() as [number, number]))), found = (text: string) => game.search.find(text, near()).map((n) => (text.trim() && n.place ? { ...n, detail: `${n.detail}, ${metres(dist(n.place.p, near()), game.units)} away` } : n)), find = (text: string) => (game.names.two ? found(text).map((n) => ({ ...n, detail: [game.names.beside(n.name, text), game.names.line(n.detail)].filter(Boolean).join(', ') })) : found(text)), set = (which: 'from' | 'to') => (hit: Named | null, stay = false) => {
      if (hit?.place && !hit.place.door) { this.render(); this.visit(hit.place); return }
      const p: Vec | null = hit && [...hit.p]
      if (hit) this.called.set(p!, { name: hit.name, place: hit.place ?? null })
      const assumed = which === 'to' && p !== null && this.startFor()
      this[which] = p
      const between = this.via.length; this.via = []; this.search()
      if (assumed) this.sayStart()
      if (between && !this.message) this.message = 'The stops between were left out.'
      this.render(); this.keepSeen()
      if (hit && !stay) (this.chosen ? this.side.querySelector<HTMLElement>('button.main') : (which === 'from' ? this.toBox : this.fromBox).input)?.focus()
    }
    this.fromBox = new PlaceBox('from', 'From', 'Street, crossing or place', game.city.settings, find, set('from'), game.names); this.toBox = new PlaceBox('to', 'To', 'Street, crossing or place', game.city.settings, find, set('to'), game.names)
    const line = (l: Level) => { const c = h('canvas', { width: 92, height: 24 }), x = c.getContext('2d')!; x.strokeStyle = LINE[l].colour; x.lineWidth = LINE[l].width * 2; x.setLineDash(LINE[l].dash.map((d) => d * 2)); x.moveTo(0, 12); x.lineTo(92, 12); x.stroke(); return c }
    const hollow = h('canvas', { width: 92, height: 24 }), x = hollow.getContext('2d')!; x.strokeStyle = LINE[1].colour; x.lineWidth = 8.4; x.moveTo(0, 12); x.lineTo(92, 12); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.stroke()
    const dots = h('canvas', { width: 92, height: 24 }), o = dots.getContext('2d')!, map = gaps(game.city.graph); strokeOpen(o, [[[0, 12], [92, 12]]], 0.5)
    const { city: records, streets } = game.city.info.sources
    // One line that stays, and the rest on request: open, it may cover the map, but only because someone asked.
    this.legend = h('details.legend.card', {}, h('summary', {}, h('b', {}, 'Stress'), ...([1, 2, 3, 4] as Level[]).map((l) => h('span', {}, line(l), `${l} ${LEVELS[l].name}`)), h('span', {}, hollow, 'At least'), map ? h('span', {}, dots, 'Not known') : null, h('span.key', {}, 'Key')),
      ...([1, 2, 3, 4] as Level[]).map((l) => h('div', {}, `${l} ${LEVELS[l].name}: ${LEVELS[l].who}`)), h('div', {}, 'Hollow line, or 2+: at least this. Some facts are missing'), map ? h('div', {}, 'Dots: not known. The map does not say enough to score this street.') : null, h('div', {}, `Arrows point uphill: \u203a 5%, \u203a\u203a 10%, \u203a\u203a\u203a 15% or more${estimated(game.city) ? '. ~ means estimated. A dotted ring: not known' : ''}`), h('div', {}, 'Purple line: streets you have ridden'), h('div.small', {}, records ? `Estimated from public records downloaded ${records.taken}. Many are years older: click a street to see its dates.` : `Estimated from ${streets.name.replace(/^© | contributors$/g, '')}, as it was on ${mapDate(game.city)}. What it says of a street can be older: click one to see how we know.`))
    this.line = credit(game)
    this.el.append(this.canvas, this.side, this.legend, this.about, this.line)
    this.about.hidden = true
    this.bind()
  }
  /** Shows a route, ready to be changed. */
  show(r: Route, goal: Place | null = null) { if (r.stops.length > 6) { this.imported = r; this.from = this.to = null; this.via = []; this.found = {}; this.message = '' } else { this.mode = r.mode; this.stops = r.stops; this.remember(goal); this.search() } this.open(); this.fit(this.chosen ?? r) }
  open(stops?: Vec[], goal: Place | null = null) {
    this.hideAbout(); this.said = null; this.message = ''
    if (stops) { this.stops = stops; this.remember(goal); this.imported = null; this.search() }
    this.render()
    if (!this.placed) this.fit(null)
    if (stops && this.chosen) this.fit(this.chosen)
    if (this.chosen || this.onChange) this.canvas.focus(); else (this.from ? this.toBox : this.fromBox).input.focus()
  }
  /** An empty plan, with the streets around the rider in view. */
  reset() { this.stops = []; this.search(); this.placed = false }
  /** Closes what lies on top of the map first. False if there was nothing. */
  back() { if (this.about.hidden) return false; this.hideAbout(); this.canvas.focus(); return true }
  private hideAbout() { this.about.hidden = true; this.picked = null; this.place = null }
  private remember(goal: Place | null) { if (goal && this.to) this.called.set(this.to, { name: goal.name, place: goal }) }
  private get goal(): Place | null { return (!this.imported && this.to && this.called.get(this.to)?.place) || null }
  /** Gives a route with only an end somewhere to start: where the rider is, or where the city's own ride does. True if that has to be said. */
  private startFor() { if (this.from) return false; this.from = [...(this.onChange ? this.game.bike.p : this.home)]; return !this.onChange }
  private sayStart() { if (this.found.calm) this.message = `Starting ${this.game.city.settings.start}. Change From, or drag A, to start somewhere else.` }
  private set stops(all: Vec[]) { const list = all.map((p): Vec => { const q: Vec = [p[0], p[1]], name = this.called.get(p); if (name) this.called.set(q, name); return q }); this.from = list[0] ?? null; this.to = list.length > 1 ? list[list.length - 1] : null; this.via = list.slice(1, -1) }
  private get stops(): Vec[] { return [this.from, ...this.via, this.to].filter((p) => p !== null) }
  private at(m: Held) { return m === 'from' ? this.from : m === 'to' ? this.to : this.via[m] }
  private move(m: Held, p: Vec) { if (m === 'from') this.from = p; else if (m === 'to') this.to = p; else this.via[m] = p }
  private search() {
    this.found = {}; this.imported = null; this.message = ''; this.said = null; this.fix = null
    if (!this.from || !this.to) return
    for (const m of MODES) { const r = this.game.plan(this.stops, m); if (r) this.found[m] = r }
    if (!this.found[this.mode] && this.found.calm) this.mode = 'calm'
    if (this.found.calm) return
    const t = this.game.router.trouble(this.stops), which = !t ? '' : t.stop === 0 ? 'The start (A)' : t.stop === this.stops.length - 1 ? 'The end (B)' : `Stop ${t.stop}`
    if (!t) { this.message = 'No rideable way joins these places. Try a point on another street.'; return }
    this.message = { 'nowhere to ride': `${which} is too far from any street or path you can ride.`, 'no way out': `${which} is the problem: on this map, no street leads away from it that a bike may take.`, 'no way in': `${which} is the problem: on this map, no street leads to it that a bike may take.`, 'no way between': `${which} cannot be reached from the stop before it.` }[t.what]
    // Offer it only if it helps.
    const near = t.near
    if (near && !this.game.router.trouble(this.stops.map((p, i) => (i === t.stop ? near.p : p)))) this.fix = { stop: t.stop, p: near.p, name: roadName(near.edge) }
  }
  private get chosen() { return this.imported ?? this.found[this.mode] ?? null }
  draw() {
    const w = this.el.clientWidth, hgt = this.el.clientHeight, dpr = Math.min(2, devicePixelRatio)
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(hgt * dpr)) { this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(hgt * dpr); this.keepSeen() }
    const routes = this.imported ? [{ route: this.imported, on: true }] : MODES.flatMap((m) => (this.found[m] ? [{ route: this.found[m], on: m === this.mode }] : []))
    const ends = this.imported ? [this.imported.stops[0], this.imported.stops[this.imported.stops.length - 1]] : [this.from, this.to]
    const marks: Mark[] = [...(this.imported ? [] : this.via.map((p) => ({ p, text: '' as const }))), ...(ends[0] ? [{ p: ends[0], text: 'A' as const }] : []), ...(ends[1] ? [{ p: ends[1], text: 'B' as const }] : [])]
    drawMap(this.canvas.getContext('2d')!, this.game, w, hgt, this.cam, { routes, marks, picked: this.picked, place: this.place, seen: this.seen, names: true })
    if (document.activeElement === this.canvas && this.canvas.matches(':focus-visible, .pad *')) { const x = this.canvas.getContext('2d')!, [mx, my] = this.middle(); x.strokeStyle = '#16202b'; x.lineWidth = 2; x.beginPath(); x.moveTo(mx - 12, my); x.lineTo(mx + 12, my); x.moveTo(mx, my - 12); x.lineTo(mx, my + 12); x.stroke() }
  }
  /** The part of the map that nothing lies over: left, top, right and bottom, in pixels. */
  private line: HTMLElement
  private open4(): [number, number, number, number] {
    const all = this.el.getBoundingClientRect(), side = this.side.getBoundingClientRect(), key = this.legend.querySelector('summary')!.getBoundingClientRect(), sheet = side.width > all.width * 0.6
    return sheet ? [0, key.bottom - all.top + 10, all.width, side.top - all.top - Math.max(0, this.line.offsetHeight - 35)] /* two lines of credits fit in the room left round a route, three do not */ : [side.right - all.left, 0, all.width, key.top - all.top - 10]
  }
  private middle(): Vec { const [l, t, r, b] = this.open4(); return [(l + r) / 2, (t + b) / 2] }
  private world(x: number, y: number): Vec { return [this.cam.x + (x - this.el.clientWidth / 2) / this.cam.k, this.cam.y - (y - this.el.clientHeight / 2) / this.cam.k] }
  private screen(p: Vec): Vec { return [(p[0] - this.cam.x) * this.cam.k + this.el.clientWidth / 2, this.el.clientHeight / 2 - (p[1] - this.cam.y) * this.cam.k] }
  private bind() {
    const c = this.canvas
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      const hit = this.imported ? undefined : ([...this.via.keys(), 'to', 'from'] as Held[]).find((m) => { const p = this.at(m), q = p && this.screen(p); return q && Math.hypot(q[0] - e.offsetX, q[1] - e.offsetY) < 16 })
      this.drag = hit !== undefined ? { mark: hit, x: e.offsetX, y: e.offsetY, moved: false } : { x: e.offsetX, y: e.offsetY, cx: this.cam.x, cy: this.cam.y, moved: false }
    }
    c.onpointermove = (e) => {
      const d = this.drag; if (!d) return
      if (Math.hypot(e.offsetX - d.x, e.offsetY - d.y) > 5) d.moved = true
      if ('mark' in d) { if (d.moved) this.move(d.mark, this.world(e.offsetX, e.offsetY)); return }
      if (d.moved) { this.cam.x = d.cx - (e.offsetX - d.x) / this.cam.k; this.cam.y = d.cy + (e.offsetY - d.y) / this.cam.k; this.keepIn(); this.hideAbout() }
    }
    c.onpointerup = (e) => { const d = this.drag; this.drag = null; if (!d) return; if ('mark' in d && d.moved) { const s = this.game.router.snap(this.at(d.mark)!); if (s) this.move(d.mark, s.p); this.search(); this.render() } else if (!d.moved) this.ask(e.offsetX, e.offsetY) }
    c.onwheel = (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0016), e.offsetX, e.offsetY) }
    c.onkeydown = (e) => {
      const m = 60 / this.cam.k, go: Record<string, () => void> = { ArrowLeft: () => (this.cam.x -= m), ArrowRight: () => (this.cam.x += m), ArrowUp: () => (this.cam.y += m), ArrowDown: () => (this.cam.y -= m), '+': () => this.zoom(1.25), '=': () => this.zoom(1.25), '-': () => this.zoom(0.8), Enter: () => { const [x, y] = this.middle(); this.ask(x, y); this.about.querySelector('button')?.focus() } }
      if (go[e.key]) { e.preventDefault(); go[e.key](); this.keepIn() }
    }
  }
  /** The whole map in view. */
  private get widest() { const [w, s, e, n] = this.game.city.info.bounds; return Math.min(this.el.clientWidth / (e - w), this.el.clientHeight / (n - s), 0.25) * 0.95 }
  private zoom(f: number, x = this.middle()[0], y = this.middle()[1]) { const p = this.world(x, y); this.cam.k = Math.min(6, Math.max(this.widest, this.cam.k * f)); const q = this.world(x, y); this.cam.x += p[0] - q[0]; this.cam.y += p[1] - q[1]; this.keepIn(); this.hideAbout() }
  /** The middle of what can be seen stays on the map. */
  private keepIn() { const [w, s, e, n] = this.game.city.info.bounds, [x, y] = this.world(...(this.middle() as [number, number])); this.cam.x += Math.min(e, Math.max(w, x)) - x; this.cam.y += Math.min(n, Math.max(s, y)) - y }
  /** A click on a mark asks about that place, anywhere else about the street. */
  private ask(x: number, y: number) {
    const hit = this.seen.map((s) => ({ ...s, d: Math.hypot(s.x - x, s.y - y) })).filter((s) => s.d < 12).sort((a, b) => a.d - b.d)[0]
    if (hit) this.tell(hit.p, x, y); else this.pick(this.world(x, y), x, y)
  }
  /** Goes to a place found by name, clear of the panel, and says what is known of it. */
  private visit(p: Place) {
    this.cam.k = Math.max(this.cam.k, 1.8)
    const [x, y] = this.middle(); this.cam.x = p.p[0] - (x - this.el.clientWidth / 2) / this.cam.k; this.cam.y = p.p[1] + (y - this.el.clientHeight / 2) / this.cam.k; this.keepIn()
    this.tell(p, ...(this.screen(p.p) as [number, number]))
  }
  private tell(p: Place, x: number, y: number) {
    const door = p.door
    this.picked = null; this.place = p
    this.about.replaceChildren(...placeFacts(this.game, p), ...(door ? [this.choices(door, { name: p.name, place: p }), h('div.row', {}, h('button', { onclick: () => this.onDrop([...door]) }, 'Wander from here'))] : []))
    this.about.hidden = false; this.put(x + Math.min(90, this.game.names.line(p.name).length * 3.2), y)
  }
  /** What a street or a place can be used for. */
  private choices(at: Vec, named?: { name: string; place: Place | null }) {
    const use = (label: string, f: (p: Vec) => void, main = false) => h(main ? 'button.main' : 'button', { onclick: () => {
      const p: Vec = [...at], assumed = label.startsWith('Go here') && this.startFor()
      if (named) this.called.set(p, named)
      f(p); this.hideAbout(); this.search(); if (assumed) this.sayStart(); this.render(); this.keepSeen(); this.canvas.focus()
    } }, label)
    return h('div.row', {}, use(this.onChange && !this.from ? 'Go here from where I am' : 'Go here', (p) => { this.to = p }, true), use('Start here', (p) => { this.from = p }), this.from && this.to ? use('Go through here', (p) => { this.via.push(p) }) : null)
  }
  private put(x: number, y: number) {
    this.about.style.maxHeight = `${this.el.clientHeight - 60}px`; this.about.style.overflow = 'auto'
    const w = this.about.offsetWidth, hgt = this.about.offsetHeight
    this.about.style.left = `${Math.min(this.el.clientWidth - w - 12, Math.max(12, x + 18))}px`; this.about.style.top = `${Math.max(12, Math.min(this.el.clientHeight - hgt - 40, y - 40))}px`
  }
  /** Asks about a street, and offers what can be done there. */
  private pick(p: Vec, x: number, y: number) {
    const snap = this.game.router.snap(p), park = this.parkAt(p), foot = walkAt(this.game.city, p, 14 / this.cam.k, (w) => this.cam.k >= 0.8 || w.kind === 'street' || w.kind === 'square')
    if (foot && (!snap || foot.d < dist(snap.p, p))) { this.pickWalk(foot.on, p, x, y); return }
    if (park && (!snap || Math.hypot(snap.p[0] - p[0], snap.p[1] - p[1]) * this.cam.k > 25)) { this.pickPark(park, p, x, y); return }
    if (!snap || Math.hypot(snap.p[0] - p[0], snap.p[1] - p[1]) * this.cam.k > 40) { this.hideAbout(); return }
    this.picked = snap.edge; this.place = null
    const g = this.game.city.graph, e = snap.edge, dirs = ([1, -1] as Dir[]).filter((d) => g.bikeMay(e, d)), one = dirs.map((d) => this.game.router.stressOf(e, d)), same = one.length === 2 && one[0].reason === one[1].reason
    const compass = (d: Dir) => ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][((Math.round((e.line.place(e.line.length / 2).heading + (d === 1 ? 0 : Math.PI)) / (Math.PI / 4)) % 8) + 8) % 8]
    const detail = h('div'), a = this.game.city.ground.on(e.id, e.line.place(0).p), b = this.game.city.ground.on(e.id, e.line.place(e.line.length).p)
    this.about.replaceChildren(...[titled(this.game, e.src.name || (e.src.kind === 'path' ? 'Bike path' : 'Unnamed street')),
      ...one.slice(0, same ? 1 : 2).map((s, i) => h('div.row', { style: 'flex-wrap:nowrap' }, badge(s), h('div', {}, h('b', {}, `${levelName(s)}${same || dirs.length === 1 ? '' : `, going ${compass(dirs[i])}`}`), h('div.small', {}, ...spoken(this.game.names.pieces(s.reason)))))),
      gaps(g) && e.src.kind === 'path' && e.src.cls === 'cycleway' ? h('div.small', {}, this.pathWords(e, p)) : null,
      goesUnder(this.game.city, e) ? h('div.small', {}, goesUnder(this.game.city, e)!.text) : null,
      h('div.small', {}, `${blockGrade((b - a) / Math.max(1, e.line.length), gradeKnown(this.game.city, e.id))}${this.game.router.hasTracks(e) ? '. Streetcar tracks' : ''}`),
      this.choices(snap.p),
      h('div.row', {}, h('button', { onclick: () => this.onDrop(snap.p) }, 'Wander from here'), h('button.plain', { onclick: (ev: Event) => { (ev.target as HTMLElement).remove(); detail.append(...[unchecked(this.game.city), factTable(this.game, e, dirs[0] ?? 1), drawn(this.game.city), ...notices(this.game.city)].filter((c) => c !== null)); this.put(x, y) } }, 'How do we know?')), detail].filter((c) => c !== null))
    this.about.hidden = false; this.put(x, y)
  }
  /** What the map says of a bike path, in a city read from the map alone. Sharing it with people on foot is said only where the map does. */
  private pathWords(e: Edge, at: Vec) {
    return e.src.shared ? 'Bike path on the map, shared with people on foot. Ride slowly, give them room.' : this.parkAt(at) ? 'Bike path on the map. People walk in this park: ride slowly.' : 'Bike path on the map.'
  }
  /** A street, square, path or stair for walking: what the map says of bikes there, in one of its answers, and where a ride to it would end. */
  private pickWalk(on: OnFoot, at: Vec, x: number, y: number) {
    const { game } = this, { city, names } = game, { walk, kind } = on, end = game.router.aim(at), name = walk.name ?? '', { name: source, date } = sourceOf(city, 'bikeways')
    const what = kind === 'steps' ? 'Steps' : kind === 'path' ? (this.parkAt(at) ? 'A park path' : 'A path for walking') : `A ${kind} for walking`
    const said = walk.bikes === 'no' ? `No bikes, says the map.${pathBeside(city, on) ? ' A bike path runs beside it.' : ''}` : 'The map does not say whether bikes may ride here. Routes go round it.'
    this.picked = end?.edge ?? null; this.place = null
    this.about.replaceChildren(name ? titled(game, name) : h('h3', {}, what), h('div', {}, `${name ? `${what}. ` : ''}${said}`),
      city.settings.law && kind !== 'steps' ? h('div.small', {}, 'You may push your bike here.') : '', h('div.small', {}, `${source}, ${/^\d{4}-\d{2}-\d{2}$/.test(date) ? written(date) : date}`),
      h('div.small', {}, ...spoken(names.pieces(end ? `Your ride would end on ${roadName(end.edge)}, ${dist(end.p, at) < 5 ? 'right here' : `${metres(dist(end.p, at), game.units)} away`}.` : 'No street or path near here can be ridden to.'))), ...(end ? [this.choices(end.p, name ? { name, place: null } : undefined), h('div.row', {}, h('button', { onclick: () => this.onDrop(end.p) }, 'Wander from there'))] : []))
    this.about.hidden = false; this.put(x, y)
  }
  /** The smallest named park a point lies in. */
  private parkAt(p: Vec) { return this.game.city.streets.areas.filter((a) => a.kind === 'park' && a.name && inside(p, a.ring)).at(-1) ?? null }
  /** A park is not a street: riding there means riding to the nearest path in it or street beside it. */
  private pickPark(park: { name: string }, at: Vec, x: number, y: number) {
    const end = this.game.router.aim(at)
    this.picked = end?.edge ?? null; this.place = null
    this.about.replaceChildren(titled(this.game, park.name), h('div.small', {}, end ? `The nearest place to ride to is on ${this.game.names.line(roadName(end.edge))}, ${metres(dist(end.p, at), this.game.units)} from here.` : 'No street or path near here can be ridden to.'), ...(end ? [this.choices(end.p, { name: park.name, place: null }), h('div.row', {}, h('button', { onclick: () => this.onDrop(end.p) }, 'Wander from there'))] : []))
    this.about.hidden = false; this.put(x, y)
  }
  private option(mode: Mode, r: Route) {
    const map = gaps(this.game.city.graph), about = map && mode === 'calm' ? 'Prefers paths, bikeways and quieter streets, by what is known' : WAYS[mode].about, same = mode !== 'calm' && this.found.calm && alike(r, this.found.calm)
    return h('button.option', { 'data-k': mode, 'aria-pressed': this.mode === mode, onclick: () => { this.mode = mode; this.game.settings.way = mode; this.game.store.write(); this.render() } }, h('b', {}, `${WAYS[mode].name}${r.stops.length > 2 ? ', by your stops' : ''}`), ...(same ? [h('span.small', {}, `The same way as Lower stress here${map ? this.sameWhy(r) : ''}`)] : [h('span.small', {}, about), ...this.facts(r)]), r.atLeast && !same && !map ? h('span.small', {}, 'Some facts are missing: may be busier') : null)
  }
  /** Why two kinds of route came out as one, as far as the shortest way shows it. */
  private sameWhy(r: Route): string {
    const short = this.found.shortest, u = this.game.units; if (!short) return ''
    if (alike(r, short)) return ': the shortest way too, and no way round is calmer for its length'
    const less = r.length - short.length, busy = (x: Route) => x.byLevel[3] + x.byLevel[4], hard = busy(short) - busy(r), open = short.missing.open - r.missing.open
    const more = [hard > 15 ? `${metres(hard, u)} more on busy or hard streets` : '', open > 15 ? `${metres(open, u)} more that nobody can score` : ''].filter(Boolean).join(' and ')
    return less > 15 && more ? `. The shortest saves ${metres(less, u)}, with ${more}` : '. No way between it and the shortest was found'
  }
  /** What one has to know of a way before riding it, whether it was planned here or came in a file: its figures, how much is busy, its hardest part, and what nobody knows. */
  private facts(r: Route) {
    const w = r.worst, { game } = this, u = game.units, map = gaps(game.city.graph), open = openPart(game, r), over = r.missing.crossing, harder = over && over.level > (w?.level ?? 1) ? over : null, busy = r.byLevel[3] + r.byLevel[4], missing = unknowns(game, r), grade = unknownGrade(vague(game.city, r), u)
    return [this.figures(r), this.bar(r), h('span.small', {}, ...spoken(game.names.pieces(`${busy > 15 ? `${metres(busy, u)} on busy or hard streets` : w && w.level > 2 ? 'Only a few steps of busy street' : 'No busy streets, by what is known'}${open ? `. ${open}` : ''}${harder ? `. Crossing ${harder.where} could be ${LEVELS[harder.level].name}` : ''}${w ? `. Hardest ${map ? 'known ' : ''}part: ${w.where}, ${levelName(w).toLowerCase()}` : ''}`))), missing ? h('span.small', {}, missing) : null, grade ? h('span.small', {}, grade) : null]
  }
  /** The bar of levels, and what of it is not known. */
  private bar(r: Route) { return levels({ byLevel: r.byLevel, length: r.length, open: r.missing.open }) }
  private figures(r: Route) { const u = this.game.units, guess = estimated(this.game.city), rough = vague(this.game.city, r); return h(guess ? 'div.facts.two' : 'div.facts', {}, ...([[metres(r.length, u), 'distance'], [minutes(r.seconds), this.game.settings.bike === 'electric' ? 'by e-bike' : 'riding'], [climbed(r.climb, u, guess), 'climb'], [steepest(r.steepest, guess, rough, r.length), rough > 0 ? 'steepest known' : 'steepest']]).map(([v, l]) => h('span.small', {}, h('b', {}, v), l))) }
  /** What a way costs and saves beside the shortest. */
  private trade(mode: Mode, a: Route, b: Route) {
    if (alike(a, b)) return `${WAYS[mode].name} is the shortest way here.`
    const u = this.game.units, more = a.length - b.length, up = b.climb - a.climb, hard = b.byLevel[3] + b.byLevel[4] - a.byLevel[3] - a.byLevel[4], parts: string[] = []
    if (Math.abs(more) > 15) parts.push(`${metres(Math.abs(more), u)} ${more > 0 ? 'longer' : 'shorter'}`)
    if (Math.abs(up) > 2 && !estimated(this.game.city)) parts.push(`${rise(Math.abs(up), u)} ${up > 0 ? 'less' : 'more'} climbing`)
    if (Math.abs(hard) > 15) parts.push(`${metres(Math.abs(hard), u)} ${hard > 0 ? 'less' : 'more'} on busy streets`)
    const open = b.missing.open - a.missing.open
    if (Math.abs(open) > 15) parts.push(`${metres(Math.abs(open), u)} ${open > 0 ? 'less' : 'more'} on streets nobody can score`)
    return parts.length ? `${WAYS[mode].name} is ${parts.join(', ')} than the shortest.` : `${WAYS[mode].name} and the shortest come out much the same.`
  }
  /** What the short cards leave out. How many things to watch for is said even while it is closed. */
  private details(r: Route) {
    const { names } = this.game, map = gaps(this.game.city.graph), round = goesRound(this.game.city, r).map((x) => roundWords(x, this.game.units)), n = r.watch.length + round.length, w = r.worst
    if (!n && !w && !r.atLeast) return null
    return h('details.why', { open: this.more, ontoggle: (e: Event) => { this.more = (e.target as HTMLDetailsElement).open } }, h('summary', { 'data-k': 'why' }, n ? `${n} thing${n > 1 ? 's' : ''} to watch for, and why` : 'Why this score'),
      w ? h('p.small', {}, ...spoken(names.pieces(`${w.where} is the hardest ${map ? 'known ' : ''}part. ${w.reason}.`))) : null, n ? h('ul', {}, ...[...r.watch.map((x) => inUnits(x.text, this.game.units)), ...round].map((x) => h('li.small', {}, ...spoken(names.pieces(x, true))))) : null)
  }
  private name(r: Route) {
    const a = (this.from && !this.imported && this.called.get(this.from)?.name) || r.steps[0].street, b = (this.to && !this.imported && this.called.get(this.to)?.name) || r.steps.filter((s) => s.street).at(-1)!.street
    return a === b ? a : `${a} to ${b}`
  }
  private save(r: Route) {
    const { store } = this.game, wish = this.game.wish(r, this.goal), same = JSON.stringify(wish)
    if (store.data.routes.some((s) => JSON.stringify({ mode: s.mode, stops: s.stops, to: s.to }) === same)) this.message = 'You have saved this route already.'
    else { store.data.routes.push({ id: `${Date.now()}`, name: this.name(r), ...wish, made: new Date().toISOString(), ...mark(this.game.id) }); store.write(); this.message = store.problem || 'Saved. It is on the title screen under Your routes and rides.' }
    this.render()
  }
  private gpx(r: Route) {
    const { names } = this.game, name = names.full(this.name(r)), said = names.two ? { ...r, watch: r.watch.map((w) => ({ ...w, text: names.full(w.text) })) } : r, a = h('a', { href: URL.createObjectURL(new Blob([toGpx(this.game.city, said, name)], { type: 'application/gpx+xml' })), download: `${(names.two ? plain(this.name(r)) : name.toLowerCase()).replace(/[^a-z0-9]+/g, '-')}.gpx` })
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  private async read(f: File) {
    const g = this.game
    try { const { route, missed, before, after, outside } = fromGpx(g.city, g.router, await f.text()); this.stops = []; this.found = {}; this.imported = route; this.message = partly(f.name, g.units, { missed, before, after, outside }) } catch (error) { this.message = (error as Error).message }
    this.render(); if (this.imported) this.fit(this.imported)
  }
  render() {
    const g = this.game, r = this.chosen, x = g.explored(), u = g.units, on = document.activeElement as HTMLElement | null, held = this.side.contains(on) ? on : null, top = this.side.scrollTop
    const button = (k: string, label: string, f: () => void, kind = '') => h(kind ? `button.${kind}` as 'button' : 'button', { 'data-k': k, onclick: f }, label)
    const label = (p: Vec | null) => (p ? g.names.line(this.called.get(p)?.name ?? g.search.label(p)) : '')
    this.fromBox.show(label(this.from)); this.toBox.show(label(this.to))
    const file = h('input', { type: 'file', accept: '.gpx', style: 'display:none', onchange: (e: Event) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void this.read(f) } })
    const live = this.onChange
    this.side.replaceChildren(...[h('div.head', {}, h('h2', {}, live ? 'Change your route' : 'Plan a route'), button('close', 'Close', () => this.onClose())),
      this.fromBox.el, this.toBox.el,
      this.from && this.to ? h('div.row', {}, button('swap', 'Swap ends', () => { this.stops = this.stops.reverse(); this.search(); this.render() }), this.via.length ? button('via', `Remove ${this.via.length} stop${this.via.length > 1 ? 's' : ''} between`, () => { this.via = []; this.search(); this.render() }) : null) : null,
      !r && !this.message ? h('p.small', {}, 'Type a cafe, a park, a crossing or a street, or click the map: each street says how stressful it is and why, and lets you start or go there.') : null,
      this.message ? h('p', { role: 'status' }, this.message) : null,
      this.fix ? h('div.row', {}, button('fix', `Use the nearest place that works, on ${g.names.line(this.fix.name)}`, () => { const f = this.fix!, all = this.stops; all[f.stop] = f.p; this.stops = all; this.search(); this.render(); this.keepSeen() }, 'main')) : null,
      this.imported ? h('div.option', {}, h('b', {}, 'This ride: ', ...spoken(g.names.pieces(this.name(this.imported)))), ...this.facts(this.imported), this.imported.atLeast && !gaps(g.city.graph) ? h('span.small', {}, 'Some facts are missing: may be busier') : null) : null,
      ...MODES.map((m) => (this.found[m] ? this.option(m, this.found[m]) : null)),
      r ? unchecked(g.city) : null,
      r && gaps(g.city.graph) ? h('p.small', {}, `Map of ${mapDate(g.city)}.${estimated(g.city) ? ' Hills are estimates: no street here was surveyed.' : ''}`) : null,
      r ? h('div.row.act', {}, live ? button('main', 'Follow this from here', () => { if (!live(r, this.name(r), this.goal)) { this.message = 'No rideable way joins it from where you are.'; this.render() } }, 'main') : null, button(live ? 'again' : 'main', live ? 'Start again at A' : 'Ride this', () => this.onRide(r, this.name(r), this.goal), live ? '' : 'main'), button('save', 'Save', () => this.save(r)), button('gpx', 'Export GPX', () => this.gpx(r))) : null,
      this.found.calm && this.found.shortest ? h('p.small', {}, `${this.trade('calm', this.found.calm, this.found.shortest)} ${!this.found.direct || alike(this.found.direct, this.found.calm) ? '' : this.trade('direct', this.found.direct, this.found.shortest)}`) : null,
      r ? this.details(r) : null,
      this.goal ? h('div.goal', {}, h('h3', {}, `About ${g.names.line(this.goal.name)}`), story(this.goal), record(this.goal)) : null,
      r && !this.imported ? h('p.small', {}, 'To change it, click a street and choose Go through here, or drag A, B or a stop.') : null,
      !r && (g.store.data.routes.some((s) => madeIn(s, g.id)) || this.said) ? h('div.list', {}, h('h3', {}, 'Your routes'), this.said, ...routeList(g, [{ label: 'Open', f: (s) => this.load(s) }], (said) => { this.said = said; this.render(); this.side.querySelector<HTMLElement>('.said button, .list button')?.focus() })) : null,
      this.kinds, h('div.row', {}, r || this.from || this.to ? button('clear', 'Start over', () => { this.stops = []; this.search(); this.render(); this.fromBox.input.focus() }) : null, button('import', 'Import GPX', () => file.click()), file),
      r ? null : h('p.small', {}, `You have ridden ${metres(x.done * 1000, u)} of ${metres(x.all * 1000, u)} of streets and found ${x.places} of ${x.ofPlaces} places. Streets you know have a purple line.`)].filter((c) => c !== null))
    // Everything was drawn anew: put the focus and the scroll back where they were.
    this.side.scrollTop = top
    if (held && document.activeElement !== held) (this.side.contains(held) ? held : this.side.querySelector<HTMLElement>(`[data-k="${held.dataset.k}"]`) ?? this.side.querySelector<HTMLElement>('button.main, input'))?.focus({ preventScroll: true })
  }
  private load(s: SavedRoute) { const r = this.game.again(s); if (r) { this.show(r, this.game.goalOf(s)); this.side.querySelector<HTMLElement>('button.main')?.focus() } else { this.message = 'The streets on this map no longer allow that route.'; this.render() } }
  /** Moves the map if part of the route, or an end, lies outside the view or under something. */
  private keepSeen() {
    const [l, t, r, b] = this.open4(), hidden = (p: Vec) => { const [x, y] = this.screen(p); return x < l + 14 || x > r - 14 || y < t + 14 || y > b - 14 }
    if (this.chosen ? this.chosen.pts.some(hidden) : this.stops.some(hidden)) this.fit(this.chosen)
  }
  /** Fits a route, or about two miles around the rider, in the part of the map that nothing lies over. */
  private fit(r: Route | null) {
    const at = this.game.bike.p, pts = r ? r.pts : ([[at[0] - 1300, at[1] - 800], [at[0] + 1300, at[1] + 800]] as Vec[]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const [l, t, rt, b] = this.open4(), room = r ? 44 : 4
    if (rt - l < 60 || b - t < 60) return
    this.placed = true
    this.cam.k = Math.max(this.widest, Math.min(3, (rt - l - room * 2) / Math.max(200, x1 - x0), (b - t - room * 2) / Math.max(200, y1 - y0)))
    this.cam.x = (x0 + x1) / 2 - ((l + rt) / 2 - this.el.clientWidth / 2) / this.cam.k; this.cam.y = (y0 + y1) / 2 + ((t + b) / 2 - this.el.clientHeight / 2) / this.cam.k
  }
}
