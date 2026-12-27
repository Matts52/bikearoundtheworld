// A box to type a street, a crossing or a place in, with a list to choose from.
import type { Named } from '../route/search.ts'
import { h } from './dom.ts'

export class PlaceBox {
  readonly el: HTMLElement
  readonly input: HTMLInputElement
  private list: HTMLUListElement
  private said = h('div.small', { role: 'status' })
  private found: Named[] = []
  private at = -1
  private was = ''
  private id: string

  constructor(id: string, label: string, hint: string, find: (text: string) => Named[], onPick: (n: Named | null) => void) {
    this.id = id
    this.list = h('ul.found' as 'ul', { id: `${id}-list`, role: 'listbox', 'aria-label': label, hidden: true })
    const pick = (i: number) => { const n = this.found[i]; if (!n) return; this.was = n.name; this.input.value = n.name; this.close(); onPick(n) }
    const search = () => {
      this.found = find(this.input.value); this.at = this.found.length && this.input.value.trim() ? 0 : -1
      this.list.replaceChildren(...this.found.map((n, i) => h('li', { id: `${id}-${i}`, role: 'option', onpointerdown: (e: Event) => e.preventDefault() /* keeps the typing place */, onclick: () => pick(i) }, n.name, h('span', {}, n.detail))))
      this.list.hidden = !this.found.length; this.said.textContent = this.found.length || !this.input.value.trim() ? '' : 'Nothing by that name here. Try a street, two streets such as "haight scott", or click the map.'
      this.mark()
    }
    this.input = h('input', { id, type: 'text', role: 'combobox', placeholder: hint, autocomplete: 'off', spellcheck: 'false', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': `${id}-list`,
      oninput: () => { if (!this.input.value.trim() && this.was) { this.was = ''; onPick(null) } search() },
      onclick: () => { if (this.list.hidden) { this.input.select(); if (!this.input.value) search() } },
      onkeydown: (e: KeyboardEvent) => {
        const open = !this.list.hidden, step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
        if (step) { e.preventDefault(); if (!open) { const kept = this.input.value; if (kept === this.was) this.input.value = ''; search(); this.input.value = kept; this.at = this.found.length ? 0 : -1 } else this.at = (this.at + step + this.found.length) % this.found.length; this.mark() }
        else if (e.key === 'Enter') { e.preventDefault(); if (open) pick(Math.max(0, this.at)) }
        else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); this.close(); this.input.value = this.was }
      },
      // Left without choosing: back to what was chosen.
      onblur: () => { this.close(); this.said.textContent = ''; this.input.value = this.was } })
    this.el = h('div.place', {}, h('label', { for: id }, label), this.input, this.list, this.said)
  }
  show(name: string) { this.was = name; this.input.value = name }
  private close() { this.list.hidden = true; this.at = -1; this.mark() }
  private mark() {
    this.input.setAttribute('aria-expanded', String(!this.list.hidden));[...this.list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === this.at)))
    if (this.at >= 0 && !this.list.hidden) { this.input.setAttribute('aria-activedescendant', `${this.id}-${this.at}`); this.list.children[this.at]?.scrollIntoView({ block: 'nearest' }) } else this.input.removeAttribute('aria-activedescendant')
  }
}
