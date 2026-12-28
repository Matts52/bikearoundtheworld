// The first screen: the earth, with a pin on every city. One click flies there, and the flight lasts for as long as the city takes to load.
import type { CitySettings } from '../../world/cities.ts'
import { h } from '../dom.ts'
import { around, type Cam, held, MIDDLES, seen, stand, xOf, yOf } from './chart.ts'
import type { Ask, Told } from './earth.ts'
import EarthWorker from './earth.worker.ts?worker'

interface Pin { city: CitySettings; at: [number, number]; el: HTMLButtonElement; label: HTMLElement; size: [number, number] }
const FEW = matchMedia('(pointer: coarse)')
export interface MapWants { cities: CitySettings[]; chosen: string; base: string; hour: () => number; calm: () => boolean; pick: (id: string) => void }

export class WorldMap {
  readonly el: HTMLElement
  chosen: string
  private want: MapWants
  private head = h('header', {}, h('h1', {}, 'Wiggle'), h('p', {}, 'Pick a city. Ride anywhere.'))
  private canvas = h('canvas.earth', { 'aria-hidden': true })
  private pins: Pin[]
  private cam: Cam
  private ask: (a: Ask) => void = () => {}
  private hands = new Map<number, [number, number]>()
  private push: [number, number] = [0, 0]
  private moved = false
  private flying = false
  private touched = false
  private gone = false
  private quit = new AbortController()

  constructor(want: MapWants) {
    this.want = want; this.chosen = want.chosen
    this.pins = want.cities.map((city) => {
      const at = MIDDLES[city.id] ?? city.wander.at, label = h('span', {}, city.name), hot = () => { if (!this.moved) this.mark(city.id) }
      const el = h('button.pin', { onclick: () => { if (!this.moved) this.want.pick(city.id) }, onfocus: hot, onpointerenter: hot, 'data-city': city.id, 'aria-label': `Ride in ${city.name}`, title: city.covers[0].toUpperCase() + city.covers.slice(1) }, h('i'), label)
      return { city, at, el, label, size: [0, 0] }
    })
    // The pins stand in the order of the map, west to east, which is also the order of the arrow keys.
    const west = [...this.pins].sort((a, b) => a.at[0] - b.at[0])
    this.el = h('main.world', {}, this.canvas, h('div.pins', { role: 'group', 'aria-label': 'Cities on the map' }, ...west.map((p) => p.el)),
      this.head, h('p.by', {}, 'Earth: NASA'))
    this.cam = this.home(); this.open(); this.listen(); this.mark(this.chosen, true); this.place()
  }
  private get tall() { return innerHeight / innerWidth }
  /** All cities at once; in a narrow window the chosen one and its neighbours, for the pins would be too close to press. The others wait at the edge. */
  private home(): Cam {
    const here = this.pins.find((p) => p.city.id === this.chosen) ?? this.pins[0]
    return this.tall > 1.1 && here ? held({ x: xOf(here.at[0]), y: yOf(here.at[1]) + 0.05, w: 0.2 }, this.tall) : around(this.pins.map((p) => p.at), this.tall)
  }
  private size() { const sharp = Math.min(devicePixelRatio || 1, 2), most = 2880 / Math.max(innerWidth, innerHeight); const k = Math.min(sharp, most); return { is: 'size', w: Math.round(innerWidth * k), h: Math.round(innerHeight * k) } as const }
  private open() {
    const pins = this.pins.map((p) => p.at), base = new URL(this.want.base, location.href).href
    const told = (t: Told) => { if (t.is === 'drawn') { this.el.classList.add('drawn'); document.documentElement.dataset.map = 'yes' } else this.el.classList.add('plain') /* no picture: the pins and their names still work */ }
    const begin = () => { this.ask(this.size()); this.ask({ is: 'still', on: this.want.calm() }); this.ask({ is: 'see', cam: this.cam }); this.light(true) }
    try {
      const canvas = this.canvas.transferControlToOffscreen(), worker = new EarthWorker()
      worker.onmessage = ({ data }: MessageEvent<Told>) => { if (data.is === 'failed' && !this.el.classList.contains('drawn') && /WebGL/.test(data.why)) { worker.terminate(); void this.here(told, begin, pins, base) } else told(data) }
      worker.onerror = () => told({ is: 'failed', why: 'worker' })
      worker.postMessage({ is: 'open', canvas, base, pins }, [canvas]); this.ask = (a) => { worker.postMessage(a); if (a.is === 'stop') setTimeout(() => worker.terminate(), 200) }; begin()
    } catch { void this.here(told, begin, pins, base) }
  }
  /** Drawn on the page itself, in a browser whose workers cannot. */
  private async here(told: (t: Told) => void, begin: () => void, pins: [number, number][], base: string) {
    const { Earth } = await import('./earth.ts'), fresh = h('canvas.earth', { 'aria-hidden': true }); this.canvas.replaceWith(fresh); this.canvas = fresh
    try { const earth = new Earth(fresh, base, pins, told); this.ask = (a) => earth.ask(a); begin(); const loop = () => { if (this.gone) return; earth.draw(); requestAnimationFrame(loop) }; loop() } catch (e) { told({ is: 'failed', why: (e as Error).message }) }
  }
  /** The light of the hour set in the menu, as it falls when that is the time in the chosen city. */
  light(now = false) { const p = this.pins.find((x) => x.city.id === this.chosen); if (p) this.ask({ is: 'sun', lon: p.at[0], hour: this.want.hour(), now }); this.ask({ is: 'still', on: this.want.calm() }) }
  mark(id: string, quiet = false) {
    if (this.flying || (id === this.chosen && !quiet)) return
    this.chosen = id
    for (const p of this.pins) { p.el.classList.toggle('on', p.city.id === id); if (p.city.id === id) p.el.setAttribute('aria-current', 'true'); else p.el.removeAttribute('aria-current') }
    if (!quiet) this.light()
  }
  /** Starts on the way: the pictures of the chosen city, before it is asked for. */
  warm() { const p = this.pins.find((x) => x.city.id === this.chosen); if (p && MIDDLES[p.city.id]) this.ask({ is: 'near', id: p.city.id, at: p.at }) }
  /** Where the keyboard starts: one press rides in the last city. */
  focus() { this.pins.find((p) => p.city.id === this.chosen)?.el.focus({ preventScroll: true }) }
  fly(id: string) {
    const p = this.pins.find((x) => x.city.id === id); if (!p) return
    this.mark(id, true); this.light(); this.flying = true; this.el.classList.add('flying'); this.el.inert = true
    this.ask({ is: 'see', cam: this.cam }); this.ask({ is: 'fly', id, lon: p.at[0], lat: p.at[1], pictures: !!MIDDLES[id] })
  }
  /** Through the last cloud, into the street. */
  async land() { this.ask({ is: 'land' }); await new Promise((ok) => setTimeout(ok, this.want.calm() ? 0 : 420)); this.el.classList.add('landed'); await new Promise((ok) => setTimeout(ok, 700)); this.close() }
  close() { this.gone = true; this.quit.abort(); this.ask({ is: 'stop' }); this.el.remove(); delete document.documentElement.dataset.map }

