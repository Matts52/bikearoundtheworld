# Research 15: What the machine does when the player stops

2026-12-28. Commit `70fb678`, packs `sf-wiggle 7ddc029ff73e` (two runs) and `a0c19f0263c1`, rebuilt at the same commit (one run), three.js 0.188, Chrome via Playwright, WebGPU, 1920 by 1080, headless, quality `high`, one dot per pixel, M1 Pro with 32 GB. **The machine carried other work (load 4 to 16 on 10 cores): frame rates and busy shares held across three runs; treat milliseconds as comparisons.** One probe was added: `scripts/probes/still.ts`. It changes no game code.

The player asked what big gaps are left for load time and for system load. Load time was measured eleven days of cycles ago and again today: nothing new has crept in, and the plan around it stands. System load **when the player stops** had never been measured, and it is the gap: every stopped screen is drawn afresh at the screen's full rate, as if the picture were new each time.

## In short

| | Finding | Number | Task |
|--:|---|---|---|
| 1 | Load time is as research 14 left it; its plan stands and nothing joins it | First pedal 8.96 and 9.00 s, 24.3 MB before it (`perf:load`, old and rebuilt pack) | [FRQ-25](../frq/frq-25-instant-start.md), [BUG-48](../bugs/bug-48-starting-a-city-blocks-six-seconds.md), [BUG-49](../bugs/bug-49-the-cast-downloads-before-the-first-pedal.md), [BUG-42](../bugs/bug-42-freezes-just-after-the-start.md), unchanged |
| 2 | **The pause screen renders the whole city at 60 frames a second** | 38 to 43% of a core, nothing on screen moving | [BUG-55](../bugs/bug-55-stopped-screens-draw-at-full-rate.md) |
| 3 | **The 2D city map saturates the page's thread**: the whole street map is redrawn every frame, and the 3D city is drawn beneath it, covered | 99.9% busy; frames fall to 50 to 56 a second | [BUG-55](../bugs/bug-55-stopped-screens-draw-at-full-rate.md) |
| 4 | The world-map menu's page thread is nearly idle, but the earth is drawn at 60 frames a second in a worker, whose cost nothing here sees | page thread 1.7 to 4.1% | [FRQ-58](../frq/frq-58-no-work-the-player-cannot-see.md) part B |
| 5 | Nothing caps the frame rate: a 120 Hz screen would pay all of this twice | not measured; by code | [FRQ-58](../frq/frq-58-no-work-the-player-cannot-see.md) part C |
| 6 | No command measures the game at rest, so none of this could have been caught | this probe is the first | [CHORE-31](../chores/chore-31-a-command-that-measures-the-game-at-rest.md) |

## The numbers

`npm run build`, then `node scripts/probes/still.ts`. Ten seconds per screen; three runs agreed (the third, on the rebuilt pack, ran at load 16 and sits at the top of each range). "Page thread busy" is the delta of Chrome's `TaskDuration` over the sample; `game.frame` is the game's own stopwatch and does not include the 2D map, which is drawn after it.

| Screen | Frames a second | Page thread busy | `game.frame` mid, p99 |
|---|--:|--:|--:|
| Riding, bike standing (for scale) | 60 | 51 to 60% | 6.8 to 8.3 ms, 14 to 15 ms |
| Paused | 60 | 38 to 43% | 6.1 to 6.8 ms, 7 to 9 ms |
| 2D city map over the ride | 50 to 56 | **99.9%** | 5.6 to 6.7 ms, 7 to 8 ms |
| World-map menu, idle | 60 | 1.7 to 4.1% | — |

A paused game costs about three quarters of a ridden one. The 2D map costs almost twice a ride: about 6 ms of 3D nobody can see, plus roughly 12 ms repainting streets that have not moved, every frame.

## Where it is in the code

- `src/ui/play.ts` runs one `requestAnimationFrame` loop that calls `game.frame` in every state, and `plain.draw()` on top whenever the 2D map is up.
- `src/app/game.ts` `frame()` calls `this.view.draw(...)` unconditionally: the full 3D render runs while paused, under the 2D map, and under the fly-over map.
- `src/ui/mini.ts` `drawStreets` repaints the whole visible street graph from scratch on each call; `src/ui/play.ts` `plainMap` calls it every frame even when the camera and the bike are still.
- `src/ui/world/map.ts` loops `earth.draw()` on every frame for as long as the menu is up. The drawing runs in a worker where the browser allows, so the page thread stays idle; the shader's clouds drift at a pace that would look the same at a fraction of the rate.
- Nothing anywhere caps or skips frames: the game draws at whatever rate the screen asks.

What already works: when the tab is hidden the browser stops `requestAnimationFrame`, and `visibilitychange` pauses the ride (`src/ui/play.ts`), so a background tab neither burns nor catches up. Verified by reading the code, not measured.

## What it costs the player

A reader of these numbers on mains power sees nothing wrong: no frame is late. The cost is heat, fan and battery on a laptop, and a core that other programs do not get — the "system load" the player asked about. Leaving the game on the pause screen through lunch costs the same as riding through it.

## What was not measured

The graphics card's time and power (no command sees it: [CHORE-14](../chores/chore-14-time-the-graphics-card.md)); the earth worker's own thread time; real battery drain; a visible window; a 120 Hz screen; WebGL 2; Saskatoon, New York and Baku (the cause is city-independent code); Safari and Firefox; what share the compositor pays for the 60 Hz canvas flips. The riding row stood still: a moving ride is higher ([research 14](14-the-start-after-photoreal.md) finding 8 holds).

## To take the numbers again

`npm run build`, then `npm run perf:still`, which replaced the probe. For the numbers above, give it a build of `70fb678` with `--dist`. Write the machine's load beside the result (`uptime`). [CHORE-31](../chores/chore-31-a-command-that-measures-the-game-at-rest.md) turns this into a command with budgets.
