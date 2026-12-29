// What the look of the menus rests on and a browser is not needed for: contrast on the map of lines, and class names that mean one thing (CHORE-13). `npm run play:looks` measures the rest on the screen.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { colour, contrast, over, worst } from '../scripts/contrast.ts'
import { INK } from '../src/ui/mini.ts'

const dir = new URL('../src/ui/', import.meta.url), files = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(ts|css)$/.test(f)).map((name) => ({ name, text: readFileSync(new URL(name, dir), 'utf8') }))
/** Made in several places on purpose, and the same thing in all of them. */
const SHARED = new Set(['main', 'small', 'quiet', 'group', 'made', 'notice', 'set', 'scrolls', 'unchecked'])
/** Kinds a note can take: with a rule of its own such a word restyles the note (BUG-8). */
const KINDS = ['info', 'found', 'said']

/** Class names that one rule gives to two unlike things. */
function twoMeanings(sources: { name: string; text: string }[]): string[] {
  const css = sources.filter((f) => f.name.endsWith('.css')).map((f) => f.text).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, ''), code = sources.filter((f) => f.name.endsWith('.ts'))
  const made = new Map<string, Set<string>>(), states = new Set(KINDS), root = new Set<string>(), bad = new Set<string>()
  for (const { name, text } of code) {
    for (const [, list] of text.matchAll(/\bh\('\w+((?:\.[\w-]+)+)'/g)) for (const c of list.slice(1).split('.')) made.set(c, (made.get(c) ?? new Set()).add(name))
    for (const [, on, c] of text.matchAll(/([\w.!]+)\.classList\.(?:add|toggle)\('([\w-]+)'/g)) (/(documentElement|^root)$/.test(on) ? root : states).add(c)
  }
  for (const [, list] of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const selector of list.split(',')) {
    const parts = selector.trim().split(/[\s>+~]+/).map((p) => p.replace(/:[\w-]+(\([^)]*\))?|\[[^\]]*\]/g, '')), alone = parts.map((p) => p.match(/^\.([\w-]+)$/)?.[1])
    for (const c of alone) if (c && states.has(c) && !root.has(c)) bad.add(`.${c} is a state, and "${selector.trim()}" styles whatever has it`)
    const c = alone.at(-1); if (c && alone.filter(Boolean).length === 1 && parts.length === 1 && (made.get(c)?.size ?? 0) > 1 && !SHARED.has(c)) bad.add(`.${c} is made in ${[...made.get(c)!].join(' and ')}, and "${selector.trim()}" styles both`)
  }
  return [...bad]
}
test('one class name means one thing, and the check sees it when it does not', () => {
  assert.deepEqual(twoMeanings(files), [])
  // The faults it is for, put back: the note that was found in the look of a list, and the help over the city that took the look of the first rider's hints and could not be seen.
  assert.match(twoMeanings([...files, { name: 'x.css', text: '.found { padding: 1rem }' }]).join(), /\.found is a state/)
  assert.match(twoMeanings([...files.map((f) => ({ ...f, text: f.text.replace("h('p.ask'", "h('p.teach'") }))]).join(), /\.teach is made in/)
  assert.match(twoMeanings([...files, { name: 'x.css', text: '.plain p { top: 0 }' }]).join(), /\.plain is a state/)
})
test('lines on the small map stand out from every ground they cross, three to one, and so does the rider', () => {
  const thin = (ink: typeof INK) => [ink.small, ink.main, '#fff'].flatMap((line) => [ink.ground, ink.green, ink.water].map((g) => ({ line, g, ratio: contrast(over(colour(line), colour(g)), colour(g)) }))).filter((r) => r.ratio < 3)
  assert.deepEqual(thin(INK), []); assert.ok(thin({ ...INK, small: 'rgb(214 222 228 / .3)' }).length, 'faint lines are seen to be faint')
})
test('contrast is worked out as the guideline does', () => {
  assert.equal(contrast(colour('#fff'), colour('#000')), 21); assert.equal(contrast(colour('#777'), colour('#fff')).toFixed(2), '4.48')
  assert.ok(worst(colour('#fff'), [colour('rgb(0 0 0 / .5)')]) < 4.5, 'half dark over a white sky is not enough')
})
