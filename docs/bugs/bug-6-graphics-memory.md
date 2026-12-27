# BUG-6: The graphics card holds 650 to 880 MB

Status: open, found by measurement 2026-12-27 ([research 7, finding 6](../research/07-performance-investigation.md#6-what-the-graphics-card-holds)). Severity: medium on this machine, unknown on a small one. Owner: `rendering-engineer` agent. Size: medium; closes with [FRQ-13](../frq/frq-13-a-lighter-scene.md) and [FRQ-17](../frq/frq-17-ground-without-big-pictures.md). Part of [FRQ-11](../frq/frq-11-world-class-speed.md).

## What happens

By the renderer's own count the game holds 651 MB after 30 seconds on the Wiggle and 884 MB after 75 seconds through the Mission. On a crossing it swings between 600 and 860 MB.

| Held | MB | Why |
|---|--:|---|
| Ground pictures | 477 to 660 | 182 of them. 53 are 1,024 dots square, 5.6 MB each with their smaller copies, for 32 m of ground |
| Shapes | 130 to 207 | Buildings mostly: 48 bytes a corner, corners not shared between triangles. 144 MB for the buildings in view on Valencia Street |
| The same shapes again, in script memory | 232 | The arrays are kept after they are sent |

A laptop with 8 GB shares its memory between the system, the browser and the graphics card. Nobody has run the game on one.

**Expected:** [FRQ-11](../frq/frq-11-world-class-speed.md) proposes 300 MB. Not agreed.

## To reproduce

`node scripts/probes/profile.ts --dist artifacts/dist-profile` prints the scene's holdings at its end; `node scripts/probes/calls.ts --dist artifacts/dist-profile` prints the size of the shapes.

## Where to start

Suggestions, not tried, cheapest first:

1. **Count by megabytes, not by pictures.** `Land` drops pictures past 220 of any size. A limit in megabytes, with the least recently shown going first, bounds it.
2. **Fewer dots where they are not seen.** 3 cm a dot under the rider; is it needed 30 m ahead? Judge in pictures.
3. **Share corners.** An index for building walls and roofs: the same triangles from a third to a half of the corners.
4. **Smaller corners.** Positions as whole centimetres from the tile's own corner in 16 bits, directions in 8, in place of 32-bit numbers throughout. Needs a look at how the materials read them.
5. **Do not keep two copies.** Free the script's arrays once the card has them. In three.js 0.188 the hook for that runs only on the WebGL paths; find the WebGPU way, or keep the arrays only for shapes that are rebuilt.
6. **No pictures at all:** FRQ-17.

## Done when

- At most 300 MB by the renderer's count on the 75 second ride and on a crossing at 45 m/s, or the number the player agrees.
- Script memory holds no second copy of shapes that are never rebuilt.
- The command from [CHORE-3](../chores/README.md#chore-3-a-memory-command) reports it and fails above the limit.
- Pictures the same, close and far.

## Not tested

**What the card really holds.** The renderer's count is its own sum of textures and buffers; it leaves out the picture being drawn, shadow maps and whatever the driver adds. At 3840 by 2160 with four samples a dot the picture alone is about 265 MB by arithmetic. No tool we have reads the card. Also not tested: WebGL 2, a machine with little memory, what happens when the card runs out.
