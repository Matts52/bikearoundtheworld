---
name: perf-check
description: Measure frame time, loading and memory against budget on a repeatable ride. Use after rendering, simulation or city pack changes, or when the game feels slow.
---

# Performance check

Budgets are in `docs/prd/02-quality.md`.

`npm run build`, then `npm run perf` rides four fixed scenes with the 60 Hz limit off, so it shows the time left over. `--webgl`, `--quality low`, `--light dusk` and `--window` change one thing; `--url` measures another build, for old against new in turns. Results go to `artifacts/perf/`. It does not cover loading, memory or the camera sweep.

`npm run perf:tiles` covers loading and memory: it crosses the map at 45 m/s so tiles arrive faster than in play, then pans the whole map. `--for 30`, `--webgl` and `--window` change one thing. `framesHeldForTiles` should be 0.

1. Production build, window at the budget's resolution, plugged in, nothing else heavy running. Record machine, browser, backend (WebGPU or WebGL 2) and pack version.
2. Use one fixed, recorded ride through the densest streets at normal traffic, plus a fast camera sweep that forces loading. About a minute each.
3. Record median, 95th and 99th percentile frame time, longest frame, draw calls, triangles, GPU and script memory, bytes downloaded, and time to first pedal.
4. Repeat three times. If runs differ by more than 10%, find out why before comparing.
5. Compare with the last recorded run, not with memory. Change one thing at a time.
6. Repeat with WebGPU off.

Headless and software-rendered numbers do not describe a player's machine; never report them as frame rates. If a budget fails, profile first and name the cost. A failure that survives profiling triggers the engine gate in ADR 0001.
