// Places on the map: search by name, choose which kinds show, and say what is known about one.
import type { Game } from '../app/game.ts'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { findPlaces, type Kind, KINDS, type Place } from '../world/places.ts'
import { h, metres } from './dom.ts'

const said = (p: Place) => p.what[0].toUpperCase() + p.what.slice(1)
/** A date as people write it: 10 July 2026. */
const written = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
export const record = (p: Place) => h('div.small', {}, h('a', { href: `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[p.id[0]]}/${p.id.slice(1)}`, target: '_blank', rel: 'noreferrer' }, 'OpenStreetMap'), `, record of ${written(p.date)}. Places close and move, so it may not be there now.`)
export const story = (p: Place) => p.why ? h('p', {}, `${p.why.text} `, h('a.small', { href: p.why.source, target: '_blank', rel: 'noreferrer' }, 'Source')) : null

/** What a click on a place shows, before what can be done there. */
export function placeFacts(game: Game, p: Place) {
  return [h('h3', {}, p.name), h('div.small', {}, `${said(p)}${p.address ? `, ${p.address}` : p.street ? `, on ${p.street}` : ''}${p.find ? (game.wasFound(p) ? '. You found it' : '. Not found yet') : ''}`), story(p), p.kind === 'park' && game.city.data.dates.parkTrees ? h('div.small', {}, `Trees in parks: place, height and width from a USGS laser survey of ${written(game.city.data.dates.parkTrees)}. Their kinds are assumed.`) : null, p.door ? null : h('div.small', { role: 'status' }, 'No route goes here: the streets beside it lead off this map.'), record(p)].filter((x) => x !== null)
}

/** Marks and names for the kinds that are switched on. Returns what was drawn, so a click can find it. */
export function drawPlaces(ctx: CanvasRenderingContext2D, game: Game, o: { w: number; h: number; k: number; at: (p: Vec) => Vec; free: (x: number, y: number, rw: number, rh: number) => boolean; text: (s: string, x: number, y: number, font: string, colour: string) => void; picked: Place | null }): { p: Place; x: number; y: number }[] {
  const on = new Set<Kind>(game.settings.kinds), drawn: { p: Place; x: number; y: number }[] = [], rank = (p: Place) => (p === o.picked ? 0 : p.why ? 1 : p.find ? 2 : 3)
  for (const p of inOrder(game, rank, o.picked)) {
    if (!on.has(p.kind) && p !== o.picked) continue
    const big = p === o.picked || !!p.why
    // Close in there is room for shops; from far off only what helps to find the way.
    if (!big && o.k < (p.find ? 0.75 : p.kind === 'stop' || p.kind === 'park' ? 1 : 1.5)) continue
    const [x, y] = o.at(p.p)
    if (x < -10 || y < -10 || x > o.w + 10 || y > o.h + 10) continue
    const kind = KINDS[p.kind], r = p === o.picked ? 11 : 8
    if (!o.free(x, y, r - 1, r - 1) && p !== o.picked) continue
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = kind.colour; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke()
    ctx.fillStyle = '#fff'; ctx.font = `700 ${r + 2}px system-ui`; ctx.fillText(kind.mark, x, y + 0.5); drawn.push({ p, x, y })
    const name = p.find && game.wasFound(p) ? `${p.name} ✓` : p.name, half = name.length * 3.2
    if ((big || p.find || o.k > 2) && (o.free(x, y + r + 9, half, 6) || p === o.picked)) o.text(name, x, y + r + 9, '600 12px system-ui', kind.colour)
  }
  return drawn
}
let order: { picked: Place | null; list: Place[] } | null = null
/** The picked place first, then those with a story. The order only changes when the pick does. */
function inOrder(game: Game, rank: (p: Place) => number, picked: Place | null): Place[] {
  if (!order || order.picked !== picked) order = { picked, list: game.city.streets.places.slice().sort((a, b) => rank(a) - rank(b)) }
  return order.list
}

/** The search box and the switches. Built once, so typing is not disturbed when the panel around it changes. */
export class Finder {
  readonly el: HTMLElement
  readonly box: HTMLInputElement
  private list = h('div.found', { role: 'group', 'aria-label': 'Places found' })
  private none = h('p.small', { role: 'status', hidden: true })
  constructor(game: Game, on: { near: () => Vec; pick: (p: Place) => void; away: () => void }) {
    const show = () => {
      const near = on.near(), hits = findPlaces(game.city.streets.places, this.box.value, near), typed = this.box.value.trim()
      this.none.hidden = !typed || hits.length > 0; this.none.textContent = `Nothing on this map fits “${typed}”. It may be missing from the map data, or outside this area.`
      this.list.replaceChildren(...hits.map((p) => h('button', { onclick: () => { this.box.value = p.name; this.list.replaceChildren(); on.pick(p) } }, h('b', {}, p.name), h('span.small', {}, `${said(p)}${p.address ? `, ${p.address}` : p.street ? `, ${p.street}` : ''}, ${metres(dist(p.p, near), game.settings.units)} away`))))
    }
    this.box = h('input', { id: 'find', type: 'search', placeholder: 'Cafe, park, toilets, a name', autocomplete: 'off', spellcheck: false, oninput: show, onkeydown: (e: KeyboardEvent) => {
      const first = this.list.querySelector('button')
      if (e.key === 'Enter' && first) { e.preventDefault(); first.click() } else if (e.key === 'ArrowDown' && first) { e.preventDefault(); first.focus() } else if (e.key === 'Escape') { e.preventDefault(); if (this.box.value) { this.box.value = ''; show() } else on.away() }
    } })
    this.list.onkeydown = (e) => {
      const all = [...this.list.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement)
      if (e.key === 'ArrowDown') { e.preventDefault(); all[Math.min(all.length - 1, i + 1)]?.focus() } else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? all[i - 1] : this.box).focus() }
    }
    const kinds = h('details', {}, h('summary', {}, 'Places shown on the map'), h('div.kinds', {}, ...(Object.keys(KINDS) as Kind[]).map((k) => {
      const b = h('button.kind', { 'aria-pressed': game.settings.kinds.includes(k), onclick: () => { const on = game.settings.kinds.includes(k); game.settings.kinds = on ? game.settings.kinds.filter((x) => x !== k) : [...game.settings.kinds, k]; b.setAttribute('aria-pressed', String(!on)); game.store.write() } }, h('i', { style: `background:${KINDS[k].colour}`, 'aria-hidden': true }, KINDS[k].mark), KINDS[k].name)
      return b
    })), h('p.small', {}, 'Zoom in to see shops and names.'))
    this.el = h('div.finder', {}, h('label', { for: 'find' }, 'Find a place'), this.box, this.list, this.none, kinds)
  }
  clear() { this.box.value = ''; this.list.replaceChildren(); this.none.hidden = true }
}
