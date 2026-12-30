// Starts the game in Chrome, rides a fixed route with the pilot, saves pictures and prints what happened.
// Usage: npm run play:shots -- [--keys] [--ride wiggle|shortest|lon,lat] [--every 15] [--for 60] [--webgl] [--window] [--city saskatoon] [--out artifacts/shots] [--query "a=b"]
//        npm run play:shots -- --tour   pictures of every screen and of the known hard places in the fidelity-check skill
//        --tour --only castro,title     only places or screens whose name holds one of these words; 'place-' is all places, no screens
// --weather own|clear|cloud|fog|snow|dust and --much 0.2..1 set the weather of the city shown.
// --light day|golden|fog|dusk and --quality low|medium|high set those choices first.
//        npm run play:shots -- --places   finds a cafe by name, rides to it, and takes the landmarks and some shop fronts
//        npm run play:shots -- --parks   every large park, without words on the screen
//        npm run play:shots -- --closeup   the rider, other cyclists and every kind of vehicle from close by
//        npm run play:shots -- --trees   every kind of tree side by side, in colour and in grey, and streets where the city records them
// --free lifts the 60 Hz limit, so frameMs shows the real cost of a frame. Compare it only with another --free run on the same machine.
// --keys holds W down instead of letting the bike ride by itself.
// Uses the installed Google Chrome. --window shows it: only then do frame times describe a player's machine.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from 'playwright-core'
import { createServer } from 'vite'

