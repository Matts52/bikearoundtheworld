import { DEFAULTS, LIGHTS, type Settings } from '../app/save.ts'
import { h } from './dom.ts'
import type { Screens } from './shell.ts'
import { choice, onOff, slider } from './widgets.ts'

/** The traffic choice, the same in Settings and on the pause screen. It works at once. */
export const traffic = (s: Screens, note = '') => choice<Settings['traffic']>('traffic', 'Traffic', [['none', 'Off'], ['light', 'Light'], ['normal', 'Normal'], ['heavy', 'Heavy']], s.game.settings.traffic, (v) => s.game.setTraffic(v), note)

/** Beside the street, not over it: every change shows there at once. */
export function settings(s: Screens) {
  const { game, shell } = s, v = game.settings, group = (name: string, ...rows: Node[]) => h('section.group', { 'aria-label': name }, h('h3', {}, name), ...rows)
  const set = <K extends keyof Settings>(k: K) => (x: Settings[K]) => { v[k] = x; game.store.write(); s.refresh() }
  const first = group('Ride', choice('bike', 'Your bike', [['electric', 'Electric'], ['ordinary', 'Ordinary']], v.bike, set('bike')), choice('effort', 'Your strength', [['easy', 'Relaxed'], ['steady', 'Steady'], ['strong', 'Strong']], v.effort, set('effort')),
    onOff('assist', 'Steering help', v.assist, set('assist')), choice('units', 'Units', [['mph', 'Miles'], ['km/h', 'Kilometres']], v.units, set('units')))
  first.dataset.first = ''
  // Dragging tells the street at once, and the save when the hand lets go.
  const live = (k: 'fov' | 'volume') => (x: number) => { v[k] = x }
  shell.panel('settings', 'Settings', [first,
    group('Traffic and people', traffic(s, 'Cars and other cyclists. Their numbers are our guess, and stress levels always describe the real street. There is nobody on foot in the game yet.')),
    group('Comfort', onOff('calm', 'Reduced motion', v.calm, set('calm')), onOff('bigText', 'Larger text', v.bigText, set('bigText'))),
    group('Picture', choice('camera', 'Camera', [['behind', 'Behind'], ['near', 'Close'], ['eyes', 'Rider\'s eyes']], v.camera, (x) => { set('camera')(x); game.view.cut() }), slider('fov', 'Field of view', [50, 85, 1], v.fov, (x) => `${x}°`, live('fov'), () => game.store.write()),
      choice('light', 'Light', LIGHTS, v.light, set('light')), choice('quality', 'Detail', [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], v.quality, set('quality'), `Automatic picks for this machine: ${game.picked} at the moment. Low is the fastest.`), onOff('labels', 'Names of landmarks ahead', v.labels, (x) => { set('labels')(x); game.label() })),
    group('Sound', slider('volume', 'Volume', [0, 1, 0.05], v.volume, (x) => (x ? `${Math.round(x * 100)}%` : 'Off'), live('volume'), () => { game.store.write(); game.sound.start(); game.sound.muted = false; game.sound.volume = v.volume; if (v.volume) game.sound.pin() }))],
  [shell.button('Done', () => s.main(), 'main'), shell.button('Reset settings', () => { const { keys } = v; Object.assign(v, DEFAULTS, { kinds: [...DEFAULTS.kinds], keys }); game.setTraffic(v.traffic); s.refresh(); settings(s) })], true)
  game.choosing = true; shell.onLeave = () => { game.choosing = false; game.store.write() }
}
