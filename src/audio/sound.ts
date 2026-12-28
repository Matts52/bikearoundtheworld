// All sound is made here, with no recordings. What matters for riding is also shown on screen.
import type { Bike, Input } from '../sim/bike.ts'
import type { Traffic, Vehicle } from '../sim/traffic.ts'

/** Noise that never stops, shaped by a filter. */
interface Hiss { gain: GainNode; filter: BiquadFilterNode; source: AudioBufferSourceNode }
interface Engine { hum: Hiss; tyres: Hiss; pan: StereoPannerNode; osc: OscillatorNode; own: GainNode }

export class Sound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  /** Short notes. Apart from the street sounds, so they can be heard after the street goes quiet. */
  private notes!: GainNode
  private noise!: AudioBuffer
  private wind!: Hiss
  private tyre!: Hiss
  private hub!: Hiss
  private pads!: Hiss
  private motor!: { osc: OscillatorNode; gain: GainNode }
  private engines: Engine[] = []
  private honk = 15
  volume = 0.6
  muted = false

  /** Browsers allow sound only after a key or click. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return }
    try {
      const c = (this.ctx = new AudioContext())
      this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination)
      this.notes = c.createGain(); this.notes.connect(c.destination)
      const fill = (seconds: number, f: (i: number) => number) => { const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i); return b }
      this.noise = fill(3, () => Math.random() * 2 - 1)
      // The pawls of a hub: forty small clicks a second, no two alike, played faster as the wheel turns faster.
      const gap = c.sampleRate / 40, clicks = fill(1, (i) => { const at = i % gap, k = Math.floor(i / gap); return (Math.random() * 2 - 1) * Math.exp(-at / 26) * (0.7 + 0.3 * Math.sin(k * 2.4)) })
      const hiss = (freq: number, type: BiquadFilterType, q = 0.7, buffer = this.noise, to: AudioNode = this.out): Hiss => {
        const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain()
        source.buffer = buffer; source.loop = true; filter.type = type; filter.frequency.value = freq; filter.Q.value = q; gain.gain.value = 0
        source.connect(filter).connect(gain).connect(to); source.start(0, Math.random() * buffer.duration)
        return { gain, filter, source }
      }
      this.wind = hiss(500, 'bandpass', 0.5); this.tyre = hiss(420, 'bandpass', 0.8); this.hub = hiss(3600, 'bandpass', 1.1, clicks); this.pads = hiss(1700, 'bandpass', 2.5)
      const osc = c.createOscillator(), gain = c.createGain(); osc.type = 'triangle'; gain.gain.value = 0; osc.connect(gain).connect(this.out); osc.start(); this.motor = { osc, gain }
      // The city far off: a low rumble that swells and fades, and air over it.
      const far = hiss(130, 'lowpass'), air = hiss(700, 'bandpass', 0.3), swell = c.createOscillator(), depth = c.createGain()
      far.gain.gain.value = 0.16; air.gain.gain.value = 0.012; swell.frequency.value = 0.07; depth.gain.value = 0.05; swell.connect(depth).connect(far.gain.gain); swell.start()
      for (let i = 0; i < 5; i++) {
        const pan = c.createStereoPanner(); pan.connect(this.out)
        const hum = hiss(240, 'lowpass', 0.9, this.noise, pan), tyres = hiss(900, 'bandpass', 0.6, this.noise, pan), engine = c.createOscillator(), own = c.createGain()
        engine.type = 'sawtooth'; engine.frequency.value = 45; own.gain.value = 0.16; engine.connect(own).connect(hum.filter); engine.start()
        this.engines.push({ hum, tyres, pan, osc: engine, own })
      }
    } catch { this.ctx = null }
  }
  quiet() { if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1) }

  update(b: Bike, input: Input, traffic: Traffic, dt: number) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime, to = (p: AudioParam, v: number, slow = 0.1) => p.setTargetAtTime(v, t, slow), v = Math.abs(b.v), down = b.pose.hop < 0.02 ? 1 : 0
    to(this.out.gain, this.muted ? 0 : this.volume); this.notes.gain.value = this.muted ? 0 : this.volume
    to(this.wind.gain.gain, Math.min(0.3, (v / 13) ** 2 * 0.28), 0.2); to(this.wind.filter.frequency, 320 + v * 75, 0.2)
    to(this.tyre.gain.gain, down * Math.min(0.13, v * 0.013)); to(this.tyre.filter.frequency, 260 + v * 62)
    const coasts = input.pedal < 0.05 && v > 0.6 && !b.pose.skid
    to(this.hub.gain.gain, coasts ? 0.2 + 0.12 * Math.min(1, v / 6) : 0, 0.04); this.hub.source.playbackRate.setTargetAtTime(Math.max(0.15, v / 4.5), t, 0.08)
    const skids = down * Math.min(1, Math.abs(b.pose.skid) * 2.2) * Math.min(1, v / 3), rubs = input.brake * Math.min(1, v / 3) * 0.05
    to(this.pads.gain.gain, Math.max(rubs, skids * 0.34), 0.04); to(this.pads.filter.frequency, skids > 0.1 ? 760 + v * 45 : 2100, 0.05)
    to(this.motor.gain.gain, input.pedal > 0.05 && b.v > 0.3 ? 0.014 : 0, 0.15); to(this.motor.osc.frequency, 150 + v * 42, 0.1)
    this.traffic(b, traffic, to)
    // INVENTED: somebody honks, streets away, now and then, where there is traffic.
    this.honk -= dt
    if (this.honk < 0) { this.honk = 14 + Math.random() * 30; if (traffic.cars > 20) this.toot(Math.random() * 1.6 - 0.8, 0.022, 0.15 + Math.random() * 0.5, 0.9 + Math.random() * 0.25) }
  }
  /** The five nearest engines, each heard from where it is: one coming from behind is loud before it is seen. */
  private traffic(b: Bike, { vehicles }: Traffic, to: (p: AudioParam, v: number, slow?: number) => void) {
    const near = vehicles.filter((v) => v.kind !== 'bike').map((v) => ({ v, d: Math.hypot(v.p[0] - b.p[0], v.p[1] - b.p[1]) })).sort((x, y) => x.d - y.d).slice(0, this.engines.length)
    this.engines.forEach((e, i) => {
      const n: { v: Vehicle; d: number } | undefined = near[i]
      if (!n) { to(e.hum.gain.gain, 0); to(e.tyres.gain.gain, 0); return }
      const { v, d } = n, bus = v.kind === 'bus', close = 1 / (1 + (d / 5) ** 1.5), dx = v.p[0] - b.p[0], dy = v.p[1] - b.p[1]
      // Its pitch falls as it goes by.
      const coming = -(dx * (Math.cos(v.heading) * v.v - Math.cos(b.heading) * b.v) + dy * (Math.sin(v.heading) * v.v - Math.sin(b.heading) * b.v)) / Math.max(1, d), shift = 1 + coming / 110
      to(e.hum.gain.gain, close * (bus ? 0.75 : 0.42) * (0.45 + v.v / 14)); to(e.tyres.gain.gain, close * Math.min(0.32, (v.v / 11) ** 1.5 * 0.3))
      to(e.pan.pan, -Math.sin(Math.atan2(dy, dx) - b.heading) * Math.min(1, d / 4) * 0.85, 0.08)
      to(e.osc.frequency, ((bus ? 34 : 46) + v.v * 4.5) * shift); to(e.hum.filter.frequency, (210 + v.v * 45) * shift); to(e.tyres.filter.frequency, (650 + v.v * 55) * shift)
    })
  }

  private burst(length: number, freq: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx; if (!c) return
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
    s.buffer = this.noise; f.type = type; f.frequency.value = freq
    g.gain.setValueAtTime(gain, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + length)
    s.connect(f).connect(g).connect(this.out); s.start(c.currentTime, Math.random()); s.stop(c.currentTime + length)
  }
  private note(freq: number, at: number, length: number, gain: number, type: OscillatorType = 'triangle') {
    const c = this.ctx; if (!c) return
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at
    o.frequency.value = freq; o.type = type
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(g).connect(this.notes); this.notes.gain.value = this.muted ? 0 : this.volume; o.start(t); o.stop(t + length)
  }
  /** Two reeds a third apart, as most cars have. */
  private toot(pan: number, gain: number, length: number, pitch = 1) {
    const c = this.ctx; if (!c) return
    const t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner()
    f.type = 'lowpass'; f.frequency.value = gain > 0.05 ? 1900 : 750; p.pan.value = pan
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.setValueAtTime(gain, t + length); g.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.08)
    for (const freq of [405, 508]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq * pitch; o.connect(f); o.start(t); o.stop(t + length + 0.1) }
    f.connect(g).connect(p).connect(this.out)
  }
  /** The rider's bell, struck and let go: ding, dong. */
  bell() { for (const [at, k] of [[0, 1], [0.13, 0.94]]) for (const [f, gain, length] of [[2090, 0.16, 1.1], [4270, 0.07, 0.6], [6480, 0.03, 0.3]]) this.note(f * k, at, length, gain, 'sine') }
  horn(v: Vehicle, b: Bike) { this.toot(-Math.sin(Math.atan2(v.p[1] - b.p[1], v.p[0] - b.p[0]) - b.heading) * 0.7, v.kind === 'bus' ? 0.2 : 0.14, 0.28, v.kind === 'bus' ? 0.72 : 0.94 + v.tint * 0.14) }
  /** `hard`: 0 to 1. */
  bump(hard = 1) { this.burst(0.18, 160, 0.2 + 0.6 * hard, 'lowpass'); if (hard > 0.5) this.burst(0.09, 2400, 0.12) }
  land() { this.burst(0.14, 210, 0.45, 'lowpass'); this.burst(0.05, 3000, 0.07) }
  found() { this.note(660, 0, 0.35, 0.16); this.note(880, 0.12, 0.45, 0.16) }
  /** A short note to hear how loud it is. */
  pin() { this.note(990, 0, 0.12, 0.12) }
}
