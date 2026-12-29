// Paints the ground of parks: lawn, dry grass, woodland floor, rock, dirt, steps and courts. Outlines are the map's; colours and patches are ours,
// chosen by eye after looking at dated photos on Wikimedia Commons (Panhandle 2018 and 2024, Corona Heights, Alamo Square, Duboce Park 2007). No photo is stored or copied.
import type { Vec } from '../geo/coords.ts'
import { Grid } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import type { Area, AreaKind, PackStreets, ParkTree } from '../world/pack.ts'
import { courtOf, paintCourt } from './courts.ts'
import { pavingOf } from './quay.ts'
import { SURFACES } from './pen.ts'
import { blocks } from './stones.ts'

type Ctx = CanvasRenderingContext2D
type Box = [number, number, number, number]
/** `patches` are colours laid over the base in soft spots; `tuft` is grass that stands up near the rider: colour, height in metres, and how many to a square metre. */
export interface Look { base: string; patches: string[]; grain: 'grass' | 'floor' | 'stone' | 'none'; tuft?: [string, number, number] }
const LAWN: Look = { base: '#66763b', patches: ['#728243', '#5a6b33', '#7f8048'], grain: 'grass', tuft: ['#8bab5b', 0.1, 1.3] }
const LOOKS: Record<AreaKind, Look> = {
  park: LAWN, grass: LAWN,
  wood: { base: '#69683f', patches: ['#5b5a35', '#77693f', '#5f6e3b', '#806f49'], grain: 'floor', tuft: ['#5c7038', 0.24, 0.7] },
  scrub: { base: '#84824b', patches: ['#746f40', '#6d7a42', '#98905a'], grain: 'grass', tuft: ['#9b9655', 0.42, 1] },
  garden: { base: '#79894a', patches: ['#6b5a3c', '#7b6746', '#87984f'], grain: 'floor', tuft: ['#7b9a4c', 0.26, 0.8] },
  dog: { base: '#92975a', patches: ['#a8946a', '#b09d74', '#86944f'], grain: 'grass' },
  cemetery: { base: '#7b8b53', patches: ['#8a7a55', '#6b7f48'], grain: 'floor', tuft: ['#7f8f50', 0.2, 0.8] },
  pitch: LAWN, playground: { base: '#c3ac80', patches: ['#cdb88d', '#b69f76'], grain: 'floor' },
  rock: { base: '#a2653f', patches: ['#8b4c31', '#bb855a', '#7a4a36', '#b0744a'], grain: 'stone' },
  water: { base: SURFACES.water.ink, patches: [], grain: 'none' }, beach: { base: '#d9cba6', patches: ['#e0d4b2', '#cdbd96'], grain: 'floor' },
  pier: { base: '#9b978d', patches: ['#a5a197', '#908c83'], grain: 'none' },
  shrubs: { base: '#66713f', patches: ['#5a6638', '#75663f'], grain: 'floor' },
}
/** Parks that do not look like a plain lawn or a plain wood. */
const NAMED: Record<string, Look> = {
  // Green in winter, straw for most of the year, with red earth showing through.
  'Corona Heights Park': { base: '#9c9553', patches: ['#ab9c58', '#8a8c4a', '#a5764a', '#b5a566'], grain: 'grass', tuft: ['#b3a45d', 0.34, 1.3] },
  'Mt. Olympus': { base: '#8f9150', patches: ['#a08f58', '#7e8a48'], grain: 'grass', tuft: ['#a59b58', 0.25, 1] },
  // The old Great Highway: sand on both sides, with low plants holding it. Our guess at the share of green.
  'Sunset Dunes': { base: '#d3c293', patches: ['#dccda3', '#a9a870', '#c4b485'], grain: 'floor', tuft: ['#a3a468', 0.22, 0.3] },
  // The east slope has grass that is not mown, since the work of 2016 and 2017.
  'Alamo Square': { base: '#7f9f50', patches: ['#94a65a', '#71934a', '#9fa663'], grain: 'grass', tuft: ['#93a859', 0.15, 1.4] },
}
export const lookOf = (a: Area): Look => a.surface === 'sand' ? { base: '#d8c79c', patches: ['#e0d1a8', '#cdba8d'], grain: 'floor' } : a.surface === 'woodchips' ? { base: '#97774f', patches: ['#a6865c', '#876843'], grain: 'floor' }
  : a.kind === 'pitch' && !a.sport && !a.surface ? { base: '#93977a', patches: [], grain: 'none' }
  : a.kind === 'pitch' && a.surface !== 'grass' && (/^(asphalt|concrete|paved|acrylic|tartan)$/.test(a.surface ?? '') || !/^(soccer|baseball|american_football|multi)$/.test(a.sport ?? '')) ? { base: a.sport === 'tennis' || a.sport === 'pickleball' ? '#54785c' : '#8b8d8c', patches: [], grain: 'none' }
  : (a.kind === 'park' ? NAMED[a.name] : undefined) ?? LOOKS[a.kind]
