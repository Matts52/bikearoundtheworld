// The earth drawn away from the page, so that opening a city does not stop the flight.
import { type Ask, Earth } from './earth.ts'
let earth: Earth | null = null
type First = { is: 'open'; canvas: OffscreenCanvas; base: string; pins: [number, number][] }
self.onmessage = ({ data }: MessageEvent<Ask | First>) => {
  if (data.is !== 'open') { earth?.ask(data); return }
  try { earth = new Earth(data.canvas, data.base, data.pins, (t) => self.postMessage(t)) } catch (e) { self.postMessage({ is: 'failed', why: (e as Error).message }); return }
  const next = self.requestAnimationFrame?.bind(self) ?? ((f: () => void) => setTimeout(f, 16))
  const loop = () => { earth!.draw(); next(loop) }
  next(loop)
}
