// Keys, gamepad, mouse and touch become one set of intentions.
import { clamp } from '../geo/polyline.ts'
import type { Input } from '../sim/bike.ts'
import { ACTIONS, type Action, type Settings } from './save.ts'

const PAD: Partial<Record<Action, number>> = { hop: 0, skid: 1, wheelie: 2, view: 3, look: 4, hands: 5, map: 8, pause: 9, stand: 10, photo: 12, bell: 13, hide: 14, street: 15 }
/** These work for as long as they are held. The others happen once. */
const HELD = new Set<Action>(['pedal', 'brake', 'left', 'right', 'stand', 'hop', 'wheelie', 'skid', 'hands', 'look'])
export const keyName = (c: string) => c.replace(/^Key|^Digit/, '').replace('Escape', 'Esc').replace(/^(Shift|Control)(Left|Right)$/, '$1').replace(/^Arrow/, 'Arrow ')

/** How far the player has turned the view: radians left and up, and how much nearer than usual. */
export interface Orbit { yaw: number; pitch: number; near: number }
/** Radians for each pixel dragged; seconds a view turned by the right stick stays; how far up and down, and how near and far, it goes. */
const DRAG = 0.003, STAY = 2.5, UP = 1.2, DOWN = -0.9, NEAR = 4, FAR = 0.25
/** The camera behind the rider tilts up no further than this (render/camera.ts). Beyond it a hand coming back would move nothing. */
const UP_BEHIND = 0.61
/** How fast the view follows the hand, shares a second: a mouse moves in whole pixels, and this takes the steps out. */
const FOLLOW = 28
/** Pixels a thumb slides for full steer or full brake, and how long and still a tap is. */
const SLIDE = 70, TAP = 220, STILL = 12

export class Controls {
  private held = new Set<string>()
  private padWas: boolean[] = []
  private stickWas: boolean[] = []
  private settings: () => Settings
  private steer = 0
  /** Fingers and mouse buttons on the picture. The first finger rides; the mouse, and a second finger, look round. */
  private down = new Map<number, { how: 'ride' | 'view' | 'pedal'; x0: number; y0: number; x: number; y: number; since: number }>()
  private free = 0
  /** What the hand has asked for and the view has not done yet: radians left and up, and nearer as a logarithm. */
  private due = { yaw: 0, pitch: 0, near: 0 }
  /** A drag was let go: the view goes back to straight ahead, also when the bike stands still. */
  private homeward = false
  readonly orbit: Orbit = { yaw: 0, pitch: 0, near: 1 }
  /** The rider's last word came from the gamepad: what to press is told in its buttons. */
  byPad = false
  onAction: (a: Action) => void = () => {}
  onMenuPad: (b: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'next') => void = () => {}
  /** The right stick in menus, -1 up to 1 down, every frame it is held. */
  onMenuScroll: (amount: number) => void = () => {}
  /** Enter, or A, while taking a picture. */
  onPicture: () => void = () => {}
  /** True while the ride is live. In menus, keys belong to the page. */
  riding = false
  /** True while the camera goes free of the rider. */
  photo = false

