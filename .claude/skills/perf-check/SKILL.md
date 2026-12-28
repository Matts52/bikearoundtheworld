---
name: perf-check
description: Measure load time, download size, frame time, stutter and memory against budget on repeatable runs. Use after rendering, simulation, start-up or city pack changes, or when the game feels slow or loads slowly.
---

# Performance check

Budgets are in `docs/prd/02-quality.md`. The `performance-engineer` agent runs this and acts on it.

Run `npm run build` first. All three commands take `--city new-york`; compare a city with itself. Results go to `artifacts/perf/`.

| Question | Command | Read |
|---|---|---|
| Is riding smooth? | `npm run perf` | `median`, then `p99` and `worst` for stutter; `script` is our own share |
| Is starting quick? | `npm run perf:load` | First pedal, the slowest step, the longest block, MB by file |
| What does the simulation cost? | A profile of the ride, or a timed `step` in a throwaway script | Milliseconds a step at normal and heavy traffic |
| Does memory grow? | Nothing automatic yet. Ride for 30 minutes, reading script memory and `game.view.renderer.info.memory` every few minutes, after a forced collection | The trend, not one number |

`npm run perf` rides eight fixed scenes, four of them downtown (`--only valencia,market` for some of them), with the 60 Hz limit off, so it shows the time left over. `npm run perf:load` starts the game three times with an empty cache on a 50 Mbit/s line, straight into a ride, without the title screen. Its script memory is one reading just after loading. In both, `--webgl`, `--quality low` and `--window` change one thing, and `--url` measures another build, for old against new in turns. `npm run perf` also takes `--light dusk`. Neither covers the camera sweep, graphics memory or the delay from key to screen.

Both take `--city`, and `--dist <folder>` measures another build in the same session. Scenes are in `scripts/scenes.ts`. `perf:tiles` and `check:places` cover San Francisco only: for another city they say so and exit 2.

`npm run perf:tiles` covers loading and memory: it crosses the map at 45 m/s so tiles arrive faster than in play, then pans the whole map. `--for 30`, `--webgl` and `--window` change one thing. `framesHeldForTiles` should be 0.

**What these commands cannot see** (`docs/research/09-performance-investigation.md`, finding 9; `docs/chores/README.md` has the fixes):

- **The graphics card.** With the limit off, the time between frames stayed within 0.4 ms of `script` when the picture had four times the dots. Read `median` as script time; say "graphics card not measured".
- **A sharp screen.** Every command draws one dot per pixel; a MacBook's screen has two.
- **Memory behind number arrays and on the card.** `perf:tiles` reads script memory only, and a leak of 830 MB in six minutes passed it. Until there is a command, use `node scripts/probes/memory.ts`.
- **What a single slow frame was made of.** `node scripts/probes/frames.ts` splits frames into parts.

`scripts/probes/README.md` lists ten throwaway probes for the rest: the title screen and the press, a second visit, what makes garbage, draw calls by kind, a step of the simulation, pack sizes.

1. Production build, window at the budget's resolution, plugged in, nothing else heavy running. Record machine, browser, backend (WebGPU or WebGL 2) and pack version.
2. Use one fixed, recorded ride through the densest streets at normal traffic, plus a fast camera sweep that forces loading. About a minute each.
3. Record median, 95th and 99th percentile frame time, longest frame, draw calls, triangles, GPU and script memory, MB downloaded, time to first pedal and the longest block while loading. Write "not measured" for the rest.
4. Repeat three times. If runs differ by more than 10%, find out why before comparing.
5. Compare with the last recorded run, not with memory. Change one thing at a time.
6. Repeat with WebGPU off.

Headless and software-rendered numbers do not describe a player's machine; never report them as frame rates. If a budget fails, profile first and name the cost. A failure that survives profiling triggers the engine gate in ADR 0001.
