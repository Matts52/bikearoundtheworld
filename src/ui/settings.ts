import { type Amount, AMOUNTS, DEFAULTS, type Life, LIFE, type Settings } from '../app/save.ts'
import { h } from './dom.ts'
import type { Screens } from './shell.ts'
import { choice, onOff, slider } from './widgets.ts'

/** Motor traffic, cyclists and people on foot, the same in Settings and on the pause screen. They work at once. */
export const life = (s: Screens) => (Object.keys(LIFE) as Life[]).map((k) => choice<Amount>(k, LIFE[k], AMOUNTS.map((a) => [a, a[0].toUpperCase() + a.slice(1)]), s.game.settings[k], (v) => s.game.setLife(k, v)))

/** Beside the street, not over it: every change shows there at once. */
export function settings(s: Screens) {
  const { game, shell } = s, v = game.settings, group = (name: string, ...rows: Node[]) => h('section.group', { 'aria-label': name }, h('h3', {}, name), ...rows)
  const set = <K extends keyof Settings>(k: K) => (x: Settings[K]) => { v[k] = x; game.store.write(); s.refresh() }
  const first = group('Ride', choice('bike', 'Your bike', [['electric', 'Electric'], ['ordinary', 'Ordinary']], v.bike, set('bike')), choice('effort', 'Your strength', [['easy', 'Relaxed'], ['steady', 'Steady'], ['strong', 'Strong']], v.effort, set('effort')),
    onOff('assist', 'Steering help', v.assist, set('assist')), choice('units', 'Units', [['mph', 'Miles'], ['km/h', 'Kilometres']], game.units, (x) => { game.store.setUnits(game.id, x); game.store.write(); s.refresh() }))
  first.dataset.first = ''
  // Dragging tells the street at once, and the save when the hand lets go.
  const live = (k: 'fov' | 'volume') => (x: number) => { v[k] = x }
  const sharp = ([1, 0.75, 0.5] as const).reduce<number>((a, b) => (Math.abs(b - v.sharpness) < Math.abs(a - v.sharpness) ? b : a), 1)
  shell.panel('settings', 'Settings', [first,
    group('Traffic and people', ...life(s), h('p.small', {}, 'How many there are is assumed, not counted. Stress levels always describe the real street and do not change with this.')),
    group('Comfort', onOff('calm', 'Reduced motion', v.calm, set('calm')), onOff('bigText', 'Larger text', v.bigText, set('bigText'))),
    group('Picture', choice('camera', 'Camera', [['behind', 'Behind'], ['near', 'Close'], ['eyes', 'Rider\'s eyes']], v.camera, (x) => { set('camera')(x); game.view.cut() }), slider('fov', 'Field of view', [50, 85, 1], v.fov, (x) => `${x}°`, live('fov'), () => game.store.write()),
      choice('sharpness', 'Detail', [[1, 'Sharp'], [0.75, 'Balanced'], [0.5, 'Fast']], sharp, set('sharpness')), onOff('labels', 'Names of landmarks ahead', v.labels, (x) => { set('labels')(x); game.label() }), onOff('shadows', 'Shadows', v.shadows, set('shadows'))),
    group('Sound', slider('volume', 'Volume', [0, 1, 0.05], v.volume, (x) => (x ? `${Math.round(x * 100)}%` : 'Off'), live('volume'), () => { game.store.write(); game.sound.start(); game.sound.muted = false; game.sound.volume = v.volume; if (v.volume) game.sound.pin() }))],
  [shell.button('Done', () => s.main(), 'main'), shell.button('Reset settings', () => { const { keys } = v; Object.assign(v, DEFAULTS, { kinds: [...DEFAULTS.kinds], unitsIn: {}, keys }); for (const k of Object.keys(LIFE) as Life[]) game.setLife(k, v[k]); s.refresh(); settings(s) })], true)
  game.choosing = true; shell.onLeave = () => { game.choosing = false; game.store.write() }
}
