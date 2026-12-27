// A mural for the long blank wall beside the Duboce path. The wall is real and so is the fact that a bike mural hangs there. This picture is our own INVENTION: it is not, and must not become, a copy of the real one.
import { rng } from '../geo/random.ts'

const HILLS = ['#2f6f7e', '#3f8f86', '#7fb069', '#e8b04a', '#dd7f4d', '#b8505a']
/** Paints the wall, `w` by `h` metres, at `k` dots to the metre. */
export function paintMural(g: CanvasRenderingContext2D, w: number, h: number, k: number) {
  const chance = rng(1906)
  g.scale(k, k); g.lineJoin = g.lineCap = 'round'
  const sky = g.createLinearGradient(0, 0, w, 0); sky.addColorStop(0, '#f3c26b'); sky.addColorStop(0.35, '#f2a48a'); sky.addColorStop(0.7, '#8fc3cf'); sky.addColorStop(1, '#4d88a8')
  g.fillStyle = sky; g.fillRect(0, 0, w, h)
  // A low sun with flat rays at one end, a moon at the other.
  const sx = w * 0.17, sy = h * 0.62
  for (let i = 0; i < 26; i++) { const a = -Math.PI + (i / 26) * Math.PI; g.fillStyle = i % 2 ? 'rgba(255,240,200,.38)' : 'rgba(236,120,80,.22)'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * 16, sy + Math.sin(a) * 16); g.lineTo(sx + Math.cos(a + 0.12) * 16, sy + Math.sin(a + 0.12) * 16); g.fill() }
  g.fillStyle = '#fbe6a8'; g.beginPath(); g.arc(sx, sy, h * 0.3, 0, 7); g.fill()
  g.fillStyle = '#f6efdc'; g.beginPath(); g.arc(w * 0.9, h * 0.28, h * 0.12, 0, 7); g.fill()
  // Hills in flat colours, one behind the other.
  const ridge = (level: number, high: number, seed: number) => (x: number) => h * level - h * high * (0.5 + 0.5 * Math.sin(x * 0.17 + seed) * Math.cos(x * 0.071 + seed * 2.3))
  const fill = (top: (x: number) => number, colour: string) => { g.fillStyle = colour; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 0.25) g.lineTo(x, top(x)); g.lineTo(w, h); g.fill() }
  const back = [ridge(0.62, 0.42, 1), ridge(0.72, 0.36, 3.1), ridge(0.82, 0.3, 5.2)]
  fill(back[0], HILLS[0]); fill(back[1], HILLS[1])
  // Rows of houses along the second hill.
  for (let x = w * 0.28; x < w * 0.86;) {
    const wide = 0.62 + chance() * 0.3, tall = 0.85 + chance() * 0.55, y = back[1](x + wide / 2) + 0.12
    g.fillStyle = ['#f4e3c1', '#e9a18c', '#b9d6cf', '#f2c76e', '#cfb3d3', '#f7efe0'][Math.floor(chance() * 6)]; g.fillRect(x, y - tall, wide, tall + 0.6)
    g.fillStyle = '#51414f'; g.beginPath(); g.moveTo(x - 0.05, y - tall); g.lineTo(x + wide / 2, y - tall - 0.36); g.lineTo(x + wide + 0.05, y - tall); g.fill()
    g.fillStyle = '#3c5a6e'; for (const a of [0.18, 0.58]) for (const b of [0.18, 0.55]) g.fillRect(x + wide * a, y - tall + tall * b, wide * 0.22, tall * 0.2)
    x += wide + (chance() < 0.15 ? 0.7 : 0.03)
  }
  fill(back[2], HILLS[2])
  // Bands of fog that curl at the end.
  g.strokeStyle = 'rgba(255,255,255,.8)'
  for (let i = 0; i < 7; i++) { const x = w * (0.05 + i * 0.14) + chance() * 2, y = h * (0.2 + chance() * 0.22), long = 3 + chance() * 3; g.lineWidth = 0.13; for (const d of [0, 0.24, 0.48]) { g.beginPath(); g.moveTo(x + d * 2, y + d); g.lineTo(x + long - d, y + d); g.arc(x + long - d, y + d - 0.2, 0.2, Math.PI / 2, -Math.PI * 0.8, true); g.stroke() } }
  // The way through: one bending road, from end to end.
  const road = (x: number) => h * 0.8 + Math.sin(x * 0.42) * h * 0.075 + Math.sin(x * 0.13 + 1) * h * 0.045
  const line = (width: number, colour: string, dash: number[] = []) => { g.strokeStyle = colour; g.lineWidth = width; g.setLineDash(dash); g.beginPath(); for (let x = -1; x <= w + 1; x += 0.2) g.lineTo(x, road(x)); g.stroke(); g.setLineDash([]) }
  line(1.02, '#f7efe0'); line(0.88, '#39505e'); line(0.07, '#f3c26b', [0.6, 0.5])
  // Poppies in front.
  for (let i = 0; i < w * 5; i++) { const x = chance() * w, y = h - chance() * h * 0.09; g.strokeStyle = '#4f7d4a'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); g.stroke(); g.fillStyle = chance() < 0.75 ? '#ef7f2f' : '#f7efe0'; g.beginPath(); g.arc(x, y, 0.07 + chance() * 0.05, 0, 7); g.fill() }
  // People riding along it, all sorts, in flat shapes.
  for (let x = 2.5, n = 0; x < w - 2; x += 3.4 + chance() * 2.6, n++) {
    const y = road(x) + 0.12, s = 0.92 + chance() * 0.2, coat = ['#c8443d', '#f2c14e', '#f7efe0', '#58b0a5', '#e58fb0', '#8f6fb5'][n % 6], skin = ['#8a5a3c', '#e2b08c', '#5f3d2a', '#c98f66'][n % 4]
    g.save(); g.translate(x, y); g.rotate(Math.atan((road(x + 0.3) - road(x - 0.3)) / 0.6)); g.scale(s, s)
    g.strokeStyle = '#14212b'; g.lineWidth = 0.06; for (const c of [-0.42, 0.42]) { g.beginPath(); g.arc(c, -0.3, 0.29, 0, 7); g.stroke() }
    g.strokeStyle = coat; g.lineWidth = 0.055; g.beginPath(); g.moveTo(-0.42, -0.3); g.lineTo(-0.16, -0.72); g.lineTo(0.3, -0.76); g.lineTo(0, -0.3); g.closePath(); g.moveTo(0.42, -0.3); g.lineTo(0.28, -0.88); g.stroke()
    g.strokeStyle = '#22343f'; g.lineWidth = 0.13; g.beginPath(); g.moveTo(-0.16, -0.86); g.lineTo(0.12, -0.6); g.lineTo(0.02, -0.26); g.stroke()
    g.strokeStyle = coat; g.lineWidth = 0.25; g.beginPath(); g.moveTo(-0.14, -0.94); g.lineTo(0.05, -1.3); g.stroke(); g.lineWidth = 0.08; g.beginPath(); g.moveTo(0.07, -1.28); g.lineTo(0.3, -0.92); g.stroke()
    g.fillStyle = skin; g.beginPath(); g.arc(0.14, -1.55, 0.125, 0, 7); g.fill(); g.fillStyle = ['#f7efe0', '#14212b', '#ef7f2f'][n % 3]; g.beginPath(); g.arc(0.13, -1.6, 0.15, Math.PI, 0); g.fill()
    if (n % 4 === 1) { g.fillStyle = '#d98f3f'; g.fillRect(-0.72, -0.86, 0.42, 0.26); g.fillStyle = '#f7efe0'; g.beginPath(); g.arc(-0.5, -0.95, 0.12, 0, 7); g.fill() }
    g.restore()
  }
  // The painted border, a little worn.
  g.strokeStyle = '#f7efe0'; g.lineWidth = 0.16; g.strokeRect(0.08, 0.08, w - 0.16, h - 0.16)
  for (let i = 0; i < w * 6; i++) { g.fillStyle = `rgba(90,85,78,${0.04 + chance() * 0.09})`; g.fillRect(chance() * w, chance() * h, 0.05 + chance() * 0.5, 0.02 + chance() * 0.08) }
}
