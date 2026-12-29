// Paints the flat picture of a whole tree, for far away, from its own leaves and limbs. Plain numbers and no three.js: a worker does it (sheet-worker.ts).
import type { FORMS, Grown } from './grow.ts'

export const FAR = { wide: 128, high: 256, /** Share of the picture under the lowest leaves. */ trunk: 0.2, /** What it shows: so many half widths to each side, and so far over the top. */ side: 1.12, over: 1.04 }
/** Pictures of sprays, one after the other, each `n` dots wide and high. */
export interface Sprays { data: Uint8Array; n: number; /** Each made 32 dots wide, once it was asked for. */ small: Map<number, Uint8Array> }
function shrunk({ data, n, small }: Sprays, layer: number) {
  let s = small.get(layer); if (s) return s
  const k = n / 32; s = new Uint8Array(32 * 32 * 4)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const o = ((layer * n + y * k + j) * n + x * k + i) * 4, w = data[o + 3]; r += data[o] * w; g += data[o + 1] * w; b += data[o + 2] * w; a += w } s.set(a ? [r / a, g / a, b / a, a / (k * k)] : [0, 0, 0, 0], (y * 32 + x) * 4) }
  small.set(layer, s); return s
}
/** The picture, `FAR` in size. */
export function portrait(sprays: Sprays, look: number, tree: { wood: Grown; leaves: Grown }, size: Pick<(typeof FORMS)[keyof typeof FORMS], 'high' | 'wide'>): Uint8Array<ArrayBuffer> {
  const W = FAR.wide * 2, H = FAR.high * 2, half = size.wide / 2, rgb = new Uint8Array(W * H * 4), depth = new Float32Array(W * H).fill(-1e9), sx = W / 2 / FAR.side, trunk = FAR.trunk * H, tall = (H - trunk) / FAR.over, a = look * 1.7, c = Math.cos(a), s = Math.sin(a)
  const X = (g: Grown, i: number, k: number) => { const x = g.at[i * 3] + (g.arm[i * 3] * k) / half, z = g.at[i * 3 + 2] + (g.arm[i * 3 + 2] * k) / half; return [W / 2 + (x * c + z * s) * sx, -x * s + z * c] }, Y = (g: Grown, i: number, k: number) => { const y = g.at[i * 3 + 1]; return y < 0 ? trunk * (1 + y) + ((g.arm[i * 3 + 1] * k) / size.high) * tall : trunk + (y + (g.arm[i * 3 + 1] * k) / size.high) * tall }
  const fill = (g: Grown, k: number, dot: (u: number, v: number, i: number, o: number) => boolean) => {
    for (let t = 0; t < g.ids.length; t += 3) {
      const [i, j, l] = [g.ids[t], g.ids[t + 1], g.ids[t + 2]], [x0, z0] = X(g, i, k), [x1, z1] = X(g, j, k), [x2, z2] = X(g, l, k), y0 = Y(g, i, k), y1 = Y(g, j, k), y2 = Y(g, l, k), area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
      if (Math.abs(area) < 0.01) continue
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.max(x0, x1, x2)); x++) {
        const b = ((x + 0.5 - x0) * (y2 - y0) - (x2 - x0) * (y + 0.5 - y0)) / area, d = ((x1 - x0) * (y + 0.5 - y0) - (x + 0.5 - x0) * (y1 - y0)) / area; if (b < 0 || d < 0 || b + d > 1) continue
        const z = z0 + (z1 - z0) * b + (z2 - z0) * d, o = y * W + x; if (z <= depth[o]) continue
        if (dot(g.uv[i * 2] + (g.uv[j * 2] - g.uv[i * 2]) * b + (g.uv[l * 2] - g.uv[i * 2]) * d, g.uv[i * 2 + 1] + (g.uv[j * 2 + 1] - g.uv[i * 2 + 1]) * b + (g.uv[l * 2 + 1] - g.uv[i * 2 + 1]) * d, i, o * 4)) depth[o] = z
      }
    }
  }
  fill(tree.wood, 0.17, (_u, _v, _i, o) => { rgb.set([112, 0, 128, 255], o); return true })
  fill(tree.leaves, 1, (u, v, i, o) => { const p = shrunk(sprays, tree.leaves.more[i * 4]), q = (Math.min(31, Math.floor((1 - v) * 32)) * 32 + Math.min(31, Math.floor(u * 32))) * 4; if (p[q + 3] < 70) return false; const deep = tree.leaves.more[i * 4 + 1]; rgb.set([p[q] * (0.5 + 0.5 * deep), p[q + 1], p[q + 2], 255], o); return true })
  const out = new Uint8Array(FAR.wide * FAR.high * 4), mean = [0, 0, 0, 0]
  for (let i = 0; i < rgb.length; i += 4) if (rgb[i + 3]) { mean[0] += rgb[i]; mean[1] += rgb[i + 1]; mean[2] += rgb[i + 2]; mean[3]++ }
  for (let y = 0; y < FAR.high; y++) for (let x = 0; x < FAR.wide; x++) { let r = 0, g = 0, b = 0, n = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = ((y * 2 + j) * W + x * 2 + i) * 4; if (rgb[o + 3]) { r += rgb[o]; g += rgb[o + 1]; b += rgb[o + 2]; n++ } } out.set(n ? [r / n, g / n, b / n, n * 63.75] : [mean[0] / mean[3], mean[1] / mean[3], mean[2] / mean[3], 0], (y * FAR.wide + x) * 4) }
  return out
}
