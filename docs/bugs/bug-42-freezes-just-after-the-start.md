# BUG-42: The game freezes for seconds just after a ride starts

Status: open, the freeze at the first picture is gone in cycle 11 and one frame of 100 to 125 ms is left, see [Cycle 11](#cycle-11-2026-12-28). Found while building [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28; cause narrowed by measurement on 2026-12-28 ([research 14](../research/14-the-start-after-photoreal.md)). Severity: high. Owner: `performance-engineer` agent, with the `rendering-engineer` agent for the fix in `src/render`.

## What happens

Single frames of 2.6 s, up to 7 s, were seen in the first seconds after the ride is ready, and one script frame of 1.09 s on a fast crossing of New York. The build before the new vehicles does it too.

On a quieter machine at the end of the cycle the worst single frames were 32 to 110 ms in New York and 589 ms on Market Street in San Francisco.

## Measured, 2026-12-28

`npm run perf:load`, commit `cc9c5ec`, M1 Pro at load about 6, two runs per city in one browser process, a fresh profile (empty cache) each run:

| | First run of the process | Second run |
|---|--:|--:|
| "First frame" stage, San Francisco | **3.47 s** | 0.65 s |
| "First frame" stage, New York | **3.49 s** | 0.81 s |
| Longest single block, San Francisco | **3,458 ms** | 649 ms |
| Worst early frame, New York | **2,659 ms** | 806 ms |

The work is the same in both runs; only the graphics driver's cache differs. That points at **pipeline compilation**: WebGPU compiles a pipeline for each material and pass the first time it is drawn, and the game draws everything for the first time in the first frames of the ride. The scene holds about 86 shader programs. Nothing in `src` calls the renderer's own way of compiling ahead (`renderer.compileAsync`); the loading bar sits idle-thread while the city downloads, exactly when compiling could hide.

The second-run numbers say a warm driver still blocks 0.6 to 0.8 s: compilation is not the whole story, but it is most of the worst case, and the worst case is every player's first ride.

## To reproduce

`npm run perf:load` from a cold start of Chrome (the first run of the command after a reboot is the honest one; within one command, run 1 against run 2 shows the gap). Also `npm run perf -- --city new-york --only 2nd-av`, reading `worst`, on a quiet machine.

## Fixed when

- No frame over 100 ms in the first minute, in three runs of New York on a quiet machine.
- `perf:load`'s "First frame" stage and its longest block are under 0.5 s on the first run of a fresh browser process, both cities.

## Where to start

1. **Compile ahead, behind the loading bar.** `renderer.compileAsync(scene, camera)` with the start's tiles in the scene, awaited between "Painting the road" steps, so compilation overlaps the download instead of landing in the first frames. Needs care that every material variant that will draw (shadow pass included) is present when called.
2. **Count the variants.** 86 programs is many for one scene; log what makes them differ (quality level, air, packed against unpacked textures) and cut variants that only differ by a uniform.
3. **Late arrivals compile late.** The cast and photographs that come after the start ([BUG-49](bug-49-the-cast-downloads-before-the-first-pedal.md)) must not each bring a first-use stall with them; compile their materials off the hot path too, or on arrival while the loading bar is still honest about it.
4. Keep `--webgl` working: WebGL 2 compiles programs too, and `compileAsync` covers it.

## Not tested

A genuinely cold driver cache (after a reboot); Windows and its very different driver behaviour; whether photographs arriving late ([BUG-45](bug-45-things-appear-late.md)) account for the warm-run 0.6 to 0.8 s; `film` quality.

## Cycle 11, 2026-12-28

`View.rehearse` compiles what the scene can show with `compileAsync`, and the first picture is drawn behind the loading screen, because three.js leaves shadows and the lens out of `compileAsync`. Programs first made after the ride began: 72 before and 6 after in San Francisco, 80 and 7 in New York.

- "First frame", a new browser process for each run: 0.64 to 0.99 s before, **0.03 to 0.05 s** after. The target is 0.5 s: met. **But the driver's own cache on disk was warm**, as the 0.6 s before shows against the 3.5 s measured above. A cold one was not tested; the programs are now made behind the bar, so there it should lengthen the bar and not freeze the ride.
- WebGL 2, San Francisco, two pairs of runs beside other work. First pair: first frame 11.3 s before and 0.05 s after, first pedal 19.4 and 8.4 s. Second pair, the driver's cache now warm: 1.5 and 0.03 s, 9.6 and 5.5 s. One block is left behind the loading bar there, 2.3 s and then 0.26 s, over the 0.2 s of BUG-48.
- **What is left:** the target of no frame over 100 ms in the first minute is missed by one frame of 100 to 125 ms about a second in, in [BUG-49](bug-49-the-cast-downloads-before-the-first-pedal.md#cycle-11-2026-12-28). Only the first 8 s were watched. When the arrival flight comes down, the shadows' programs are still made at first sight.
