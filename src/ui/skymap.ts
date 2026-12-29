// The city from above as the player uses it: names that float over it, dragging, turning and coming closer, and a click that puts the bike down there.
import './skymap.css'
import type { Game } from '../app/game.ts'
import { SPOTS } from '../app/spots.ts'
import type { P3 } from '../app/flight.ts'
import { area } from '../geo/polyline.ts'
import type { PackStreets } from '../world/pack.ts'
import { h, metres, spoken } from './dom.ts'

type Spot = NonNullable<PackStreets['spots']>[number]
/** Names for a city: the pack's own list, or else the short one kept here, or else its largest parks. */
export function spotsOf(game: Game): Spot[] {
  const { spots, areas } = game.city.streets
  if (spots?.length) return spots
  if (SPOTS[game.id]) return SPOTS[game.id].map(([name, lon, lat, rank, look]) => ({ name, p: game.local([lon, lat]), rank, ...(look === undefined ? {} : { look: (look * Math.PI) / 180 }) }))
  const seen = new Set<string>()
  return areas.filter((a) => a.kind === 'park' && a.name).map((a) => ({ a, size: Math.abs(area(a.ring)) })).sort((a, b) => b.size - a.size).filter(({ a }) => !seen.has(a.name) && seen.add(a.name)).slice(0, 12).map(({ a }, i) => ({ name: a.name, p: [a.ring.reduce((s, p) => s + p[0], 0) / a.ring.length, a.ring.reduce((s, p) => s + p[1], 0) / a.ring.length], rank: i < 4 ? 1 : i < 8 ? 2 : 3 }))
}

/** One press of a turn button. */
const STEP = Math.PI / 4