  constructor(target: Window, settings: () => Settings) {
    this.settings = settings
    target.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const a = this.actionFor(e.code)
      if (!this.riding) {
        // Escape always goes back. M and P do too, unless someone is typing or the page needs the key itself.
        const typing = e.target instanceof HTMLInputElement && e.target.type === 'text', back = e.code === 'Escape'
        if (this.photo && e.code === 'Enter') { e.preventDefault(); if (!e.repeat) this.onPicture(); return }
        if (!e.repeat && (back || (!typing && !/^(Tab|Enter|Space|Arrow)/.test(e.code) && (a === 'pause' || a === 'map' || (this.photo && a === 'photo'))))) { e.preventDefault(); this.onAction(back ? 'pause' : a!) }
        return
      }
      this.byPad = false
      if (a) e.preventDefault()
      if (!e.repeat && a && !HELD.has(a)) this.onAction(a)
      this.held.add(e.code)
    })
    target.addEventListener('keyup', (e) => this.held.delete(e.code))
    target.addEventListener('blur', () => this.release())
  }
  /** Listens to mouse and touch on the picture. */
  attach(el: HTMLElement) {
    const live = () => this.riding || this.photo
    el.style.touchAction = 'none'; el.style.cursor = 'grab'
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('pointerdown', (e) => {
      if (!live()) return
      const how = this.photo ? 'view' : e.pointerType === 'mouse' ? (e.button === 2 ? 'pedal' : 'view') : [...this.down.values()].some((d) => d.how === 'ride') ? 'view' : 'ride'
      this.down.set(how === 'pedal' ? -1 : e.pointerId, { how, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, since: e.timeStamp })
      // Taking hold stops a view on its way back.
      if (how === 'view') this.homeward = false
      el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; this.byPad = false
    })
    el.addEventListener('pointermove', (e) => {
      const d = this.down.get(e.pointerId)
      if (!d) return
      // The first button came up while the second still pedals: that comes as a move, not as a `pointerup`.
      if (d.how === 'view' && e.pointerType === 'mouse' && !(e.buttons & ~2)) { up(e); return }
      // The view goes where the hand goes: right looks right, up looks up.
      if (d.how === 'view') { this.due.yaw -= (e.clientX - d.x) * DRAG; this.due.pitch -= (e.clientY - d.y) * DRAG }
      d.x = e.clientX; d.y = e.clientY
    })
    // The second mouse button lets go without a pointer of its own when the first is still down.
    el.addEventListener('mousedown', (e) => { if (e.button === 2 && this.riding) this.down.set(-1, { how: 'pedal', x0: 0, y0: 0, x: 0, y: 0, since: 0 }) })
    el.addEventListener('mouseup', (e) => { if (e.button === 2) this.down.delete(-1) })
    const up = (e: PointerEvent) => {
      const d = this.down.get(e.pointerId)
      if (!(e.buttons & 2)) this.down.delete(-1)
      this.down.delete(e.pointerId); if (!this.down.size) el.style.cursor = 'grab'
      if (d?.how === 'view' && !this.looking) this.letGo()
      if (d?.how === 'ride' && e.type === 'pointerup' && this.riding && e.timeStamp - d.since < TAP && Math.hypot(d.x - d.x0, d.y - d.y0) < STILL) this.onAction('bell')
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', (e) => { if (!live()) return; e.preventDefault(); this.due.near -= clamp(e.deltaY, -120, 120) * 0.0022 }, { passive: false })
  }
  private get looking() { return [...this.down.values()].some((d) => d.how === 'view') }
  private drag(x: number, y: number) { const o = this.orbit; o.yaw = Math.atan2(Math.sin(o.yaw + x), Math.cos(o.yaw + x)); o.pitch = clamp(o.pitch + y, DOWN, !this.photo && this.settings().camera === 'behind' ? UP_BEHIND : UP); this.free = 0 }
  /** The view sets off for straight ahead at once. In photo mode it stays, or no picture could be framed. */
  private letGo() { if (this.photo) return; this.due.yaw = this.due.pitch = 0; this.homeward = true; this.free = STAY }
  /** A frame's share of what the hand asked for. */
  private follow(dt: number) {
    const { due, orbit } = this, k = 1 - Math.exp(-dt * FOLLOW), near = 1 - Math.exp(-dt * 14)
    if (Math.hypot(due.yaw, due.pitch) > 1e-4) { this.drag(due.yaw * k, due.pitch * k); due.yaw -= due.yaw * k; due.pitch -= due.pitch * k } else due.yaw = due.pitch = 0
    const was = orbit.near; orbit.near = clamp(was * Math.exp(due.near * near), FAR, NEAR); due.near = orbit.near === FAR || orbit.near === NEAR ? 0 : due.near * (1 - near)
  }
  /** Every frame: the right stick turns the view. A drag that was let go goes back to straight ahead; a view the stick turned does so after a while, behind a rider who rides on. */
  turnView(dt: number, moving: boolean, calm: boolean) {
    const p = this.pad(), [x, y] = [p?.axes[2] ?? 0, p?.axes[3] ?? 0], o = this.orbit
    if (this.riding || this.photo) if (Math.hypot(x, y) > 0.15) { this.homeward = false; this.drag(-x * dt * 2.6, -y * dt * 1.8) }
    if (this.riding || this.photo) this.follow(dt)
    this.free += dt
    if (this.looking) this.free = 0
    if (this.photo || !(moving || this.homeward) || this.free < STAY) return
    // Slowly at first, so that nothing jerks when it sets off.
    const k = 1 - Math.exp(-dt * Math.min(1, (this.free - STAY) / 0.8) * (calm ? 1.2 : 2.2))
    o.yaw -= o.yaw * k; o.pitch -= o.pitch * k
    if (Math.hypot(o.yaw, o.pitch) < 1e-3) this.homeward = false
  }
  /** Behind the rider again, at once. The distance stays as chosen. */
  resetView() { this.orbit.yaw = this.orbit.pitch = 0; this.free = 0; this.stop() }
  private stop() { this.due.yaw = this.due.pitch = this.due.near = 0; this.homeward = false }

  /** The keys of an action. A key that the player gave to another one is no longer among its own. */
  keysFor(a: Action) {
    const { keys } = this.settings(), own = keys[a]
    return own ?? ACTIONS[a].keys.filter((k) => !(Object.keys(keys) as Action[]).some((o) => o !== a && keys[o]?.includes(k)))
  }
  private actionFor(code: string) { return (Object.keys(ACTIONS) as Action[]).find((a) => this.keysFor(a).includes(code)) }
  /** What to press for this, for the player who is told: a key or the button. Null if there is none. */
  pressFor(a: Action): string | null { if (this.byPad && PAD[a] !== undefined) return ACTIONS[a].pad.replace(/^Press /, ''); const [k] = this.keysFor(a); return k ? keyName(k) : null }
  private on(a: Action) { return this.keysFor(a).some((k) => this.held.has(k)) || (PAD[a] !== undefined && !!this.pad()?.buttons[PAD[a]]?.pressed) }
  release() { const home = this.homeward || this.looking; this.held.clear(); this.down.clear(); this.steer = 0; this.stop(); if (home) this.letGo() }
  private pad(): Gamepad | null { return navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard') ?? null }
  /** Call once a frame: gamepad buttons only exist by asking. */
  poll() {
    const p = this.pad()
    if (!p) { this.padWas = this.stickWas = []; return }
    if (p.buttons.some((b) => b.pressed) || Math.abs(p.axes[0] ?? 0) > 0.5) this.byPad = true
    const now = p.buttons.map((b) => b.pressed), hit = (i: number) => now[i] && !this.padWas[i]
    // The left stick works like the d-pad in menus. It is followed while riding too, so that pausing in a bend moves nothing.
    const [x = 0, y = 0, , scroll = 0] = p.axes, stick = [y < -0.6, y > 0.6, x < -0.6, x > 0.6], push = (i: number) => stick[i] && !this.stickWas[i]
    if (this.riding) { for (const [a, i] of Object.entries(PAD) as [Action, number][]) if (hit(i) && !HELD.has(a)) this.onAction(a) }
    else if (this.photo) { if (hit(0)) this.onPicture(); if (hit(1) || hit(12)) this.onAction('photo'); if (hit(9)) this.onAction('pause') }
    else {
      if (hit(12) || push(0)) this.onMenuPad('up'); if (hit(13) || push(1)) this.onMenuPad('down'); if (hit(14) || push(2)) this.onMenuPad('left'); if (hit(15) || push(3)) this.onMenuPad('right')
      if (Math.abs(scroll) > 0.2) this.onMenuScroll(scroll)
      if (hit(0)) this.onMenuPad('ok'); if (hit(1)) this.onMenuPad('back'); if (hit(5)) this.onMenuPad('next'); if (hit(9)) this.onAction('pause'); if (hit(8)) this.onAction('map')
    }
    this.padWas = now; this.stickWas = stick
  }
  /** Glancing back over the shoulder. */
  look() { return this.riding && this.on('look') }
  read(dt: number): Input {
    const p = this.pad(), axis = p?.axes[0] ?? 0, stick = Math.abs(axis) > 0.12 ? -Math.sign(axis) * ((Math.abs(axis) - 0.12) / 0.88) ** 1.5 : 0
    const want = (this.on('left') ? 1 : 0) - (this.on('right') ? 1 : 0)
    // Keys are all or nothing, so ease them in: a tap nudges, a hold turns. Quicker when turning against what is still held over.
    this.steer += (want - this.steer) * Math.min(1, dt * (!want || want * this.steer < 0 ? 11 : 5))
    if (!want && Math.abs(this.steer) < 0.03) this.steer = 0
    const all = [...this.down.values()], thumb = all.find((d) => d.how === 'ride'), slide = thumb ? clamp((thumb.x0 - thumb.x) / SLIDE, -1, 1) : 0, pull = thumb ? clamp((thumb.y - thumb.y0 - 25) / SLIDE, 0, 1) : 0
    const stand = this.on('stand'), on = (a: Action) => this.on(a)
    return {
      steer: stick || this.steer || Math.sign(slide) * Math.abs(slide) ** 1.4,
      pedal: Math.max(on('pedal') || stand || all.some((d) => d.how === 'pedal') || (thumb && !pull) ? 1 : 0, p?.buttons[7]?.value ?? 0),
      brake: Math.max(on('brake') ? 1 : 0, p?.buttons[6]?.value ?? 0, pull),
      stand, hop: on('hop'), wheelie: on('wheelie'), skid: on('skid'), hands: on('hands'),
    }
  }
}
