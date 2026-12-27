# Chores

Work that the player never sees but every other task leans on: measuring, checking, hosting. A chore says what is missing, why it matters, who owns it and how we know it is done.

Written 2026-12-27 from the [performance investigation](../research/07-performance-investigation.md). All of these serve [FRQ-11](../frq/frq-11-world-class-speed.md).

| ID | Chore | Owner | Size | Needed before | Status |
|---|---|---|---|---|---|
| [CHORE-1](#chore-1-time-the-graphics-card) | Time the graphics card | `performance-engineer` agent | Medium | FRQ-13, FRQ-14, FRQ-18, RQ-4, RQ-5 | open |
| [CHORE-2](#chore-2-measure-the-start-the-player-gets) | Measure the start the player gets | `performance-engineer` agent | Small | BUG-1, FRQ-12 | open |
| [CHORE-3](#chore-3-a-memory-command) | A memory command | `performance-engineer` agent | Small | BUG-2, BUG-4, BUG-6 | open |
| [CHORE-4](#chore-4-a-simulation-benchmark) | A simulation benchmark | `traffic-engineer` agent | Small | BUG-8 | open |
| [CHORE-5](#chore-5-a-gate-on-counts) | A gate on counts | `performance-engineer` agent | Medium | Everything after the first fixes | open |
| [CHORE-6](#chore-6-name-the-machines) | Name the machines | `performance-engineer` agent, with the player | Small, then waiting | Agreeing the budgets in FRQ-11 | open |
| [CHORE-7](#chore-7-frame-parts-without-wrapping) | Frame parts without wrapping | `gameplay-engineer` agent | Small | CHORE-5; makes every later profile cheaper | open |
| [CHORE-8](#chore-8-choose-a-host) | Choose a host | `architect` agent | Small | FRQ-12 part D, FRQ-16 | open |

Sizes are guesses. Do CHORE-1 to CHORE-4 first: every fix needs a before and an after. Today two of the six budgets in [the quality PRD](../prd/02-quality.md) have no command at all (the simulation step, and memory after 30 minutes), and the two frame budgets are read without the graphics card.

**Life of a chore:** `open` > `in cycle N` > `done`, with the command or record that closed it. Numbers are never reused. A chore that adds a command also adds it to `CLAUDE.md` and to the `perf-check` skill, and deletes the probe it replaces from `scripts/probes`.

---

## CHORE-1: Time the graphics card

**Missing.** `npm run perf` reports the time between frames with the 60 Hz limit off. That time stayed within 0.4 ms of script time when the picture went from 1920 by 1080 to 3840 by 2160: four times the dots, no change ([finding 9](../research/07-performance-investigation.md#9-what-the-commands-cannot-see)). So either an M1 Pro has room to spare, or this way of timing cannot see the graphics card. Nobody knows which. Every recorded frame time is script time.

Also unmeasured: a screen with two dots per pixel, which is what a MacBook has. The scripts all use one. At two, the high picture draws 3840 by 2160 with four samples a dot.

**Do.**
1. Ask the renderer for the graphics card's own time per pass. In the installed three.js, 0.188, that is the `GPUTimer` class (`src/renderers/common/GPUTimer.js` in the package); the older `trackTimestamp` option was removed. Read the source of the version in use before building on it. Report shadow pass, main pass and total beside script time. Say plainly when the browser does not offer it.
2. Add `--dpr 2` to `perf`, and report the size drawn and the samples per dot.
3. Add a row to the table: `script`, `graphics card`, `frame`. A frame much longer than both means the browser, and is worth a line of its own.
4. For the five slowest frames of each scene, print that frame's own script time and whether memory was collected in it. `perf` showed frames of 249 and 300 ms on one run that nobody can explain, since it keeps only the gaps.
5. Where the browser offers no such timer, say "not measured" and do not print a guess.

**Done when.** `perf` prints graphics card time for the four scenes on WebGPU, at one and two dots per pixel, and three runs agree within 10%. The `perf-check` skill says how to read it. `scripts/probes/dpr.ts` is deleted.

**Watch out.** Timestamp queries may be rounded by the browser for privacy; say what resolution was seen. A hidden window may skip presenting frames: compare once with `--window`.

## CHORE-2: Measure the start the player gets

**Missing.** `npm run perf:load` starts straight into a ride, in San Francisco, with an empty cache. The player opens the page, waits for the title screen, presses a button and waits again; [BUG-1](../bugs/bug-1-slow-first-load.md) asked for those two waits to be measured and nobody has built it. A second visit is not measured either, and it takes 3.1 to 3.4 s to the title screen with nothing to download.

**Do.** Make `scripts/probes/first-visit.ts` part of `perf:load`: opening to title screen, press to riding, longest block in each, megabytes and requests before each, for both cities, on a first and a second visit. Judge them against the budgets in the PRD once [FRQ-11](../frq/frq-11-world-class-speed.md) has them.

**Done when.** One command prints those rows for both cities and says `within` or `OVER` for each. BUG-1's "Done when" names this command. The probe is deleted.

## CHORE-3: A memory command

**Missing.** The budget says "no growth trend after 30 minutes". Nothing measures it; the `perf-check` skill says to ride for 30 minutes by hand. `npm run perf:tiles` reads `usedJSHeapSize`, which leaves out the memory behind number arrays. That is where [BUG-2](../bugs/bug-2-memory-grows-as-you-ride.md) hid: 830 MB in six minutes while the number that was watched stayed level.

**Do.** Promote `scripts/probes/memory.ts` to a command. Every 15 s, after a forced collection, read script memory, the memory behind number arrays, and the renderer's own count of textures and shapes. Add megabytes of memory made per second while riding, from `scripts/probes/profile.ts`. Fit a line to each and print the slope per km and per minute. Fix `perf:tiles` to print the same three memory numbers, not one.

**Done when.** One command, ten minutes or less, prints the slopes and fails when any is above an agreed limit. A 30-minute run exists as a flag and has been done once and recorded. The probe is deleted.

**Watch out.** Riding at 45 m/s loads the city five times faster than play. Good for finding a leak; say so beside every number.

## CHORE-4: A simulation benchmark

**Missing.** The budget is 4 ms for a simulation step at normal traffic. The `perf-check` skill says to time it "in a throwaway script". There is no number on record. [BUG-8](../bugs/bug-8-uneven-simulation-steps.md) found a worst step of 4.0 ms on a calmer machine and of 27 ms on a busier one, and cannot say which is the game.

**Do.** Promote `scripts/probes/sim.ts` to a command: four minutes of a rider carried across San Francisco at normal and heavy traffic, and the same in Saskatoon. Print the middle step, the 99th percentile, the worst, how many were over 4 ms, the share by part, and how often memory was collected. Use the thread's own processor time, so a busy machine does not look like a slow step.

**Done when.** One command, under a minute, with those rows; the worst step is judged against the budget; `npm run traffic:report` or the `traffic-tuning` skill points to it. The probe is deleted.

## CHORE-5: A gate on counts

**Missing.** "Budgets are lost a little at a time" is in the performance engineer's own instructions, and it happened: sidewalks added 1.3 s to the start and were passed because the total was under 10. Times cannot be gated on a shared, busy machine. Counts can: they are the same on every run.

**Do.** A command that opens the fixed scenes and compares counts with a file in the repository: draw calls, triangles, objects in the scene, megabytes and requests before the first pedal, megabytes the renderer holds, megabytes of memory made per second (to within 20%), blocks over 50 ms after the title screen. It fails on a rise of more than 5% and says which kind of thing rose, as `scripts/probes/calls.ts` does. A fall updates the file.

**Done when.** The command runs in under two minutes, is listed in `CLAUDE.md`, and a change that adds one mesh per tile makes it fail. Whether it joins `npm run check` is the `architect` agent's call: it needs Chrome and a built pack.

**Watch out.** The file of counts must change only in a commit that says why. Counts differ by city and by picture level: keep both cities at `high`.

## CHORE-6: Name the machines

**Missing.** The PRD's reference machine is "a base Apple silicon laptop"; it says to record the model when first measured, and it never has been. Every number in this project was taken on one M1 Pro, in a hidden window, with other work running (load 8 to 36 on 10 cores in this investigation). No visible window, no Safari, no Firefox, no Windows, no machine with a weak graphics card.

**Do.**
1. Ask the player which machines they have and which one is the base laptop. Record model, screen, system and browser versions in the PRD.
2. On each, with nothing else running and the window visible: `npm run perf`, `npm run perf:load`, and the commands from CHORE-1 to CHORE-4. WebGPU and WebGL 2.
3. Open the game in Safari and Firefox on the same machine. Record what works, what backend it picks and the frame time the game itself reports.

**Done when.** The PRD names the machine. A dated record in `docs/cycles` has the quiet numbers for it, and the proposed budgets in [FRQ-11](../frq/frq-11-world-class-speed.md) have been checked against them and agreed or changed by the player.

**Needs the player.** Only they can close the laptop's other programs and say what they see.

## CHORE-7: Frame parts without wrapping

**Missing.** To learn what a frame is made of, `scripts/probes/frames.ts` wraps seventeen of the game's functions from outside. That breaks when a function is renamed, and the wrapping itself costs time.

**Do.** Give `Game.frame` and `View.draw` named spans for their parts (simulation, tiles, ground, sidewalks, people, traffic, culling, the renderer), kept in a small fixed array of numbers and filled only when a flag in the address asks for it. No clock is read below `render`: the layers rule holds. Show them in a small overlay with the same flag, with draw calls, triangles and memory.

**Done when.** The probe needs no wrapping, the overlay shows the parts live, and with the flag off `npm run perf` is no slower: three runs each, in turns.

## CHORE-8: Choose a host

**Missing.** No host has been chosen ([ADR 0003](../adr/0003-load-the-city-in-tiles.md), last risk). So nobody knows whether files will be compressed, how long they are kept, or how hundreds of small tiles behave. Measured here: brotli would send the tiles at 4.0 MB in place of 5.3 and the streets at 0.60 MB in place of 0.85. A second visit asks the server about all 42 files again and waits 40 ms for each answer.

**Do.** Write a short ADR: where the game is served from; which compression for which file; file names that carry the pack's hash so they can be kept for a year; which protocol; what a second visit costs. Measure a real deployment with `perf:load` on a real network once.

**Done when.** The ADR is accepted, `npm run build` writes what the host needs, and a second visit downloads nothing and asks for at most one file.
