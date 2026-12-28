import { keyName } from '../app/input.ts'
import { ACTIONS, type Action } from '../app/save.ts'
import { h } from './dom.ts'
import type { Desk, Page } from './side.ts'

let said = ''
/** Every action with its key and its button. Press a key to change it. */
export function controls(d: Desk): Page {
  const { store } = d, { keys } = store.data.settings, all = Object.keys(ACTIONS) as Action[]
  // As `Controls.keysFor`: a key given to another action is no longer among an action's own.
  const of = (a: Action) => keys[a] ?? ACTIONS[a].keys.filter((k) => !all.some((o) => o !== a && keys[o]?.includes(k)))
  const shown = (a: Action) => [...new Set(of(a).map(keyName))].join(' or ')
  let stop = () => {} // forgets a key change that was started and not finished
  const change = (a: Action) => (e: Event) => {
    const el = e.currentTarget as HTMLButtonElement; stop(); el.textContent = 'Press a key'
    const take = (k: KeyboardEvent) => {
      k.preventDefault(); k.stopImmediatePropagation()
      if (/^(Control|Alt|Meta)/.test(k.code)) { el.textContent = 'Not that one: press another'; return }
      stop()
      if (k.code !== 'Escape' || a === 'pause') {
        for (const o of all) if (o !== a && of(o).includes(k.code)) { keys[o] = of(o).filter((x) => x !== k.code); said = `${keyName(k.code)} was the key for ${ACTIONS[o].name}. That is now ${shown(o) || 'without a key'}.` }
        keys[a] = [k.code]
      }
      store.write(); d.again(); document.querySelector<HTMLElement>(`[data-key="${a}"]`)?.focus()
    }
    addEventListener('keydown', take, true); stop = () => { removeEventListener('keydown', take, true); stop = () => {} }
    el.onblur = () => { if (el.isConnected) { stop(); el.textContent = shown(a) || 'None' } }
  }
  const el = h('div', {}, h('p.small', {}, 'Press a key to change it. The mouse turns the view and its wheel moves it; hold the right button to pedal. On a touch screen, hold to ride, slide to steer and pull down to brake; a second finger turns the view.'),
    said ? h('p.told', { role: 'status' }, said) : null,
    h('table', {}, h('tr', {}, h('th', {}, 'Action'), h('th', {}, 'Key'), h('th', {}, 'Gamepad')), ...all.map((a) => h('tr', {}, h('td', {}, ACTIONS[a].name), h('td', {}, h('button.key', { 'data-key': a, 'aria-label': `Change the key for ${ACTIONS[a].name}, now ${shown(a) || 'none'}`, onclick: change(a) }, shown(a) || 'None')), h('td.small', {}, ACTIONS[a].pad)))),
    h('button.quiet', { onclick: () => { store.data.settings.keys = {}; store.write(); d.again() } }, 'Reset keys'))
  said = ''
  return { el, leave: () => stop() }
}
