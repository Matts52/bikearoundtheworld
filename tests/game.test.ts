// The free ride, its keys and its save, without a screen.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/app/game.ts'
import { Controls } from '../src/app/input.ts'
import { ACTIONS, Store } from '../src/app/save.ts'
import { projection } from '../src/geo/coords.ts'
import { dist } from '../src/geo/polyline.ts'
import { type Input, REST } from '../src/sim/bike.ts'
import { wander } from '../src/sim/way.ts'
import { load, skip, tile } from './load.ts'

const box = (was: Record<string, string> = {}) => ({ was, getItem: (k: string) => was[k] ?? null, setItem: (k: string, v: string) => { was[k] = v } }) as unknown as Storage & { was: Record<string, string> }
const place = (lon: number, lat: number) => projection(load().info.origin).toLocal(lon, lat)
const START = place(-122.42723, 37.76935)
const open = (store = new Store(box())) => {
  Object.assign(globalThis, { window: { addEventListener() {} } })
  const g = new Game(load(), store, 1, tile); Object.assign(g.settings, { cars: 'off', bikes: 'off', people: 'off' })
  g.view = { settle: async () => {}, raise() {}, raze() {}, rise() {}, setLabels() {}, cut() {}, draw() {} } as unknown as Game['view']
  return g
}
const go = (g: Game, seconds: number, input: Partial<Input> = { pedal: 1 }) => { for (let i = 0; i < seconds * 60; i++) g.step({ ...REST, ...input }) }
/** Keys as the page would send them. */
const keyboard = (store = new Store(box())) => {
  const heard: Record<string, ((e: unknown) => void)[]> = {}, c = new Controls({ addEventListener: (k: string, f: (e: unknown) => void) => { (heard[k] ??= []).push(f) } } as unknown as Window, () => store.data.settings)
  const send = (type: string) => (code: string) => { for (const f of heard[type] ?? []) f({ code, preventDefault() {} }) }
  c.riding = true
  return { c, down: send('keydown'), up: send('keyup') }
}

