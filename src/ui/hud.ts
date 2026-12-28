import { type Game, type Note, upFor } from '../app/game.ts'
import { ACTIONS } from '../app/save.ts'
import { gaps } from '../route/stress.ts'
import { h, icon, metres, minutes, pace, spoken, TURNS } from './dom.ts'
import { badge, levelName } from './facts.ts'
import { slopeLine, Steady } from './grade.ts'
import { drawMap } from './map.ts'

/** Milliseconds a note may wait for another one. Later it is news of a place long passed. */
const WAIT = 10_000
/** Everything on screen while riding. Built once; text changes only when it differs. */
export class HudView {
  readonly el = h('div.hud')
  private game: Game
  private name = h('div.name'); private stress = h('div.stress.card'); private missing = h('div.missing.card', { hidden: true }); private turn = h('div.turn.card'); private signal = h('div.signal.card')
  private speed = h('span'); private unit = h('small'); private grade = h('span'); private slope = icon('M2 14 22 14', 2.6, '0 0 24 16'); private legs = h('i'); private legsRow = h('div.legs', {}, 'Legs', h('div.bar', {}, this.legs))
  private mini = h('canvas'); private behind = h('div.behind'); private notes = h('div.notes', { 'aria-live': 'polite' }); private waiting = h('div.waiting.card'); private keys = h('div.keys.card', { hidden: true })
  private was: Record<string, string> = {}
  private shown = new Map<number, number>()
  private hill = new Steady()
  private tick = 0
  constructor(game: Game) {
    this.game = game
    this.mini.width = this.mini.height = 416
    const blade = h('div.blade', {}, this.name, this.stress, this.missing)
    this.el.append(blade, this.turn, this.signal,
      h('div.dials.card', {}, h('div.big', {}, this.speed, this.unit), h('div.grade', {}, this.slope as unknown as Node, this.grade), this.legsRow),
      h('div.mini.card', {}, this.mini), this.behind, this.notes, this.waiting, this.keys)
    // Two names make these cards taller by a line or three: what lies below them moves down.
    if (game.names.two) {
      this.el.classList.add('two')
      const seen = new ResizeObserver((all) => { for (const { target: t } of all) if (t instanceof HTMLElement && t.offsetHeight) this.el.style.setProperty(t === blade ? '--blade' : '--turn', `${t.offsetTop + t.offsetHeight + 8}px`) }); seen.observe(blade); seen.observe(this.turn)
    }
  }
  /** The line of credits is long in some cities, and two or three lines in a narrow window: what stands at the bottom, menus too, goes above it. Not while the licence notice is open: that one was asked for. */
  above(credit: HTMLElement) { new ResizeObserver(() => { if (credit.offsetHeight && !credit.querySelector('details')?.open) document.documentElement.style.setProperty('--credit', `${credit.offsetHeight}px`) }).observe(credit) }
  /** The first ride shows the keys; they go once the rider is moving. */
  hint(on: boolean) {
    const c = this.game.controls, key = (a: keyof typeof ACTIONS) => (c.keysFor(a)[0] ?? 'none').replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Shift').replace('Escape', 'Esc').replace('Arrow', '')
    this.keys.replaceChildren(...(on ? (['pedal', 'brake', 'left', 'right', 'push', 'look', 'camera', 'info', 'like', 'rewind', 'cars', 'map', 'pause', 'foot'] as const).filter((a) => !c.unused.has(a)).flatMap((a) => [h('kbd', {}, key(a)), h('span', {}, ACTIONS[a].name)]) : [])); this.keys.hidden = !on
  }
  private met = new Map<number, number>()
  /** Where there is much to say, one note at a time. What the rider did wrong comes first, then how to cross the road they are at. One that is up is read to its end before another of its kind. A note that has to wait has its time from when it shows, or is dropped. */
  private single(now: number) {
    const { notes, holding, hud } = this.game, first = (n: Note) => (n.kind === 'teach' ? 0 : n.id === holding ? 1 : n.kind === 'watch' ? 2 : 3)
    for (const n of notes) if (!this.met.has(n.id)) { this.met.set(n.id, now); this.shown.delete(n.id) }
    const one = notes.filter((n) => { const until = this.shown.get(n.id); return n.id === holding || (hud.waiting && n.kind === 'teach') || (until === undefined ? now - this.met.get(n.id)! < WAIT : until > now) }).sort((a, b) => first(a) - first(b) || (a.kind === 'teach' ? 0 : Number(this.shown.has(b.id)) - Number(this.shown.has(a.id))) || b.id - a.id)[0]
    if (one && !this.shown.has(one.id)) this.shown.set(one.id, now + upFor(one.text))
    return one ? [one] : []
  }
  private once(slot: string, value: string, set: () => void) { if (this.was[slot] !== value) { this.was[slot] = value; set() } }
  update(now: number) {
    const { hud: d, settings: s, units: u } = this.game
    this.once('speed', `${pace(Math.abs(d.speed), u)}${u}`, () => { this.speed.textContent = String(pace(Math.abs(d.speed), u)); this.unit.textContent = u })
    const g = this.hill.read(d.grade, d.gradeKnown, now / 1000)
    // An estimate has a small word over its number, and a line drawn by hand.
    this.once('grade', `${g.word}${g.text}`, () => { if (g.word) this.grade.replaceChildren(h('small', {}, g.word), g.line === 'dots' ? h('small', {}, g.text) : g.text); else this.grade.textContent = g.text; this.slope.firstElementChild!.setAttribute('d', slopeLine(g)) })
    this.legs.style.width = `${d.legs * 100}%`; this.legsRow.classList.toggle('low', d.legs < 0.25)
    const { names } = this.game, how = names.two ? s.names : ''
    this.once('street', d.street + how, () => { const under = names.under(d.street); this.name.replaceChildren(...spoken(names.pieces(d.street)), ...(under ? [h('small', {}, under)] : [])); this.name.hidden = !d.street })
    this.once('stress', d.stress ? d.stress.level + d.stress.reason + how : '', () => { this.stress.hidden = !d.stress; if (d.stress) this.stress.replaceChildren(badge(d.stress), h('div', {}, h('b', {}, levelName(d.stress)), h('span.small', {}, ...spoken(names.pieces(d.stress.reason))))) })
    const missing = this.game.missing()
    this.once('missing', missing, () => { this.missing.hidden = !missing; this.missing.textContent = `Switched off: ${missing}. The stress level is still the real street's.` })
    const press = d.foot && this.game.controls.pressFor('foot'), off = d.foot === 'off' ? (d.pushFor === null ? ' to get off' : ` to get off and push ${metres(d.pushFor, u)}`) : ' to get back on', offer = press ? press + off : '', ask = () => h('div.press', {}, 'Press ', h('kbd', {}, press!), off)
    const next = d.offRoute ? { text: d.noLine === 'street' ? 'Off your line. Ride to a street, and a new one starts there' : d.noLine === 'none' ? 'Off your line. No way back to it from here. Ride on to another street' : 'Off your line. A new one is coming', turn: 'on', metres: -1, street: '' } : d.next
    this.once('turn', next ? `${how}${next.text}${next.metres < 0 ? '' : metres(next.metres, u)}${offer}` : offer, () => {
      this.turn.hidden = !next && !offer
      // What to do first, large. What to look out for there, small below it: a city with traffic rules of its own has much to say.
      const cut = next && this.game.city.settings.law ? next.text.search(/[.:] /) : -1, first = next && cut > 0 ? next.text.slice(0, cut) : next?.text ?? '', rest = next && cut > 0 ? next.text[cut + 2].toUpperCase() + next.text.slice(cut + 3) : ''
      if (next) this.turn.replaceChildren(icon(TURNS[next.turn] ?? TURNS.on) as unknown as Node, h('div', {}, next.metres < 0 ? null : h('div.far', {}, metres(next.metres, u)), h('div', {}, ...spoken(names.pieces(first))), rest ? h('div.small.rest', {}, ...spoken(names.pieces(rest))) : null, names.under(next.street) ? h('div.second', {}, names.under(next.street)) : null, d.left && !d.offRoute ? h('div.small', {}, `${metres(d.left.metres, u)}, about ${minutes(d.left.seconds)} to go`) : null, press ? ask() : null))
      else if (offer) this.turn.replaceChildren(ask())
    })
    const sign = d.cars ?? (d.signal ? d.signal.light : d.stopSign !== null ? 'stop' : d.giveWay ?? ''), foot = d.onFoot !== null
    this.once('signal', `${sign}${foot}`, () => { this.signal.hidden = !sign && !foot; this.signal.className = `signal card ${sign === 'stop' ? 'red' : sign === 'yield' || sign === 'unsure' ? 'yellow' : d.cars ? `cars ${d.cars}` : sign || 'foot'}`; this.signal.replaceChildren(sign ? h('i') : '', [sign ? { red: 'Red light', yellow: 'Yellow light', green: 'Green light', stop: 'Stop sign', yield: 'Yield sign', unsure: 'Not known who must stop', go: 'Wait: cars have green', soon: 'Wait: cars go soon', held: 'Cars held: look, then cross' }[sign] : null, foot ? 'People ahead' : null].filter(Boolean).join('. ')) })
    const back = d.behind === null ? '' : `Car behind, ${metres(Math.round(d.behind / 3) * 3, u)}`
    this.once('behind', back, () => { this.behind.hidden = !back; this.behind.textContent = back })
    this.once('waiting', String(d.waiting), () => { this.waiting.hidden = !d.waiting; this.waiting.textContent = 'Ready when you are. Pedal to go on.' })
    if (!gaps(this.game.city.graph)) for (const n of this.game.notes) if (!this.shown.has(n.id)) this.shown.set(n.id, now + upFor(n.text))
    const live = gaps(this.game.city.graph) ? this.single(now) : this.game.notes.filter((n) => (this.shown.get(n.id) ?? 0) > now || (d.waiting && n.kind === 'teach') || n.id === this.game.holding)
    this.once('notes', live.map((n) => n.id).join() + how, () => this.notes.replaceChildren(...live.map((n) => h(`div.note.card.${n.kind}` as 'div', {}, ...spoken(names.pieces(n.text, true))))))
    if (!this.keys.hidden && this.game.ride && this.game.ride.metres > 90) this.hint(false)
    if (this.tick++ % 4 === 0) {
      const b = this.game.bike
      drawMap(this.mini.getContext('2d')!, this.game, 208, 208, { x: b.p[0] + Math.cos(b.heading) * 45, y: b.p[1] + Math.sin(b.heading) * 45, k: 0.62, turn: s.calm ? 0 : b.heading - Math.PI / 2 }, { routes: this.game.route ? [{ route: this.game.route, on: true }] : [] })
    }
  }
}
