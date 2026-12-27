// Our own switches, choices and sliders. Underneath they are the browser's, so keys, labels and screen readers work as people expect.
import { h } from './dom.ts'

/** Pick one of a few. All of them can be seen, and left and right move between them. */
export function choice<T extends string | number>(id: string, label: string, options: [T, string][], now: T, set: (v: T) => void, note = '') {
  return h('div.set', {}, h('span', { id: `${id}-name` }, label), h('div.pick', { role: 'radiogroup', 'aria-labelledby': `${id}-name`, 'aria-describedby': note ? `${id}-note` : undefined },
    ...options.map(([v, text]) => h('label', {}, h('input', { type: 'radio', name: id, checked: v === now, onchange: () => set(v) }), h('span', {}, text)))),
  note ? h('p.small', { id: `${id}-note` }, note) : null)
}
export function onOff(id: string, label: string, now: boolean, set: (on: boolean) => void) {
  return h('label.set', { for: id }, h('span', {}, label), h('input.switch', { id, type: 'checkbox', role: 'switch', checked: now, onchange: (e: Event) => set((e.target as HTMLInputElement).checked) }))
}
export function slider(id: string, label: string, [min, max, step]: [number, number, number], now: number, say: (v: number) => string, set: (v: number) => void, done: () => void = () => {}) {
  const shown = h('output', { for: id }, say(now)), bar = h('input', { id, type: 'range', min, max, step, 'aria-valuetext': say(now), oninput: () => { const v = Number(bar.value); shown.textContent = say(v); bar.setAttribute('aria-valuetext', say(v)); set(v) }, onchange: done })
  bar.value = String(now)
  return h('div.set', {}, h('label', { for: id }, label), h('span.slide', {}, bar, shown))
}