test('riding keys: pedal, brake, steer, stand, hop, wheelie, skid, no hands, and both ways to press most', () => {
  const { c, down, up } = keyboard(), held = (code: string) => { down(code); let i = c.read(1 / 60); for (let k = 0; k < 60; k++) i = c.read(1 / 60); up(code); return i }
  for (const k of ['KeyW', 'ArrowUp']) assert.ok(held(k).pedal > 0.9, k)
  for (const k of ['KeyS', 'ArrowDown']) assert.ok(held(k).brake > 0.9, k)
  assert.ok(held('KeyA').steer > 0.5); assert.ok(held('KeyD').steer < -0.5); assert.ok(held('ArrowLeft').steer > 0.5)
  assert.ok(held('ShiftLeft').stand); assert.ok(held('Space').hop); assert.ok(held('KeyX').wheelie); assert.ok(held('KeyC').skid); assert.ok(held('KeyZ').hands)
  const all = Object.values(ACTIONS).flatMap((a) => a.keys); assert.equal(new Set(all).size, all.length, 'no key does two things')
})
test('the other keys ask for the bell, the view, labels, photo, the map, the street and the menu, and can be changed', () => {
  const store = new Store(box()); store.data.settings.keys.bell = ['KeyG']
  const { c, down } = keyboard(store), got: string[] = []; c.onAction = (a) => got.push(a)
  for (const k of ['KeyB', 'KeyG', 'KeyV', 'KeyH', 'KeyP', 'KeyM', 'KeyR', 'Escape']) down(k)
  assert.deepEqual(got, ['bell', 'view', 'hide', 'photo', 'map', 'street', 'pause'])
})
test('the gamepad rides and looks: triggers pedal and brake, the left stick steers, the right looks', () => {
  const { c } = keyboard(), buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })), axes = [-1, 0, 1, 0], was = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [{ connected: true, mapping: 'standard', buttons, axes }] } })
  try {
    buttons[7] = { pressed: true, value: 1 }; let i = REST as Input; for (let k = 0; k < 60; k++) { c.poll(); i = c.read(1 / 60); c.turnView(1 / 60, false, false) }
    assert.ok(i.pedal > 0.9 && i.steer > 0.5); assert.ok(Math.abs(c.orbit.yaw) > 0.5)
  } finally { if (was) Object.defineProperty(globalThis, 'navigator', was) }
})
test('the view drifts back behind a moving rider after a few seconds, and stays put when standing still', () => {
  const { c } = keyboard(), wait = (s: number, moving: boolean) => { for (let i = 0; i < s * 60; i++) c.turnView(1 / 60, moving, false) }
  c.orbit.yaw = 1.5; wait(20, false); assert.ok(Math.abs(c.orbit.yaw - 1.5) < 0.01)
  wait(10, true); assert.ok(Math.abs(c.orbit.yaw) < 0.05, `${c.orbit.yaw}`)
})
/** Controls with a picture to drag on. */
function hand(change: (s: Store['data']['settings']) => void = () => {}) {
  const store = new Store(box()); change(store.data.settings); const { c } = keyboard(store), heard: Record<string, (e: unknown) => void> = {}
  c.attach({ style: {}, setPointerCapture() {}, addEventListener: (k: string, f: (e: unknown) => void) => { heard[k] = f } } as unknown as HTMLElement)
  const send = (type: string) => (x: number, y = 0, buttons = 1) => heard[type]({ type, pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX: x, clientY: y, timeStamp: 0, preventDefault() {} })
  return { c, down: send('pointerdown'), move: send('pointermove'), up: send('pointerup'), wait: (frames: number) => Array.from({ length: frames }, () => { const was = c.orbit.yaw; c.turnView(1 / 60, false, false); return c.orbit.yaw - was }) }
}
test('the view turns the way the hand drags, without steps', () => {
  const { c, down, move, wait } = hand(); down(0); move(100, -50); const [a, b] = wait(2); assert.ok(a < 0 && b < 0 && b > a, 'right looks right, spread over frames')
  wait(30); assert.ok(Math.abs(c.orbit.yaw + 0.3) < 0.001, `${c.orbit.yaw}`); assert.ok(Math.abs(c.orbit.pitch - 0.15) < 0.001, `up looks up: ${c.orbit.pitch}`)
})
test('a drag that is let go looks ahead again, also when the bike stands still, and never swings past', () => {
  for (const calm of [false, true]) {
    const { c, down, move, up, wait } = hand((s) => { s.calm = calm }); down(0); move(300, 60); wait(300); assert.ok(Math.abs(c.orbit.yaw + 0.9) < 0.001, 'held, it stays'); up(300)
    const back = wait(calm ? 240 : 150); assert.ok(back.every((d) => d >= 0)); assert.ok(back[0] < 0.01, 'it sets off gently'); assert.ok(Math.abs(c.orbit.yaw) < 0.05 && c.orbit.yaw <= 0 && Math.abs(c.orbit.pitch) < 0.05, `${c.orbit.yaw}`)
  }
})
test('taking hold stops a view on its way back, and a lost window lets go', () => {
  const { c, down, move, up, wait } = hand(); down(0); move(300); wait(30); up(300); wait(30); down(300); assert.equal(wait(1)[0], 0); c.release(); wait(150); assert.ok(Math.abs(c.orbit.yaw) < 0.05)
})
test('the first button lets go of the view while the second still pedals', () => {
  const { c, down, move, wait } = hand(); down(0); move(300); wait(30); move(300, 0, 2); wait(150); assert.ok(Math.abs(c.orbit.yaw) < 0.05)
})
test('in photo mode the view stays where the hand left it', () => {
  const { c, down, move, up, wait } = hand(); c.riding = false; c.photo = true; down(0); move(300); wait(30); up(300); wait(300); assert.ok(Math.abs(c.orbit.yaw + 0.9) < 0.001)
})
test('behind the rider, a hand that comes back from the end of the tilt moves the view at once', () => {
  const { c, down, move, wait } = hand((s) => { s.camera = 'behind' }); down(0, 0); move(0, -900); wait(60); const top = c.orbit.pitch; assert.ok(top > 0.5 && top < 0.62); move(0, -880); wait(20); assert.ok(c.orbit.pitch < top - 0.05)
})
test('one speed everywhere: a sidewalk, a park and the wrong way slow nobody', { skip }, async () => {
  const g = open(), top = async (lon: number, lat: number) => { await g.begin(place(lon, lat), 'x'); go(g, 6); return g.bike.v }
  const road = await top(-122.42723, 37.76935)
  // Along the street, and the same street from the other side of its kerb line, against the traffic.
  await g.begin(START, 'x'); const b = g.bike, e = g.on!.edge, side = e.section.left + 1.5, q = e.line.place(e.trimA + 3, side), z = b.z
  b.p = [...q.p]; b.heading = q.heading; b.z = z; b.v = road; go(g, 1); assert.ok(g.bike.v > road - 1.5, `${g.bike.v.toFixed(1)} beside the road, ${road.toFixed(1)} on it`)
  assert.equal(g.notes.filter((n) => n.kind === 'info').length, 0, 'and nobody lectures')
})
test('riding into things never sticks: after ten seconds of only pedalling, the bike still gets along', { skip }, async () => {
  const g = open()
  for (const heading of [0.3, 1.2, 2.2, 3, 4, 5.2]) {
    await g.begin(START, 'x'); g.bike.heading = heading; go(g, 10); const at = [...g.bike.p] as [number, number], far = g.bike.odometer; go(g, 5)
    assert.ok(g.bike.odometer - far > 3 || dist(at, g.bike.p) > 3, `stuck heading ${heading}`)
  }
})
test('R puts the rider on the nearest street, standing, with the ride going on', { skip }, async () => {
  const g = open(); await g.begin(START, 'x'); go(g, 5)
  const metres = g.ride!.metres; g.bike.p = [g.bike.p[0] + 14, g.bike.p[1] + 14]; g.act('street')
  const s = g.snap(g.bike.p)!; assert.ok(dist(s.p, g.bike.p) < s.edge.section.left + 0.5, 'on the street'); assert.equal(g.bike.v, 0)
  assert.equal(g.state, 'riding'); go(g, 4); assert.ok(g.ride!.metres > metres + 8)
})
test('photo mode holds the world still, lets go with P or Escape, and V and H are kept', { skip }, async () => {
  const g = open(); await g.begin(START, 'x'); go(g, 3); g.act('photo'); assert.equal(g.state, 'photo'); assert.ok(g.controls.photo)
  const at = [...g.bike.p]; for (let t = 0; t < 2000; t += 16) g.frame(t); assert.deepEqual(g.bike.p, at)
  g.act('pause'); assert.equal(g.state, 'riding'); g.act('photo'); g.act('photo'); assert.equal(g.state, 'riding')
  const was = [g.settings.camera, g.settings.labels]; g.act('view'); g.act('hide'); assert.notDeepEqual([g.settings.camera, g.settings.labels], was)
  const asked: string[] = []; g.onMenu = (w) => asked.push(w); g.act('map'); g.act('pause'); assert.deepEqual(asked, ['map']); assert.equal(g.state, 'paused')
})
test('a brush with someone on foot is a word and a jolt, and on it goes', { skip }, async () => {
  const g = open(); g.settings.people = 'normal'; await g.begin(START, 'x'); go(g, 4)
  const w = g.traffic.people.list[0], b = g.bike; b.v = 5; w.p = [b.p[0] + Math.cos(b.heading) * 1.2, b.p[1] + Math.sin(b.heading) * 1.2]; w.z = b.z; w.going = false
  const at = [...b.p] as [number, number]; go(g, 1); assert.ok(g.notes.some((n) => n.kind === 'said')); assert.ok(dist(at, g.bike.p) > 2); assert.equal(g.state, 'riding')
})
test('the ride by itself wanders the same way for the same seed, and streets ridden are known after a reload', { skip }, async () => {
  const c = load(), a = wander(c, START, 0, 7)!, b = wander(c, START, 0, 7)!; assert.deepEqual(a.pts, b.pts); assert.notDeepEqual(wander(c, START, 0, 8)!.pts, a.pts)
  const store = new Store(box()), g = open(store); await g.begin(START, 'x'); assert.ok(g.ridePilot([START, place(-122.4344, 37.772)])); go(g, 60)
  assert.ok(g.ride!.metres > 200, `${g.ride!.metres} m`); g.keepRide(); g.keepRide()
  assert.equal(store.data.rides.length, 1); assert.ok(Math.abs(store.data.metres - g.ride!.metres) < 1, 'counted once'); assert.deepEqual(open(store).explored(), g.explored()); assert.ok(g.explored().done > 0.1)
})
test('saving: an old save still opens without its routes, two tabs keep each other\'s rides, and trouble is said out loud', () => {
  const ride = (id: string) => ({ id, name: id, made: '2026-01-01T00:00:00Z', metres: 100, climb: 0, seconds: 9, path: [] as [number, number][] })
  const was = box({ 'bike-game': JSON.stringify({ version: 1, settings: { units: 'km/h', light: 'dusk', effort: 'strong', camera: 'near' }, routes: [{ id: 'r', name: 'r', mode: 'calm', stops: [[1, 2]], made: 'x' }], pins: [], rides: [{ ...ride('a'), byLevel: [0, 0, 0, 0], notes: [], done: true }], found: ['n1'] }) })
  const old = new Store(was).data; assert.equal(old.rides.length, 1); assert.equal(old.settings.hour, 19.5); assert.ok(!('routes' in old)); assert.deepEqual(old.found, ['n1'])
  const shared = box(), a = new Store(shared), b = new Store(shared)
  a.data.rides.push(ride('1')); a.write(); b.data.rides.push(ride('2')); b.data.found.push('n5'); b.write(); a.data.rides.push(ride('3')); a.write()
  const now = new Store(shared).data; assert.deepEqual(now.rides.map((r) => r.id).sort(), ['1', '2', '3']); assert.deepEqual(now.found, ['n5'])
  assert.match(new Store(null).problem, /not letting/)
  const full = new Store({ getItem: () => null, setItem() { throw new Error('full') } } as unknown as Storage); full.write(); assert.match(full.problem, /will not save/)
  assert.match(new Store(box({ 'bike-game': '{oops' })).notice, /could not be read/)
})
