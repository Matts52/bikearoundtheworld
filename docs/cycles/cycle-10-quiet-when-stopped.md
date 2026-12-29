# Cycle 10: quiet when stopped

Goal: a stopped game costs the computer next to nothing, and riding stays as it was.

## Items

| ID | Item | Result |
|---|---|---|
| [BUG-55](../bugs/bug-55-stopped-screens-draw-at-full-rate.md) | Stopped screens draw on change | fixed |
| [FRQ-58](../frq/frq-58-no-work-the-player-cannot-see.md) | A: stopped screens. B: a calm menu. C: a frame-rate choice. D: the flight | A, B and C built; D looked at, nothing to drop |
| [CHORE-31](../chores/chore-31-a-command-that-measures-the-game-at-rest.md) | A command that measures rest | `npm run perf:still` |

## Design

- **Paused:** `src/app/rest.ts` decides. After a change the city is drawn for 60 more pictures, for frames are laid over one another, and then not at all. A change is: the screen, a setting, the window, traffic that fades, ground being painted, a tile, or a file that arrives late. Whoever puts up something late calls `arrived` (`src/render/stock.ts`).
- **No picture "now and then, to be sure".** It was tried: the edges of leaves differ a little in every frame, so one picture a second made the trees twitch.
- **Tiles still being built when the pause begins** are finished without drawing the city for each few milliseconds of work.
- **The wind stops with the world.** Leaves, water and far lights use a clock of ours (`time` in `src/render/air.ts`), so nothing jumps on riding on. Before, leaves moved on the pause screen.
- **2D map:** painted when the map, the bike or the window changes. The city under it is drawn only for a new tile, once, so the graphics card is ready for the ride.
- **World map:** ten pictures a second while only clouds drift, more when zoomed in so that they still glide; every turn of the screen as soon as anything else moves. A gamepad is looked for 20 times a second until there is one.
- **Frame rate** (settings, Picture): Full, 60 or Half. Full is the default and draws as before.
- **The flight (part D):** the city from above is itself the picture, and streets are already left out up there. Drawing it 15 times a second was tried and taken out: neighbouring frames differ enough to shimmer.

## Result

`npm run perf:still`, San Francisco, before (`65476fe`) and after in turns, the graphics card otherwise nearly idle:

| Screen | Pictures a second | Page thread | Whole page process | Graphics process |
|---|--:|--:|--:|--:|
| Paused | 60 to 0 | 38.5% to 2.4% | 44.3% to 3.9% | 43.6% to 1.2% |
| 2D city map | 105 to 0 (map and city together) | 99.9% to 2.0% | 104.4% to 4.0% | 45.2% to 1.2% |
| World map, idle | 60 to 10 | 2.6% to 0.2% | 8.7% to 3.3% | 16.2% to 10.1% |

Speed while riding, `npm run perf` twice each in turns, middle frame in milliseconds: Valencia 9.0 and 9.2 before, 10.1 and 9.0 after; Market 9.9 and 11.0, then 11.8 and 9.3; the ride 8.6 and 7.9, then 7.8 and 7.5. No difference beyond the noise; draw calls and triangles at the two still places are identical. `npm run perf:counts`: no heavier. Download and first pedal were not measured again: nothing that loads was changed.

**Riding on after a pause:** the first picture took 22 to 27 ms in three runs, where it took 9 before and the slowest of the first thirty took 19. One picture comes late by about a sixtieth of a second.

Measured on: M1 Pro, Chrome headless, WebGPU, 1920 by 1080, `high`, pack `a0c19f0263c1`, seed 1.

Checked: `npm run check`; `play:menus`; 43 places of the tour looked at; on WebGPU and WebGL 2 a paused game shows a new hour, a new window size and traffic turned off; the three rates gave 60, 60 and 30 on a 60 Hz screen. Rates on 75 to 240 Hz screens are tested by arithmetic only.

Not tested: ten minutes paused with an ear on the fan, a real 120 Hz screen, a real gamepad, battery, the graphics card's own time, Safari and Firefox, the other cities at rest (menus were run in Saskatoon). No independent review.

Surprises:
- `npm run test:all` fails one test, the ride over the Manhattan Bridge (`tests/manhattan-bridge.test.ts`). It fails the same way at `65476fe`.
- `npm run play:shots -- --tour` stops at its screens: it waits for a ride on an address that has opened the world map since cycle 9. `--only place-` takes the places.
- While another program kept the graphics card full, frame times were useless; those runs are left out above. Shares at rest passed even then.
