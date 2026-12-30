# Research 17: Smooth fast riding

Measured 2026-12-29 at commit `a793119`, for [BUG-58](../bugs/bug-58-riding-fast-works-the-machine-hard.md), [BUG-59](../bugs/bug-59-hard-work-near-landmarks.md) and [BUG-46](../bugs/bug-46-memory-over-budget.md). It answers the first step each of those bugs asked for, and gives the order in which to fix them.

Nothing in the game was changed. Five probes were added to `scripts/probes` so that every number here can be taken again.

**Since then:** steps A, B, C and D1 and D2 were built in [cycle 12](../cycles/cycle-12-smooth-fast-riding.md), which has the results. Step A did stop most of the compiling in the workers. Turning the smoothing off, asked for in step E, saves 0.5 ms a frame.

## The short answer

1. **The work at speed that the frame does not see is found.** It is three things of about equal size: workers painting the ground, the browser compiling our code again and again, and the browser collecting memory. Most of the second is caused by the first.
2. **The slow frames come at corners, not when tiles arrive.** three.js sends a shape to the graphics card when it is first *drawn*. What was made beside and behind the rider waits unsent, and all of it goes in the one frame in which the camera turns to it. Handing a tile's meshes to the scene a few at a time, as BUG-58 proposed, would change nothing.
3. **Riding up to a landmark is no heavier than riding a street.** What BUG-59 measured standing is the cost of each object in the picture: three.js writes and sends every object's own numbers again in every frame, about 620 times a frame, and its two ways of skipping an unchanged object are both closed by how we use it.
4. **Script keeps a second copy of most of what the card holds:** at least 356 MB of pictures and 522 MB of shapes in New York.

## The machine

Apple M-series laptop, 10 cores, Chrome through Playwright, hidden window, WebGPU, 1920 by 1080, `high`. Load was 3 to 7 for the Wiggle readings and 3 to 12 for the landmarks: far quieter than the 16 to 35 of the day before. From the fourth section on, load was 35 to 50 from other programs; what was read there is counts, which hold, and one timing that is marked.

**Not measured, as before:** the graphics card's own time ([CHORE-14](../chores/chore-14-time-the-graphics-card.md)), a visible window, a screen with two dots per pixel, 120 Hz, WebGL 2, levels under `high`, a steered ride. The bike was carried along a line at a steady speed.

## 1. Where the work at speed goes

The same 200 m of the Wiggle, standing in the middle of it and carried at 11.4 m/s.

`node scripts/probes/near-and-fast.ts --what fast --speeds 0,11.4`, as in BUG-58:

| | Standing | 11.4 m/s |
|---|--:|--:|
| The page's process, share of one core | 63% | 92% |
| The graphics process | 54% | 59% |
| Script in a frame, mean | 8.6 ms | 9.8 |
| Script in a frame, 99th percentile | 11.4 | 16.3 |
| Script in a frame, worst | 12.7 | 31.5 |
| Frames with script over 16.7 ms | 0 of 469 | 9 of 1,050 |

On a quiet machine the gap is the same shape as BUG-58 found and smaller: half as much again, not two thirds. Script in the frame grows by 1.2 ms, which is 7% of a core; the process grows by 29%.

`node scripts/probes/threads.ts --dist artifacts/dist-profile --plain` records every thread of the browser. Milliseconds of work in each second; 10 is 1% of a core:

