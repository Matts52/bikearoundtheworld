# BUG-58: Riding fast makes the machine work far harder than standing on the same street

Status: open, 2026-12-28. Reported by Matt, in play: "the game works extremely hard when the rider is moving fast". Reproduced the same day, commit `27c1978`. Severity: high: it is the player's own complaint, and riding fast is what the game is for. Owner: `rendering-engineer` agent, with the `performance-engineer` agent to measure. Part of [FRQ-24](../frq/frq-24-world-class-speed.md).

## What happens

The same 200 m of the Wiggle ride, San Francisco, at `high`, 60 pictures a second. Standing is measured at four places along the stretch, so the street is the same.

| | Standing | 6 m/s (22 km/h) | 11.4 m/s (41 km/h, the electric bike pushed) |
|---|--:|--:|--:|
| The page's process, share of one core | 69 to 72% | 97% | **117 to 120%** |
| Script in a frame, mean | 9.4 to 9.9 ms | 11.2 | 11.8 to 12.3 |
| Script in a frame, 99th percentile | 13 ms | 17.2 | **19.5 to 21** |
| Script in a frame, worst | 13 to 14 ms | 35 | 33.5 to 36.4 |
| Frames with script over 16.7 ms | 0 of about 470 | 28 of 1,997 | 34 to 46 of about 1,050 |
| Draw calls; triangles, millions | 658; 4.5 | 652; 4.5 | 667; 4.6 |

Two runs standing, one at 6 m/s, four at 11.4 m/s; one more of each on the next commit of main (`0bb1fd9`) gave the same, 71% and 117%. The picture is no heavier when moving: calls and triangles are the same within 2%. The extra work is the city being made and thrown away around the rider.

**Expected:** a street costs about the same at any speed a bike can reach. What must be made for the road ahead is spread out, so no frame pays for much of it.

This is work, not yet stutter: 1 to 4 frames in 1,050 came late, and the 99th percentile is inside the agreed 33 ms. A slower machine has no such room.

## To reproduce

`npm run build`, then `node scripts/probes/near-and-fast.ts --what fast --speeds 0,11.4`. About a minute.

## Why

**In the slow frames: new shapes reaching the graphics card.** Of 42 frames over 16.7 ms in one run, 60% were frames in which the renderer took in new shapes, against 17% of the other frames; for new pictures, 26% against 11%. The heaviest took in 34 and 35 shapes at once and spent 30 and 25 ms inside `render`. Nothing limits how many arrive in a frame:

- `View.toil` (`src/render/view.ts`) gives itself 3 ms to *build* a tile, then adds the whole finished tile to the scene at once. The renderer meets all of it in the next picture, outside that slice. [BUG-22](bug-22-tile-slices-overrun.md) suspected this and had not split it out.
- Two frames of 24 and 25 ms had 8 to 9 ms in `Pools.update` (`src/render/pool.ts`): a pool is filled again after every 9 m and whenever a tile comes, up to two in a frame, each walking every copy in reach.

**In every frame: more to do.** Mean milliseconds in a frame, standing and at 11.4 m/s, two runs each:

| Part | Standing | 11.4 m/s | Worst at 11.4 |
|---|--:|--:|--:|
| `render` | 7.9 to 8.4 | 9.3 to 9.7 | 32 |
| Sidewalks (`Slabs.update`) | 0.01 | 0.5 | 5.4 |
| Ground (`Land.update`) | 0.26 | 0.6 | 6.2 |
| Tile meshes (`View.toil`) | 0 | 0.16 | 8.8 |
| Pools | 0 | 0.06 | 11.4 |
| Simulation | 0.36 | 0.37 | 6.3 |

**Outside the frame: not known, and it is the larger part.** Script in the frame grows by about 2.5 ms, which at 60 a second is 15% of a core. The process grows by nearly 50%. The other third of a core is work the frame does not see: the ground's workers, reading tiles (still text, [FRQ-29](../frq/frq-29-a-binary-city-pack.md)) and collecting memory ([BUG-19](bug-19-garbage-while-riding.md)) are the candidates. None was split out.

## Where to start

1. **Find the missing third of a core.** Record a profile of all the page's threads at 11.4 m/s and standing. Do this first: the answer may reorder the rest.
2. **Hand new shapes over a few at a time.** Add a finished tile's meshes to the scene one or two a frame. The far city must go on standing in for the tile until all of it is there, or a hole shows.
3. **Pools: move copies, do not fill again.** Take out a tile that left and put in one that came, instead of walking all of them; one pool a frame.
4. **One purse for background work**, sized by what the frame has left: part E of [FRQ-31](../frq/frq-31-steady-frames-on-any-machine.md). Today tiles, trimmings, grass, ground and sidewalks each have a slice of their own, and they add up.

## Fixed when

By the command above, three runs, on the same machine and beside a build from before:

- The page's process at 11.4 m/s uses at most a quarter more than standing on the same stretch. Today it is about two thirds more.
- Script in a frame at 11.4 m/s: 99th percentile at most 16.7 ms, and no frame over 25.
- `npm run perf:tiles` still says `held` 0, and nothing appears later near the rider than it does today: compare a recorded ride.
- `npm run perf:counts` no heavier.

## Not tested

- **The graphics card's own work** ([CHORE-14](../chores/chore-14-time-the-graphics-card.md)). Nor heat, the fan or the battery, which is how a player notices.
- **A quiet machine.** Load was 16 to 30, from other programs. The comparison held in both orders and in every run; the milliseconds themselves will be lower on a quiet machine.
- A visible window, a 120 Hz screen, WebGL 2, the levels under `high`, the other cities, and a descent faster than 11.4 m/s.
- The bike was carried along the line of the ride at a steady speed: nobody steered. The size of the picture was held at the level's own; the game would draw fewer dots when frames are late.
