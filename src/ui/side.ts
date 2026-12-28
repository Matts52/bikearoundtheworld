// The menu at the side: settings, controls, credits and what is real. It folds away, and is the same one on the world map and on the pause screen.
import type { Game } from '../app/game.ts'
import type { Store } from '../app/save.ts'
import { about } from './about.ts'
import { controls } from './controls.ts'
import { credits } from './credits.ts'
import { h, icon } from './dom.ts'
import { settings } from './settings.ts'

/** What a page of the menu can use. `game` is there once a city is open. */
export interface Desk { store: Store; base: string; city: () => string; game: Game | null; /** After a setting changed: larger text, less motion, the light of the map. */ changed: () => void; /** Draws this page of the menu again. */ again: () => void }
/** A page: its element, and what to undo when it goes. */
export interface Page { el: HTMLElement; leave?: () => void }
const PAGES: [string, string, (d: Desk) => Page][] = [['settings', 'Settings', settings], ['controls', 'Controls', controls], ['credits', 'Credits', credits], ['about', 'About', about]]

export class Side {
  readonly el: HTMLElement
  /** The button that is left when the menu is folded. */
  readonly tab: HTMLButtonElement
  desk: Desk
  open = false
  private page = 'settings'
  private body = h('div.scrolls', { role: 'tabpanel', id: 'menu-page', tabindex: -1 })
  private tabs: HTMLButtonElement[]
  private leave: () => void = () => {}
  constructor(desk: Desk) {
    this.desk = desk; desk.again = () => this.show(this.page)
    this.tabs = PAGES.map(([id, name]) => h('button', { role: 'tab', id: `menu-${id}`, 'aria-controls': 'menu-page', onclick: () => this.show(id) }, name))
    this.tab = h('button.fold', { 'data-zone': 'fold', 'aria-expanded': false, 'aria-controls': 'menu', onclick: () => this.toggle() }, icon('M4 7h16M4 12h16M4 17h16', 2) as unknown as Node, h('span', {}, 'Menu'))
    this.el = h('aside.menu', { id: 'menu', 'aria-label': 'Menu', 'data-zone': 'menu', inert: true }, h('div.tabs', { role: 'tablist', 'aria-label': 'Menu' }, ...this.tabs), this.body)
  }
  private kept() { return this.desk.store.data as { menu?: string } }
  /** As it was left the last time. */
  restore() { const was = this.kept().menu; if (was && innerWidth > 1000) { this.page = PAGES.some(([id]) => id === was) ? was : 'settings'; this.toggle(true, false) } }
  toggle(open = !this.open, byHand = true) {
    if (open === this.open) return
    this.open = open; this.el.classList.toggle('open', open); this.el.inert = !open; this.tab.setAttribute('aria-expanded', String(open)); this.tab.lastElementChild!.textContent = open ? 'Close' : 'Menu'; document.documentElement.classList.toggle('side', open)
    if (open) this.show(this.page); else { this.leave(); this.leave = () => {}; if (byHand) this.tab.focus({ preventScroll: true }) }
    if (byHand) { const k = this.kept(); if (open) k.menu = this.page; else delete k.menu; this.desk.store.write(); if (open) this.tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.focus({ preventScroll: true }) }
  }
  show(id: string) {
    const same = id === this.page, top = same ? this.body.scrollTop : 0
    this.leave(); this.page = id; this.tabs.forEach((t, i) => t.setAttribute('aria-selected', String(PAGES[i][0] === id))); this.body.setAttribute('aria-labelledby', `menu-${id}`)
    const { el, leave } = PAGES.find((p) => p[0] === id)![2](this.desk); this.leave = leave ?? (() => {}); this.body.replaceChildren(el); this.body.scrollTop = top
    if (this.open && this.kept().menu && this.kept().menu !== id) { this.kept().menu = id; this.desk.store.write() }
  }
}
