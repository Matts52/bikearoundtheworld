// How the screens look, measured in Chrome: what shows while waiting, the size and contrast of text, the ride's cards over panels, how many cards a ride has, and a wall held against (CHORE-13). It measures and does not judge.
// Usage: npm run play:looks -- [--out artifacts/looks] [--city saskatoon] [--prove]    Pictures go there. --prove puts each fault back and stops with an error if its check does not see it.
import { mkdirSync } from 'node:fs'
import type { Page } from 'playwright-core'
import sharp from 'sharp'
import { type Colour, colour, contrast, over, worst } from './contrast.ts'
import { gone, start, state } from './pages.ts'

const flag = (name: string, fallback: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }, out = flag('out', 'artifacts/looks'), city = flag('city', 'saskatoon'), prove = process.argv.includes('--prove')
/** The floors of FRQ-23, and FRQ-18's for a ride at 1280 by 720 with nothing happening. */
const FLOOR = { text: 16, contrast: 4.5, large: 3, edge: 3, share: 0.1, words: 15 }
mkdirSync(out, { recursive: true })
const { open, server, browser, problems } = await start(city), began = Date.now()
type Card = { name: string; box: [number, number, number, number]; words: number }
interface Text { text: string; size: number; bold: boolean; ink: string; grounds: string[]; shadow: boolean; box: [number, number, number, number] }
interface Seen { texts: Text[]; edges: { what: string; line: string; grounds: string[] }[]; cards: Card[]; panels: [number, number, number, number][] }
interface Moment { t: number; ride: boolean; cards: number; words: string }

/** Reads the page as it stands: every piece of text one can see with the grounds under it, the edges of switches, the ride's cards and the open panels. */
const read = (p: Page): Promise<Seen> => p.evaluate(() => {
  const clear = (e: Element) => { let o = 1; for (let x: Element | null = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); return o }
  const seen = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden' && !!e.getClientRects().length && clear(e) > 0.5 }
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] as [number, number, number, number] }
  /** The colours under a point of an element, the nearest first. A shade from side to side counts as strong as it is there. */
  const grounds = (e: Element, x: number) => { const all: string[] = []; for (let up: Element | null = e; up && up.id !== 'ui' /* below it lies the picture */; up = up.parentElement) {
    const s = getComputedStyle(up), n = (c: string) => Number(c.match(/rgba?\(([^)]*)\)/)?.[1].split(/[ ,/]+/)[3] ?? 1); if (n(s.backgroundColor) > 0) all.push(s.backgroundColor); if (n(s.backgroundColor) === 1) break
    if (s.backgroundImage.startsWith('linear-gradient(90deg') && up.matches('.paused')) { const r = up.getBoundingClientRect(), at = (x - r.left) / r.width, l = [...s.backgroundImage.matchAll(/(rgba?\([^)]*\))\s*([\d.]+)?/g)].map((m, i, a) => ({ c: m[1], at: m[2] ? Number(m[2]) / 100 : i / (a.length - 1) })), i = Math.max(0, l.findLastIndex((q) => q.at <= at)), a = l[i], b = l[i + 1] ?? a, k = b.at > a.at ? (at - a.at) / (b.at - a.at) : 0; all.push(a.c.replace(/rgba?\(([^)]*)\)/, (_, v: string) => { const [r0, g0, b0] = v.split(/[ ,/]+/); return `rgba(${r0}, ${g0}, ${b0}, ${n(a.c) + (n(b.c) - n(a.c)) * Math.min(1, k)})` })) }
  } return all }
  const texts: Text[] = []
  for (const e of document.querySelectorAll<HTMLElement>('#ui *')) {
    const own = e instanceof HTMLInputElement ? (e.matches('[type=text]') ? e.value || e.placeholder : '') : [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim()
    if (!own || e.closest('svg, option') || !seen(e)) continue
    const s = getComputedStyle(e), r = box(e); texts.push({ text: own.slice(0, 40), size: parseFloat(s.fontSize), bold: Number(s.fontWeight) >= 700, ink: s.color.replace(/rgba?\(([^)]*)\)/, (_, v: string) => { const [a, b, c, d = 1] = v.split(/[ ,/]+/).map(Number); return `rgba(${a}, ${b}, ${c}, ${d * clear(e)})` }), grounds: grounds(e, Math.min(r[2], innerWidth)), shadow: s.textShadow !== 'none', box: r })
  }
  const edges = [...document.querySelectorAll<HTMLElement>('.switch:not(:checked), .pick')].filter(seen).map((e) => ({ what: e.id || (e.getAttribute('aria-labelledby') ?? ''), line: getComputedStyle(e).boxShadow.match(/rgba?\([^)]*\)/)?.[0] ?? 'rgba(0, 0, 0, 0)', grounds: grounds(e.parentElement!, 0) }))
  const cards = [...document.querySelectorAll<HTMLElement>('.hud > *, .hud .mini, .hud .words')].filter((e) => !e.matches('.where') && seen(e)).map((e) => ({ name: e.className.toString() || e.tagName, box: box(e), words: (e.innerText.match(/[\p{L}\p{N}]+/gu) ?? []).length })).filter((c) => c.words || /mini|pause/.test(c.name))
  return { texts, edges, cards, panels: [...document.querySelectorAll<HTMLElement>('.menu.open, .paused, .lost, .sky, .plain, .world')].filter(seen).map(box) }
})
const inside = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