export class SkyMap {
  readonly el: HTMLElement
  private game: Game
  private names: { spot: Spot; at: P3; el: HTMLButtonElement; wide: number }[] = []
  private held = new Map<number, { x: number; y: number; button: number }>()
  private keys = new Set<string>()
  private moved = 0
  /** The ground is in the hand; and when the hand last moved. */
  private panning = false
  private when = 0
  private last = 0
  private running = false
  private under = h('div.under', { 'aria-hidden': true })
  private mouse: [number, number] | null = null
  /** North on the screen, and the turn it was last drawn for. */
  private needle = h('i', { 'aria-hidden': true }, '↑')
  private turned = NaN
  private find = h('input', { type: 'text', placeholder: 'Find a place or street', 'aria-label': 'Find a place or street', autocomplete: 'off' })
  private found = h('div.scrolls')
  constructor(game: Game, ui: HTMLElement) {
    this.game = game
    const from = this.from = h('p.from', {}, '© OpenStreetMap contributors')
    this.el = h('div.sky.off', { tabindex: 0, role: 'application', 'aria-label': 'The city from above. Arrow keys move, plus and minus come closer and go away, Q and E turn, Escape goes back down. Tab goes through the places.' },
      h('p.ask', {}, 'Choose a place, or click anywhere. Scroll to come closer, drag to move, right-drag to turn.'), this.compass(), this.under, h('div.find', {}, this.find, this.found), from)
    this.el.hidden = true; ui.append(this.el)
    for (const spot of spotsOf(game)) {
      const el: HTMLButtonElement = h('button.spot' as 'button', { onclick: () => { if (this.moved < 6) this.go(spot.p, spot.name, spot.look) }, onfocus: () => el.classList.remove('away') }, spot.name)
      this.names.push({ spot, at: [...spot.p, game.city.ground.height(...spot.p)], el, wide: 0 }); this.el.append(el)
    }
    this.names.sort((a, b) => a.spot.rank - b.spot.rank)
    this.listen()
  }
  /** Turning by a press, for who has no second button or does not know of it. */
  private compass() {
    const f = () => this.game.sky.flight, button = (name: string, act: () => void, ...face: (Node | string)[]) => h('button', { 'aria-label': name, title: name, onclick: act }, ...face)
    return h('div.turn', { role: 'group', 'aria-label': 'Turn the map' }, button('Turn left', () => f().swing(STEP, 0), '↺'), button('North up', () => f().face(Math.PI / 2), this.needle, h('b', {}, 'N')), button('Turn right', () => f().swing(-STEP, 0), '↻'))
  }
  /** Climbs from the ride. */
  open(): boolean { const up = this.game.sky.rise(); if (up) this.show(); return up }
  /** Goes back down to where the rider was. */
  close() { if (this.game.sky.flight.way !== 'landing') { this.hide(); void this.game.sky.land() } }
  private from: HTMLElement
  private go(p: Spot['p'], name: string, look?: number) { if (this.game.sky.flight.way === 'landing' || !this.game.snap(p)) return; this.hide(); void this.game.sky.land(p, name, look) }
  private show() {
    if (this.game.view.far) this.from.textContent = ['© OpenStreetMap contributors', ...Object.values(this.game.view.far.head.sources).map((s) => s.notice ?? s.name)].join('. ')
    this.el.hidden = false; this.find.value = ''; this.found.replaceChildren(); requestAnimationFrame(() => this.el.classList.remove('off')); this.el.focus({ preventScroll: true }); if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.frame) }
  }
  private drop() { this.held.clear(); this.panning = false; this.el.classList.remove('drag'); this.game.sky.flight.letGo(true) }
  private hide() { this.drop(); this.keys.clear(); this.el.classList.add('off'); if (this.el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur() }

  private frame = (now: number) => {
    const { game } = this, f = game.sky.flight, dt = Math.min(0.05, (now - this.last) / 1000); this.last = now
    if (!f.up) { this.running = false; this.el.hidden = true; return }
    requestAnimationFrame(this.frame)
    const k = (...c: string[]) => c.some((x) => this.keys.has(x)) ? 1 : 0
    const right = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), ahead = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS'), turn = k('KeyQ') - k('KeyE'), tilt = k('PageDown', 'KeyF') - k('PageUp', 'KeyR'), near = k('Minus', 'NumpadSubtract') - k('Equal', 'NumpadAdd')
    if (right || ahead) f.slide(right * dt * 0.55, ahead * dt * 0.55); if (turn || tilt) f.swing(turn * dt * 1.2, tilt * dt * 0.7); if (near) f.zoom(Math.exp(near * dt * 1.6))
    this.place()
  }
  /** Puts each name over its place. The most important come first, and one that would lie over another waits until there is room. */
  private place() {
    const f = this.game.sky.flight, on = f.projector(), w = innerWidth, high = innerHeight, taken: [number, number, number, number][] = [], shown = f.way === 'over' || f.way === 'rising', least = f.pose.far > 2600 ? 2 : 3
    for (const n of this.names) {
      n.wide ||= n.el.offsetWidth; const q = on([n.at[0], n.at[1], n.at[2] + 12]), x = q ? q.x - n.wide / 2 : 0, y = q ? q.y - 46 : 0
      const focus = document.activeElement === n.el, fits = shown && q !== null && x > 4 && y > 4 && x + n.wide < w - 4 && y < high - 40 && (focus || (n.spot.rank <= least && q.far < Math.max(9000, f.pose.far * 3) && !taken.some(([a, b, c, d]) => x < c && x + n.wide > a && y < d && y + 46 > b)))
      n.el.classList.toggle('away', !fits); if (q) n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; if (fits) taken.push([x - 5, y - 4, x + n.wide + 5, y + 46])
    }
    if (f.pose.turn !== this.turned) { this.turned = f.pose.turn; this.needle.style.transform = `rotate(${(this.turned - Math.PI / 2).toFixed(3)}rad)` }
    const p = this.mouse && f.way === 'over' && !this.held.size ? f.pick(...this.mouse) : null, s = p ? this.game.snap([p[0], p[1]]) : null, street = s?.edge.src.name
    this.under.hidden = !street; if (street && this.mouse) { this.under.textContent = street; this.under.style.transform = `translate(${this.mouse[0] + 16}px, ${this.mouse[1] + 14}px)` }
  }

  private listen() {
    const el = this.el, f = () => this.game.sky.flight, two = () => { const [a, b] = [...this.held.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, turn: Math.atan2(b.y - a.y, b.x - a.x) } }
    const search = (e: Event) => this.find.parentElement!.contains(e.target as Node), onTurn = (e: Event) => (e.target as Element).closest('.turn') !== null
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('pointerdown', (e) => { if (search(e) || onTurn(e)) return; if (!this.held.size) this.moved = 0; this.held.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button }); this.panning = false; f().letGo(true); if (e.target === el) el.focus({ preventScroll: true }) })
    // The window is asked and not the map, so that a drag may begin on a name and still end as a click when it does not move.
    addEventListener('pointermove', (e) => {
      this.mouse = e.target === el && e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null
      const was = this.held.get(e.pointerId); if (!was) return
      // Let go where the page could not see it.
      if (!e.buttons) { up(e); return }
      const dx = e.clientX - was.x, dy = e.clientY - was.y, before = this.held.size === 2 ? two() : null; this.moved += Math.hypot(dx, dy)
      this.held.set(e.pointerId, { ...was, x: e.clientX, y: e.clientY })
      if (before) { const now = two(); f().zoom(before.d / now.d, now.x, now.y); f().swing(now.turn - before.turn, (now.y - before.y) * 0.002); return }
      if (this.moved < 6) return
      // Not before it moves: a press on a name must still reach it.
      el.classList.add('drag'); this.when = e.timeStamp
      if (was.button === 2 || e.shiftKey) { if (this.panning) { this.panning = false; f().letGo(true) } f().swing(-dx * 0.005, dy * 0.004, true); return }
      if (!this.panning) { this.panning = true; f().grab(was.x, was.y) }
      f().pull(e.clientX, e.clientY)
    })
    const up = (e: PointerEvent) => {
      const was = this.held.get(e.pointerId); if (!was) return
      this.held.delete(e.pointerId); if (!this.held.size) el.classList.remove('drag')
      if (this.panning) { this.panning = false; f().letGo(this.held.size > 0 || e.timeStamp - this.when > 60) }
      if (e.type === 'pointerup' && was.button === 0 && this.moved < 6 && !this.held.size && e.target === el) { const p = f().pick(e.clientX, e.clientY); if (p) this.go([p[0], p[1]], 'Free ride') }
    }
    addEventListener('pointerup', up); addEventListener('pointercancel', up)
    el.addEventListener('wheel', (e) => {
      if (search(e)) return; e.preventDefault()
      const by = (d: number) => Math.max(-60, Math.min(60, d * (e.deltaMode ? 20 : 1)))
      // Sideways, by two fingers or with Shift held, turns. It goes the way a right-drag does: ctrlKey is a pinch.
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) f().swing(by(e.deltaX) * 0.005, 0)
      else f().zoom(Math.exp(by(e.deltaY) * (e.ctrlKey ? 0.012 : 0.0035)), e.clientX, e.clientY)
    }, { passive: false })
    el.addEventListener('keydown', (e) => {
      if (search(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^(Arrow|Page|Key[WASDQERF]$|Minus|Equal|Numpad(Add|Sub))/.test(e.code)) { e.preventDefault(); this.keys.add(e.code) }
      if (e.code === 'Enter' && e.target === el) { const { at } = f().pose; this.go([at[0], at[1]], 'Free ride') }
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.drop() })
    this.find.addEventListener('focus', () => setTimeout(() => this.game.search.ready())) // before the first letter
    this.find.addEventListener('input', () => this.look())
    this.find.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.found.querySelector('button')?.click(); if (e.key === 'ArrowDown') { e.preventDefault(); this.found.querySelector('button')?.focus() } })
  }
  /** What the city has by that name (search.ts). A ride is a place to fly to as well: one lands where it begins, facing the way it goes. */
  private look() {
    const { game } = this, typed = this.find.value.trim(), { at } = game.sky.flight.pose, hits = typed.length > 1 ? game.search.find(typed, [at[0], at[1]], 7) : []
    const about = (n: (typeof hits)[number]) => [game.names.beside(n.name, typed), n.detail, n.metres ? metres(n.metres, game.units) : ''].filter(Boolean).join(', ')
    this.found.replaceChildren(...hits.map((n) => h('button', { onclick: () => this.go(n.p, n.name, n.look) }, ...spoken(game.names.pieces(n.name)), about(n) ? h('span.also', {}, about(n)) : null)),
      ...(typed.length > 2 && !hits.length ? [h('p', { role: 'status' }, `Nothing by that name here. This map covers ${game.city.settings.covers}.`)] : []))
  }
}
