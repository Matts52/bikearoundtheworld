import { type Game, upFor } from '../app/game.ts'
import { ACTIONS } from '../app/save.ts'
import { h, pace, spoken } from './dom.ts'
import { drawMap } from './map.ts'

/** Everything on screen while riding. Built once; text changes only when it differs. */
export class HudView {
  readonly el = h('div.hud')
  private game: Game
  private name = h('div.name'); private where = h('div.small')
  private speed = h('span'); private unit = h('small')
  private mini = h('canvas'); private notes = h('div.notes', { 'aria-live': 'polite' }); private keys = h('div.keys.card', { hidden: true })
  private was: Record<string, string> = {}
  private shown = new Map<number, number>()
  private tick = 0
  constructor(game: Game) {
    this.game = game; this.mini.width = this.mini.height = 416
    this.el.append(h('div.blade', {}, this.name, this.where), h('div.dials.card', {}, h('div.big', {}, this.speed, this.unit)), h('div.mini.card', {}, this.mini), this.notes, this.keys)
  }
  /** The line of credits is long in some cities, and two or three lines in a narrow window: what stands at the bottom, menus too, goes above it. Not while the licence notice is open: that one was asked for. */
  above(credit: HTMLElement) { new ResizeObserver(() => { if (credit.offsetHeight && !credit.querySelector('details')?.open) document.documentElement.style.setProperty('--credit', `${credit.offsetHeight}px`) }).observe(credit) }
  /** The first ride shows the keys; they go once the rider is moving. */
  hint(on: boolean) {
    const c = this.game.controls, all = ['pedal', 'brake', 'left', 'right', 'stand', 'hop', 'wheelie', 'skid', 'view', 'map', 'street', 'pause'] as const
    this.keys.replaceChildren(...(on ? all.flatMap((a) => [h('kbd', {}, c.pressFor(a) ?? 'none'), h('span', {}, ACTIONS[a].name)]) : [])); this.keys.hidden = !on
  }
  private once(slot: string, value: string, set: () => void) { if (this.was[slot] !== value) { this.was[slot] = value; set() } }
  update(now: number) {
    const { hud: d, settings: s, units: u, names, bike: b } = this.game, v = String(pace(Math.abs(d.speed), u))
    this.once('speed', `${v}${u}`, () => { this.speed.textContent = v; this.unit.textContent = u })
    this.once('street', `${d.street}|${d.at}|${d.area}|${s.names}`, () => {
      const at = d.at ? `at ${names.line(d.at)}` : ''
      this.name.replaceChildren(...spoken(names.pieces(d.street))); this.name.hidden = !d.street; this.where.textContent = [at, d.area].filter(Boolean).join(', ')
    })
    for (const n of this.game.notes) if (!this.shown.has(n.id)) this.shown.set(n.id, now + upFor(n.text))
    const live = this.game.notes.filter((n) => this.shown.get(n.id)! > now)
    this.once('notes', live.map((n) => n.id).join(), () => this.notes.replaceChildren(...live.map((n) => h(`div.note.card.${n.kind}` as 'div', {}, ...spoken(names.pieces(n.text, true))))))
    if (!this.keys.hidden && (this.game.ride?.metres ?? 0) > 60) this.hint(false)
    this.once('labels', String(s.labels), () => this.el.classList.toggle('bare', !s.labels))
    if (s.labels && this.tick++ % 4 === 0) drawMap(this.mini.getContext('2d')!, this.game, 208, 208, { x: b.p[0] + Math.cos(b.heading) * 45, y: b.p[1] + Math.sin(b.heading) * 45, k: 0.62, turn: s.calm ? 0 : b.heading - Math.PI / 2 })
  }
}
