// All sound is made here, with no recordings. Every sound that matters is also shown on screen.
import type { Bike, Input } from '../sim/bike.ts'
import type { Traffic, Vehicle } from '../sim/traffic.ts'

export class Sound {
  private ctx: AudioContext | null = null
  private out!: GainNode
  private wind!: { gain: GainNode; filter: BiquadFilterNode }
  /** Short notes. Apart from the street sounds, so arriving can be heard after the street goes quiet. */
  private bell!: GainNode
  private engines: { gain: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode; osc: OscillatorNode }[] = []
  private noise!: AudioBuffer
  private tick = 0
  volume = 0.6
  muted = false
  /** Browsers allow sound only after a key or click. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return }
    try {
      const c = (this.ctx = new AudioContext())
      this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination); this.bell = c.createGain(); this.bell.connect(c.destination)
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
      const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      const loop = (freq: number, type: BiquadFilterType) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g); s.start(); return { gain: g, filter: f } }
      this.wind = loop(500, 'bandpass'); this.wind.gain.connect(this.out)
      const city = loop(180, 'lowpass'); city.gain.gain.value = 0.05; city.gain.connect(this.out)
      for (let i = 0; i < 4; i++) { const n = loop(420, 'lowpass'), pan = c.createStereoPanner(), osc = c.createOscillator(), og = c.createGain(); osc.type = 'sawtooth'; osc.frequency.value = 60; og.gain.value = 0.18; osc.connect(og).connect(n.filter); osc.start(); n.gain.connect(pan).connect(this.out); this.engines.push({ gain: n.gain, pan, filter: n.filter, osc }) }
    } catch { this.ctx = null }
  }
  quiet() { if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1) }
  update(b: Bike, input: Input, traffic: Traffic, dt: number) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime
    this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume, t, 0.1)
    this.wind.gain.gain.setTargetAtTime(Math.min(0.32, (b.v / 14) ** 2 * 0.5), t, 0.15); this.wind.filter.frequency.setTargetAtTime(350 + b.v * 70, t, 0.2)
    const near = traffic.vehicles.filter((v) => v.kind !== 'bike').map((v) => ({ v, d: Math.hypot(v.p[0] - b.p[0], v.p[1] - b.p[1]) })).sort((x, y) => x.d - y.d).slice(0, 4)
    this.engines.forEach((e, i) => {
      const n: { v: Vehicle; d: number } | undefined = near[i]
      e.gain.gain.setTargetAtTime(n ? Math.min(0.5, (n.v.kind === 'bus' ? 5 : 3) / (n.d + 3) ** 1.3) * (0.35 + n.v.v / 12) : 0, t, 0.12)
      if (!n) return
      const a = Math.atan2(n.v.p[1] - b.p[1], n.v.p[0] - b.p[0]) - b.heading
      e.pan.pan.setTargetAtTime(-Math.sin(a) * Math.min(1, n.d / 4) * 0.85, t, 0.08)
      e.osc.frequency.setTargetAtTime((n.v.kind === 'bus' ? 38 : 52) + n.v.v * 5, t, 0.1); e.filter.frequency.setTargetAtTime(240 + n.v.v * 60, t, 0.1)
    })
    if (input.pedal < 0.05 && b.v > 1.2) { this.tick -= dt * b.v * 3.2; if (this.tick <= 0) { this.tick = 1; this.burst(0.012, 3800, 0.09) } } // freewheel
  }
  private burst(length: number, freq: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx; if (!c) return
    const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain()
    g.gain.setValueAtTime(gain, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + length); s.connect(f).connect(g).connect(this.out); s.start(c.currentTime, Math.random()); s.stop(c.currentTime + length)
  }
  private note(freq: number, at: number, length: number, gain: number) {
    const c = this.ctx; if (!c) return
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at
    o.frequency.value = freq; o.type = 'triangle'; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + length); o.connect(g).connect(this.bell); this.bell.gain.value = this.muted ? 0 : this.volume; o.start(t); o.stop(t + length)
  }
  bump() { this.burst(0.18, 160, 0.7, 'lowpass') }
  found() { this.note(660, 0, 0.35, 0.16); this.note(880, 0.12, 0.45, 0.16) }
  pin() { this.note(990, 0, 0.12, 0.12) }
  arrive() { [523, 659, 784, 1047].forEach((f, i) => this.note(f, i * 0.13, 0.5, 0.14)) }
}
