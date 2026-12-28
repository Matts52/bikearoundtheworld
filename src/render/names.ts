// Names in the street: boards on shop fronts, and floating labels for landmarks and for where a route ends. Words only, never logos.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { hash } from '../geo/random.ts'
import type { PackTile } from '../world/pack.ts'

const PAGE = 1024, ROW = 48, FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif'
/** Board and lettering, invented: the map does not say what a shop's sign looks like. */
const BOARDS = [['#22313f', '#ffffff'], ['#f4efe2', '#22262b'], ['#274b3a', '#f7f3e6'], ['#6d2430', '#fbf3e7'], ['#ece6d6', '#5a2320'], ['#1f3f63', '#ffffff'], ['#33302d', '#f3dfae'], ['#d9e2df', '#1d3a3a']]

const texture = (c: HTMLCanvasElement, anisotropy = 8) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t }
/** The largest type that fits, then a shorter name with an ellipsis. */
function fit(g: CanvasRenderingContext2D, text: string, width: number, size: number, least: number): string {
  for (let s = size; s >= least; s -= 1) { g.font = `600 ${s}px ${FONT}`; if (g.measureText(text).width <= width) return text }
  let t = text
  while (t.length > 3 && g.measureText(`${t}…`).width > width) t = t.slice(0, -1).trimEnd()
  return `${t}…`
}

/** The boards of one tile, on one picture just large enough. Whoever takes them down also gives back the material in `userData.own`. */
export function shopBoards(signs: NonNullable<PackTile['signs']>, anisotropy: number): THREE.Mesh[] {
  const out: THREE.Mesh[] = [], widthOf = (s: (typeof signs)[number]) => Math.min(512, Math.max(96, Math.round((s.width / s.height) * ROW)))
  let wide = 0, rows = 1; for (const s of signs) { const w = widthOf(s); if (wide + w > PAGE) { wide = 0; rows++ } wide += w }
  const TALL = Math.min(PAGE, rows * ROW)
  let page: { g: CanvasRenderingContext2D; pos: number[]; nor: number[]; uv: number[] } | null = null, x = 0, y = 0
  const close = () => {
    if (!page) return
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(page.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(page.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(page.uv, 2)); geo.computeBoundingSphere()
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardNodeMaterial({ map: texture(page.g.canvas, anisotropy) })); mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.userData.own = mesh.material; out.push(mesh); page = null
  }
  for (const s of signs) {
    const w = widthOf(s)
    if (x + w > PAGE) { x = 0; y += ROW }
    if (y + ROW > TALL) close()
    if (!page) { const c = document.createElement('canvas'); c.width = PAGE; c.height = TALL; page = { g: c.getContext('2d')!, pos: [], nor: [], uv: [] }; x = y = 0 }
    const { g, pos, nor, uv } = page, [board, ink] = BOARDS[hash(s.id) % BOARDS.length]
    g.fillStyle = board; g.fillRect(x, y, w, ROW); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(fit(g, s.name, w - 14, 32, 17), x + w / 2, y + ROW / 2 + 1)
    const nx = Math.cos(s.heading), ny = Math.sin(s.heading), ux = -ny, uy = nx, out = 0.09
    const at = (side: number, up: number, o: number) => [s.p[0] + ux * side + nx * o, s.z + up, -(s.p[1] + uy * side + ny * o)], u0 = (x + 1) / PAGE, u1 = (x + w - 1) / PAGE, v0 = 1 - (y + ROW - 1) / TALL, v1 = 1 - (y + 1) / TALL, W = s.width / 2, H = s.height / 2
    const quad = (p: number[][], n: number[], t: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); nor.push(...n); uv.push(...t[i]) } }, plain = [[u0, v0], [u0, v0], [u0, v0], [u0, v0]]
    quad([at(-W, -H, out), at(W, -H, out), at(W, H, out), at(-W, H, out)], [nx, 0, -ny], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]])
    quad([at(-W, H, out), at(W, H, out), at(W, H, 0), at(-W, H, 0)], [0, 1, 0], plain); quad([at(-W, -H, 0), at(W, -H, 0), at(W, -H, out), at(-W, -H, out)], [0, -1, 0], plain)
    x += w
  }
  close()
  return out
}

export interface Label { id: string; text: string; p: Vec; /** Height above sea level. */ z: number; goal: boolean }
/** A few labels that keep their size on screen and show over the roofs, so a landmark can be steered for. */
export class Labels {
  readonly group = new THREE.Group()
  private was = ''
  set(list: Label[]) {
    const now = list.map((l) => `${l.id}${l.goal}${l.text}`).join('|')
    if (now === this.was) return
    this.was = now
    for (const s of this.group.children as THREE.Sprite[]) { (s.material as THREE.SpriteMaterial).map?.dispose(); s.material.dispose() }
    this.group.clear()
    for (const l of list) {
      const c = document.createElement('canvas'), g = c.getContext('2d')!, H = 72
      g.font = `600 34px ${FONT}`; const w = Math.min(620, Math.ceil(g.measureText(l.text).width) + 44); c.width = w; c.height = H
      g.fillStyle = l.goal ? '#1f6fe5' : 'rgba(251,250,246,.95)'; g.beginPath(); g.roundRect(1, 1, w - 2, 52, 10); g.fill(); g.beginPath(); g.moveTo(w / 2 - 11, 52); g.lineTo(w / 2, H - 2); g.lineTo(w / 2 + 11, 52); g.fill()
      g.fillStyle = l.goal ? '#ffffff' : '#16202b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(fit(g, l.text, w - 28, 34, 24), w / 2, 28)
      const s = new THREE.Sprite(new THREE.SpriteNodeMaterial({ map: texture(c), transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false }))
      const size = 0.05; s.scale.set((size * w) / H, size, 1); s.center.set(0.5, 0); s.position.set(l.p[0], l.z, -l.p[1]); s.renderOrder = 5
      this.group.add(s)
    }
  }
}
