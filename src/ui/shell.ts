// Moving about in menus by keys and gamepad, the same on the world map, beside the street and on the pause screen.
import type { Controls } from '../app/input.ts'
import type { Action } from '../app/save.ts'

export type PadMove = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'next'
const ARROWS: Record<string, PadMove> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

export class Shell {
  private controls: Controls | null = null
  private root: HTMLElement
  /** B, Escape or P in a menu. */
  onBack: () => void = () => {}
  onMap: () => void = () => {}
  constructor(root: HTMLElement) {
    this.root = root
    const byPad = (on: boolean) => document.documentElement.classList.toggle('pad', on)
    addEventListener('pointerdown', () => byPad(false), true); addEventListener('keydown', (e) => { if (e.isTrusted) byPad(false) }, true)
    // Arrow keys go between buttons, as the d-pad does. Choices and sliders have their own use for them.
    addEventListener('keydown', (e) => {
      const way = ARROWS[e.key], on = document.activeElement
      if (!way || e.defaultPrevented || this.controls?.riding || (on instanceof HTMLInputElement && on.type !== 'checkbox')) return
      if (on === document.body || this.root.contains(on)) { e.preventDefault(); this.move(way) }
    })
  }
  /** Listens to these keys and this gamepad from now on: the menu's own on the map, the game's after that. */
  use(c: Controls, own: boolean) {
    if (this.controls) { this.controls.onMenuPad = () => {}; this.controls.onMenuScroll = () => {}; this.controls.onAction = () => {} }
    this.controls = c
    c.onMenuPad = (b) => { document.documentElement.classList.add('pad'); this.move(b) }
    c.onMenuScroll = (y) => { const box = [...this.root.querySelectorAll<HTMLElement>('.scrolls')].find((e) => e.offsetParent && e.scrollHeight > e.clientHeight); if (box) box.scrollTop += y * 14 }
    if (own) c.onAction = (a: Action) => { if (a === 'pause') this.onBack(); else if (a === 'map') this.onMap() }
  }
  /** Everything that can have the focus now. A choice counts as one: left and right move inside it. */
  private stops() { return [...this.root.querySelectorAll<HTMLElement>('button:not(:disabled), summary, a[href], input')].filter((e) => e.offsetParent && !e.closest('[inert]') && getComputedStyle(e).visibility !== 'hidden' && !(e instanceof HTMLInputElement && e.type === 'radio' && !e.checked)) }
  private move(b: PadMove) {
    const on = document.activeElement as HTMLElement | null, step = b === 'left' ? -1 : b === 'right' ? 1 : 0
    if (on instanceof HTMLInputElement && step) {
      if (on.type === 'range') { if (step > 0) on.stepUp(); else on.stepDown(); on.dispatchEvent(new Event('input')); on.dispatchEvent(new Event('change')); return }
      if (on.type === 'radio') { const all = [...this.root.querySelectorAll<HTMLInputElement>(`input[name="${on.name}"]`)], next = all[all.indexOf(on) + step]; if (next) { next.focus(); next.click() } return }
    }
    if (b === 'back') { this.onBack(); return }
    const all = this.stops()
    if (!on || !all.includes(on)) { (this.root.querySelector<HTMLElement>('[data-first]') ?? all[0])?.focus(); return }
    if (b === 'ok') { on.click(); return }
    if (b === 'next') { const zones = [...this.root.querySelectorAll<HTMLElement>('[data-zone]')].filter((z) => all.some((e) => z.contains(e))), i = zones.findIndex((z) => z.contains(on)), z = zones[(i + 1) % zones.length]; if (z) (z.querySelector<HTMLElement>('[aria-current=true], [aria-selected=true]') ?? all.find((e) => z.contains(e)))?.focus(); return }
    // The nearest one that way: what is straight ahead counts more than what is near but aside.
    const mid = (e: HTMLElement) => { const r = (e.closest('.set') && !e.matches('button') ? e.closest('.set')! : e).getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2] as const }
    const [x, y] = mid(on), side = b === 'left' || b === 'right', sign = b === 'left' || b === 'up' ? -1 : 1, zone = on.closest('[data-zone]')
    let best: HTMLElement | null = null, least = Infinity
    for (const e of all) { if (e === on) continue; const [u, v] = mid(e), ahead = (side ? u - x : v - y) * sign, aside = Math.abs(side ? v - y : u - x); if (ahead < 3) continue; const far = ahead + aside * 2.2 + (e.closest('[data-zone]') === zone ? 0 : 400); if (far < least) { least = far; best = e } }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }) }
  }
}
