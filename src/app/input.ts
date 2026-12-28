// Keys and gamepad become one set of intentions.
import type { Input } from '../sim/bike.ts'
import { ACTIONS, type Action, type Settings } from './save.ts'

const PAD: Partial<Record<Action, number>> = { push: 0, rewind: 1, camera: 2, info: 3, look: 4, map: 8, pause: 9, like: 12, dislike: 13, cars: 14, bikes: 15, people: 5, foot: 11 }
export const keyName = (c: string) => c.replace(/^Key|^Digit/, '').replace('Escape', 'Esc').replace(/^(Shift|Control)(Left|Right)$/, '$1').replace(/^Arrow/, 'Arrow ')
export class Controls {
  private held = new Set<string>()
  private padWas: boolean[] = []
  private stickWas: boolean[] = []
  private settings: () => Settings
  private steer = 0
  /** Actions this city has no use for: their keys do nothing. */
  readonly unused = new Set<Action>()
  /** The rider's last word came from the gamepad: what to press is told in its buttons. */
  byPad = false
  onAction: (a: Action) => void = () => {}
  onMenuPad: (b: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'next') => void = () => {}
  /** The right stick in menus, -1 up to 1 down, every frame it is held. */
  onMenuScroll: (amount: number) => void = () => {}
  /** True while the ride is live. In menus, keys belong to the page. */
  riding = false
  constructor(target: Window, settings: () => Settings) {
    this.settings = settings
    target.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const a = this.actionFor(e.code)
      if (!this.riding) {
        // Escape always goes back. The other keys do too, unless someone is typing or the page needs the key itself.
        const typing = e.target instanceof HTMLInputElement && e.target.type === 'text', back = e.code === 'Escape'
        if (!e.repeat && (back || (!typing && !/^(Tab|Enter|Space|Arrow)/.test(e.code) && (a === 'pause' || a === 'map' || a === 'info')))) { e.preventDefault(); this.onAction(back ? 'pause' : a!) }
        return
      }
      this.byPad = false
      if (a) e.preventDefault()
      if (!e.repeat && a) this.onAction(a)
      this.held.add(e.code)
    })
    target.addEventListener('keyup', (e) => this.held.delete(e.code))
    target.addEventListener('blur', () => this.held.clear())
  }
  keysFor(a: Action) { return this.settings().keys[a] ?? ACTIONS[a].keys }
  private actionFor(code: string) { return (Object.keys(ACTIONS) as Action[]).find((a) => !this.unused.has(a) && this.keysFor(a).includes(code)) }
  /** What to press for this, for the player who is told: a key that is not taken by another action, or the button. Null if there is none. */
  pressFor(a: Action): string | null { if (this.byPad && PAD[a] !== undefined) return ACTIONS[a].pad.replace(/^Press /, ''); const k = this.keysFor(a).find((c) => this.actionFor(c) === a); return k ? keyName(k) : null }
  private down(a: Action) { return this.keysFor(a).some((k) => this.held.has(k)) }
  release() { this.held.clear(); this.steer = 0 }
  private pad(): Gamepad | null { return navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard') ?? null }
  /** Call once a frame: gamepad buttons only exist by asking. */
  poll() {
    const p = this.pad()
    if (!p) { this.padWas = this.stickWas = []; return }
    if (p.buttons.some((b) => b.pressed) || Math.abs(p.axes[0] ?? 0) > 0.5) this.byPad = true
    const now = p.buttons.map((b) => b.pressed), hit = (i: number) => now[i] && !this.padWas[i]
    // The left stick works like the d-pad in menus. It is followed while riding too, so that pausing in a bend moves nothing.
    const [x = 0, y = 0, , scroll = 0] = p.axes, stick = [y < -0.6, y > 0.6, x < -0.6, x > 0.6], push = (i: number) => stick[i] && !this.stickWas[i]
    if (this.riding) { for (const [a, i] of Object.entries(PAD)) if (hit(i)) this.onAction(a as Action) }
    else {
      if (hit(12) || push(0)) this.onMenuPad('up'); if (hit(13) || push(1)) this.onMenuPad('down'); if (hit(14) || push(2)) this.onMenuPad('left'); if (hit(15) || push(3)) this.onMenuPad('right')
      if (Math.abs(scroll) > 0.2) this.onMenuScroll(scroll)
      if (hit(0)) this.onMenuPad('ok'); if (hit(1)) this.onMenuPad('back'); if (hit(5)) this.onMenuPad('next'); if (hit(9)) this.onAction('pause'); if (hit(8)) this.onAction('map')
    }
    this.padWas = now; this.stickWas = stick
  }
  look() { return this.riding && (this.down('look') || !!this.pad()?.buttons[4]?.pressed) }
  read(dt: number): Input {
    const p = this.pad(), axis = p ? p.axes[0] : 0, stick = Math.abs(axis) > 0.12 ? -Math.sign(axis) * ((Math.abs(axis) - 0.12) / 0.88) ** 1.5 : 0
    const want = (this.down('left') ? 1 : 0) - (this.down('right') ? 1 : 0)
    // Keys are all or nothing, so ease them in: a tap nudges, a hold turns.
    this.steer += (want - this.steer) * Math.min(1, dt * (want ? 4.5 : 11))
    if (!want && Math.abs(this.steer) < 0.03) this.steer = 0
    return {
      steer: stick || this.steer, pedal: Math.max(this.down('pedal') ? 1 : 0, p?.buttons[7]?.value ?? 0, this.down('push') || p?.buttons[0]?.pressed ? 1 : 0),
      brake: Math.max(this.down('brake') ? 1 : 0, p?.buttons[6]?.value ?? 0), push: this.down('push') || !!p?.buttons[0]?.pressed,
    }
  }
}