/** The known hard places, with the way to look (degrees, 0 east, 90 north). */
const PLACES: Record<string, [string, number, number, number][]> = {
  'sf-wiggle': [
  ['duboce-church', -122.42945, 37.76937, 172], ['steiner-waller', -122.43225, 37.7709, 85], ['scott-fell', -122.4354, 37.7731, 85], ['fell-divisadero', -122.4368, 37.77405, 172], ['panhandle', -122.4425, 37.77312, 172],
  ['market-octavia', -122.4238, 37.7715, 40], ['valencia-16th', -122.42178, 37.7646, 265], ['market-church', -122.4288, 37.7675, 40], ['alamo-square', -122.4326, 37.7761, 200], ['castro', -122.4349, 37.7625, 265], ['duboce-mural', -122.4279, 37.76948, 184],
  ['jfk-promenade', -122.4580, 37.7713, 180], ['blue-heron-lake', -122.4745, 37.7702, 200], ['ocean-beach', -122.5098, 37.7645, 175], ['irving-9th', -122.4664, 37.7641, 180], ['mission-24th', -122.4184, 37.7523, 90], ['twin-peaks', -122.4470, 37.7530, 60], ['cesar-chavez', -122.4180, 37.7482, 0],
  ['embarcadero-ballpark', -122.38791, 37.78459, 95], ['embarcadero-bridge', -122.3893, 37.7912, 110], ['ferry-building', -122.3931, 37.7940, 130], ['ferry-market', -122.3965, 37.7930, 40], ['embarcadero-pier15', -122.3985, 37.8010, 130], ['pier-39', -122.4085, 37.8080, 170], ['market-montgomery', -122.4022, 37.7887, 40], ['market-powell', -122.4080, 37.7842, 40], ['transamerica', -122.4050, 37.79655, -45], ['ferry-tower', -122.3952, 37.7941, 45], ['city-hall', -122.4168, 37.7788, 165], ['folsom-5th', -122.4040, 37.7799, 45], ['battery', -122.4003, 37.7945, 80], ['chinatown', -122.4061, 37.7942, 90], ['salesforce', -122.3968, 37.7887, 225], ['third-street-bridge', -122.3911, 37.7780, -50], ['broadway-tunnel', -122.4125, 37.7968, 180], ['stockton-tunnel', -122.4071, 37.7899, 90], ['coit-tower', -122.4090, 37.8003, 30], ['soma-freeway', -122.3985, 37.7845, 45], ['hyde-lombard', -122.4193, 37.8021, 60], ['harrison-rincon', -122.3915, 37.7866, 60], ['dolores-skyline', -122.4270, 37.7583, 45], ['twin-peaks-skyline', -122.4464, 37.7544, 45], ['mission-bay', -122.3885, 37.7690, 90],
  ],
  saskatoon: [
    ['2nd-avenue', -106.66399, 52.12851, 254], ['20th-street', -106.66745, 52.12603, 168],
    ['broadway-bridge', -106.6585, 52.1216, 125], ['broadway-walkway', -106.65945, 52.12235, 310], ['traffic-bridge', -106.6640, 52.1222, 300], ['university-bridge', -106.6485, 52.1300, 330], ['under-broadway-bridge', -106.6602, 52.1236, 30],
    ['five-corners', -106.6566, 52.1193, 90], ['broadway-10th', -106.65655, 52.1180, 90], ['meewasin-bessborough', -106.65737, 52.12594, 50], ['23rd-3rd', -106.6600, 52.1296, 180], ['spadina-20th', -106.6640, 52.1246, 60], ['idylwyld-trail', -106.6690, 52.1214, 0], ['8th-broadway', -106.6565, 52.1146, 180], ['19th-underpass', -106.6684, 52.12435, 180], ['downtown', -106.6640, 52.1246, 60], ['14th-bike-street', -106.6500, 52.1218, 0],
    ['8th-preston', -106.6226, 52.1147, 90], ['stonebridge', -106.6246, 52.0828, 90], ['rosewood', -106.5563, 52.0930, 90], ['briarwood-lake', -106.5653, 52.1072, 60], ['lakeview-pond', -106.5969, 52.0985, 90], ['eastview', -106.6098, 52.0971, 180], ['clarence-overpass', -106.6466, 52.0915, 180], ['taylor-overpass', -106.6062, 52.1046, 0], ['nutana-park', -106.6353, 52.1002, 180], ['briarwood', -106.5700, 52.1055, 90], ['cumberland-seam', -106.6353, 52.0945, 0],
  ],
  'new-york': [
    ['manhattan-bridge-path', -73.9921, 40.7101, 300], ['manhattan-bridge-foot', -73.9947, 40.7156, 0], ['brooklyn-bridge-path', -73.9975, 40.7066, 135], ['brooklyn-bridge-tower', -73.9990, 40.7078, 315], ['williamsburg-bridge-path', -73.9720, 40.7135, 340], ['under-manhattan-bridge', -73.9896, 40.7034, 150],
    ['chrystie-delancey', -73.9934, 40.7199, 240], ['1st-av-st-marks', -73.9845, 40.7272, 60], ['2nd-av-houston', -73.9907, 40.7235, 60], ['allen-delancey', -73.9900, 40.7186, 60], ['chinatown-mott-canal', -73.9983, 40.7167, 240], ['washington-square', -73.9973, 40.7308, 330],
    ['tompkins-square', -73.9817, 40.7265, 200], ['dumbo-water-st', -73.9893, 40.7031, 200], ['kent-avenue', -73.96658, 40.71512, 55], ['chrystie-two-way', -73.99249, 40.72081, 65], ['bedford-grand', -73.9612, 40.7149, 60], ['navy-yard-flushing', -73.9750, 40.6980, 0], ['fdr-drive', -73.9760, 40.7135, 60], ['bqe-park-av', -73.9720, 40.6966, 0], ['park-row', -74.0010, 40.7130, 45],
  ],
  baku: [
    ['azneft', 49.83545, 40.36255, 60], ['istiqlaliyyet-track', 49.83176, 40.36795, 300], ['azerbaycan-track', 49.83379, 40.37126, 110], ['bulbul-start', 49.84337, 40.37502, 290], ['hacibeyli-left-lane', 49.84748, 40.37325, 20], ['nizami-west', 49.83778, 40.37227, 20],
    ['old-city-lane', 49.83612, 40.36632, 90], ['neftciler-crossing', 49.83834, 40.36696, 250], ['28-may', 49.84922, 40.37987, 200], ['huseyn-climb', 49.82663, 40.36268, 250], ['seafront-towers', 49.84170, 40.36877, 200], ['crescent', 49.8622, 40.3746, 225], ['maiden-tower', 49.8376, 40.3655, 150],
  ],
}
/** Landmarks and shopping streets: where to stand, and which way to look. The camera is a few metres behind. */
const FRONTS: [string, number, number, number][] = [
  ['painted-ladies', -122.43315, 37.77622, -8], ['painted-ladies-street', -122.43289, 37.7759, 75], ['castro-theatre', -122.4352, 37.76178, 42], ['castro-street', -122.4351, 37.7613, 85], ['mission-dolores', -122.42604, 37.76418, 165], ['mission-dolores-street', -122.42623, 37.7634, 105],
  ['haight-shops', -122.4318, 37.7719, 190], ['valencia-shops', -122.4217, 37.7648, 265],
]
/** Streets where the city records many trees of one kind. */
const GROVES: [string, number, number, number][] = [
  ['dolores-palms', -122.42623, 37.7634, 85], ['duboce-park', -122.4329, 37.7694, 0],
]
const flag = (name: string, fallback = '') => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] ?? '' }
const has = (name: string) => process.argv.includes(`--${name}`)
const city = flag('city', 'sf-wiggle')
const out = flag('out', 'artifacts/shots'), every = Number(flag('every', '15')), length = Number(flag('for', '60'))
mkdirSync(out, { recursive: true })
const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', headless: !has('window'), args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', ...(has('free') ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] })
const problems: string[] = [], choices = { ...Object.fromEntries(['light', 'quality'].filter(has).map((k) => [k, flag(k)])), ...(has('much') ? { much: Number(flag('much')) } : {}), ...(has('weather') ? { weatherIn: { [city]: flag('weather') } } : {}) }
async function open() {
  // A context each, so pages opened side by side do not share a save.
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage()
  page.on('pageerror', (e) => problems.push(`error: ${e.message}`))
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`${m.type()}: ${m.text()}`) })
  if (Object.keys(choices).length) await page.addInitScript((s) => { if (!localStorage.getItem('bike-game')) localStorage.setItem('bike-game', JSON.stringify({ version: 1, settings: s })) }, choices)
  return page
}
const page = await open()
const shot = (name: string) => page.screenshot({ path: `${out}/${name}.png` })
const base = `${server.resolvedUrls!.local[0]}?city=${city}&seed=1${has('webgl') ? '&webgl' : ''}`, ready = (p: Page) => p.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 90_000 }), only = flag('only').split(',').filter(Boolean)
/** Looks at the landmarks from a standstill. */
async function places() {
  await page.goto(base); await ready(page)
  for (const [name, lon, lat, look] of FRONTS) {
    // From where a rider could stand, not only from the line a rider would ride. Cars are taken out so they do not hide what is being looked at.
    await page.evaluate(async ({ at: [lon, lat, look], shops }) => { const { game } = window as any, p = game.local([lon, lat]); document.querySelector('.layer')!.replaceChildren(); await game.begin(p, 'x', false, (look * Math.PI) / 180); await game.view.settle(p); if (!shops) { game.bike.p = p; game.bike.heading = (look * Math.PI) / 180 } game.traffic.vehicles.length = 0; game.view.cut() }, { at: [lon, lat, look], shops: name.endsWith('shops') })
    await page.waitForTimeout(900); await shot(`front-${name}`)
  }
}
/** Parks: from the nearest street or path, or from the spot itself where the name ends in top. */
const PARKS: [string, number, number, number][] = [
  ['panhandle', -122.4425, 37.77312, 172], ['mckinley', -122.44108, 37.77316, 183], ['buena-vista-east', -122.4392, 37.7699, 200], ['buena-vista-north', -122.4412, 37.7705, 230], ['alamo-square', -122.4327, 37.7765, 190], ['alamo-square-top', -122.4346, 37.7763, 200],
  ['duboce', -122.4325, 37.7694, 160], ['duboce-scott', -122.4350, 37.7699, 330], ['corona-heights-top', -122.43915, 37.76530, 228], ['corona-path-top', -122.4388, 37.7648, 60], ['dolores', -122.4262, 37.7614, 215], ['patricias-green', -122.42425, 37.77625, 165],
  ['golden-gate-east', -122.4577, 37.7717, 265], ['golden-gate-middle', -122.4835, 37.7700, 280], ['blue-heron-lake', -122.4735, 37.7690, 250], ['twin-peaks', -122.4470, 37.7530, 180], ['ocean-beach', -122.5106, 37.7625, 180],
]
/** Parks without words on the screen, so a critic can say which is which. Cars are taken out so they do not hide what is being looked at. */
async function parks() {
  await page.goto(base); await ready(page)
  for (const [name, lon, lat, look] of PARKS) {
    await page.evaluate(async ({ at: [lon, lat, look], free }) => { const { game } = window as any, p = game.local([lon, lat]), h = (look * Math.PI) / 180; document.querySelector('.layer')!.replaceChildren(); await game.begin(p, 'x', false, h); if (free) game.bike.p = p; game.bike.heading = h; await game.view.settle(game.bike.p); game.traffic.vehicles.length = 0; game.view.setLabels([]); game.view.setLabels = () => {}; game.view.cut() }, { at: [lon, lat, look], free: name.endsWith('-top') })
    await page.addStyleTag({ content: 'body * { visibility: hidden } #view { visibility: visible !important }' })
    await page.waitForTimeout(700); await shot(`park-${name}`)
  }
}
/** Every screen, one after another, in one page. */
async function screens() {
  await page.goto(base); await ready(page); await page.waitForTimeout(2500); await shot('1-title')
  if (only.length && !only.includes('screens')) return
  await page.evaluate(() => { const { game } = window as any; void game.begin(game.bike.p, 'x') }); await page.waitForFunction(() => (window as any).game.state === 'riding'); await page.waitForTimeout(1500)
  await page.keyboard.down('KeyW'); await page.waitForTimeout(3000); await page.keyboard.up('KeyW'); await shot('2-riding'); await page.keyboard.press('KeyV'); await page.waitForTimeout(800); await shot('3-other-view'); await page.keyboard.press('KeyV')
  await page.keyboard.press('KeyP'); await page.waitForTimeout(400); await shot('4-photo'); await page.keyboard.press('KeyP'); await page.keyboard.press('KeyM'); await page.waitForTimeout(800); await shot('5-map'); await page.keyboard.press('Escape')
  await page.waitForTimeout(300); if (await page.evaluate(() => (window as any).game.state === 'riding')) await page.keyboard.press('Escape'); await page.waitForTimeout(300); await shot('6-paused')
}
/** Screens and places side by side, three pages at a time: more would only fight over the graphics chip. */
async function tour() {
  const left = PLACES[city].filter(([name]) => !only.length || only.some((w) => `place-${name}`.includes(w))), wanted = !only.length || only.some((w) => w === 'title' || w === 'screens')
  const places = async () => { const p = await open(); for (let next = left.shift(); next; next = left.shift()) { const [name, lon, lat, look] = next; await p.goto(`${base}&ride=${lon},${lat}&look=${look}`); await ready(p); await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/place-${name}.png` }) } }
  await Promise.all([wanted ? screens() : places(), places(), places()])
}
/** Lines the movers up on a real street, stops the world and walks a camera round them. Placed for the picture: not how traffic behaves. */
async function closeup() {
  await page.goto(`${server.resolvedUrls!.local[0]}?seed=1&ride=-122.4425,37.77312&look=172${has('webgl') ? '&webgl' : ''}`)
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 90_000 })
  await page.keyboard.press('KeyV') // from behind: over the bars only the rider's arms are drawn
  await page.addStyleTag({ content: 'body * { visibility: hidden !important } #view, body > canvas { visibility: visible !important }' })
  await page.evaluate(() => {
    const g = (window as any).game, r = g.view.renderer, render = r.render.bind(r), w = window as any
    // `eye` and `at` are [ahead, left, up] in metres from the subject.
    r.render = (scene: any, camera: any) => {
      if (w.shoot && scene === g.view.scene) { // not the passes that finish the picture, which have a camera of their own
        const { p, h, eye, at, fov } = w.shoot, z = g.city.ground.height(p[0], p[1]), set = (o: number[]) => [p[0] + Math.cos(h) * o[0] - Math.sin(h) * o[1], z + o[2], -(p[1] + Math.sin(h) * o[0] + Math.cos(h) * o[1])]
        camera.position.set(...set(eye)); camera.fov = fov; camera.updateProjectionMatrix(); const t = set(at); camera.lookAt(t[0], t[1], t[2])
      }
      return render(scene, camera)
    }
  })
  const views: [string, number[], number[], number][] = [['back', [-3.4, 1.1, 1.7], [0, 0, 0.95], 36], ['side', [0.1, -3.6, 1.1], [0, 0, 0.92], 36], ['front', [3, -1.7, 1.5], [0, 0, 0.95], 36]]
  const look = async (name: string, eye: number[], at: number[], fov: number, kind = '') => {
    await page.evaluate(([eye, at, fov, kind]) => { const g = (window as any).game, v = kind ? g.traffic.vehicles.find((v: any) => v.show === kind) : g.bike; if (kind) { g.bike.p = [v.p[0] - Math.sin(v.heading) * 25, v.p[1] + Math.cos(v.heading) * 25]; g.traffic.time = Math.floor(g.traffic.time / 0.8) * 0.8 + 0.1 } /* the rider stands 25 m to the left, so full models show; indicators are lit */ g.wake() /* the game is paused, and would not draw */; (window as any).shoot = { p: v.p, h: v.heading, eye, at, fov } }, [eye, at, fov, kind] as const)
    await page.waitForTimeout(350); await shot(`close-${name}`)
  }
  const start = await page.evaluate(() => { const b = (window as any).game.bike; return { p: [...b.p], heading: b.heading } })
  for (const [name, eye, at, fov] of views) await look(`stopped-${name}`, eye, at, fov)
  await page.keyboard.down('KeyW'); await page.waitForTimeout(3000)
  // The camera holds on to the bike's own place, so it follows.
  for (const [name, eye, at, fov] of views) await look(`riding-${name}`, eye, at, fov)
  await page.keyboard.down('KeyA'); await page.waitForTimeout(250); await look('turning-back', views[0][1], views[0][2], 36); await page.keyboard.up('KeyA'); await page.keyboard.up('KeyW')
  await page.evaluate((b) => {
    const g = (window as any).game, t = g.traffic, h = b.heading, wanted = ['car', 'car', 'car', 'car', 'van', 'bus', 'bike', 'bike', 'bike']
    g.state = 'paused'
    const like = t.vehicles.find((v: any) => v.kind === 'car'), size: any = { car: [4.6, 1.8], van: [5.5, 2], bus: [12, 2.55], bike: [1.8, 0.6] }
    t.vehicles.length = 0
    wanted.forEach((kind, i) => { const p = [b.p[0] + Math.cos(h) * (14 + i * 13), b.p[1] + Math.sin(h) * (14 + i * 13)]; t.vehicles.push({ ...like, id: 9000 + i, kind, show: `${kind}${i}`, len: size[kind][0], width: size[kind][1], tint: [0.41, 0.56, 0.23, 0.77, 0.3, 0.1, 0.21, 0.62, 0.9][i], p, was: [...p], heading: h, wasHeading: h, v: kind === 'bike' ? 5 : 0, braking: i % 2 === 1, blink: i === 2 ? 1 : 0 }) })
  }, start)
  for (const [kind, k] of [['car0', 1], ['car1', 1], ['car2', 1], ['car3', 1], ['van4', 1.2], ['bus5', 2.2]] as const) {
    await look(`${kind}-front`, [5.4 * k, -3.6 * k, 1.8 * k], [0, 0, 0.7 * k], 40, kind); await look(`${kind}-back`, [-5.4 * k, 3.6 * k, 1.8 * k], [0, 0, 0.7 * k], 40, kind)
  }
  await look('car0-side', [0, -6.4, 1.2], [0, 0, 0.7], 42, 'car0'); await look('car2-side', [0, -6.4, 1.2], [0, 0, 0.7], 42, 'car2')
  for (const kind of ['bike6', 'bike7', 'bike8']) await look(`${kind}-side`, [1.6, -3.2, 1.4], [0, 0, 0.92], 36, kind)
}
/** Every kind of tree in rows, young to old, then real streets known for one kind. */
async function trees() {
  await page.goto(base); await ready(page)
  for (const [name, kinds, grey] of [['1', 0, false], ['2', 9, false], ['grey', 0, true], ['grey-2', 9, true]] as const) { await page.evaluate(async ([from, grey]) => { const url = '/scripts/tree-sheet.ts'; await (await import(url)).sheet(from, grey) }, [kinds, grey] as const); await shot(`trees-${name}`) }
  for (const [name, lon, lat, look] of GROVES) { await page.goto(`${base}&ride=${lon},${lat}&look=${look}`); await ready(page); await page.waitForTimeout(2500); await shot(`grove-${name}`) }
}
try {
  if (has('trees')) { await trees(); console.log(problems.length ? [...new Set(problems)].join('\n') : `Pictures are in ${out}`); throw null }
  if (has('places')) { await places(); console.log(problems.length ? [...new Set(problems)].join('\n') : `Pictures are in ${out}`); throw null }
  if (has('parks')) { await parks(); console.log(problems.length ? [...new Set(problems)].join('\n') : `Pictures are in ${out}`); throw null }
  if (has('closeup')) { await closeup(); console.log(problems.length ? [...new Set(problems)].join('\n') : `Pictures are in ${out}`); throw null }
  if (has('tour')) { await tour(); console.log(problems.length ? [...new Set(problems)].join('\n') : `Pictures are in ${out}`); throw null }
  const ride = flag('ride', 'wiggle'), t0 = Date.now()
  await page.goto(`${server.resolvedUrls!.local[0]}?city=${city}&ride=${ride}${has('keys') ? '' : '&auto'}${has('webgl') ? '&webgl' : ''}${flag('query') ? `&${flag('query')}` : ''}`)
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'yes', undefined, { timeout: 90_000 })
  const ready = Date.now() - t0, log: unknown[] = []
  await page.evaluate(() => { const gaps: number[] = ((window as any).gaps = []); let was = performance.now(); const tick = (now: number) => { gaps.push(now - was); was = now; requestAnimationFrame(tick) }; requestAnimationFrame(tick) })
  if (has('keys')) await page.keyboard.down('KeyW')
  for (let t = 0; t <= length; t += every) {
    if (t) await page.waitForTimeout(every * 1000)
    await page.screenshot({ path: `${out}/${String(t).padStart(3, '0')}.png` })
    const now = await page.evaluate(() => { const g = (window as any).game; return { state: g.state, street: g.hud.street, speed: +g.bike.v.toFixed(1), grade: Math.round(g.bike.grade * 100), signal: g.hud.signal?.light, metres: Math.round(g.ride?.metres ?? 0), vehicles: g.traffic.vehicles.length, people: g.traffic.people.list.length, notes: g.notes.map((n: any) => n.text) } })
    log.push({ t, ...now }); console.log(JSON.stringify({ t, ...now }))
  }
  const stats = await page.evaluate(() => { const g = (window as any).game, f = g.frames.slice().sort((a: number, b: number) => a - b); const w = (window as any).gaps.slice(5).sort((a: number, b: number) => a - b), at = (l: number[], q: number) => +l[Math.min(l.length - 1, Math.floor(l.length * q))].toFixed(1); return { backend: g.view.backend, ...g.view.info, scriptMs: { median: at(f, 0.5), p99: at(f, 0.99), worst: at(f, 1) }, frameMs: { median: at(w, 0.5), p95: at(w, 0.95), p99: at(w, 0.99), worst: at(w, 1), over33: w.filter((x: number) => x > 34).length }, frames: w.length, heapMB: Math.round(((performance as any).memory?.usedJSHeapSize ?? 0) / 1e6) } })
  const summary = { ready, ...stats, pack: 'see data/packs', problems: [...new Set(problems)].slice(0, 12) }
  writeFileSync(`${out}/log.json`, JSON.stringify({ summary, log }, null, 1))
  console.log(JSON.stringify(summary, null, 1))
} catch (error) { if (error) { console.error(error); process.exitCode = 1; await shot('failed').catch(() => {}) } } finally { await browser.close(); await server.close() }
process.exit()