// ---------- The checks. Each gives back what is wrong.
const small = ({ texts }: Seen) => texts.filter((t) => t.size < FLOOR.text - 0.01).map((t) => `text of ${t.size.toFixed(1)} px: "${t.text}"`)
const strength = (grounds: string[]) => 1 - grounds.reduce((t, g) => t * (1 - colour(g)[3]), 1)
function faint({ texts, edges }: Seen): string[] {
  return [...texts.flatMap((t) => {
    const need = t.size >= 24 || (t.bold && t.size >= 18.66) ? FLOOR.large : FLOOR.contrast
    // On the picture itself there is no ground to work with: it needs a shadow, and `onPicture` measures a sample.
    if (strength(t.grounds) < 0.5) return t.shadow ? [] : [`no ground and no shadow: "${t.text}"`]
    const ratio = worst(colour(t.ink), t.grounds.map(colour)); return ratio < need ? [`contrast ${ratio.toFixed(1)}, not ${need}: "${t.text}"`] : []
  }), ...edges.flatMap((e) => { const ratio = worst(colour(e.line), e.grounds.map(colour)); return ratio < FLOOR.edge ? [`edge ${ratio.toFixed(1)}, not ${FLOOR.edge}: ${e.what}`] : [] })]
}
const covering = ({ cards, panels }: Seen) => cards.filter((c) => panels.some((b) => inside(c.box, b))).map((c) => `the ride's "${c.name}" shows with a panel open`)
const share = (cards: Card[], w: number, h: number) => cards.reduce((t, { box: [a, b, c, d] }) => t + (c - a) * (d - b), 0) / (w * h)
const crowded = ({ cards }: Seen, w: number, h: number) => { const s = share(cards, w, h), n = cards.reduce((t, c) => t + c.words, 0); return [...(s > FLOOR.share ? [`cards over ${(s * 100).toFixed(1)}% of the picture`] : []), ...(n >= FLOOR.words ? [`${n} words on the cards`] : [])] }
/** Every twentieth of a second from now on: is there a card of the ride, and are there words of a wait? */
const watch = (p: Page) => p.evaluate(() => {
  const w = window as unknown as { game?: { state: string; sky: { flight: { up: boolean } } }; moments: Moment[] }; w.moments = []; const seen = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].filter((e) => e.getClientRects().length && Number(getComputedStyle(e).opacity) > 0.3 && getComputedStyle(e).visibility !== 'hidden')
  const id = setInterval(() => { const ride = w.game?.state === 'riding'; w.moments.push({ t: performance.now(), ride, cards: seen('.hud > *').filter((e) => e.textContent || e.matches('.pause')).length, words: seen('.loading h2, .loading p').map((e) => e.textContent).join(' ') || (w.game?.sky.flight.up ? 'in flight' : '') }); if (ride) clearInterval(id) }, 50)
})
const waited = (p: Page) => p.evaluate(() => (window as unknown as { moments: Moment[] }).moments)
function idle(all: Moment[]): string[] {
  const bad: string[] = [], early = all.find((m) => !m.ride && m.cards); if (early) bad.push(`${early.cards} cards of the ride before there is a ride`)
  let since = all[0]?.t ?? 0, long = 0
  for (const m of all) { if (m.ride || m.words) since = m.t; long = Math.max(long, m.t - since) }
  if (long > 1000) bad.push(`${(long / 1000).toFixed(1)} s without a sign of work`)
  return bad
}
/** Up against the nearest wall with the pedal held by a real key. No note comes any more: the bars go round by themselves, and the bike has to come away. */
async function held(p: Page): Promise<string[]> {
  const from = await p.evaluate(() => {
    type G = { bike: { p: [number, number]; z: number; heading: number; v: number }; solid: { push(p: number[], r: number, z: number): { nx: number; ny: number } | null } }
    const { bike: b, solid } = (window as unknown as { game: G }).game
    for (let far = 1; far < 120; far += 0.4) for (let a = 0; a < 6.28; a += Math.min(0.4, 1.5 / far)) {
      const at = [b.p[0] + Math.cos(a) * far, b.p[1] + Math.sin(a) * far], hit = solid.push(at, 0.3, b.z); if (!hit) continue
      const x = at[0] + hit.nx * 1.4, y = at[1] + hit.ny * 1.4; if (solid.push([x, y], 0.8, b.z)) continue
      b.p[0] = x; b.p[1] = y; b.heading = Math.atan2(-hit.ny, -hit.nx); b.v = 0; return [x, y]
    }
    return null
  })
  if (!from) return ['no wall found to ride against']
  await p.keyboard.down('ArrowUp'); await p.waitForTimeout(5000); await p.keyboard.up('ArrowUp')
  const d = await p.evaluate(([x, y]) => { const { p } = (window as unknown as { game: { bike: { p: [number, number] } } }).game.bike; return Math.hypot(p[0] - x, p[1] - y) }, from)
  return d < 3 ? [`held against a wall: ${d.toFixed(1)} m in five seconds`] : []
}
/** Text on the picture itself: how it stands out from what is really behind it, shadow and all, in this one picture. Told, not failed on: the next street is another picture. */
async function onPicture(p: Page, seen: Seen): Promise<string> {
  await p.addStyleTag({ content: '#ui * { color: transparent !important }' }).then(async (tag) => {
    const { data, info } = await sharp(await p.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); await tag.evaluate((e) => (e as Element).remove())
    for (const t of seen.texts.filter((t) => strength(t.grounds) < 0.5)) {
      const ratios: number[] = [], [a, b, c, d] = t.box.map(Math.round)
      for (let y = Math.max(0, b); y < Math.min(info.height, d); y += 2) for (let x = Math.max(0, a); x < Math.min(info.width, c); x += 2) { const i = (y * info.width + x) * 3, ground: Colour = [data[i], data[i + 1], data[i + 2], 1]; ratios.push(contrast(over(colour(t.ink), ground), ground)) }
      if (ratios.length) found.push({ text: t.text, ratio: ratios.sort((x, y) => x - y)[Math.floor(ratios.length * 0.1)] })
    }
  })
  return found.splice(0).sort((a, b) => a.ratio - b.ratio).slice(0, 4).map((f) => `${f.ratio.toFixed(1)} "${f.text}"`).join(', ')
}
const found: { text: string; ratio: number }[] = []

