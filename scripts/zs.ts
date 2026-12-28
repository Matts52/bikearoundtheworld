import { pack } from '../tests/load.ts'
import { Game } from '../src/app/game.ts'
import { Store } from '../src/app/save.ts'
import { rng } from '../src/geo/random.ts'
Object.defineProperty(globalThis, 'window', { value: { addEventListener() {} } })
const id = process.argv[2] ?? 'new-york', c = pack(id)
const g = new Game(c.load(), new Store(null), 1, c.tile), chance = rng(5)
g.view = { settle: async () => {}, raise() {}, raze() {}, setLabels() {}, cut() {}, rise() {} } as any
Object.assign(g.settings, { cars: process.argv[3] ?? 'off', bikes: 'off', people: 'off' })
const [w, s, e, n] = g.city.info.bounds; let stuck = 0, runs = 0, freed = 0
while (runs < 40) {
  const p: [number, number] = [w + chance() * (e - w), s + chance() * (n - s)]; if (!g.snap(p)) continue
  await g.begin(p, 'x', false, chance() * 6.28); if (g.state !== 'riding') continue
  runs++; let still = 0, worst = 0, steer = 0
  g.bike.heading += (chance() - 0.5) * 2
  for (let i = 0; i < 60 * 40; i++) { if (i % 90 === 0) steer = chance() < 0.6 ? 0 : (chance() - 0.5) * 1.5; const at = [...g.bike.p]; g.step({ pedal: 1, brake: 0, steer }); const d = Math.hypot(g.bike.p[0] - at[0], g.bike.p[1] - at[1]); still = d < 0.3 / 60 ? still + 1 : 0; worst = Math.max(worst, still)
    if (still === 180) console.log('stuck', g.world(g.bike.p).join(), g.hud.street, 'heading', (g.bike.heading * 57.3).toFixed(), 'v', g.bike.v.toFixed(2), JSON.stringify([0.45, -0.45].map((r) => g.solid.push([g.bike.p[0] + Math.cos(g.bike.heading) * r, g.bike.p[1] + Math.sin(g.bike.heading) * r], 0.31, g.bike.z)?.what))) }
  if (worst > 180) stuck++
}
console.log(id, 'runs', runs, 'stuck over 3 s:', stuck)
process.exit()
