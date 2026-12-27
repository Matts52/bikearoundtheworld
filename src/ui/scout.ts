// The scout map: look at the city by stress, choose two places, compare three ways, ride one.
import type { Game } from '../app/game.ts'
import type { SavedRoute } from '../app/save.ts'
import type { Vec } from '../geo/coords.ts'
import { fromGpx, toGpx } from '../route/gpx.ts'
import { type Mode, MODES, type Route } from '../route/router.ts'
import { type Level, LEVELS } from '../route/stress.ts'
import { inside } from '../geo/polyline.ts'
import { evidence } from '../world/evidence.ts'
import type { Dir, Edge } from '../world/graph.ts'
import { h, metres, minutes, rise } from './dom.ts'
import { badge, levelName } from './hud.ts'
import { type Camera, drawMap, LINE } from './map.ts'

export const levels = (r: { byLevel: Record<Level, number>; length: number }) => h('div.levels', { role: 'img', 'aria-label': ([1, 2, 3, 4] as Level[]).map((l) => `${LEVELS[l].name} ${Math.round((r.byLevel[l] / r.length) * 100)}%`).join(', ') }, ...([1, 2, 3, 4] as Level[]).map((l) => h(`i.l${l}` as 'i', { style: `width:${(r.byLevel[l] / r.length) * 100}%` })))
export const factTable = (game: Game, e: Edge, dir: Dir) => h('table', {}, ...evidence(game.city, e, dir).map((f) => h('tr', {}, h('th', {}, f.what), h('td', {}, f.value, h('div.small', {}, h(`span.how.${f.how}` as 'span', {}, { recorded: 'City record', mapped: 'Mapped', assumed: 'Assumed', unknown: 'Unknown' }[f.how]), f.source && f.how !== 'assumed' ? ` ${f.source}, ${f.date}` : '')))))

/** What each kind of route is called, and in the middle of a sentence. */
export const WAYS: Record<Mode, { name: string; way: string; about: string }> = {
  calm: { name: 'Lower stress', way: 'lower-stress', about: 'Keeps off busy streets, even when that is a good deal longer' },
  direct: { name: 'Direct', way: 'direct', about: 'At most about a tenth longer than the shortest. Takes a busy street where that saves a detour' },
  shortest: { name: 'Shortest', way: 'shortest', about: 'As short as it gets, whatever the street' },
}
/** Two ways that come to the same thing. */
const alike = (a: Route, b: Route) => a.runs.length === b.runs.length && a.runs.every((r, i) => r.edge === b.runs[i].edge && r.dir === b.runs[i].dir)
const roadName = (e: Edge) => e.src.name || (e.src.kind === 'path' ? 'a bike path' : 'an unnamed street')

