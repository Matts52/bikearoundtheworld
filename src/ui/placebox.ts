// A box to type a street, a crossing or a place in, with a list to choose from.
import type { Named } from '../route/search.ts'
import type { CitySettings } from '../world/cities.ts'
import type { Names } from '../app/names.ts'
import { h, spoken } from './dom.ts'

let held = false
addEventListener('pointerdown', () => { held = true }, true); for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { held = false }, true)

export class PlaceBox {
  readonly el: HTMLElement
  readonly input: HTMLInputElement
  private list: HTMLUListElement
  private said = h('div.small', { role: 'status' })
  private found: Named[] = []
  private at = -1
  private was = ''
  private id: string

  constructor(id: string, label: string, hint: string, city: CitySettings, find: (text: string) => Named[], onPick: (n: Named | null, stay?: boolean) => void, names: Names) {
    // The box shows a name as the player reads it, and hands on the map's own.
    const say = (n: Named) => names.line(n.name)
    this.id = id
    this.list = h('ul.found' as 'ul', { id: `${id}-list`, role: 'listbox', 'aria-label': label, hidden: true })
    const pick = (i: number, stay = false) => { const n = this.found[i]; if (!n) return; this.was = say(n); this.input.value = say(n); this.close(); onPick(n, stay) }
    const search = () => {
      this.found = find(this.input.value); this.at = this.found.length && this.input.value.trim() ? 0 : -1
      this.list.replaceChildren(...this.found.map((n, i) => h('li', { id: `${id}-${i}`, role: 'option', onpointerdown: (e: Event) => e.preventDefault() /* keeps the typing place */, onclick: () => pick(i) }, ...spoken(names.pieces(n.name)), h('span', {}, n.detail))))
      this.list.hidden = !this.found.length; this.said.textContent = this.found.length || !this.input.value.trim() ? '' : `Nothing by that name here. The map covers only ${city.covers}. Try a street, two streets such as "${city.crossing}", or click the map.`
      this.mark()
    }
    this.input = h('input', { id, type: 'text', role: 'combobox', placeholder: hint, autocomplete: 'off', spellcheck: 'false', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': `${id}-list`,
      oninput: () => { if (!this.input.value.trim() && this.was) { this.was = ''; onPick(null) } search() },
      onclick: () => { if (this.list.hidden) { this.input.select(); if (!this.input.value) search() } },
      onkeydown: (e: KeyboardEvent) => {
        const open = !this.list.hidden, step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
        if (step) { e.preventDefault(); if (!open) { const kept = this.input.value; if (kept === this.was) this.input.value = ''; search(); this.input.value = kept; this.at = this.found.length ? 0 : -1 } else this.at = (this.at + step + this.found.length) % this.found.length; this.mark() }
        else if (e.key === 'Enter') { e.preventDefault(); if (open) pick(this.at) }
        else if (e.key === 'Tab' && !e.shiftKey && this.unsaid()) { e.preventDefault(); pick(this.at) }
        else if (e.key === 'Escape' && (open || this.input.value !== this.was)) { e.preventDefault(); e.stopPropagation(); this.close(); this.said.textContent = ''; this.input.value = this.was }
      },
      // Left without choosing: what was typed counts as its best match. With none it stays, with the reason beside it.
      onblur: () => {
        const n = this.unsaid() ? this.found[this.at] : null
        this.close()
        if (!n) return
        this.was = say(n); this.input.value = say(n)
        // Redrawing while the mouse is down would swallow the click that is under way.
        if (held) addEventListener('pointerup', () => setTimeout(() => onPick(n, true)), { once: true }); else onPick(n, true)
      } })
    this.el = h('div.place', {}, h('label', { for: id }, label), this.input, this.list, this.said)
  }
  /** Something was typed, not chosen yet, and it has a match. */
  private unsaid() { return this.at >= 0 && !!this.input.value.trim() && this.input.value !== this.was }
  show(name: string) { this.said.textContent = ''; this.was = name; this.input.value = name }
  private close() { this.list.hidden = true; this.at = -1; this.mark() }
  private mark() {
    this.input.setAttribute('aria-expanded', String(!this.list.hidden));[...this.list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === this.at)))
    if (this.at >= 0 && !this.list.hidden) { this.input.setAttribute('aria-activedescendant', `${this.id}-${this.at}`); this.list.children[this.at]?.scrollIntoView({ block: 'nearest' }) } else this.input.removeAttribute('aria-activedescendant')
  }
}