  // ---------- Moving about
  private set(c: Cam) { this.cam = held(c, this.tall); this.ask({ is: 'see', cam: this.cam }); this.place() }
  /** Zooms by a factor, and what is under the pointer stays there. */
  zoom(by: number, px = innerWidth / 2, py = innerHeight / 2) {
    const u = px / innerWidth - 0.5, v = (py / innerHeight - 0.5) * this.tall, w = held({ ...this.cam, w: this.cam.w * by }, this.tall).w
    this.touched = true; this.set({ x: this.cam.x + u * (this.cam.w - w), y: this.cam.y + v * (this.cam.w - w), w })
  }
  private place() {
    const put: [number, number, number, number][] = [], free = (b: [number, number, number, number]) => b[0] > 4 && b[2] < innerWidth - 4 && put.every((o) => b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3])
    // Below the title and the menu's button, which the pins would lie under.
    const stood = stand(this.pins.map((p) => { const [u, v] = seen(this.cam, this.tall, ...p.at); return { x: u * innerWidth, y: v * innerHeight } }), [24, this.head.offsetTop + this.head.offsetHeight + 24, innerWidth - 24, innerHeight - 36])
    const shown = this.pins.map((p, i) => ({ p, ...stood[i] }))
    for (const { x, y } of shown) put.push([x - 8, y - 8, x + 8, y + 8])
    // Names at the edge have the least choice of side, so they go first.
    for (const { p, x, y, away } of shown.sort((a, b) => Number(b.away) - Number(a.away))) {
      p.el.classList.toggle('away', away); p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      if (!p.size[0]) p.size = [p.label.offsetWidth, p.label.offsetHeight]
      const [w, t] = p.size, sides = { right: [x + 14, y - t / 2, x + 14 + w, y + t / 2], left: [x - 14 - w, y - t / 2, x - 14, y + t / 2], over: [x - w / 2, y - 14 - t, x + w / 2, y - 14], under: [x - w / 2, y + 14, x + w / 2, y + 14 + t] } as const
      const side = (Object.keys(sides) as (keyof typeof sides)[]).find((k) => free([...sides[k]])) ?? (x > innerWidth / 2 ? 'left' : 'right')
      put.push([...sides[side]]); if (p.el.dataset.side !== side) p.el.dataset.side = side
    }
  }
  private listen() {
    const { signal } = this.quit, on = this.el, o = { signal }
    addEventListener('resize', () => { for (const p of this.pins) p.size = [0, 0]; this.ask(this.size()); this.set(this.touched ? this.cam : this.home()) }, o)
    void document.fonts?.ready.then(() => { for (const p of this.pins) p.size = [0, 0]; if (!this.gone) this.place() })
    on.addEventListener('pointerdown', (e) => {
      if (this.flying || (e.target as HTMLElement).closest('.menu')) return
      this.hands.set(e.pointerId, [e.clientX, e.clientY]); this.push = [0, 0]; if (this.hands.size === 1) this.moved = false
    }, o)
    let was = 0
    addEventListener('pointermove', (e) => {
      const h0 = this.hands.get(e.pointerId); if (!h0 || this.flying) return
      const dx = e.clientX - h0[0], dy = e.clientY - h0[1]
      if (!this.moved && Math.hypot(dx, dy) < 5) return
      if (!this.moved) { this.moved = this.touched = true; on.classList.add('held') }
      if (this.hands.size === 2) {
        const other = [...this.hands].find(([id]) => id !== e.pointerId)![1], far = (p: [number, number]) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1
        this.zoom(far(h0) / far([e.clientX, e.clientY]), (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2); this.set({ ...this.cam, x: this.cam.x - (dx / 2 / innerWidth) * this.cam.w, y: this.cam.y - (dy / 2 / innerWidth) * this.cam.w })
      } else { this.set({ ...this.cam, x: this.cam.x - (dx / innerWidth) * this.cam.w, y: this.cam.y - (dy / innerWidth) * this.cam.w }); const dt = Math.max(4, e.timeStamp - was); this.push = [this.push[0] * 0.6 + (dx / dt) * 0.4, this.push[1] * 0.6 + (dy / dt) * 0.4] }
      was = e.timeStamp; this.hands.set(e.pointerId, [e.clientX, e.clientY])
    }, o)
    const up = (e: PointerEvent) => { if (!this.hands.delete(e.pointerId)) return; on.classList.remove('held'); if (e.timeStamp - was > 60 || this.want.calm()) this.push = [0, 0]; else if (!this.hands.size) this.slide(); setTimeout(() => { if (!this.hands.size) this.moved = false }) }
    addEventListener('pointerup', up, o); addEventListener('pointercancel', up, o)
    on.addEventListener('wheel', (e) => { if (this.flying || (e.target as HTMLElement).closest('.menu')) return; e.preventDefault(); this.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 16 : 1))) * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY) }, { passive: false, signal })
    on.addEventListener('dblclick', (e) => { if (!this.flying && e.target === this.canvas) this.zoom(0.55, e.clientX, e.clientY) }, o)
    addEventListener('keydown', (e) => { if (this.flying || e.metaKey || e.ctrlKey || e.target instanceof HTMLInputElement) return; if (e.key === '+' || e.key === '=') this.zoom(0.8); else if (e.key === '-') this.zoom(1.25); else if (e.key === '0') { this.touched = false; this.set(this.home()) } }, o)
    if (FEW.matches) on.classList.add('touch')
  }
  private slide() {
    let last = performance.now()
    const step = (now: number) => {
      if (this.gone || this.flying || this.hands.size || Math.hypot(...this.push) < 0.02) return
      const dt = Math.min(40, now - last); last = now; this.set({ ...this.cam, x: this.cam.x - ((this.push[0] * dt) / innerWidth) * this.cam.w, y: this.cam.y - ((this.push[1] * dt) / innerWidth) * this.cam.w })
      const k = Math.exp(-dt / 260); this.push = [this.push[0] * k, this.push[1] * k]; requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
}