export class Scout {
  readonly el = h('div.map', { role: 'application', 'aria-label': 'Scout map' })
  private canvas = h('canvas', { tabindex: 0, 'aria-label': 'Map. Arrow keys move, plus and minus zoom, Enter asks about the street in the middle.' })
  private side = h('div.side.card'); private about = h('div.about.card')
  private game: Game
  private cam: Camera
  private widest: number
  private stops: Vec[] = []
  private found: Partial<Record<Mode, Route>> = {}
  private mode: Mode
  /** A stop that cannot be used, and one near it that can. */
  private fix: { stop: number; p: Vec; name: string } | null = null
  private imported: Route | null = null
  private picked: Edge | null = null
  private message = ''
  private drag: { stop: number } | { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null
  /** Set while a ride is under way: change it from here instead of starting over. */
  onChange: ((r: Route) => boolean) | null = null
  onRide: (r: Route, name: string) => void = () => {}
  onDrop: (p: Vec) => void = () => {}
  onClose: () => void = () => {}

  constructor(game: Game) {
    this.game = game; this.mode = game.settings.way
    const [w, s, e, n] = game.city.info.bounds
    // Opens on the neighbourhood round the rider, about two miles across. The whole map is a few turns of the wheel away.
    this.cam = { x: game.bike.p[0], y: game.bike.p[1], k: Math.min(innerWidth / 3200, innerHeight / 1900), turn: 0 }; this.widest = Math.min(innerWidth / (e - w), innerHeight / (n - s), 0.25) * 0.95
    const line = (l: Level) => { const c = h('canvas', { width: 92, height: 24 }), x = c.getContext('2d')!; x.strokeStyle = LINE[l].colour; x.lineWidth = LINE[l].width * 2; x.setLineDash(LINE[l].dash.map((d) => d * 2)); x.moveTo(0, 12); x.lineTo(92, 12); x.stroke(); return c }
    const hollow = h('canvas', { width: 92, height: 24 }), x = hollow.getContext('2d')!; x.strokeStyle = LINE[1].colour; x.lineWidth = 8.4; x.moveTo(0, 12); x.lineTo(92, 12); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.stroke()
    const s2 = game.city.info.sources
    this.el.append(this.canvas, this.side, h('div.legend.card', {}, h('b', {}, 'Traffic stress'), ...([1, 2, 3, 4] as Level[]).map((l) => h('div', {}, line(l), `${l} ${LEVELS[l].name}, ${LEVELS[l].who}`)), h('div', {}, hollow, 'Hollow line, or 2+: at least this. Some facts are missing'), h('div', {}, 'Arrows point uphill: \u203a 5%, \u203a\u203a 10%, \u203a\u203a\u203a 15% or more'), h('div.small', {}, `Estimated from public records downloaded ${s2.city.taken}. Many are years older: click a street to see its dates.`)), this.about, credit())
    this.about.hidden = true
    this.bind()
  }
  /** Shows a route that is being ridden, ready to be changed. */
  show(r: Route) { if (r.stops.length > 6) { this.imported = r; this.stops = []; this.found = {}; this.message = '' } else { this.mode = r.mode; this.stops = [...r.stops]; this.search() } this.fit(r); this.open() }
  open(stops?: Vec[]) { this.about.hidden = true; this.picked = null; if (stops) { this.stops = stops; this.imported = null; this.search() } this.render(); this.canvas.focus() }
  private search() {
    this.found = {}; this.imported = null; this.message = ''; this.fix = null
    if (this.stops.length < 2) return
    for (const m of MODES) { const r = this.game.plan(this.stops, m); if (r) this.found[m] = r }
    if (this.found.calm) return
    const t = this.game.router.trouble(this.stops), end = t && t.stop === this.stops.length - 1, which = !t ? '' : t.stop === 0 ? 'The start (A)' : end ? 'The end (B)' : `Stop ${t.stop}`
    if (!t) { this.message = 'No rideable way joins these places. Try a point on another street.'; return }
    this.message = { 'nowhere to ride': `${which} is too far from any street or path you can ride.`, 'no way out': `${which} is the problem: on this map, no street leads away from it that a bike may take.`, 'no way in': `${which} is the problem: on this map, no street leads to it that a bike may take.`, 'no way between': `${which} cannot be reached from the stop before it.` }[t.what]
    // Offer it only if it helps.
    const near = t.near
    if (near && !this.game.router.trouble(this.stops.map((p, i) => (i === t.stop ? near.p : p)))) this.fix = { stop: t.stop, p: near.p, name: roadName(near.edge) }
  }
  private get chosen() { return this.imported ?? this.found[this.mode] ?? null }
  draw() {
    const w = this.el.clientWidth, hgt = this.el.clientHeight, dpr = Math.min(2, devicePixelRatio)
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(hgt * dpr)) { this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(hgt * dpr) }
    const routes = this.imported ? [{ route: this.imported, on: true }] : MODES.flatMap((m) => (this.found[m] ? [{ route: this.found[m], on: m === this.mode }] : []))
    drawMap(this.canvas.getContext('2d')!, this.game, w, hgt, this.cam, { routes, stops: this.imported ? this.imported.stops.filter((_, i, a) => i === 0 || i === a.length - 1) : this.stops, picked: this.picked, names: true })
    if (document.activeElement === this.canvas && this.canvas.matches(':focus-visible')) { const x = this.canvas.getContext('2d')!; x.strokeStyle = '#16202b'; x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2 - 12, hgt / 2); x.lineTo(w / 2 + 12, hgt / 2); x.moveTo(w / 2, hgt / 2 - 12); x.lineTo(w / 2, hgt / 2 + 12); x.stroke() }
  }
  private world(x: number, y: number): Vec { return [this.cam.x + (x - this.el.clientWidth / 2) / this.cam.k, this.cam.y - (y - this.el.clientHeight / 2) / this.cam.k] }
  private screen(p: Vec): Vec { return [(p[0] - this.cam.x) * this.cam.k + this.el.clientWidth / 2, this.el.clientHeight / 2 - (p[1] - this.cam.y) * this.cam.k] }
  private bind() {
    const c = this.canvas
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      const hit = this.imported ? -1 : this.stops.findIndex((p) => { const q = this.screen(p); return Math.hypot(q[0] - e.offsetX, q[1] - e.offsetY) < 16 })
      this.drag = hit >= 0 ? { stop: hit } : { x: e.offsetX, y: e.offsetY, cx: this.cam.x, cy: this.cam.y, moved: false }
    }
    c.onpointermove = (e) => {
      const d = this.drag; if (!d) return
      if ('stop' in d) { this.stops[d.stop] = this.world(e.offsetX, e.offsetY); return }
      if (Math.hypot(e.offsetX - d.x, e.offsetY - d.y) > 5) d.moved = true
      if (d.moved) { this.cam.x = d.cx - (e.offsetX - d.x) / this.cam.k; this.cam.y = d.cy + (e.offsetY - d.y) / this.cam.k; this.keepIn(); this.about.hidden = true }
    }
    c.onpointerup = (e) => { const d = this.drag; this.drag = null; if (!d) return; if ('stop' in d) { const s = this.game.router.snap(this.stops[d.stop]); if (s) this.stops[d.stop] = s.p; this.search(); this.render() } else if (!d.moved) this.pick(this.world(e.offsetX, e.offsetY), e.offsetX, e.offsetY) }
    c.onwheel = (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0016), e.offsetX, e.offsetY) }
    c.onkeydown = (e) => {
      const m = 60 / this.cam.k, go: Record<string, () => void> = { ArrowLeft: () => (this.cam.x -= m), ArrowRight: () => (this.cam.x += m), ArrowUp: () => (this.cam.y += m), ArrowDown: () => (this.cam.y -= m), '+': () => this.zoom(1.25), '=': () => this.zoom(1.25), '-': () => this.zoom(0.8), Enter: () => this.pick([this.cam.x, this.cam.y], this.el.clientWidth / 2, this.el.clientHeight / 2) }
      if (go[e.key]) { e.preventDefault(); go[e.key](); this.keepIn() }
    }
  }
  private zoom(f: number, x = this.el.clientWidth / 2, y = this.el.clientHeight / 2) { const p = this.world(x, y); this.cam.k = Math.min(6, Math.max(this.widest, this.cam.k * f)); const q = this.world(x, y); this.cam.x += p[0] - q[0]; this.cam.y += p[1] - q[1]; this.keepIn(); this.about.hidden = true }
  /** The middle of the view stays on the map. */
  private keepIn() { const [w, s, e, n] = this.game.city.info.bounds; this.cam.x = Math.min(e, Math.max(w, this.cam.x)); this.cam.y = Math.min(n, Math.max(s, this.cam.y)) }
  /** A click asks about a street, and offers what can be done there. */
  private pick(p: Vec, x: number, y: number) {
    const snap = this.game.router.snap(p), park = this.parkAt(p)
    if (park && (!snap || Math.hypot(snap.p[0] - p[0], snap.p[1] - p[1]) * this.cam.k > 25)) { this.pickPlace(park, x, y); return }
    if (!snap || Math.hypot(snap.p[0] - p[0], snap.p[1] - p[1]) * this.cam.k > 40) { this.picked = null; this.about.hidden = true; return }
    this.picked = snap.edge
    const g = this.game.city.graph, e = snap.edge, dirs = ([1, -1] as Dir[]).filter((d) => g.bikeMay(e, d)), one = dirs.map((d) => this.game.router.stressOf(e, d)), same = one.length === 2 && one[0].reason === one[1].reason
    const compass = (d: Dir) => ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][((Math.round((e.line.place(e.line.length / 2).heading + (d === 1 ? 0 : Math.PI)) / (Math.PI / 4)) % 8) + 8) % 8]
    const detail = h('div'), a = this.game.city.ground.height(...e.line.place(0).p), b = this.game.city.ground.height(...e.line.place(e.line.length).p), grade = Math.round((Math.abs(b - a) / Math.max(1, e.line.length)) * 100)
    this.about.replaceChildren(h('h3', {}, e.src.name || (e.src.kind === 'path' ? 'Bike path' : 'Unnamed street')),
      ...one.slice(0, same ? 1 : 2).map((s, i) => h('div.row', { style: 'flex-wrap:nowrap' }, badge(s), h('div', {}, h('b', {}, `${levelName(s)}${same || dirs.length === 1 ? '' : `, going ${compass(dirs[i])}`}`), h('div.small', {}, s.reason)))),
      h('div.small', {}, `${grade < 1 ? 'Flat' : `${grade}% on average over this block`}${this.game.router.hasTracks(e) ? '. Streetcar tracks' : ''}`),
      this.uses(snap.p),
      h('div.row', {}, h('button', { onclick: () => this.onDrop(snap.p) }, 'Wander from here'), h('button.plain', { onclick: (ev: Event) => { (ev.target as HTMLElement).remove(); detail.append(factTable(this.game, e, dirs[0] ?? 1)); place() } }, 'How do we know?')), detail)
    const place = () => this.placeAbout(x, y)
    place()
  }
  /** Shows the box about a place next to where it was asked for. */
  private placeAbout(x: number, y: number) {
    const s = this.about.style
    this.about.hidden = false; s.maxHeight = `${this.el.clientHeight - 60}px`; s.overflow = 'auto'
    s.left = `${Math.min(this.el.clientWidth - this.about.offsetWidth - 12, Math.max(12, x + 18))}px`; s.top = `${Math.max(12, Math.min(this.el.clientHeight - this.about.offsetHeight - 40, y - 40))}px`
  }
  /** Buttons that make a point the start, the end or a stop on the way. */
  private uses(p: Vec) {
    const use = (label: string, f: () => void) => h('button', { onclick: () => { f(); this.about.hidden = true; this.picked = null; this.search(); this.render() } }, label), n = this.stops.length
    return h('div.row', {}, use('Start here', () => { this.stops = [p, ...this.stops.slice(1)] }), n ? use('Go here', () => { this.stops = [...this.stops.slice(0, Math.max(1, n - 1)), p] }) : null, n > 1 ? use('Go through here', () => { this.stops = [...this.stops.slice(0, -1), p, this.stops[n - 1]] }) : null)
  }
  /** The smallest named park a point lies in. */
  private parkAt(p: Vec) { return this.game.city.streets.areas.filter((a) => a.kind === 'park' && a.name && inside(p, a.ring)).at(-1) ?? null }
  /** A park is not a street: riding there means riding to the nearest path in it or street beside it. */
  private pickPlace(park: { name: string }, x: number, y: number) {
    const at = this.world(x, y), end = this.game.router.aim(at)
    this.picked = end?.edge ?? null
    this.about.replaceChildren(h('h3', {}, park.name), h('div.small', {}, end ? `The nearest place to ride to is on ${roadName(end.edge)}, ${metres(Math.hypot(end.p[0] - at[0], end.p[1] - at[1]), this.game.settings.units)} from here.` : 'No street or path near here can be ridden to.'), ...(end ? [this.uses(end.p), h('div.row', {}, h('button', { onclick: () => this.onDrop(end.p) }, 'Wander from there'))] : []))
    this.placeAbout(x, y)
  }
  private option(mode: Mode, r: Route) {
    const u = this.game.settings.units, same = mode !== 'calm' && this.found.calm && alike(r, this.found.calm), busy = r.byLevel[3] + r.byLevel[4]
    return h('button.option', { 'aria-pressed': this.mode === mode, onclick: () => { this.mode = mode; this.game.settings.way = mode; this.game.store.write(); this.render() } }, h('b', {}, `${WAYS[mode].name}${r.stops.length > 2 ? ', by your stops' : ''}`), h('span.small', {}, same ? 'The same way as Lower stress here' : WAYS[mode].about), ...(same ? [] : [this.figures(r, u), levels(r), h('span.small', {}, busy > 15 ? `${metres(busy, u)} on busy or hard streets` : 'No busy streets, by what is known'), h('span.small', {}, r.worst ? `Hardest part: ${r.worst.where}, ${levelName(r.worst).toLowerCase()}. ${r.worst.reason}.${r.atLeast ? ' Some facts on this route are missing, so parts may be busier than shown.' : ''}` : '')]))
  }
  private figures(r: Route, u: string) { return h('div.facts', {}, ...([[metres(r.length, u), 'distance'], [minutes(r.seconds), this.game.settings.bike === 'electric' ? 'by e-bike' : 'riding'], [rise(r.climb, u), 'climb'], [`${Math.round(r.steepest * 100)}%`, 'steepest']]).map(([v, l]) => h('span.small', {}, h('b', { style: 'color:var(--ink)' }, v), l))) }
  /** What a way costs and saves beside the shortest. */
  private trade(mode: Mode, a: Route, b: Route) {
    if (alike(a, b)) return `${WAYS[mode].name} is the shortest way here.`
    const u = this.game.settings.units, more = a.length - b.length, up = b.climb - a.climb, hard = b.byLevel[3] + b.byLevel[4] - a.byLevel[3] - a.byLevel[4], parts: string[] = []
    if (Math.abs(more) > 15) parts.push(`${metres(Math.abs(more), u)} ${more > 0 ? 'longer' : 'shorter'}`)
    if (Math.abs(up) > 2) parts.push(`${rise(Math.abs(up), u)} ${up > 0 ? 'less' : 'more'} climbing`)
    if (Math.abs(hard) > 15) parts.push(`${metres(Math.abs(hard), u)} ${hard > 0 ? 'less' : 'more'} on busy streets`)
    return parts.length ? `${WAYS[mode].name} is ${parts.join(', ')} than the shortest.` : `${WAYS[mode].name} and the shortest come out much the same.`
  }
  render() {
    const g = this.game, r = this.chosen, saved = g.store.data.routes, x = g.explored(), u = g.settings.units
    const file = h('input', { type: 'file', accept: '.gpx', style: 'display:none', onchange: async (e: Event) => {
      const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return
      try { const { route, missed } = fromGpx(g.city, g.router, await f.text()); this.imported = route; this.stops = []; this.found = {}; this.message = missed > 40 ? `Matched ${f.name}, except about ${metres(missed, u)} that could not be followed here.` : `Matched ${f.name} to these streets.`; this.fit(route) } catch (error) { this.message = (error as Error).message }
      this.render()
    } })
    const name = () => { const a = r!.steps[0].street, b = r!.steps.filter((s) => s.street).at(-1)!.street; return a === b ? a : `${a} to ${b}` }
    this.side.replaceChildren(...[h('div.row', { style: 'justify-content:space-between' }, h('h2', {}, 'Plan a route'), h('button', { onclick: () => this.onClose() }, 'Close')),
      this.stops.length < 2 && !this.imported ? h('p', {}, this.stops.length ? 'Now click where you want to go.' : 'Click a street to see how stressful it is and why. Then choose where to start and where to go.') : null,
      this.message ? h('p', { role: 'status' }, this.message) : null,
      this.fix ? h('div.row', {}, h('button.main', { onclick: () => { const f = this.fix!; this.stops[f.stop] = f.p; this.search(); this.render() } }, `Use the nearest place that works, on ${this.fix.name}`)) : null,
      ...(this.imported ? [h('div.option', {}, h('b', {}, 'This ride'), this.figures(this.imported, u), levels(this.imported))] : []),
      ...MODES.map((m) => (this.found[m] ? this.option(m, this.found[m]) : null)),
      this.found.calm && this.found.shortest ? h('p.small', {}, `${this.trade('calm', this.found.calm, this.found.shortest)} ${!this.found.direct || alike(this.found.direct, this.found.calm) ? '' : this.trade('direct', this.found.direct, this.found.shortest)}`) : null,
      r ? h('div.row', {}, this.onChange ? h('button.main', { onclick: () => { if (!this.onChange!(r)) { this.message = 'No rideable way joins it from where you are.'; this.render() } } }, 'Follow this from here') : null, h(this.onChange ? 'button' : 'button.main', { onclick: () => this.onRide(r, name()) }, this.onChange ? 'Start again at A' : 'Ride this'), h('button', { onclick: () => { saved.push({ id: `${Date.now()}`, name: name(), mode: r.mode, stops: r.stops.map((p) => g.world(p)), made: new Date().toISOString() }); g.store.write(); this.message = g.store.problem || 'Saved.'; this.render() } }, 'Save'),
        h('button', { onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([toGpx(g.city, r, name())], { type: 'application/gpx+xml' })), download: `${name().toLowerCase().replace(/[^a-z0-9]+/g, '-')}.gpx` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) } }, 'Export GPX'), h('button.plain', { onclick: () => { this.stops = []; this.search(); this.render() } }, 'Clear')) : null,
      r && !this.imported ? h('p.small', {}, 'To change it, click a street and choose Go through here, or drag A, B or a stop.') : null,
      r?.watch.length ? h('div', {}, h('h3', {}, 'Watch for'), h('ul', { style: 'margin:.3rem 0 0;padding-left:1.1rem' }, ...r.watch.map((w) => h('li.small', {}, w.text)))) : null,
      saved.length ? h('div.list', {}, h('h3', {}, 'Your routes'), ...saved.map((s) => h('div.item', {}, h('button', { onclick: () => this.load(s) }, s.name), h('button', { 'aria-label': `Delete ${s.name}`, onclick: () => { g.store.forget(s.id); this.render() } }, 'Delete')))) : null,
      h('div.row', {}, h('button', { onclick: () => file.click() }, 'Import GPX'), file),
      h('p.small', {}, `You have ridden ${metres(x.done * 1000, u === 'mph' ? 'mph' : 'km/h')} of ${metres(x.all * 1000, u)} of streets and found ${x.places} of ${x.ofPlaces} places. Streets you know have a purple line.`)].filter((c) => c !== null))
  }
  private load(s: SavedRoute) { this.mode = s.mode; this.stops = s.stops.map((p) => this.game.local(p)); this.search(); if (this.chosen) this.fit(this.chosen); this.render() }
  private fit(r: Route) { const xs = r.pts.map((p) => p[0]), ys = r.pts.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), hh = Math.max(...ys) - Math.min(...ys); this.cam.k = Math.min(3, (this.el.clientWidth * 0.6) / Math.max(200, w), (this.el.clientHeight * 0.7) / Math.max(200, hh)); this.cam.x = (Math.max(...xs) + Math.min(...xs)) / 2 - (this.el.clientWidth * 0.12) / this.cam.k; this.cam.y = (Math.max(...ys) + Math.min(...ys)) / 2 }
}
export const credit = () => h('div.credit', {}, h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noreferrer' }, '© OpenStreetMap contributors'), '. City data: DataSF. Ground: USGS.')
