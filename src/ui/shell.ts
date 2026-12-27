// The layer that menus are drawn on: one screen at a time, and moving about in it by gamepad.
import type { Game } from '../app/game.ts'
import type { Vec } from '../geo/coords.ts'
import type { Route } from '../route/router.ts'
import type { Place } from '../world/places.ts'
import { h } from './dom.ts'

/** What a screen can ask for. Each screen lives in a file of its own and knows only this. */
export interface Screens {
  game: Game; shell: Shell; /** The city's own ride. */ suggested: Route
  go(where: Route | Vec, name: string, goal?: Place | null, look?: number): void
  wander(): void
  resume(): void
  /** Ends the ride and shows the title screen. */
  leave(): void
  /** Opens the map, on a route or on places to join. `back` is where closing it leads. */
  map(on?: Route | Vec[], back?: () => void, goal?: Place | null): void
  /** Opens another city. */
  move(city: string): void
  /** The screen that belongs to the state of the game. */
  main(): void
  settings(): void; controls(): void; library(): void
  /** Larger text, reduced motion and sharpness, after a setting changed. */
  refresh(): void
}
export type PadMove = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'next'

export class Shell {
  readonly layer = h('div.layer', { style: 'inset:0' })
  /** The screen shown now, or '' while riding. */
  name = ''
  /** What to undo when this screen goes away. */
  onLeave: () => void = () => {}
  private game: Game
  /** The button each screen was left by, to come back to it. */
  private left = new Map<string, string>()
  constructor(game: Game) {
    this.game = game
    const byPad = (on: boolean) => document.documentElement.classList.toggle('pad', on)
    addEventListener('pointerdown', () => byPad(false), true); addEventListener('keydown', (e) => { if (e.isTrusted) byPad(false) }, true)
    // Arrow keys go between buttons, as the d-pad does. Choices, sliders, boxes and the map have their own use for them.
    addEventListener('keydown', (e) => {
      const on = document.activeElement, way = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' } as Record<string, PadMove>)[e.key]
      if (!way || e.defaultPrevented || !e.isTrusted || game.controls.riding || !this.layer.contains(on) || !(on instanceof HTMLButtonElement || on?.matches('summary, .switch'))) return
      e.preventDefault(); this.move(way)
    })
    game.controls.onMenuPad = (b) => { byPad(true); this.move(b) }
    game.controls.onMenuScroll = (y) => { const box = this.scroller(); if (box) box.scrollTop += y * 14 }
  }
  clear() { this.put(''); this.left.clear() }
  /** Nothing to press until the game has moved on: starting or ending a ride takes a moment. */
  wait() { this.put('wait'); this.left.clear() }
  put(name: string, ...children: Node[]) { const on = document.activeElement; if (on instanceof HTMLButtonElement && this.layer.contains(on)) this.left.set(this.name, on.textContent!); const leave = this.onLeave; this.onLeave = () => {}; leave(); this.name = name; this.layer.replaceChildren(...children) }
  /** A dialog: what it says scrolls, and its last row of buttons always stays in view. `beside` leaves the street visible, to see a change as it is made. */
  panel(name: string, title: string, children: (Node | string | null)[], foot: (Node | null)[] = [], beside = false) {
    const body = h('div.body', {}, h('h2', { id: 'panel-title' }, title), ...children), last = foot.filter((c) => c !== null)
    this.put(name, h(beside ? 'div.shade.light' : 'div.shade'), h(beside ? 'div.panel.card.beside' : 'div.panel.card', { role: name === 'lost' ? 'alertdialog' : 'dialog', 'aria-modal': true, 'aria-labelledby': 'panel-title' }, body, last.length ? h('div.foot.row', {}, ...last) : null))
    this.focus()
  }
  /** Where this screen was left, or else where it starts. */
  focus() {
    const left = this.left.get(this.name), was = left && [...this.layer.querySelectorAll('button')].find((b) => b.textContent === left)
    ;((was || null) ?? this.layer.querySelector<HTMLElement>('[data-first] input:checked, [data-first] button') ?? this.layer.querySelector<HTMLElement>('button.main') ?? this.layer.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true })
  }
  /** Any press lets the browser start the sound. */
  button(label: string, onclick: () => void, kind: '' | 'main' | 'end' = '') { return h(kind ? `button.${kind}` as 'button' : 'button', { onclick: () => { this.game.sound.start(); onclick() } }, label) }

  private scroller() { return [...this.layer.querySelectorAll<HTMLElement>('.body, .side, .title')].find((e) => e.scrollHeight > e.clientHeight) }
  /** Everything the pad can land on. A choice counts as one: left and right move inside it. */
  private stops() { return [...this.layer.querySelectorAll<HTMLElement>('button:not(:disabled), summary, input:not([type=file])')].filter((e) => e.offsetParent && !(e instanceof HTMLInputElement && e.type === 'radio' && !e.checked)) }
  private move(b: PadMove) {
    const on = document.activeElement as HTMLElement | null, step = b === 'left' ? -1 : b === 'right' ? 1 : 0, map = this.layer.querySelector<HTMLElement>('.map > canvas'), key = (k: string) => on!.dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }))
    const arrows: Record<string, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter' }
    if (on instanceof HTMLInputElement) {
      if (step && on.type === 'range') { if (step > 0) on.stepUp(); else on.stepDown(); on.dispatchEvent(new Event('input')); on.dispatchEvent(new Event('change')); return }
      if (step && on.type === 'radio') { const all = [...this.layer.querySelectorAll<HTMLInputElement>(`input[name="${on.name}"]`)], next = all[all.indexOf(on) + step]; if (next) { next.focus(); next.click() } return }
      // A search box: its list opens with A, up and down move in it, and B closes it.
      if (on.getAttribute('role') === 'combobox' && (b === 'ok' || (on.getAttribute('aria-expanded') === 'true' && (b === 'up' || b === 'down' || b === 'back')))) { key(b === 'back' ? 'Escape' : b === 'ok' && on.getAttribute('aria-expanded') !== 'true' ? 'ArrowDown' : arrows[b]); return }
    }
    // On the map the pad moves the map and A asks about its middle. The right shoulder goes between map and panel.
    if (map && on === map && arrows[b]) { key(arrows[b]); return }
    if (map && b === 'next') { (on === map ? this.layer.querySelector<HTMLElement>('.side button.main, .side input') : map)?.focus(); return }
    if (b === 'back') { this.game.onMenu('back'); return }
    if (b === 'ok') { on?.click(); return }
    const all = this.stops(), i = all.indexOf(on!), next = i < 0 ? all[0] : all[(i + (b === 'up' || b === 'left' ? -1 : 1) + all.length) % all.length]
    next?.focus()
  }
}
