# BUG-7: Tile work overruns its slice

Status: open, found by measurement 2026-12-27 ([research 7, finding 3](../research/07-performance-investigation.md#3-the-frames-that-stall)). Severity: low. Owner: `rendering-engineer` agent. Size: small. Part of [FRQ-11](../frq/frq-11-world-class-speed.md).

## What happens

`View.toil` in `src/render/view.ts` builds arriving tiles a little each frame and gives itself 3 ms (`BUILD`). On a 75 second ride it took 9.0 and 9.8 ms in its worst frame on two runs, and 3.1 ms at the 99th percentile. One frame of 23.3 ms had 9.0 ms of it.

[The larger map's critique](../critiques/cycle-2-larger-map.md) saw "frames of 25 to 45 ms while tiles open just after a start". This is one cause; ground painting ([BUG-3](bug-3-ground-painting-stalls-frames.md)) is the other.

**Expected:** a slice ends when its time is up.

## To reproduce

`node scripts/probes/frames.ts --dist artifacts/dist-profile`: the row "tile meshes, in slices".

## Why

The work is a generator that hands back control between steps, and `toil` checks the clock only between steps. Some step is three times the slice. Which one was not found: candidates are joining a tile's building walls into one shape per style, landmarks, the far parked cars' meshes and the shop boards, none of which hand back control part-way.

Also not counted in the slice: `Still.tend`, pools refilling, and the first draw of a new mesh, when the renderer builds its state and sends its arrays to the card. That last part lands in `renderer.render` and may be the larger. It was not split out.

## Where to start

1. Record the longest single step by name. [CHORE-7](../chores/README.md#chore-7-frame-parts-without-wrapping) makes that easy; the probe can do it today.
2. Hand back control inside the long step, or do it off the thread ([FRQ-15](../frq/frq-15-work-off-the-pages-thread.md)).
3. Add a new tile's meshes to the scene one or two a frame, so their first draw is spread out.
4. Give the slice what the frame has left, not a fixed 3 ms: more when the frame is early, none when it is late.

## Done when

- `View.toil` never takes over 4 ms in a frame, on the 75 second ride and on a crossing at 45 m/s.
- No frame's script is over 16.7 ms in the three seconds after a ride starts.
- `framesHeldForTiles` stays 0 in `npm run perf:tiles`: tiles must not arrive later because they are built more gently.

## Not tested

A slow line, where tiles arrive in bursts. WebGL 2. Saskatoon.