/** How wide a street for walking is painted, metres: a GUESS, a little less than most of Baku's have between the walls on the map (13 to 16 m, measured 2026). Traffic is kept off this one by the law, so it stays a road's width. */
const WALKED = 12, CLOSED = 7
const boxOf = (pts: Vec[]): Box => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')
/** A round spot that fades to nothing at its edge. */
function spot(ctx: Ctx, x: number, y: number, r: number, colour: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${colour},${alpha})`); g.addColorStop(0.5, `rgba(${colour},${alpha * 0.62})`); g.addColorStop(1, `rgba(${colour},0)`)
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill()
}

export class Parkland {
  private areas: { a: Area; look: Look; box: Box }[]
  private walks: { w: PackStreets['walks'][number]; box: Box }[]
  /** Paving by the sea, where photos show it. */
  private quays: { ring: Vec[]; rough: boolean; box: Box }[]
  private trees = new Map<string, Grid<ParkTree>>()
  private grains = new Map<string, CanvasPattern | null>()
  private bare: boolean
  constructor(city: City) {
    this.bare = city.settings.bare === true
    this.areas = city.streets.areas.map((a) => ({ a, look: lookOf(a), box: boxOf(a.ring) }))
    // A walk along a bridge is on its deck, not on the ground below.
    const { decks } = city.ground, high = (a: Vec, b: Vec) => { const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return [...city.graph.around(m, 6)].some((e) => { const d = decks.get(e.id), h = d && d.line.nearest(m); return !!h && h.d < Math.max(d.left, d.right) + 3 && Math.abs(Math.cos(h.heading - Math.atan2(b[1] - a[1], b[0] - a[0]))) > 0.9 && city.ground.on(e.id, m) - city.ground.height(...m) > 2 }) }
    const walks = decks.size ? city.streets.walks.flatMap((w) => { const out: Vec[][] = [[w.pts[0]]]; w.pts.forEach((p, i) => { if (!i) return; if (high(w.pts[i - 1], p)) out.push([p]); else out[out.length - 1].push(p) }); return out.filter((l) => l.length > 1).map((pts) => ({ ...w, pts })) }) : city.streets.walks
    this.quays = pavingOf(city).map((q) => ({ ...q, box: boxOf(q.ring) }))
    // Streets and squares for walking go under the paths that cross them.
    this.walks = [...walks.filter((w) => w.shape), ...walks.filter((w) => !w.shape)].map((w) => ({ w, box: boxOf(w.pts) }))
  }
  /** Takes note of the trees of a tile. Returns corners of the ground they darken. */
  put(key: string, trees: ParkTree[]): Vec[] {
    const grid = new Grid<ParkTree>(16), corners: Vec[] = []
    for (const t of trees) if (this.bare || t[2] > 5 || t[4] === 'boulder') { const r = 2.2 * t[3]; grid.add(t, t[0] - r, t[1] - r, t[0] + r, t[1] + r); corners.push([t[0] - r, t[1] - r], [t[0] + r, t[1] + r]) }
    if (corners.length) this.trees.set(key, grid); else this.trees.delete(key)
    return corners
  }
  drop(key: string) { this.trees.delete(key) }
  /** Expects a canvas already scaled to metres, `k` pixels to one. */
  paint(ctx: Ctx, x0: number, y0: number, size: number, k: number) {
    const x1 = x0 + size, y1 = y0 + size, hits = (b: Box, pad = 4) => b[0] < x1 + pad && b[2] > x0 - pad && b[1] < y1 + pad && b[3] > y0 - pad
    for (const { a, look, box } of this.areas) if (hits(box)) {
      ctx.save(); ctx.beginPath(); for (const p of a.ring) ctx.lineTo(p[0], p[1]); ctx.closePath()
      ctx.fillStyle = look.base; ctx.fill()
      if (look.patches.length) {
        ctx.clip()
        const seen: Box = [Math.max(x0, box[0]), Math.max(y0, box[1]), Math.min(x1, box[2]), Math.min(y1, box[3])]
        this.patches(ctx, look, seen, 26, 0.6); if (size <= 128) this.patches(ctx, look, seen, 6, 0.5)
        const grain = k > 3 && look.grain !== 'none' ? this.grain(ctx, look.grain) : null
        if (grain) { ctx.fillStyle = grain; ctx.fillRect(seen[0], seen[1], seen[2] - seen[0], seen[3] - seen[1]) }
      }
      ctx.restore()
      const court = courtOf(a); if (court && k > 1.5) paintCourt(ctx, court, k)
    }
    for (const { ring, rough, box } of this.quays) if (hits(box)) for (const ink of [rough ? '#a59d8d' : '#b9b1a1', ...(k > 6 ? [blocks(ctx, rough ? 'setts' : 'slabs')] : [])]) { ctx.fillStyle = ink; ctx.beginPath(); for (const p of ring) ctx.lineTo(p[0], p[1]); ctx.fill() }
    // Where a city's bare ground is paving, what grows stands in green: a tree that nobody mapped a lawn for brings its own. ASSUMED.
    if (this.bare && size <= 256) { ctx.fillStyle = SURFACES.grass.ink; for (const grid of this.trees.values()) for (const [x, y, , r, kind] of grid.near(x0, y0, x1, y1)) if (kind !== 'palm') { ctx.beginPath(); ctx.ellipse(x, y, r + 3.6, r + 2.6, x + y, 0, Math.PI * 2); ctx.fill() } }
    // Leaves and bark on the ground under each tree, thickest at the trunk.
    if (size <= 256) for (const grid of this.trees.values()) for (const [x, y, h, r, kind] of grid.near(x0, y0, x1, y1)) if (kind !== 'palm') spot(ctx, x, y, r * (kind === 'boulder' ? 2.2 : 1.15), kind === 'boulder' ? '150,88,58' : h > 18 ? '104,82,52' : '74,72,42', 0.5)
    ctx.lineCap = 'round'
    for (const { w, box } of this.walks) if (hits(box, w.shape ? 8 : 4)) {
      if (w.shape) { this.plaza(ctx, w, k); continue }
      const steps = w.kind === 'steps', dirt = w.kind === 'dirt'
      ctx.lineCap = steps ? 'butt' : 'round'
      const stroke = (width: number, colour: string) => { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); for (const p of w.pts) ctx.lineTo(p[0], p[1]); ctx.stroke() }
      if (dirt) { stroke(2.1, 'rgba(150,125,86,.5)'); stroke(1.4, '#a88f66') } else if (w.kind === 'road') { stroke(3.8, 'rgba(90,84,66,.35)'); stroke(3.5, '#77777a') } else { if (k > 4) stroke(2.5, 'rgba(90,84,66,.35)'); stroke(2.2, steps ? '#c2bbab' : w.kind === 'asphalt' ? '#8d8c89' : w.kind === 'unknown' ? '#b3a88f' : '#c6beac') }
      if (steps && k > 4) { ctx.setLineDash([0.1, 0.32]); stroke(2.2, '#87806f'); ctx.setLineDash([]) }
    }
    ctx.lineCap = 'round'
  }
  /** A street or square for walking. Joints show only where the map says it is paved: a surface nobody named stays plain. */
  private plaza(ctx: Ctx, w: PackStreets['walks'][number], k: number) {
    const base = w.kind === 'asphalt' ? '#77787a' : w.kind === 'unknown' ? '#b3a88f' : '#b9b1a1', inks = w.kind === 'paved' && k > 6 ? [base, blocks(ctx, 'slabs')] : [base], [a, b] = [w.pts[0], w.pts[w.pts.length - 1]]
    ctx.beginPath(); for (const p of w.pts) ctx.lineTo(p[0], p[1])
    if (w.shape === 'square' && a[0] === b[0] && a[1] === b[1]) for (const ink of inks) { ctx.fillStyle = ink; ctx.fill() }
    else { ctx.lineCap = 'butt'; ctx.lineWidth = w.bikes === 'no' ? CLOSED : WALKED; for (const ink of inks) { ctx.strokeStyle = ink; ctx.stroke() } }
  }
  /** Soft spots on a grid of `cell` metres. Chance comes from the place, so neighbouring tiles agree at their edges. */
  private patches(ctx: Ctx, look: Look, [x0, y0, x1, y1]: Box, cell: number, alpha: number) {
    for (let i = Math.floor(x0 / cell) - 1; i <= Math.floor(x1 / cell) + 1; i++) for (let j = Math.floor(y0 / cell) - 1; j <= Math.floor(y1 / cell) + 1; j++) {
      const chance = rng(hash(`${i},${j},${cell}`)), x = (i + chance()) * cell, y = (j + chance()) * cell, r = cell * (0.3 + chance() * 0.45), turn = chance() * 3, flat = 0.5 + chance() * 0.5
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(1, flat); spot(ctx, 0, 0, r, rgb(look.patches[Math.floor(chance() * look.patches.length)]), alpha); ctx.restore()
    }
  }
  /** A square of fine marks, 6 m across, that repeats without a seam. */
  private grain(ctx: Ctx, kind: 'grass' | 'floor' | 'stone') {
    if (!ctx.canvas) return null // the ground's own pen (pen.ts): its surfaces are photographs and need no grain
    const had = this.grains.get(kind)
    if (had !== undefined) return had
    const n = 384, c = document.createElement('canvas'), chance = rng(hash(kind)); c.width = c.height = n
    const g = c.getContext('2d')!, inks = { grass: ['rgba(60,86,34,.34)', 'rgba(178,196,112,.3)', 'rgba(80,104,44,.3)'], floor: ['rgba(58,46,28,.4)', 'rgba(170,140,92,.36)', 'rgba(96,104,52,.3)'], stone: ['rgba(70,34,22,.42)', 'rgba(222,176,132,.3)', 'rgba(110,60,40,.36)'] }[kind]
    for (let i = 0; i < { grass: 3000, floor: 1500, stone: 420 }[kind]; i++) {
      const x = chance() * n, y = chance() * n, L = { grass: 5, floor: 6, stone: 26 }[kind] * (0.5 + chance()), a = kind === 'grass' ? 1.57 + (chance() - 0.5) * 1.3 : chance() * 6.283
      g.strokeStyle = inks[Math.floor(chance() * 3)]; g.lineWidth = kind === 'grass' ? 1 : 1 + chance() * 1.8
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) if (x + dx > -40 && x + dx < n + 40 && y + dy > -40 && y + dy < n + 40) { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * L, y + dy + Math.sin(a) * L); g.stroke() }
    }
    const p = ctx.createPattern(c, 'repeat'); p?.setTransform(new DOMMatrix().scale(6 / n)); this.grains.set(kind, p)
    return p
  }
}
