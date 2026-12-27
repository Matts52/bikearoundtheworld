# CHORE-13: Time the graphics card

Status: open, 2026-12-27. Wave 0 of [FRQ-17](../frq/frq-17-world-class-speed.md), world-class speed. Owner: the `performance-engineer` agent. Size: medium. Needed before: FRQ-19, FRQ-20, FRQ-24, RQ-4, RQ-5.

## Why

`npm run perf` reports the time between frames with the 60 Hz limit off. That time stayed within 0.4 ms of script time when the picture went from 1920 by 1080 to 3840 by 2160: four times the dots, no change ([finding 9](../research/08-performance-investigation.md#9-what-the-commands-cannot-see)). So either an M1 Pro has room to spare, or this way of timing cannot see the graphics card. Nobody knows which. Every recorded frame time is script time.

Also unmeasured: a screen with two dots per pixel, which is what a MacBook has. The scripts all use one. At two, the high picture draws 3840 by 2160 with four samples a dot.

## Scope

1. Ask the renderer for the graphics card's own time per pass. In the installed three.js, 0.188, that is the `GPUTimer` class (`src/renderers/common/GPUTimer.js` in the package); the older `trackTimestamp` option was removed. Read the source of the version in use before building on it. Report shadow pass, main pass and total beside script time. Say plainly when the browser does not offer it.
2. Add `--dpr 2` to `perf`, and report the size drawn and the samples per dot.
3. Add a row to the table: `script`, `graphics card`, `frame`. A frame much longer than both means the browser, and is worth a line of its own.
4. For the five slowest frames of each scene, print that frame's own script time and whether memory was collected in it. `perf` showed frames of 249 and 300 ms on one run that nobody can explain, since it keeps only the gaps.
5. Where the browser offers no such timer, say "not measured" and do not print a guess.

## Done when

`perf` prints graphics card time for the four scenes on WebGPU, at one and two dots per pixel, and three runs agree within 10%. The `perf-check` skill says how to read it. `scripts/probes/dpr.ts` is deleted.

## Watch out

Timestamp queries may be rounded by the browser for privacy; say what resolution was seen. A hidden window may skip presenting frames: compare once with `--window`.

[CHORE-5](chore-5-commands-for-any-city.md), from the Baku plan, adds `--city` to the same commands in the same files (`scripts/perf.ts`, `scripts/load.ts`, `scripts/perf-tiles.ts`). One owner at a time: do the two together, or one after the other.
