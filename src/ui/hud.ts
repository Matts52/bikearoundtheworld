// What is on the screen while riding: nearly nothing. The street and a small map at the left, the speed at the right, and a line for what was found.
import type { Game } from '../app/game.ts'
import { ACTIONS, type Action } from '../app/save.ts'
import { h, icon, metres, pace, spoken } from './dom.ts'
import { drawRider, drawStreets } from './mini.ts'

const MINI = 116, K = 0.3
const LIGHTS = { red: 'Red', yellow: 'Yellow', green: 'Green' }
/** Milliseconds a line stays: the longer, the longer. */
const upFor = (text: string) => 3000 + text.length * 55
/** What a first rider needs, one after the other, each until it is done or its time is up. */
type Hint = { words: (key: (a: Action) => string) => (string | Node)[]; done: (g: Game) => boolean }

export class HudView {
  readonly el = h('div.hud')
  private game: Game
  private mini = h('canvas', { width: MINI * 2, height: MINI * 2, 'aria-hidden': true }); private north = h('i', {}, 'N')
  private street = h('b'); private at = h('span'); private speed = h('b'); private unit = h('span')
  private area = h('div.area', { 'aria-live': 'polite' }); private line = h('div.line', { 'aria-live': 'polite' }); private behind = h('div.behind', { hidden: true }, icon('M6 15l6-6 6 6', 2.4) as unknown as Node, h('span')); private light = h('div.light', { hidden: true }, h('i'), h('span')); private hint = h('div.teach', { hidden: true, 'aria-live': 'polite' })
  private was: Record<string, string> = {}
  private tick = 0
  private upTo = { note: 0, seen: 0 }
  private zone = { now: '', next: '', since: 0, off: 0 }
  private hints: Hint[] = []; private hinting = 0

