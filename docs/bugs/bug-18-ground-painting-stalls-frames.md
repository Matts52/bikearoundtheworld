# BUG-18: Painting the ground stalls frames

Status: better in [cycle 9](../cycles/cycle-9-photoreal.md): worst paint 11.8 ms, was 21; still over 8 ms at times. Before: open, found by measurement 2026-12-27 ([research 9, finding 3](../research/09-performance-investigation.md#3-the-frames-that-stall)). Severity: medium: the frame budget still holds, the stalls can be felt. Owner: `rendering-engineer` agent. Size: medium. Part of [FRQ-24](../frq/frq-24-world-class-speed.md).

## What happens

Every so often a frame's script takes twice as long as its neighbours. On a 75 second ride at 11.4 m/s the ten slowest frames were 19 to 32 ms, and in nine of them the largest part after the renderer was one ground picture being painted: 8 to 21 ms for a single paint.

| | 11.4 m/s, 75 s | 45 m/s, 60 s |
|---|--:|--:|
| Ground pictures painted | 714, or 9.5 a second | 1,899, or 32 a second |
| `Land.update`: middle, 99th percentile, worst | 0.2, 4.0, 20.9 ms | not split |
| Frames with script over 16.7 ms | 31 to 62 of 4,487 | not counted |

The same painting is 0.65 s of the start ([BUG-1](bug-1-slow-first-load.md)).

**Expected:** no single piece of work on the page's thread longer than a few milliseconds while riding.

## To reproduce

`node scripts/probes/frames.ts --dist artifacts/dist-profile`, after the build that [the probes' page](../../scripts/probes/README.md) describes. The last table lists the slowest frames and what they were made of.

## Why

`Land` in `src/render/land.ts` keeps the near ground as a tree of squares, each with a picture painted by `Painter` (`src/render/paint.ts`) on a 2D canvas: 1,024 dots across for 32 m squares, 512 for larger ones. `View.draw` allows one paint a frame, but one paint is itself 10 to 21 ms and runs to the end once begun. Squares split and merge as the rider moves, so pictures are painted, dropped and painted again: 714 paints to hold about 180.

Not known: how much of a paint is drawing and how much is sending the finished picture to the graphics card with its smaller copies. The second happens inside the renderer and was not split out.

## Where to start

Suggestions, not tried. The first three are this bug; the lasting answer is [FRQ-30](../frq/frq-30-ground-without-big-pictures.md), after [RQ-3](../research/10-performance-open-questions.md#rq-3-what-should-the-ground-be-made-of).

1. **Find the split first.** Time drawing and upload apart. If upload is the larger, painting in a worker will not help.
2. **Paint less.** Keep a picture when its square is replaced by finer or coarser ones for a moment; paint ahead in the direction of travel while the frame has time to spare; do not repaint what a new tile did not change.
3. **Paint in pieces.** A paint is a list of strokes; yield between them as tile meshes do.
4. **Paint off the thread.** An `OffscreenCanvas` in a worker, handing back a bitmap. Depends on the browser: check Safari and the WebGL 2 path.
5. **Ask whether 3 cm a dot is needed.** Half the dots across is a quarter of the work and the memory. Judge lane lines in pictures before and after.

## Done when

- On the 75 second ride and on a crossing at 45 m/s, ground work in any one frame stays under 4 ms, and no frame's script is over 16.7 ms because of it.
- Road paint looks the same in `npm run play:shots -- --tour`, close and far, day and dusk. Lanes, crossings and stop lines are never missing from a square that is shown.
- Memory on the graphics card is no higher.
- `--webgl` still works.

## Not tested

A visible window, WebGL 2, a slower machine, Saskatoon. Whether the player notices these frames: nobody has asked.
