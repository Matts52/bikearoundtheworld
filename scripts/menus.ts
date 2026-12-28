// Uses every menu in Chrome from end to end, once with keys alone and once with a simulated gamepad alone, then looks at each screen in several window sizes.
// Usage: npm run play:menus -- [--out artifacts/menus] [--only keys|gamepad|returning|found|cities|hidden|1280x720|saskatoon-1280x720|baku|baku-gamepad|baku-1280x720...]    Pictures go there. Stops with an error if a step fails, or if something is cut off or covered.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { chromium, type Browser, type Page } from 'playwright-core'
import { createServer } from 'vite'

const flag = (name: string, fallback = '') => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }, out = flag('out', 'artifacts/menus'), only = flag('only')
mkdirSync(out, { recursive: true })
// Without watching: a file saved meanwhile must not reload the page under test.
const server = await createServer({ server: { port: 5299, strictPort: false, hmr: false, watch: null }, logLevel: 'error' })
await server.listen()
const base = `${server.resolvedUrls!.local[0]}?seed=1`, problems: string[] = []
const browser: Browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] })
const SAVE = { version: 1, routes: [{ id: '1', name: 'Haight Street to Fell Street', mode: 'calm', stops: [[-122.4331, 37.76935], [-122.4354, 37.7731]], made: '2026-12-20T10:00:00Z' }], pins: [], ridden: [], found: ['Duboce Park'], rodeBefore: true,
  // A ride as it was saved before rides kept their route.
  rides: [{ id: '2', name: 'To the Panhandle', made: '2026-12-21T10:00:00Z', metres: 900, climb: 9, seconds: 200, byLevel: [300, 500, 100, 0], path: [[-122.42723, 37.76935], [-122.4300, 37.76935], [-122.4322, 37.7696], [-122.4322, 37.7709]], notes: [], done: true }], settings: { traffic: 'light', units: 'km/h' } }

/** Someone who has played Baku: a route across town by streets nobody can score, and a ride with metres of them. */
const BAKU = { ...SAVE, routes: [{ id: '1', name: 'Nizami küçəsi to Kiçik Qala küçəsi', mode: 'calm', city: 'baku', stops: [[49.8562, 40.3766], [49.8330, 40.3700]], made: '2026-12-20T10:00:00Z' }],
  rides: [{ id: '2', name: 'Nizami küçəsi', city: 'baku', made: '2026-12-21T10:00:00Z', metres: 900, climb: 9, seconds: 200, byLevel: [300, 100, 100, 0], open: 400, route: { mode: 'calm', stops: [[49.8562, 40.3766], [49.8330, 40.3700]] }, path: [[49.8562, 40.3766]], notes: [], done: true }] }
/** The same in Saskatoon, whose line of credits is the longest. */
const SASKATOON = { ...SAVE, routes: [{ id: '1', name: 'Over the river', mode: 'calm', city: 'saskatoon', stops: [[-106.65737, 52.12594], [-106.6564, 52.1199]], made: '2026-12-20T10:00:00Z' }], rides: [{ ...SAVE.rides[0], name: 'Over the river', city: 'saskatoon', path: [[-106.65737, 52.12594], [-106.6564, 52.1199]] }] }
async function open(size: [number, number], save?: object, before?: () => void, prepare?: (p: Page) => Promise<unknown>, more = '') {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] } }), page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => problems.push(`error: ${e.message}`)); page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
  if (save) await page.addInitScript((s) => { if (!localStorage.getItem('bike-game')) localStorage.setItem('bike-game', s) }, JSON.stringify(save))
  if (before) await page.addInitScript(before)
  await prepare?.(page)
  await page.goto(base + more); await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 25_000 })
  return page
}
const state = (p: Page) => p.evaluate(() => { const g = (window as any).game; return { state: g.state, cars: g.traffic.vehicles.length, traffic: [g.settings.cars, g.settings.bikes, g.settings.people].join(), name: g.ride?.name ?? '', route: !!g.route } })
const until = (p: Page, s: string) => p.waitForFunction((x) => (window as any).game.state === x, s, { timeout: 20_000 })
/** What has the focus, and whether a ring shows it. */
const focus = (p: Page) => p.evaluate(() => { const e = document.activeElement as HTMLElement, ring = e.matches('.pick input') ? e.nextElementSibling! : e; return { text: (e.textContent || (e as HTMLInputElement).value || e.id || e.tagName).trim(), id: e.id || (e as HTMLInputElement).name || '', ring: getComputedStyle(ring).outlineStyle !== 'none' || e.tagName === 'CANVAS', body: e === document.body } })
type Step = (move: string) => Promise<void>
/** Moves until what has the focus fits, and insists on seeing where it is on the way. */
async function reach(p: Page, step: Step, move: string, want: RegExp, most = 60) {
  for (let n = 0; n < most; n++) { const f = await focus(p); if (want.test(f.text) || want.test(f.id)) { assert.ok(f.ring, `no focus ring on ${f.text}`); return } await step(move) }
  assert.fail(`never reached ${want}; stopped at ${JSON.stringify(await focus(p))}`)
}