  constructor(game: Game, onPause: () => void) {
    this.game = game
    this.el.append(this.area, this.hint, this.line,
      h('div.where', {}, h('div.mini', {}, this.mini, this.north), h('div.words', {}, this.street, this.at)), this.light, this.behind,
      h('div.speed', {}, this.speed, this.unit), h('button.pause', { onclick: onPause, 'aria-label': 'Pause' }, icon('M8 5v14M16 5v14', 3) as unknown as Node))
  }
  /** For someone who has not ridden before. */
  teach() {
    const start = [...this.game.bike.p], kbd = (t: string) => h('kbd', {}, t), touch = matchMedia('(pointer: coarse)').matches
    this.hints = touch
      ? [{ words: () => ['Hold to ride, slide to steer, pull down to brake'], done: (g) => Math.hypot(g.bike.p[0] - start[0], g.bike.p[1] - start[1]) > 25 }, { words: () => ['A second finger turns the view'], done: () => false }]
      : [{ words: (k) => [kbd(k('pedal')), ' ride  ', kbd(k('left')), kbd(k('right')), ' steer  ', kbd(k('brake')), ' brake'], done: (g) => Math.hypot(g.bike.p[0] - start[0], g.bike.p[1] - start[1]) > 25 },
        { words: () => ['Drag to look around'], done: (g) => Math.abs(g.controls.orbit.yaw) > 0.3 }, { words: (k) => [kbd(k('view')), ' see yourself ride'], done: () => false }, { words: (k) => [kbd(k('map')), ' fly over the city  ', kbd(k('hide')), ' hide all this'], done: () => false }]
    this.hinting = 0
  }
  private once(slot: string, value: string, set: () => void) { if (this.was[slot] !== value) { this.was[slot] = value; set() } }
  private guide(now: number) {
    const first = this.hints[0], key = (a: Action) => this.game.controls.pressFor(a) ?? ACTIONS[a].keys[0]
    if (!first) { this.hint.classList.remove('up'); return }
    if (!this.hinting) { this.hinting = now; this.hint.hidden = false; this.hint.replaceChildren(...first.words(key)); this.hint.classList.add('up') }
    const up = now - this.hinting, last = this.hints.length < 4 ? 6000 : 60_000 // the first one waits for the rider
    if (up > last || (up > 1500 && first.done(this.game))) { this.hint.classList.remove('up'); this.hints.shift(); this.hinting = 0; const rest = this.hints; this.hints = []; setTimeout(() => { this.hints = rest }, 700) }
  }
  /** The neighbourhood, once the rider has been in it for a moment, so that riding along a border says nothing. */
  private enter(area: string, now: number) {
    const z = this.zone
    if (area !== z.next) { z.next = area; z.since = now }
    if (z.next && z.next !== z.now && now - z.since > 1200) { z.now = z.next; z.off = now + 4200; this.area.textContent = this.game.names.line(z.now); this.area.classList.add('up') }
    if (z.off && now > z.off) { z.off = 0; this.area.classList.remove('up') }
  }
  update(now: number) {
    const { game } = this, { hud: d, units: u, settings: s, names } = game, shown = names.two ? s.names : ''
    this.el.classList.toggle('bare', !s.labels)
    if (!s.labels) return
    this.once('speed', `${pace(Math.abs(d.speed), u)}${u}`, () => { this.speed.textContent = String(pace(Math.abs(d.speed), u)); this.unit.textContent = u })
    this.once('street', d.street + shown, () => { this.street.replaceChildren(...spoken(names.pieces(d.street))); this.street.classList.toggle('long', d.street.length > 26) })
    const area = d.area === d.street ? '' : d.area // a trail can have the name of its neighbourhood
    this.once('at', `${d.at}|${area}${shown}`, () => this.at.replaceChildren(...(d.at ? ['at ', ...spoken(names.pieces(d.at))] : []), d.at && area ? ', ' : '', ...spoken(names.pieces(area))))
    this.enter(d.area, now); this.guide(now)
    const lamp = d.signal && d.signal.metres < 60 ? d.signal.light : null
    this.once('light', lamp ?? '', () => { this.light.hidden = !lamp; if (lamp) { this.light.className = `light ${lamp}`; this.light.lastElementChild!.textContent = LIGHTS[lamp] } })
    // For whoever cannot hear the car: how far behind it is.
    const near = (d as { behind?: number | null }).behind, back = near === null || near === undefined ? '' : `Car behind, ${metres(Math.round(near / 3) * 3, u)}`
    this.once('behind', back, () => { this.behind.hidden = !back; this.behind.lastElementChild!.textContent = back })
    const note = game.notes.at(-1)
    if (note && note.id !== this.upTo.seen) { this.upTo = { seen: note.id, note: now + upFor(note.text) }; this.line.className = `line up ${note.kind}`; this.line.replaceChildren(...spoken(names.pieces(note.text, true))) }
    if (this.upTo.note && now > this.upTo.note) { this.upTo.note = 0; this.line.classList.remove('up') }
    if (this.tick++ % 3 === 0) this.map()
  }
  private map() {
    const { bike: b, settings: s } = this.game, ctx = this.mini.getContext('2d')!, turn = s.calm ? 0 : b.heading - Math.PI / 2, up = MINI * 0.14
    // The rider stands a little below the middle: more of what is ahead.
    const ahead = s.calm ? 0 : up / K; drawStreets(ctx, this.game, MINI, MINI, { x: b.p[0] + Math.cos(b.heading) * ahead, y: b.p[1] + Math.sin(b.heading) * ahead, k: K, turn })
    ctx.setTransform(2, 0, 0, 2, 0, 0); drawRider(ctx, MINI / 2, MINI / 2 + (s.calm ? 0 : up), s.calm ? Math.PI / 2 - b.heading : 0, 0.85)
    const r = MINI / 2 - 9; this.north.style.transform = `translate(${(Math.sin(turn) * r).toFixed(1)}px, ${(-Math.cos(turn) * r).toFixed(1)}px)`
  }
}
