---
name: perf-check
description: Measure load time, download size, frame time, stutter and memory against budget on repeatable runs. Use after rendering, simulation, start-up or city pack changes, or when the game feels slow or loads slowly.
---

# Performance check

Budgets are in `docs/prd/02-quality.md`. The `performance-engineer` agent runs this and acts on it.

Run `npm run build` first. The commands take `--city new-york`; compare a city with itself. Results go to `artifacts/perf/`.

| Question | Command | Read |
|---|---|---|
| Is riding smooth? | `npm run perf` | `median`, then `p99` and `worst` for stutter; `script` is our own share |
| Is starting quick, and no heavier? | `npm run perf:load` | Rows marked MORE, which fail it; then map, press to riding and the longest block, first and second visit |
| What does the simulation cost? | `npm run perf:sim` | Worst step against 4 ms, `garbage KB a step`; the same `print` means everybody moved the same way |
| Does memory grow? | `npm run perf:memory` | MB for each km; `--minutes 30` for the budget |
| Is the picture heavier? | `npm run perf:counts` | Rows marked MORE. Counts hold on a busy machine; draw calls are the heaviest of 60 frames, for shadows are redrawn on a beat of 12 |
| Does a stopped game rest? | `npm run perf:still` | `page thread %` against `at most`; pictures a second, 0 when paused |
| Do tiles come in time? | `npm run perf:tiles` | `held`, which must be 0 |

`npm run perf` visits three fixed places and one ride (`--all` for all of them, `--only valencia,market` for some), with the 60 Hz limit off, so it shows the time left over.

`npm run perf:load` starts the game three times on a 50 Mbit/s line: from the world map with an empty cache, the same again as a second visit, and straight into a ride in a new browser. **Run it after anything that touches start-up, the city pack or `stock`.** Megabytes and requests are compared with `<city> start` in `scripts/counts.json`, and a rise of more than 2% in megabytes or 6% in requests (never less than 0.05 MB or 2 requests) makes it exit 1. They count what was asked for before each moment, workers included (the first pedal gets a second more, so that chance does not move the line), so they hold on a busy machine. Seconds are advice. `npm run perf:load -- --all --write` records all four cities, only in a commit that says why. `--all` runs them one after the other, about three minutes; `--city` runs one. `--wait 6` presses after six idle seconds, when the prefetch has run; that is printed and not compared. A second visit is measured in the same browser process and against a local server, so its times flatter. Script memory is one reading just after loading.

In `perf` and `perf:load`, `--webgl`, `--quality low` and `--window` change one thing, and `--url` measures another build, for old against new in turns. `npm run perf` also takes `--light dusk`. Neither covers the camera sweep, graphics memory or the delay from key to screen.

Both take `--city`, and `--dist <folder>` measures another build in the same session. Scenes are in `scripts/scenes.ts`. `perf:tiles` carries the bike in every city. `check:places` covers San Francisco only: for another city it says so and exits 2.

`npm run perf:tiles` covers loading and memory: it crosses the map at 45 m/s so tiles arrive faster than in play, then pans the whole map. `--for 30`, `--webgl` and `--window` change one thing. `framesHeldForTiles` should be 0.

**What these commands cannot see** (`docs/research/09-performance-investigation.md`, finding 9; `docs/chores/README.md` has the fixes):

- **The graphics card.** With the limit off, the time between frames stayed within 0.4 ms of `script` when the picture had four times the dots. Read `median` as script time; say "graphics card not measured".
- **A sharp screen.** Every command draws one dot per pixel; a MacBook's screen has two.
- **Memory behind number arrays and on the card.** `perf:tiles` reads script memory only, and a leak of 830 MB in six minutes passed it. Until there is a command, use `node scripts/probes/memory.ts`.
- **What a single slow frame was made of.** `node scripts/probes/frames.ts` splits frames into parts.

`scripts/probes/README.md` lists throwaway probes for the rest: what riding fast and standing near a landmark cost, what makes garbage, draw calls by kind, a step of the simulation, pack sizes.

1. Production build, window at the budget's resolution, plugged in, nothing else heavy running. Record machine, browser, backend (WebGPU or WebGL 2) and pack version.
2. Use one fixed, recorded ride through the densest streets at normal traffic, plus a fast camera sweep that forces loading. About a minute each.
3. Record median, 95th and 99th percentile frame time, longest frame, draw calls, triangles, GPU and script memory, MB downloaded, time to first pedal and the longest block while loading. Write "not measured" for the rest.
4. Repeat three times. If runs differ by more than 10%, find out why before comparing.
5. Compare with the last recorded run, not with memory. Change one thing at a time.
6. Repeat with WebGPU off.

Headless and software-rendered numbers do not describe a player's machine; never report them as frame rates. If a budget fails, profile first and name the cost. A failure that survives profiling triggers the engine gate in ADR 0001.