/** The whole way round: ride, pause, traffic, settings, controls, end, plan, save, ride a saved route in two presses. */
async function round(p: Page, kind: string, step: Step, on: string, next: string, ok: string, back: string, right: string, left: string) {
  const start = await focus(p); assert.match(start.text, /^Ride the Wiggle/); assert.ok(!start.body)
  await step(ok); await until(p, 'riding') // a new player: one press
  assert.ok((await state(p)).cars > 20)
  await step('pause'); await until(p, 'paused'); assert.equal((await focus(p)).text, 'Keep riding')
  for (const k of [/^cars$/, /^bikes$/, /^people$/]) { await reach(p, step, next, k); await step(left); await step(left) }
  let s = await state(p); assert.equal(s.traffic, 'off,off,off')
  await p.waitForFunction(() => { const t = (window as any).game.traffic; return t.vehicles.length + t.people.list.length === 0 }, undefined, { timeout: 4000 }) // gone while still paused
  await step(right); await step(right); s = await state(p); assert.equal(s.traffic, 'off,off,normal'); assert.ok(await p.evaluate(() => (window as any).game.traffic.people.list.length) > 20, 'people come back at once'); await step(left); await step(left)
  await reach(p, step, next, /^Settings$/); await step(ok); assert.match(await p.locator('#panel-title').innerText(), /Settings/)
  await reach(p, step, next, /^units$/); await step(right); assert.equal(await p.evaluate(() => (window as any).game.settings.units), 'km/h')
  await reach(p, step, next, /^calm$/); await step(kind === 'pad' ? ok : 'Space'); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('calm')), true)
  await reach(p, step, next, /^volume$/); await step(left); assert.ok(await p.evaluate(() => (window as any).game.settings.volume) < 0.6)
  await step(back); assert.match(await p.locator('#panel-title').innerText(), /Paused/, 'back leads from settings to the pause screen')
  await reach(p, step, next, /^Controls$/); await step(ok); await reach(p, step, next, /^Done$/); await step(ok)
  await reach(p, step, next, /^Map$/); await step(ok); await p.waitForSelector('.map'); await step(back); assert.match(await p.locator('#panel-title').innerText(), /Paused/, 'the map leads back to the pause screen')
  await step(back); await until(p, 'riding'); assert.ok(await p.locator('.missing').isVisible(), 'the ride says what is off')
  await step('pause'); await until(p, 'paused'); await reach(p, step, next, /^End ride$/); await step(ok); await until(p, 'title'); await p.waitForSelector('.title')
  // Plan by name alone.
  await reach(p, step, next, /^Plan a route/); await step(ok); await p.waitForSelector('.map'); assert.equal((await focus(p)).id, 'from')
  if (kind === 'keys') { await p.keyboard.type('scott haight'); await step(ok); assert.equal((await focus(p)).id, 'to'); await p.keyboard.type('alamo sq'); await step(ok) }
  else { await step(ok); await step(on); await step(on); await step(ok); assert.equal((await focus(p)).id, 'to'); await step(ok); for (let n = 0; n < 9; n++) await step(on); await step(ok) }
  assert.match((await focus(p)).text, /^Ride this$/, 'choosing both ends leads to Ride this')
  await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${kind}-planned.png` })
  await reach(p, step, next, /^Save$/); await step(ok); assert.match(await p.locator('.side [role=status]:not(:empty)').first().innerText(), /Saved/)
  await reach(p, step, next, /watch for|Why this/); await step(ok); assert.equal(await p.locator('.why').getAttribute('open'), '')
  await step(back); await p.waitForSelector('.title')
  await reach(p, step, next, /^Your routes and rides/); await step(ok); await p.waitForSelector('.list'); await reach(p, step, next, /, saved /); await step(ok); await until(p, 'riding'); assert.ok((await state(p)).route)
  await p.evaluate(() => (window as any).game.finish(true)); await until(p, 'arrived'); await reach(p, step, next, /^Done$/); await step(ok); await until(p, 'title')
  await p.reload(); await p.waitForFunction(() => document.documentElement.dataset.ready === 'yes'); s = await state(p); assert.equal(s.traffic, 'off,off,off', 'the choice survives a reload')
}
async function keys() {
  const p = await open([1280, 720])
  await round(p, 'keys', async (k) => { await p.keyboard.press(k === 'pause' ? 'Escape' : k); await p.waitForTimeout(40) }, 'ArrowDown', 'Tab', 'Enter', 'Escape', 'ArrowRight', 'ArrowLeft')
  await p.context().close(); console.log('ok   keys alone, 1280 by 720')
}
async function pad() {
  const p = await open([1280, 720], undefined, () => { const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; Object.assign(window, { pad }); navigator.getGamepads = () => [pad] as any })
  const press = async (n: number) => { for (const on of [true, false]) { await p.evaluate(([b, v]) => { (window as any).pad.buttons[b as number] = { pressed: v, value: v ? 1 : 0 } }, [n, on] as const); await p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))) } }
  await round(p, 'pad', (b) => press({ up: 12, down: 13, left: 14, right: 15, ok: 0, back: 1, pause: 9 }[b]!), 'down', 'down', 'ok', 'back', 'right', 'left')
  await p.context().close(); console.log('ok   simulated gamepad alone, 1280 by 720')
}

/** Everything one can press is inside the window sideways, dialogs fit, text is not cut, and the route is under nothing. */
async function fits(p: Page, where: string) {
  const bad = await p.evaluate(() => {
    const bad: string[] = [], W = innerWidth, H = innerHeight
    for (const e of document.querySelectorAll<HTMLElement>('#ui button, #ui input:not([type=file]), #ui summary, #ui .card')) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > W + 1)) bad.push(`${(e.textContent || e.id).slice(0, 30)} is cut off sideways`) }
    for (const e of document.querySelectorAll<HTMLElement>('.panel, .title, .side, .legend')) { const r = e.getBoundingClientRect(); if (r.top < -1 || r.bottom > H + 1) bad.push(`${e.className} is taller than the window`) }
    for (const e of document.querySelectorAll<HTMLElement>('.body, .side, .title')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`${e.className} scrolls sideways`)
    const { scout, game } = window as any, line = document.querySelector<HTMLElement>('#ui > .credit')!
    // A menu that the credits lie on has a button nobody can press.
    if (line.offsetHeight) for (const e of document.querySelectorAll<HTMLElement>(W > 900 ? '.foot button' : '.panel, .title')) { const r = e.getBoundingClientRect(), c = line.getBoundingClientRect(); if (r.width && r.left < c.right && c.left < r.right && r.bottom > c.top && r.top < c.bottom) bad.push(`the credits cover ${e.className || e.textContent}`) }
    if (document.querySelector('.map')) {
      const over = [...document.querySelectorAll('.side, .legend, .credit')].map((e) => ({ c: e.className, r: e.getBoundingClientRect() })), route = scout.chosen
      let n = 0; for (const q of route?.pts ?? []) { const [x, y] = scout.screen(q); if (x < 0 || y < 0 || x > W || y > H || over.some(({ r }) => x > r.left && x < r.right && y > r.top && y < r.bottom)) n++ }
      if (n) bad.push(`${n} points of the route are covered`)
    } else if (game.state === 'riding') {
      const all = [...document.querySelectorAll<HTMLElement>('.blade > *, .turn, .signal, .dials, .mini, .keys, .behind, .note')].filter((e) => e.offsetParent).map((e) => ({ c: e.className, r: e.getBoundingClientRect() }))
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => { if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) bad.push(`${a.c} and ${b.c} overlap`) }))
      if (game.city.graph.rules.facts?.signs.silence === 'unknown') { // where there is much to say: one note at a time, and none over the rider, seated or on foot
        const notes = [...document.querySelectorAll<HTMLElement>('.note')], cam = game.view.camera, b = game.bike, V = cam.position.constructor, cos = Math.cos(b.heading), sin = Math.sin(b.heading), at: [number, number][] = []
        for (const side of [-0.35, b.walking ? 0.8 : 0.35]) for (const up of [0, 1.75]) for (const f of [-0.9, 0.3]) { const v = new V(b.p[0] + cos * f - sin * side, b.z + up, -(b.p[1] + sin * f + cos * side)).project(cam); at.push([((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]) }
        const [x0, x1, y0, y1] = [Math.min(...at.map((q) => q[0])), Math.max(...at.map((q) => q[0])), Math.min(...at.map((q) => q[1])), Math.max(...at.map((q) => q[1]))]
        if (notes.length > 1) bad.push(`${notes.length} notes at once`)
        for (const n of notes) { const r = n.getBoundingClientRect(); if (r.left < x1 && x0 < r.right && r.top < y1 && y0 < r.bottom) bad.push(`a note lies over the rider: ${n.textContent!.slice(0, 40)}`) }
      }
      // The line of credits too, and none of it outside the window. In a wide one, a single line may lie on the lowest 4 px of a card, which are its border.
      { const c = document.querySelector('#ui > .credit')!.getBoundingClientRect(); if (c.left < 0 || c.right > W || c.bottom > H || c.height < 5) bad.push('the credits are cut off'); for (const { c: name, r } of all) if (r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom - (W > 900 ? 4 : 0)) bad.push(`the credits cover ${name}`) }
    }
    return bad
  })
  for (const b of new Set(bad)) problems.push(`${where}: ${b}`)
}
async function look(w: number, hgt: number, big = false, city = '') {
  const save = city === 'baku' ? BAKU : city ? SASKATOON : SAVE, p = await open([w, hgt], { ...save, settings: { ...SAVE.settings, ...(city ? { units: undefined } : {}), bigText: big, traffic: 'none' } }, undefined, undefined, city && `&city=${city}`), at = `${city && `${city}-`}${w}x${hgt}${big ? '-big' : ''}`
  const shot = async (name: string) => { await p.waitForTimeout(150); await fits(p, `${at} ${name}`); await p.screenshot({ path: `${out}/${at}-${name}.png` }) }, press = (name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' }).first().click()
  await p.waitForTimeout(700); if (city === 'baku') { // that nobody checked it, and how old the map is, is seen by who never scrolls
    const line = p.locator('.title .unchecked').first(); assert.match(await line.innerText(), /^Not checked on the street\. Map of \d+ \p{L}+ \d{4}\.$/u, `${at}: the short line`)
    if (!await line.evaluate((e) => { const r = e.getBoundingClientRect(), card = e.closest('.title')!, c = card.getBoundingClientRect(), seen = (x: number, y: number) => e.contains(document.elementFromPoint(x, y)); return card.scrollTop === 0 && r.top >= c.top && r.bottom <= Math.min(c.bottom, innerHeight) && seen(r.left + 20, r.top + 4) && seen(r.left + 20, r.bottom - 4) })) problems.push(`${at}: "Not checked on the street" is not seen without scrolling`)
  }
  await shot('1-title'); await press(/^Your routes/); await shot('2-library'); await press('Done')
  await press('Settings'); await shot('3-settings'); await press('Done'); await press('Controls'); await shot('4-controls'); await press('Done')
  await press(/^Plan a route/); await p.locator('#from').fill(city === 'baku' ? 'nizami' : city ? 'broadway' : 'church'); await shot('5-search'); await p.keyboard.press('Escape')
  await p.evaluate((far) => { const { scout, game } = window as any, r = game.route; scout.open(far ? far.map((q) => game.local(q)) : [r.stops[0], r.stops.at(-1)]) }, city ? save.routes[0].stops : null); await shot('6-compare')
  if (w >= 1280 && !big) { const r = (await p.getByRole('button', { name: 'Ride this' }).boundingBox())!; if (r.y + r.height > hgt - 16) problems.push(`${at}: Ride this is below the fold`) }
  await press('Ride this'); await until(p, 'riding'); await p.waitForTimeout(500)
  // The fullest the ride screen gets: a light, a car behind and a long note at once.
  await p.evaluate(() => { const g = (window as any).game; g.notes = []; g.say('That light was red. Wait behind the line: drivers with a green are not expecting you.', 'teach', 'x', 0); const on = (c: string, t: string) => { const e = document.querySelector<HTMLElement>(c)!; e.hidden = false; if (!e.textContent) e.append(t) }; on('.signal', 'Yellow light'); on('.behind', 'Car behind, 12 m') }); await shot('7-riding')
  if (city === 'baku') {
    // The longest there is to say at a crossing, with both names, while something else wants to be said: seated, then on foot.
    const said = await p.evaluate(async () => { const g = (window as any).game, { aloud, inUnits } = await import('/src/app/game.ts' as string); document.querySelector<HTMLElement>('.signal')!.hidden = document.querySelector<HTMLElement>('.behind')!.hidden = true
      const { crossingStress } = await import('/src/route/stress.ts' as string), all = g.city.graph.edges.flatMap((e: any) => [1, -1].map((d) => crossingStress(g.city.graph, e, d))).filter((x: any) => x?.short).map((x: any) => aloud({ kind: 'crossing', text: x.reason, short: x.short, once: x.once })) as string[]
      const long = all.map((t) => `Ahead: ${inUnits(t, g.units)}`).sort((a, b) => g.names.line(b).length + b.length - g.names.line(a).length - a.length)[0]; g.bike.v = 0; g.notes = []; g.locate = () => {}; g.told.clear(); g.say(long, 'watch', 'long', 0); g.holding = g.noteId; g.say('Found: a place nearby', 'found', 'y', 0); return long })
    assert.ok(said.split(' ').length < 46, `too long to read on the way: ${said}`)
    for (const walk of [false, true]) { await p.evaluate((w) => { (window as any).game.bike.walking = w }, walk); await p.waitForTimeout(700); assert.match(await p.locator('.notes').innerText(), /^Ahead: /, `${at}: the crossing comes first`); await shot(`7e-crossing${walk ? '-on-foot' : ''}`) }
    await p.evaluate(() => { const g = (window as any).game; g.bike.walking = false; g.holding = null })
    // The most words the street and turn cards get: both names, the longest there are, on a street nobody can score.
    await p.evaluate(() => { const g = (window as any).game, long = Object.keys(g.city.streets.names).filter((n) => g.names.under(n) && g.city.graph.edges.some((e: any) => e.src.name === n)).sort((a, b) => b.length - a.length)[0]; g.notes = []; g.locate = () => {}; g.progress = () => {}; Object.assign(g.hud, { street: long, grade: 0.02, gradeKnown: { how: 'estimate', band: 0.04 }, next: { text: `Turn left on ${long}. If ${long} has two lanes your way, get off and push across: the law bans that left from the saddle`, turn: 'left', metres: 120, street: long }, stress: { level: 4, low: 2, atLeast: true, reason: 'No speed limit on the map. Easy at 30 km/h, Hard at 60. No bike lane on the map: you share with cars. 2 lanes' } }) })
    await shot('7b-longest')
    await p.evaluate(() => { const { next } = (window as any).game.hud; (window as any).game.hud.next = { ...next, text: `Get off and push across, then right on ${next.street}. Its bikeway is on the far side`, turn: 'right' } }); await shot('7c-far-side')
    await p.evaluate(() => { const { next } = (window as any).game.hud; (window as any).game.hud.next = { ...next, text: `Get off and push across, then back along ${next.street}: the law bans riding it if two lanes go your way. The map shows no crossing here: use the nearest one you see`, turn: 'back' } }); await shot('7d-no-crossing')
  }
  await p.keyboard.press('Escape'); await shot('8-pause'); await press('Keep riding'); await p.evaluate(() => (window as any).game.finish(true)); await shot('9-arrived')
  await p.context().close(); console.log(`     looked at ${at}`)
}
/** What the critics of cycle 2 found, so it stays fixed. */
async function found() {
  const p = await open([1280, 720], SAVE), title = () => p.locator('#panel-title').innerText()
  await p.keyboard.press('ArrowDown'); assert.match((await focus(p)).text, /^Ride the Wiggle/, 'arrow keys move between buttons')
  await reach(p, async (k) => { await p.keyboard.press(k) }, 'ArrowDown', /^Settings$/); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); assert.equal((await focus(p)).text, 'Settings', 'back where one came from')
  await p.getByRole('button', { name: /^Your routes/ }).click(); await p.getByRole('button', { name: /^Delete/ }).click(); assert.equal((await focus(p)).text, 'Undo'); await p.keyboard.press('Enter'); assert.equal(await p.getByRole('button', { name: /^Delete/ }).count(), 1); await p.keyboard.press('Escape')
  await p.getByRole('button', { name: /^Plan/ }).click(); await p.keyboard.type('zzzz'); await p.keyboard.press('Escape'); assert.ok(await p.locator('.map').isVisible(), 'Escape empties the box first')
  await p.locator('#to').click(); await p.keyboard.press('Enter'); assert.equal(await p.locator('#to').inputValue(), '', 'Enter alone chooses nothing'); await p.keyboard.press('Escape')
  await p.locator('#from').click(); await p.keyboard.type('scott haight'); await p.keyboard.press('Tab'); assert.equal(await p.locator('#from').inputValue(), 'Scott Street and Haight Street'); assert.equal((await focus(p)).id, 'to')
  await p.keyboard.type('panhandle'); await p.getByRole('heading', { name: 'Plan a route' }).click(); await p.waitForSelector('.option'); assert.equal(await p.locator('#to').inputValue(), 'Panhandle', 'typed and left by mouse')
  await p.getByRole('button', { name: 'Start over' }).click(); await p.locator('#to').click(); await p.keyboard.type('the grind cafe'); await p.keyboard.press('Enter')
  assert.match(await p.locator('.side').innerText(), /Starting where the Wiggle does/, 'an end alone gets a start, and says so'); assert.match(await p.locator('.goal').innerText(), /The Grind Cafe[\s\S]*record of/, 'the place says how old its record is'); await p.screenshot({ path: `${out}/place.png` })
  // This route has missing facts away from its hardest part. Its card must say so while everything is closed.
  await p.evaluate(() => { const { scout, game } = window as any; scout.open([game.local([-122.447999, 37.771523]), game.local([-122.424659, 37.765692])]) }); assert.match(await p.locator('.option').first().innerText(), /facts are missing/)
  await p.getByRole('button', { name: 'Close' }).click(); await p.getByRole('button', { name: /^Ride the Wiggle/ }).click(); await until(p, 'riding')
  await p.keyboard.press('Escape'); assert.match(await title(), /Paused/); await p.getByRole('button', { name: 'End ride' }).click(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape')
  await until(p, 'title'); await p.waitForSelector('.title'); assert.equal((await state(p)).state, 'title', 'keys pressed while a ride ends start nothing')
  await p.context().close(); console.log('ok   what the critics found')
}
/** A returning player rides a saved route in two presses, and a ride saved by an older version can be ridden again. */
async function returning() {
  const p = await open([1280, 720], SAVE); assert.match((await focus(p)).text, /^Ride again: To the Panhandle/)
  await p.getByRole('button', { name: /^Your routes/ }).click(); await p.getByRole('button', { name: /^Haight Street to Fell Street/ }).click(); await until(p, 'riding')
  assert.deepEqual({ ...(await state(p)), cars: 0 }, { state: 'riding', cars: 0, traffic: 'light,light,normal', name: 'Haight Street to Fell Street', route: true })
  await p.context().close(); console.log('ok   a saved route in two presses; an older save opens')
}
/** The second city from an older save: its own ride, places, units and lists, and San Francisco as it was left. */
async function cities() {
  const p = await open([1280, 720], { ...SAVE, settings: { traffic: 'light', units: 'mph' } }), ready = async (id: string) => { await p.waitForFunction((x) => document.documentElement.dataset.ready === 'yes' && (window as any).game?.id === x, id, { timeout: 25_000 }); await p.waitForSelector('.title') }, title = () => p.locator('.title').innerText()
  await p.getByRole('button', { name: 'Saskatoon', exact: true }).click(); await ready('saskatoon'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/saskatoon-title.png` })
  assert.match(await title(), /Ride over the river[\s\S]* km/); assert.doesNotMatch(await title(), /Your routes|Ride again|Wiggle does| mi\b/, 'nothing of San Francisco here')
  await p.getByRole('button', { name: /^Plan/ }).click(); assert.doesNotMatch(await p.locator('.side').innerText(), /Haight/); await p.locator('#to').fill('remai modern'); await p.keyboard.press('Enter'); await p.waitForSelector('.option')
  assert.match(await p.locator('.side').innerText(), /Starting by the river/); assert.match(await p.locator('.credit').first().innerText(), /City of Saskatoon[\s\S]*Open Government Licence/); await p.screenshot({ path: `${out}/saskatoon-map.png` })
  await p.getByRole('button', { name: 'Save', exact: true }).click(); await p.getByRole('button', { name: 'Close' }).click()
  await p.getByRole('button', { name: 'Settings' }).click(); assert.ok(await p.locator('input[name=units]').nth(1).isChecked(), 'kilometres in Saskatoon'); await p.getByRole('button', { name: 'Done' }).click()
  await p.getByRole('button', { name: /^Your routes/ }).click(); assert.equal(await p.getByRole('button', { name: /^Delete/ }).count(), 1); assert.match(await p.locator('.panel').innerText(), /Remai Modern/); await p.getByRole('button', { name: 'Done' }).click()
  await p.getByRole('button', { name: 'New York', exact: true }).click(); await ready('new-york'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/new-york-title.png` })
  assert.match(await title(), /Ride over the Manhattan Bridge[\s\S]* mi\b/); assert.doesNotMatch(await title(), /Your routes|Ride again|Wiggle does| km\b/, 'nothing of the other cities here')
  await p.getByRole('button', { name: /^Plan/ }).click(); await p.locator('#to').fill('bedford grand'); await p.keyboard.press('Enter'); await p.waitForSelector('.option')
  assert.match(await p.locator('.credit').first().innerText(), /OpenStreetMap[\s\S]*NYC Open Data/); await p.screenshot({ path: `${out}/new-york-map.png` }); await p.getByRole('button', { name: 'Close' }).click()
  await p.reload(); await ready('new-york'); await p.getByRole('button', { name: 'San Francisco', exact: true }).click(); await ready('sf-wiggle')
  assert.match(await title(), /Ride again: To the Panhandle[\s\S]* mi/); await p.getByRole('button', { name: /^Your routes/ }).click(); const list = await p.locator('.panel').innerText(); assert.match(list, /Haight Street to Fell Street/); assert.doesNotMatch(list, /Remai/)
  await p.context().close(); console.log('ok   another city and back, each with its own routes, units and credits')
}
/** A hidden city: Saskatoon with the mark put on its settings as the page loads them, by someone who played it last. No button, open by its address, its saves kept, and back on the title once the mark is gone. */
async function hidden() {
  let marked = true, found = 0
  const p = await open([1280, 720], { ...SAVE, city: 'saskatoon' }, undefined, (page) => page.route('**/src/world/cities.ts*', async (r) => { const was = await r.fetch(), text = await was.text(), now = marked ? text.replace(/id: (["'])saskatoon\1,/, (m) => { found++; return `${m} hidden: true,` }) : text; await r.fulfill({ response: was, body: now, headers: { ...was.headers(), 'cache-control': 'no-store' } }) }))
  const ready = async (id: string) => { await p.waitForFunction((x) => document.documentElement.dataset.ready === 'yes' && (window as any).game?.id === x, id, { timeout: 25_000 }); await p.waitForSelector('.title') }, names = () => p.locator('.cities button').allInnerTexts(), on = () => p.locator('.cities button[aria-pressed=true]').innerText()
  await ready('sf-wiggle'); assert.equal(found, 1, 'the mark was put on'); assert.deepEqual(await names(), ['San Francisco', 'New York', 'Baku'], 'the plain address opens a city on offer'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/hidden-title.png` })
  await p.goto(`${base}&city=saskatoon`); await ready('saskatoon'); assert.equal(await on(), 'Saskatoon'); assert.deepEqual(await names(), ['San Francisco', 'Saskatoon', 'New York', 'Baku']); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/hidden-open.png` })
  await p.getByRole('button', { name: /^Plan/ }).click(); await p.locator('#to').fill('remai modern'); await p.keyboard.press('Enter'); await p.waitForSelector('.option'); await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.reload(); await ready('saskatoon'); await p.getByRole('button', { name: /^Your routes/ }).click(); await p.getByRole('button', { name: /Remai Modern/ }).first().click(); await until(p, 'riding')
  marked = false; await p.goto(`${base}&city=sf-wiggle`); await ready('sf-wiggle'); assert.deepEqual(await names(), ['San Francisco', 'Saskatoon', 'New York', 'Baku'], 'without the mark the button is back')
  await p.context().close(); console.log('ok   a hidden city: no button, open by its address with its saves, and back without the mark')
}
/** Baku by keys or by gamepad: what nobody knows is said, the names change everywhere at once and stay, and a street for walking tells what the map says. */
async function baku(kind: string) {
  const pads = () => { const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; Object.assign(window, { pad }); navigator.getGamepads = () => [pad] as any }
  const p = await open([1280, 720], undefined, kind === 'pad' ? pads : undefined, undefined, '&city=baku'), KEYS: Record<string, string> = { next: 'Tab', ok: 'Enter', back: 'Escape', right: 'ArrowRight', left: 'ArrowLeft', pause: 'Escape' }, PAD: Record<string, number> = { next: 13, ok: 0, back: 1, right: 15, left: 14, pause: 9 }
  const step: Step = async (m) => {
    if (kind === 'keys') { await p.keyboard.press(KEYS[m]); await p.waitForTimeout(40); return }
    for (const on of [true, false]) { await p.evaluate(([b, v]) => { (window as any).pad.buttons[b as number] = { pressed: v, value: v ? 1 : 0 } }, [PAD[m], on] as const); await p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))) }
  }
  const words = (at: string) => p.locator(at).innerText(), names = async (to: string) => { await reach(p, step, 'next', /^Settings$/); await step('ok'); await reach(p, step, 'next', /^names$/); await step(to); await step('back') }
  assert.match(await words('.title'), /Not checked on the street\. Map of [\s\S]*Baku here is what the map says/); assert.ok(await p.locator('.title .unchecked').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize)) >= 16, 'at the size of plain text')
  await reach(p, step, 'next', /^Ride to the Old City/); await step('ok'); await until(p, 'riding'); await p.waitForFunction(() => document.querySelector('.dials .grade small'), undefined, { timeout: 6000 }); assert.match(await words('.dials'), /about|under|not known/)
  // The same moment in three settings. The turn is put there, so that it is one onto a street with two names.
  const card = async () => { await p.evaluate(() => { const g = (window as any).game; g.locate(); g.hud.street = 'Nizami küçəsi'; g.hud.next = { text: 'Turn left on Nizami küçəsi', turn: 'left', metres: 80, street: 'Nizami küçəsi' }; g.state = 'riding' }); await p.waitForTimeout(25); return p.evaluate(() => [document.querySelector('.blade .name')!.textContent, document.querySelector('.turn')!.textContent].join(' | ')) }
  for (const [to, want] of [['', /^Nizami küçəsiNizami Street \| .*Turn left on Nizami küçəsiNizami Street/], ['right', /^Nizami küçəsi \| .*Turn left on Nizami küçəsi(?!Nizami)/], ['right', /^Nizami Street \| .*Turn left on Nizami Street/]] as [string, RegExp][]) {
    if (to) { await step('pause'); await until(p, 'paused'); await names(to); await step('back'); await until(p, 'riding') }
    let seen = ''; for (let n = 0; n < 12 && !want.test(seen); n++) seen = await card(); assert.match(seen, want)
  }
  await step('pause'); await until(p, 'paused'); await reach(p, step, 'next', /^End ride$/); await step('ok'); await until(p, 'title')
  await p.reload(); await p.waitForFunction(() => document.documentElement.dataset.ready === 'yes'); assert.equal(await p.evaluate(() => (window as any).game.settings.names), 'english', 'the names survive a reload')
  await reach(p, step, 'next', /^Plan a route/); await step('ok'); await p.waitForSelector('.map')
  if (kind === 'keys') { await p.keyboard.type('torgovaya'); await p.waitForTimeout(60); assert.match(await words('#from-list'), /Nizami Street and .*\s+Nizami küçəsi and .*, also Torgovaya, Crossing/); await step('back') }
  // The street in the middle, asked without a mouse.
  await p.evaluate(() => { const { scout, game } = window as any, l = game.city.streets.walks.find((x: any) => x.name === 'Nizami küçəsi' && x.shape === 'street').pts; if (!document.querySelector('.map')) return; const [x, y] = scout.middle(); scout.cam.k = 2; const q = [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]; scout.cam.x = q[0] - (x - scout.el.clientWidth / 2) / 2; scout.cam.y = q[1] + (y - scout.el.clientHeight / 2) / 2; scout.canvas.focus() })
  await step('ok'); assert.match(await words('.about'), /Nizami Street[\s\S]*A street for walking\. The map does not say whether bikes may ride here\. Routes go round it\.[\s\S]*OpenStreetMap, /)
  assert.match((await focus(p)).text, /^Go here$/); await step('ok'); assert.match(await words('.side'), /Not checked on the street[\s\S]*Map of /); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/baku-${kind}-planned.png` })
  await p.context().close(); console.log(`ok   Baku by ${kind === 'keys' ? 'keys' : 'simulated gamepad'} alone: the grade, three ways to name, and a street for walking`)
}
const SIZES = [[1280, 720], [1280, 720, true], [1024, 640], [768, 900], [600, 800], [390, 780]] as [number, number, boolean?][]
const sized = ([w, hgt, big]: typeof SIZES[number]) => `${w}x${hgt}${big ? '-big' : ''}`
const jobs = ([['keys', keys], ['gamepad', pad], ['returning', returning], ['found', found], ['cities', cities], ['hidden', hidden], ...SIZES.map((a): [string, () => Promise<void>] => [sized(a), () => look(...a)]),
  ...(existsSync('data/packs/saskatoon/pack.json') ? SIZES.filter(([w, , big]) => w !== 1024 && !big).map((a): [string, () => Promise<void>] => [`saskatoon-${sized(a)}`, () => look(a[0], a[1], a[2], 'saskatoon')]) : []),
  ...(existsSync('data/packs/baku/pack.json') ? [['baku', () => baku('keys')], ['baku-gamepad', () => baku('pad')], ...SIZES.map((a) => [`baku-${sized(a)}`, () => look(a[0], a[1], a[2], 'baku')])] : [])] as [string, () => Promise<void>][]).filter(([name]) => !only || name === only || (only === 'baku-all' && name.startsWith('baku')))
if (!jobs.length) { console.error(`Nothing is called ${only}`); process.exit(1) }
// Two at a time: each one draws the city.
await Promise.all([0, 1].map(async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await Promise.race([job[1](), new Promise<never>((_, no) => setTimeout(() => no(new Error('no end after 60 seconds')), 60_000).unref())]).catch((e: Error) => problems.push(`${job![0]}: ${e.message}\n${e.stack?.split('\n').filter((l) => /menus\.ts/.test(l)).slice(0, 3).join('\n')}`)) }))
await browser.close(); await server.close()
console.log(problems.length ? `FAIL\n${[...new Set(problems)].join('\n')}` : `ok   nothing cut off or covered. Pictures are in ${out}: look at them`)
process.exit(problems.length ? 1 : 0)
