import { ACTIONS, type Action } from '../app/save.ts'
import { h } from './dom.ts'
import type { Screens } from './shell.ts'

const pretty = (c: string) => c.replace(/^Key|^Digit/, '').replace('Escape', 'Esc').replace(/^(Shift|Control)(Left|Right)$/, '$1').replace(/^Arrow/, 'Arrow ')
export function controls(s: Screens, said = '') {
  const { game, shell } = s, all = Object.keys(ACTIONS) as Action[]
  let stop = () => {} // forgets a key change that was started and not finished
  const keys = (a: Action) => [...new Set(game.controls.keysFor(a).map(pretty))].join(' or ')
  const change = (a: Action) => (e: Event) => {
    const el = e.currentTarget as HTMLButtonElement; stop(); el.textContent = 'Press a key'
    const take = (k: KeyboardEvent) => {
      k.preventDefault(); k.stopImmediatePropagation()
      if (/^(Control|Alt|Meta)/.test(k.code)) { el.textContent = 'Not that one: press another'; return }
      stop(); let told = ''
      if (k.code !== 'Escape' || a === 'pause') { for (const o of all) if (o !== a && game.controls.keysFor(o).includes(k.code)) { game.settings.keys[o] = game.controls.keysFor(o).filter((x) => x !== k.code); told = `${pretty(k.code)} was the key for ${ACTIONS[o].name}. That is now ${keys(o) || 'without a key'}.` } game.settings.keys[a] = [k.code] }
      game.store.write(); controls(s, told); shell.layer.querySelector<HTMLElement>(`[data-key="${a}"]`)?.focus()
    }
    addEventListener('keydown', take, true); stop = () => { removeEventListener('keydown', take, true); stop = () => {} }
    el.onblur = () => { if (el.isConnected) { stop(); el.textContent = 'Not changed' } }
  }
  shell.panel('controls', 'Controls', [h('p.small', {}, 'Press a key\'s button to change it. In menus: Tab and the arrow keys, or the d-pad or left stick; A chooses, B goes back, and the right stick scrolls.'),
    said ? h('p', { role: 'status' }, said) : null, h('table', {}, h('tr', {}, h('th', {}, 'Action'), h('th', {}, 'Keys'), h('th', {}, 'Gamepad')), ...all.map((a) => h('tr', {}, h('td', {}, ACTIONS[a].name), h('td', {}, h('button.key', { 'data-key': a, 'aria-label': `Change key for ${ACTIONS[a].name}, now ${game.controls.keysFor(a).map(pretty).join(' or ') || 'none'}`, onclick: change(a) }, keys(a) || 'None')), h('td.small', {}, ACTIONS[a].pad))))],
  [shell.button('Done', () => s.main(), 'main'), shell.button('Reset keys', () => { game.settings.keys = {}; game.store.write(); controls(s) })])
  shell.onLeave = () => stop()
}