const settled = async (p: Page) => { await p.waitForTimeout(500); await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity)) }
const say = (where: string, bad: string[]) => { for (const b of bad) problems.push(`${where}: ${b}`) }
/** Size, contrast and cards over panels, of the screen as it stands. */
async function look(p: Page, name: string): Promise<Seen> { await settled(p); const s = await read(p); say(name, [...small(s), ...faint(s), ...covering(s)]); await p.screenshot({ path: `${out}/${name}.png` }); return s }
/** One fault: the check must be quiet before, and speak after. */
async function fault(name: string, check: () => Promise<string[]>, put: () => Promise<unknown>, back: () => Promise<unknown>) {
  const before = await check(); await put(); const after = (await check()).filter((b) => !before.includes(b)); await back()
  if (after.length) console.log(`seen ${name}: ${after[0]}`); else problems.push(`the check does not see this fault: ${name}`)
}
const css = async (p: Page, content: string) => { const tag = await p.addStyleTag({ content }); return () => tag.evaluate((e) => (e as Element).remove()) }
const styled = async (p: Page, name: string, content: string, check: (s: Seen) => string[]) => { let away = async () => {}; await fault(name, async () => check(await read(p)), async () => { away = await css(p, content); await settled(p) }, () => away()) }

async function screens(name: string, size: [number, number], settings: object, first: boolean) {
  const p = await open(size, settings, first ? {} : { rodeBefore: true }), [w, h] = size
  await look(p, `${name}-world`); await p.getByRole('button', { name: 'Menu' }).click()
  for (const page of ['settings', 'controls', 'credits', 'about']) { await p.locator(`#menu-${page}`).click(); if (page === 'credits') await p.waitForFunction(() => document.querySelectorAll('.made li').length > 12); await look(p, `${name}-${page}`) }
  if (prove) {
    await p.locator('#menu-settings').click()
    await styled(p, 'small print of 13 px', '.small { font-size: .82rem }', small); await styled(p, 'grey words too faint', '.pick span { color: rgb(255 255 255 / .4) }', faint); await styled(p, 'a switch with no edge', '.switch { box-shadow: none }', faint)
    await fault('cards on the world map', async () => { await watch(p); await p.waitForTimeout(200); return idle(await waited(p)) }, () => p.evaluate(() => { const e = document.createElement('div'); e.className = 'hud'; e.id = 'fault'; e.innerHTML = '<div class="speed">0</div>'; document.getElementById('ui')!.append(e) }), () => p.evaluate(() => document.getElementById('fault')!.remove()))
  }
  await p.keyboard.press('Escape'); await watch(p); await p.locator(`.pin[data-city=${city}]`).click(); await state(p, 'riding'); const wait = await waited(p); say(`${name}, the wait`, idle(wait)); await gone(p)
  if (prove) { const silent = idle(wait.map((m) => ({ ...m, words: '' }))); if (silent.length) console.log(`seen a silent wait: ${silent[0]}`); else problems.push('the check does not see this fault: a silent wait') }
  const early = await look(p, `${name}-ride`), told = `${early.cards.length} cards, ${(share(early.cards, w, h) * 100).toFixed(1)}%, ${early.cards.reduce((t, c) => t + c.words, 0)} words`, thin = await onPicture(p, early)
  // Later, with nothing happening: the notes and the hints have gone.
  await p.waitForFunction(() => !document.querySelector('.line.up, .teach.up, .area.up'), undefined, { timeout: first ? 1 : 15_000 }).catch(() => {})
  if (!first) { await settled(p); const s = await read(p); console.log(`${name}, a later ride with nothing happening: ${s.cards.length} cards, ${(share(s.cards, w, h) * 100).toFixed(1)}%, ${s.cards.reduce((t, c) => t + c.words, 0)} words`); if (w === 1280 && h === 720) say(`${name}, riding`, crowded(s, w, h)) }
  console.log(`${name}, just started${first ? ', a first ride' : ''}: ${told}. Least contrast on the picture: ${thin}`)
  if (prove) { await fault('a crowd of cards', async () => crowded(await read(p), w, h), () => p.evaluate(() => { for (let i = 0; i < 4; i++) { const e = document.createElement('div'); e.className = 'fault'; e.style.cssText = 'position:absolute;width:300px;height:120px'; e.textContent = 'This street is busy, with four lanes'; document.querySelector('.hud')!.append(e) } }), () => p.evaluate(() => document.querySelectorAll('.fault').forEach((e) => e.remove()))) }
  if (!first) {
    say(`${name}, riding`, await held(p))
    // As it was before the bike slid along things: what it meets stops it, and nobody turns the bars.
    if (prove) await fault('a bike that sticks', () => held(p), () => p.evaluate(() => { const g = (window as unknown as { game: { bike: { v: number }; unjam(): void; against(): void } }).game; g.unjam = () => {}; g.against = () => { g.bike.v = 0 } }), () => p.evaluate(() => { const g = (window as unknown as { game: { unjam?: unknown; against?: unknown } }).game; delete g.unjam; delete g.against }))
  }
  await p.keyboard.press('Escape'); await state(p, 'paused'); await look(p, `${name}-paused`)
  if (prove) await styled(p, 'cards behind a panel', '.hud[hidden] { display: block !important }', covering)
  await p.getByText('More sources').click(); await look(p, `${name}-sources`); await p.getByText('More sources').click()
  await p.getByRole('button', { name: 'Map', exact: true }).click(); await state(p, 'map'); await p.waitForFunction(() => (window as unknown as { game: { sky: { flight: { way: string } } } }).game.sky.flight.way === 'over', undefined, { timeout: 30_000 }); await look(p, `${name}-city`)
  await p.getByRole('textbox').fill('broadway'); await p.locator('.sky .find button').first().waitFor(); await look(p, `${name}-search`); await p.getByRole('textbox').fill('qqqq'); await look(p, `${name}-nothing`)
  await p.context().close(); console.log(`     ${name}: looked at`)
}
let failed = ''
try { if (prove) await screens('proof', [1280, 720], {}, false); else { await screens('laptop', [1280, 720], {}, false); await screens('laptop-large', [1280, 720], { bigText: true }, true); await screens('phone', [390, 844], {}, false); await screens('wide', [1920, 1080], {}, true) } } catch (e) { failed = (e as Error).stack ?? String(e) }
await browser.close(); await server.close()
if (problems.length) console.error([...new Set(problems)].join('\n')); if (failed) console.error(failed)
console.log(`Pictures in ${out}, ${((Date.now() - began) / 1000).toFixed(0)} s`)
process.exit(problems.length || failed ? 1 : 0)