| Thread | Standing | 11.4 m/s | More |
|---|--:|--:|--:|
| The page's own thread | 497 | 612 | 114 |
| Our workers (the ground's) | 0 | 95 | 95 |
| The browser's pool of threads, in the page's process | 35 | 170 | 135 |
| The graphics process's main thread | 276 | 334 | 58 |

These add up to 93% and 94% of what the process used in that run (59% and 95%), so little is left unnamed.

The pool, by who sent the work:

| Work in the pool | Standing | 11.4 m/s | More |
|---|--:|--:|--:|
| Compiling script again, to make it fast (two compilers) | 34 | 131 | 97 |
| Marking and sweeping memory | 0 | 31 | 31 |
| Collecting short-lived memory | 1 | 4 | 3 |

So, of 36 points of a core more at speed:

| | Points |
|---|--:|
| The page's thread, all of it inside the frame | 11 |
| The browser compiling our script again | 10 |
| The ground's workers | 9.5 |
| Collecting memory off the page's thread | 3.5 |
| Not named | 2 |

And 6 points more in the graphics process, which is not the page's but is the same machine's fan.

### The ground's workers

At 11.4 m/s the ground is painted 9.6 times a second: 0.84 pictures for each metre ridden, the same at 6 m/s (`node scripts/probes/arrivals.ts`). In 188 m: 48 squares of 16 m, 51 of 32 m, 28 of 64 m, 15 of 128 m, 13 of 256 m, one of 512 m, and 3 painted a second time. The slowest took a worker 87 to 93 ms.

Where a worker's time goes (the same recording with samples of script, which costs more to take; shares hold):

| In `src/render/ground-worker.ts` | Share |
|---|--:|
| Its own loops over the dots, in `draw` | 45% |
| Reading the canvas back, `getImageData`, three times a picture | 30% |
| Replaying the pen on the canvas | 14% |
| The smaller copies | 6% |
| Collecting memory | 3% |

Each picture makes about 4.5 MB that is thrown away at once: two readings of a million bytes, the lists `which`, `out` and `kind`, and each canvas is sized again, which allocates it again.

### The compiler

V8 makes fast code for a function from what it has seen the function do. When the function then meets something else, the fast code is thrown away and made again. `node scripts/probes/deopts.ts --dist artifacts/dist-profile` counts that:

| | Standing | 11.4 m/s |
|---|--:|--:|
| Fast code thrown away, a second | 1 | 19 |
| Places in the code | 12 | 181 |

At speed, at least 118 of 314 were in the ground's workers, which is the largest single group:

| Where | Times in 17 s | V8's reason |
|---|--:|---|
| `grime.getImageData(...).data` | 41 | no knowledge of this kind of object |
| `draw`, the whole function | 22 | an object the fast code relied on was collected |
| The first loop over the dots | 19 | swapped for faster code in the middle of the loop |
| `play` in `pen.ts`, the whole function | 17 | an object the fast code relied on was collected |
| The loop over the pen's notes | 16 | swapped in the middle of the loop |

That is: each picture makes new canvases' contents and new readings, the fast code is tied to them, they are collected, and the code is made again for the next picture. **A worker that kept its canvases at fixed sizes and its lists between pictures would stop most of this**, and with it much of the 10 points of compiling. That is an inference from the reasons V8 gives; it is not proven until tried.

Second group: about 25 functions of people and traffic (`step`, `move`, `dodge`, `swings`, `blocked` in `src/sim/people.ts`, the pilot's `input`, `Walkers.update`) were each thrown away once or twice with the reason "a prototype it depends on changed". Something changes the shape of a class or of an object used as one while riding. Not found.

Standing, 34 ms a second of compiling goes on with only one function thrown away a second. Not explained: it may be the tail of the start, 8 to 20 seconds after it.

### The page's thread

All of its 114 ms a second more is inside the frame. Its largest named parts, from the recording with samples:

| | Standing | 11.4 m/s |
|---|--:|--:|
| `writeBuffer`: numbers sent to the card | 30 | 49 |
| Sun shadows drawn anew | 67 | 87 |
| Ground (`Land.update`) | 12 | 29 |
| Collecting memory, on the thread | 1.4 | 3.2 |

Memory made and thrown away on the page's thread: 50 MB a second standing, 107 to 116 at 11.4 m/s, 144 in New York. [BUG-19](../bugs/bug-19-garbage-while-riding.md) lists who makes it. The workers' garbage comes on top and was not in BUG-19's count.

Pools: at 11.4 m/s a pool is filled again 69 times a second, walking 18,500 copies a second (37 times and 10,100 at 6 m/s). Every refill sends the pool's whole list of copies to the card again.

## 2. What the slow frames are made of

Of the 9 frames over 16.7 ms, 8 were frames in which new shapes reached the card, against 17% of the other frames. That is BUG-58's finding again. What is new is whose shapes, and when.

`node scripts/probes/arrivals.ts --speeds 11.4`, shapes first sent to the card:

| Whose | Shapes a second | MB a second |
|---|--:|--:|
| Ground squares | 12.7 | 0.55 |
| Trees and street things | 4.7 | 3.7 |
| Houses, tile by tile | 4.1 | 1.7 |
| Roofs and trimmings | 1.2 | 0.3 |
| Sights | 1.1 | 0.1 |
| The far city | 1.0 | 1.1 |
| Sidewalks | 0.9 | 1.3 |

A tile of houses is small: 0.48 arrive a second, each of 6 meshes (10 at most) and 26,000 triangles. A tile cannot be what puts 35 shapes into one frame.

The frames that took in the most:

| Shapes in the frame | The camera had turned, in the half second before | Of them |
|--:|--:|---|
| 35 | 56° | 18 ground squares, 6 of houses, 5 pieces of the far city (4.9 MB), 4 of sights, 2 others |
| 33 | 51° | 19 ground, 8 houses (3.5 MB), 4 far city (7.5 MB), 2 sights |
| 31 | 56° | 21 ground, 5 houses, 2 far city, 2 sights, 1 sidewalk (1.7 MB) |
| 17 | 40° | 10 ground, 3 houses, 4 far city |
| 14 | 47° | 8 ground, 2 houses, 3 sights |

Every one is a corner of the Wiggle. The ground hangs at most two squares in a frame (`Land.update`), yet 18 to 21 reached the card together: they had been hung earlier, out of sight, and three.js sends a shape and a picture only when it first draws them. **The stall is first sight, not arrival.** The same must hold when the player looks round by hand, and when a sight comes out from behind a hill.

The pictures of ground squares go the same way: 14.7 new pictures a second, and 7 to 13 in the worst frames. `card.upload` in `src/render/stock.ts` already sends the photographs ahead of their first frame; the ground's pictures do not use it.

Two more slow frames had other causes as well: one of 19.8 ms with 7.2 ms in a single step of tile meshes ([BUG-22](../bugs/bug-22-tile-slices-overrun.md)), and one of 25.6 ms with 8.3 ms in the pools.

## 3. Near landmarks

BUG-59 asked for a ride up to Coit Tower and 8 Spruce Street from 600 m. `node scripts/probes/threads.ts --dist artifacts/dist-profile --plain --to coit --from 400 --speeds 0,6,11.4` (400 m: the recording of 600 m was too large to read), and `--city new-york --to spruce`.

| | Page's process | Script, mean | 99th | Worst | Over 16.7 ms |
|---|--:|--:|--:|--:|--:|
| Wiggle, standing | 59% | 7.7 | 9.5 | 16.3 | 0 of 720 |
| Wiggle, 11.4 m/s | 95% | 9.7 | 15.5 | 27.6 | 8 of 993 |
| To Coit Tower, standing half way | 62% | 8.6 | 11.5 | 12.5 | 0 of 721 |
| To Coit Tower, 6 m/s | 80% | 10.3 | 14.4 | 20.8 | 1 of 1,940 |
| To Coit Tower, 11.4 m/s | 87% | 10.5 | 14.4 | 19.2 | 2 of 1,046 |
| To 8 Spruce Street, standing half way | 79% | 10.4 | 13.3 | 15.6 | 0 of 721 |
| To 8 Spruce Street, 11.4 m/s | 105% | 10.0 | 14.8 | 21.2 | 3 of 1,046 |

**Arriving at these two is not heavier than the Wiggle.** It has fewer slow frames, as those streets have fewer corners. The work more at speed is the same three things: at 8 Spruce Street the pool 124 ms a second more, the workers 106, the page's thread 22.

So what is left of BUG-59 is the standing picture, which costs the same as a busy street. Why a street costs 8 to 10 ms of script standing still:

`node scripts/probes/refresh.ts --dist artifacts/dist-profile`. three.js asks of every object in every pass whether anything about it changed. If nothing did, it skips the object's own numbers ("shared", "none"). Otherwise it goes through them all, writes them and sends them ("whole").

| Objects asked about in a frame, all passes | Standing | 11.4 m/s |
|---|--:|--:|
| None | 0 | 0 |
| Shared | 0 | 0 |
| Whole | 620 | 664 |

By whose they are, standing: ground squares 168, houses 163, trees and street things 115, the rider 46, the far city 30, roofs and trimmings 26, vehicles 24, sights 12, sidewalks 9.

**Nothing is ever skipped**, for two reasons, one under the other:

1. **Every material of ours is made of nodes** (`colorNode` and the like). three.js 0.188 takes any such material as changing in every frame: `NodeMaterialObserver.containsNode`.
2. **With that set aside** (`--skip`, a trial that tells three.js otherwise), 436 of about 520 are still gone through whole: the main pass writes how far each dot moved, for the smoothing between frames (`velocity` in `src/render/lens.ts`, at `medium` and above), and three.js refreshes everything whenever that is on. This second reason was found by ruling the others out in three.js's code, not by turning it off.

In the trial 98 objects a frame were skipped and script time did not move: 10.6 against 10.6 ms, 11.1 against 11.4, 11.8 against 12.1, on a machine at load 50. So the size of the prize is **not known**.

What follows: at about 12 µs an object, **the count of objects in each pass is the lever**, and "drawing smaller" is not, which is what BUG-59 saw. The ground is the largest group: 168 squares, each a mesh of its own with pictures of its own.

The graphics process works 50 to 60% of a core standing still, and that too goes with the number of draws.

## 4. Memory

`node scripts/probes/held.ts --city new-york`, at the start of a ride at `high`, people and vehicles there, 60 tiles open. Counts.

| | MB |
|---|--:|
| The renderer's own count of pictures on the card | 902 |
| Its count of shapes on the card | 231 |
| All | 1,159 |
| Script, number arrays, after a collection | 1,176 |
| Script, objects | 120 |

**Pictures.** The probe finds those that a material in the scene reads: 472 MB on the card. Of them script still holds 356 MB after sending:

| Picture | On the card | Script still holds |
|---|--:|--:|
| People, 20 sheets of 1,024 | 112 | 84 |
| Vehicles, 15 sheets | 84 | 63 |
| Slopes of walls, 15 sheets | 84 | 63 |
| Slopes of the ground, 12 sheets | 67 | 50 |
| Leaves, 34 sheets of 512 | 48 | 36 |
| The rider's own | 45 | 34 |
| Others | 32 | 26 |

Only the ground's squares let go of their bytes once sent (`pictures` in `src/render/ground.ts`). The other 430 MB of the renderer's count were not split: the ground's squares, the sun's shadows, the pictures the frame is drawn into (four samples a dot, 16 bits a colour, and a second one for movement), the far city, the sky. **That is the next thing to measure.**

**Shapes.** Script holds 522 MB of arrays for the shapes in the scene. The card holds 231 MB: only what has been drawn so far, see section 2.

| Whose | MB in script |
|---|--:|
| Houses, tile by tile | 203 |
| The far city | 88 |
| Trees and street things | 50 |
| Sidewalks | 38 |
| Roofs and trimmings | 29 |
| Ground | 17 |
| Vehicles | 15 |
| Others | 82 |

| Made of | MB |
|---|--:|
| Places, three numbers of 32 bits | 150 |
| Slants, three of 32 bits | 65 |
| Colours, three of 32 bits | 46 |
| Slants, four of 16 bits | 33 |
| Places on the picture, two of 32 bits | 23 |
| Corners numbered in 32 bits | 29, of which 8 could be 16 |

BUG-46's fourth step, "shapes in 16 bits instead of 32", gains 8 MB if it means the numbering of corners. The weight is in places, slants and colours held as 32-bit numbers: 261 MB.

three.js 0.188's WebGPU renderer never calls `onUpload` on a list of numbers: the name has no caller in the built game. So letting go of a shape's arrays after sending needs a step of our own.

## How to resolve it

In this order. Each step names its measure; take it before and after in the same sitting, three runs.

### A. The ground's workers keep what they have (BUG-58)

Owner: `rendering-engineer` agent. Small. Worth up to 9.5 points of a core in the workers and most of 10 in the compiler.

- One set of canvases for each size of picture (512 and 256 dots), never sized again; wiped with `clearRect` and a reset of the clip.
- `which`, `out`, `kind`, `odd` and the dirt's list kept between pictures. What is handed to the page is copied out once, or the page hands buffers back.
- One reading of the canvas where there are two: the ground and the marks could share a canvas of twice the width, read once.
- Measure: `deopts.ts` (the worker's rows gone), `threads.ts --plain` (workers and pool), `npm run perf:tiles` (`held` still 0), and the ground looks the same: `npm run play:shots -- --tour`.

Then ask whether 0.84 pictures a metre is needed. Six in ten are squares of 16 and 32 m, which the rider crosses in 1.4 and 2.8 seconds. That is a design question for [FRQ-30](../frq/frq-30-ground-without-big-pictures.md), not a quick fix.

### B. Send at arrival, a little in each frame (BUG-58)

Owner: `rendering-engineer` agent, with the `performance-engineer` agent for the allowance. Medium. This is what removes the frames over 16.7 ms.

- **Pictures:** the ground's squares call `card.upload` when hung, as the photographs do. Small, and uses only what three.js offers.
- **Shapes:** three.js 0.188 offers no call that sends a shape before it is drawn. Two ways, to be tried in this order:
  1. A queue of new meshes, a few of which are drawn in each frame into a picture of one dot with nothing left out for being out of sight. Uses only what three.js offers. It makes the objects' records for that small pass as well, which costs memory: measure.
  2. Calling the renderer's own step for a mesh's lists of numbers. It is not part of what three.js promises, so it may break with the next version: pin it with a test.
- The queue is one more client of the one purse, part E of [FRQ-31](../frq/frq-31-steady-frames-on-any-machine.md).
- **It moves memory to the card sooner.** Today 291 MB of shapes in New York are in script and not yet on the card. Send only what is within reach of the camera, nearest first, and settle the amount with step D.
- Measure: `arrivals.ts` ("most in a frame" at or under the queue's size; today 35), `near-and-fast.ts --what fast` (no frame over 25 ms, 99th percentile at most 16.7), and a recorded ride with a hand on the view: nothing appears later than today.

### C. Pools move copies (BUG-58)

As BUG-58 says: take out a tile's copies and put in another's, do not walk all of them; one pool a frame. Add: send only the part of the list that changed. Measure: `arrivals.ts` (copies walked a second; today 18,500), and the worst frame of `pools` in `near-and-fast.ts` (today 8.3 ms).

### D. Let go of what the card has (BUG-46)

Owner: `performance-engineer` agent. Small for pictures, medium for shapes.

1. **Pictures:** the hook that `ground.ts` uses, on people, vehicles, both stacks of slopes, leaves and the rider: 356 MB of script memory. Watch: `send` in `stock.ts` sends a stack a few sheets at a time and needs the bytes until the last; WebGL 2 has no such parts.
2. **Shapes that never change** (houses, the far city, sidewalks, trimmings): let go of their arrays after sending, by a step of our own. Up to 360 MB of script memory. Watch: a level change, a tile that leaves and comes back, and what culls by a shape's bounds must have those bounds first. The device being lost already means a reload.
3. **Smaller numbers:** places as 16 bits within a tile, slants as 8 or 16, colours as 8. About 150 of 261 MB, in script and on the card alike. Needs the pipeline or the builders to write them so; with [FRQ-29](../frq/frq-29-a-binary-city-pack.md).
4. **Then the card:** [FRQ-55](../frq/frq-55-pictures-packed-on-the-card.md) for people and vehicles (196 MB to about 50), and half-size sheets at `low` and `medium`.
5. **First, split the 430 MB** that the probe did not see, so that the budget can be argued from a whole table.

Measure: `held.ts`, then `npm run perf:tiles -- --city new-york` and `npm run perf:memory`.

### E. Fewer objects in a pass (BUG-59)

Owner: `rendering-engineer` agent. Medium to large; needs a design first, and [FRQ-26](../frq/frq-26-a-lighter-scene.md) and [FRQ-27](../frq/frq-27-detail-by-distance.md) are where it belongs.

- The ground: 168 of 620. Squares that share a picture list, so that neighbours can be one mesh. With step A's question about how many squares there are.
- Houses: 163. Six meshes a tile over 60 tiles and three shadow passes: which of them need each pass?
- Try what the second reason costs: turn the smoothing between frames off for a reading. If the frame falls much, the question of whether that smoothing earns its place goes to the `game-director` agent.
- Ask three.js whether a material of nodes that reads nothing changing can be skipped. Until then, do not count on it.
- Measure: `refresh.ts` (objects whole in a frame), `npm run perf:counts`, `near-and-fast.ts --what near --sights valencia,coit`.

### F. The rest

- **Garbage:** [BUG-19](../bugs/bug-19-garbage-while-riding.md)'s slices, now with a price: 3.5 points of a core off the page's thread at speed, and 50 MB a second even standing.
- **The prototype that changes while riding:** find it. Start from the names in section 1 and V8's `--trace-deopt`.
- **One purse** for background work, FRQ-31 part E, after A to C: by then there is less to share out.
- **BUG-59 still needs Matt's answer:** which landmark, which city, riding or standing. And the card's own time there, CHORE-14.

## Found on the way

- **Every frame is written down twice** in `game.frames`: once in `Game.frame` (`src/app/game.ts`) and once round it in `src/ui/play.ts`. Means and percentiles hold; any count of frames taken from it is double. The new probes take every second entry.
- In the recording with samples, `Bindings.updateForRender` shows no time standing and 89 ms a second at speed. That is the compiler folding it into its caller when nothing new arrives, not a real difference: `refresh.ts` shows the same path taken for every object in both.

## Not tested

- **Any fix.** Every step above is a proposal with a measure, not a result.
- **Whether step A stops the compiling.** It follows from V8's stated reasons only.
- **The second reason nothing is skipped**, by turning it off.
- **The card's own time**, and so whether step E helps the player's fan or only the script's milliseconds.
- **New York's own ride** was read at load 26 to 41 and is left out.
- **Saskatoon and Baku**, `low` and `medium`, WebGL 2, dusk and night.
- V8's log starts its clock with each thread, a few seconds apart; counts for the workers at speed are "at least".
- One run of each reading, except where two are given. Read the differences and the counts.
