# Research 9: Where the time and the memory go

2026-12-27. Commit `de14df6`, packs `sf-wiggle 5cb614006250` and `saskatoon 2f1638ffa0db`, three.js 0.188, Chrome 159.

The player asked for a game that is world class in speed. This record measures the game as it is and names what stands in the way. It changes no game code. The work it leads to is in [FRQ-24](../frq/frq-24-world-class-speed.md); the questions it could not settle are in [research 10](10-performance-open-questions.md).

## In short

| | Finding | Number | Task |
|--:|---|---|---|
| 1 | Nearly all of a frame's script time is the renderer walking a scene of 3,200 objects | 94% of 8.7 to 9.8 ms | [FRQ-26](../frq/frq-26-a-lighter-scene.md) |
| 2 | A frame draws far more than the eye can use | 690 to 830 draw calls, 2.5 to 4.0 million triangles | [FRQ-26](../frq/frq-26-a-lighter-scene.md), [FRQ-27](../frq/frq-27-detail-by-distance.md) |
| 3 | The frames that stall are ground pictures being painted | Single paints of 10 to 21 ms, 9.5 a second | [BUG-18](../bugs/bug-18-ground-painting-stalls-frames.md), [FRQ-30](../frq/frq-30-ground-without-big-pictures.md) |
| 4 | Riding makes garbage very fast | 102 MB a second | [BUG-19](../bugs/bug-19-garbage-while-riding.md) |
| 5 | **Memory grows as you ride, and no command saw it** | 189 MB to 1,016 MB in six minutes | [BUG-17](../bugs/bug-17-memory-grows-as-you-ride.md) |
| 6 | The graphics card holds a lot, most of it ground pictures | 650 to 880 MB | [BUG-21](../bugs/bug-21-graphics-memory.md) |
| 7 | The start is work on the page, and a second visit is hardly quicker | Title screen after 4.0 to 4.4 s, then 3.1 to 3.4 s | [BUG-1](../bugs/bug-1-slow-first-load.md), [FRQ-25](../frq/frq-25-instant-start.md) |
| 8 | The pack could be about half the size | 6.4 MB before the title screen | [FRQ-29](../frq/frq-29-a-binary-city-pack.md) |
| 9 | No command sees the graphics card, a sharp screen, or a single slow frame's cause | Four times the dots, same reading | [CHORE-14](../chores/chore-14-time-the-graphics-card.md) |
| 10 | The simulation is cheap but makes garbage, and its worst step sits at the budget | Worst 4.0 ms against 4 | [BUG-23](../bugs/bug-23-uneven-simulation-steps.md) |
| 11 | Small things are done again every frame | People on foot: 5% of script time | [BUG-20](../bugs/bug-20-people-on-foot-cost.md), [BUG-22](../bugs/bug-22-tile-slices-overrun.md) |

**The game holds its present budget on this machine.** Frames came every 16.7 ms on a 60 Hz ride, with one long frame in 75 seconds. What follows is the distance from there to "world class", and three real defects: findings 3, 4 and 5.

## How it was measured

- **Machine:** Apple M1 Pro, 10 cores, 32 GB, macOS 27.0.1. Not the base laptop the [quality PRD](../prd/02-quality.md) names; nobody has measured on one.
- **It was busy.** Load was 5 to 36 on 10 cores throughout: other work was running. **Times are for comparing parts of one run with each other, not for quoting.** Counts and sizes are the same on every run. Where a time changed with load, both are given.
- **Browser:** Chrome 159 with no window, WebGPU, 1920 by 1080, one screen dot per pixel, high picture, clear day, seed 1, normal traffic. Finding 9 says what that hides.
- **Build:** `npm run build`. Function names come from a second build without minifying.
- **Tools:** the three commands that exist, and ten throwaway probes kept in [`scripts/probes`](../../scripts/probes/README.md) so each number can be taken again.

## 1. A frame is nearly all renderer

A 75 second ride through the Mission at 11.4 m/s, 4,487 frames, each split into parts. Two runs.

| Milliseconds of script in a frame | Middle | 95th | 99th | Worst | Share |
|---|--:|--:|--:|--:|--:|
| Whole frame | 8.7 to 9.8 | 12.9 to 14.3 | 15.8 to 17.3 | 31.7 to 33.9 | 100% |
| `renderer.render`, three.js | 8.4 to 9.5 | 11.1 | 12.8 | 15.4 to 17.1 | 94% |
| Ground: choose and paint (`Land.update`) | 0.2 | 1.5 | 4.0 | 20.9 | 4% |
| Simulation (`Game.step`) | 0.4 | 0.9 | 1.0 | 2.0 to 2.4 | 4% |
| People on foot (`Walkers.update`) | 0.3 | 0.4 | 0.4 | 1.3 | 3% |
| Sidewalks (`Slabs.update`) | 0.0 | 1.6 | 1.8 | 2.8 | 3% |
| Hiding far small things (`View.cull`) | 0.2 | 0.3 | 0.3 | 0.4 | 2% |
| Tile meshes in slices (`View.toil`) | 0.0 | 0.1 | 3.1 | 9.0 to 9.8 | 1% |

Shares add to more than 100% because the clock was read inside each part. Script time was over 8.3 ms, the whole of a 120 Hz frame, in 2,856 to 4,208 of 4,487 frames.

Inside the renderer, from a sampled profile of 30 seconds on the Wiggle (17.1 s busy):

| Part of three.js | Share of busy time | What it is |
|---|--:|---|
| Drawing objects one by one (`_renderObjectDirect`) | 54% | For each of about 770 draws: find its state, check whether anything changed, write its numbers, bind, draw |
| of that, state lookups (`getNodeBuilderState`, `updateForRender`, `_getWeakMap`) | 20% | Looked up again every frame for things that never change |
| of that, `setVertexBuffer`, `setBindGroup`, `writeBuffer` | 15% | Calls into the browser's graphics layer, per draw |
| The shadow pass (`renderShadow`) | 15% | The whole scene is walked and drawn a second time from the sun, every frame |
| Placing every object (`updateMatrixWorld`) | 8% | 3,200 objects visited each frame; almost none have moved |
| Testing every object against the view (`project`) | 8% | The same 3,200, twice: once for the camera, once for the sun |

**What this means.** The cost follows the number of objects and draws, not the number of triangles or dots. The scene had 3,167 to 3,352 objects for about 770 draws. Cutting objects and draws is the largest single gain there is, and three.js has ways to say "this never changes" that the game does not use: [RQ-1](10-performance-open-questions.md#rq-1-which-of-the-renderers-fast-paths-pay).

## 2. What a frame draws

Each kind of thing was taken out of the picture in turn, with the game paused. Counts, so they hold on any machine.

| Valencia Street, 773 draws, 3.48 million triangles | Objects in the scene | Draws | Triangles |
|---|--:|--:|--:|
| Buildings, landmarks, signal poles and lamps, by tile | 540 | 234 | 737,000 |
| **Parked cars further off, by tile** | **1,792** | 144 | **1,005,000** |
| Moving cars and cyclists | 78 | 101 | 415,000 |
| Trees, street furniture and park things, in pools | 65 | 87 | 418,000 |
| Ground pictures and plain squares | 321 | 75 | 250,000 |
| The rider | 24 | 48 | 28,000 |
| Wires, street names, shop boards, park meshes, by tile | 235 | 45 | 6,000 |
| Parked cars beside the rider, full models | 10 | 16 | 454,000 |
| Sidewalks | 21 | 10 | 71,000 |
| People on foot | 5 | 10 | 91,000 |

Without shadows: 578 draws and 2.42 million triangles. Market Street: 690 draws, 2.53 million. The Panhandle: 827 draws, 3.57 million, with 152 draws for ground alone.

Things that stand out:

- **Parked cars further off are more than half the objects and nearly a third of the triangles.** Each tile makes a mesh per 128 m cell, per model, in two parts: 1,792 meshes for 9,795 cars. A far car is 1,220 triangles. Drawn all at once they would be 11.9 million.
- **Buildings are eight meshes a tile**, one per wall style: 444 meshes for one view. Their corners are not shared (no index): 998,000 triangles use 2.99 million corners of 48 bytes each, 144 MB.
- **The rider is 24 meshes**, each drawn twice: 48 draws for 10,266 triangles.
- **A parked car beside the rider is about 11,400 triangles**, and ten of them are 454,000.
- **Triangles at `low`:** 1.72 million and 478 draws. `low` is not light.

## 3. The frames that stall

On the 75 second ride the slowest frames were all the same thing:

| Frame's script time | What it was |
|--:|---|
| 31.7 ms | Painting ground 20.9, renderer 10.6 |
| 23.9 ms | Painting ground 12.5, renderer 11.4 |
| 23.3 ms | Renderer 9.9, tile meshes 9.0, painting ground 3.4 |
| 22.9 ms | Painting ground 12.4, renderer 10.9 |
| 22.4 ms | Painting ground 11.4, renderer 11.1 |

31 to 62 frames in 4,487 had script time over 16.7 ms. On a quieter ride of 30 seconds on the Wiggle it was 14 to 21 in 1,800.

- **Ground.** The near ground is a tree of square pictures painted with the browser's 2D canvas on the page's thread: 1,024 dots across for the finest squares of 32 m, 512 for the rest. 714 were painted in 75 seconds at 11.4 m/s, and 1,899 in a 60 second crossing at 45 m/s. One paint takes 10 to 21 ms and cannot be split. [BUG-18](../bugs/bug-18-ground-painting-stalls-frames.md).
- **Tile meshes.** `View.toil` gives itself 3 ms a frame and took up to 9.8: one step of its work is larger than the slice. [BUG-22](../bugs/bug-22-tile-slices-overrun.md).
- **Starting a ride** blocks for 135 to 316 ms (finding 7).
- **Unexplained.** `npm run perf` showed one frame of 249 ms and one of 300 ms in two of its four scenes on one run, and none on the run before. `npm run perf:tiles` showed 340 ms of script once; that one is probably the start of its ride. The commands keep no record of what a single frame was made of, so the cause is not known. [CHORE-14](../chores/chore-14-time-the-graphics-card.md) and [CHORE-20](../chores/chore-20-frame-parts-without-wrapping.md) fix that.

Tiles themselves were never late: 0 frames waited for one, on every ride.

## 4. Garbage

In 30 seconds of riding the game made **3,065 MB of short-lived memory: 102 MB a second**, with 99 MB in use before the ride. Script memory rose and fell between 350 and 630 MB as the browser collected it. Collection took 188 ms of the 30 s by the profile, but a large collection is one pause, and where it lands is not ours to choose.

| Made by | MB in 30 s | What it is doing |
|---|--:|---|
| `Pavement.at`, `src/world/pavement.ts` | 321 | Finding the sidewalk under a point; a new object and arrays per call |
| `Line.nearest`, `src/geo` | 179 | Returns a new object for every question |
| `People.move`, `src/sim/people.ts` | 171 | People on foot, each step |
| `Slabs.make`, `src/render/pavement.ts` | 168 | Sidewalk meshes built into growing lists of numbers |
| three.js, `needsRenderUpdate` and its sort and update | 355 | Inside the renderer, per object per frame |
| Lists growing (`push`) and `Math.hypot` | 244 | Spread through our code; `hypot` with many arguments allocates |
| `Signals.update`, `src/render/things.ts` | 105 | Every signal lamp, every frame |
| `Line.place` | 86 | A new point for every question |
| Text matching (`exec`, `split`) | 104 | Keys built from text and taken apart again, colour names read as text |
| `Land.update`, `src/render/land.ts` | 168 | The tree of ground squares is listed afresh every frame |

[BUG-19](../bugs/bug-19-garbage-while-riding.md) has the rest and the order to take them in.

## 5. Memory grows as you ride

The map was crossed and crossed back at 45 m/s for six minutes, about 16 km, reading memory every 15 seconds after a forced collection.

| Seconds | 0 | 60 | 120 | 180 | 240 | 300 | 360 |
|---|--:|--:|--:|--:|--:|--:|--:|
| Script memory, MB | 86 | 127 | 109 | 119 | 118 | 116 | 132 |
| **Memory behind number arrays, MB** | **189** | **499** | **544** | **638** | **692** | **717** | **1,016** |
| Renderer's own count, MB | 471 | 774 | 633 | 623 | 708 | 722 | 856 |
| Tiles open | 32 | 67 | 69 | 74 | 70 | 68 | 70 |

Script memory is level. That is the number `npm run perf:tiles` reads, so it reported no growth. The memory behind number arrays, which that reading leaves out, **grew by 830 MB and was still rising**.

**Cause, tested.** `Slabs.drop` in `src/render/pavement.ts` frees a sidewalk piece's shape but never tells the renderer to forget the mesh. three.js keeps a record for every mesh it has drawn until the mesh itself is disposed, and the record holds the mesh and its arrays. Tiles already do this (`View.raze` says why in a comment); sidewalks do not. With that one call added from outside, in the page and not in the game, the same ride stayed between 150 and 300 MB with no trend:

| Seconds, with the call added | 0 | 60 | 120 | 180 | 240 | 300 |
|---|--:|--:|--:|--:|--:|--:|
| Memory behind number arrays, MB | 180 | 247 | 151 | 205 | 187 | 168 |

[BUG-17](../bugs/bug-17-memory-grows-as-you-ride.md). Also seen: the traffic's store of paths (`Traffic.legs`) grew from 245 to 3,317 entries and never shrank. It is small, and it stops at the number of paths in the city, but nothing bounds it.

Six minutes is not thirty. The budget's own test has still never been run.

## 6. What the graphics card holds

After the 30 second ride, by the renderer's own count: **651 MB**, and **884 MB** after the 75 second one.

| Held | MB | Why |
|---|--:|---|
| Ground pictures | 477 to 660 | 182 pictures. 53 of them are 1,024 dots square for a 32 m square of ground: 3 cm a dot. With their smaller copies each is 5.6 MB |
| Shapes | 130 to 207 | Mostly buildings, at 48 bytes a corner with no shared corners |
| The same shapes, kept a second time by the script | 232 | The arrays stay in script memory after they are sent to the card |

788 to 1,225 shapes, 177 to 246 textures, 86 shader programs, 1,343 small blocks of numbers for the card. The count leaves out the picture itself: at 3840 by 2160 with four samples a dot that is about 265 MB more for colour and depth. Not measured. [BUG-21](../bugs/bug-21-graphics-memory.md).

## 7. The start

Opening the page to the title screen, then the press to riding, three times each, from an empty cache and again with it full. 50 Mbit/s, 40 ms each way.

| Seconds | San Francisco | Saskatoon |
|---|--:|--:|
| **Opening to title screen, first visit** | **4.0 to 4.4** | **2.9 to 3.0** |
| **The same on a second visit** | **3.1 to 3.4** | **2.7 to 2.8** |
| Longest block before the title screen | 0.57 to 0.62 | 0.48 to 0.50 |
| **Press to riding** | **1.7 to 2.3** | 0.1 to 0.3 |
| Longest block after the press | 0.14 to 0.32 | 0.06 to 0.26 |
| Downloaded before the title screen | 6.38 MB, 42 files | 1.81 MB, 40 files |

`npm run perf:load` (straight into a ride): first pedal after 4.5 to 4.9 s, 6.5 MB.

**Where the four seconds go**, San Francisco:

| Step the bar names | Seconds | What is really happening |
|---|--:|---|
| Page and code | 0.2 | One script of 1.24 MB, 0.37 MB sent. 83% of it is three.js |
| Fetching San Francisco | 1.0 | 4.45 MB of ground heights for the whole city, 0.87 MB of streets. Nothing starts until the script has arrived |
| Connecting the lanes | 0.3 | Reading the streets as text (0.03 to 0.1 s), unpacking heights (0.03 to 0.12 s), building the lane graph (0.12 to 0.26 s) |
| Laying out the streets | 0.6 | `Land`'s constructor: colouring the plain far ground by asking, for every corner on the whole map, which park or water it lies in (`plain` 0.31 s, `farLand` 0.25 s) |
| Mixing the paint, timing the lights | 0.2 | Shared shapes for street furniture; the router and the search list |
| **Painting the road** | **1.8 to 2.1** | `View.settle`: painting the ground pictures round the start (0.65 s), building sidewalk pieces (0.63 s), tile meshes (0.38 s) |
| First frames | 0.3 to 0.4 | Shaders built on first use (0.2 s) |

Two functions are a quarter of all the work before the title screen: `Pavement.at` (0.43 to 0.46 s) and `inside` (0.42 s), a point-in-outline test.

- **The second visit saves only the download.** All the building is done again. And the browser asks the server about every one of the 42 files, since nothing says they are unchanged.
- **The press is the same work again** at the ride's own start: `begin` runs `settle` there.
- **Saskatoon's start is the same shape**: 1.6 s of "Painting the road" on a quarter of the download.
- **Nothing here needs the page's thread** except putting the result on screen. No worker is used anywhere in `src`.

[BUG-1](../bugs/bug-1-slow-first-load.md) has the player's verdict; [FRQ-25](../frq/frq-25-instant-start.md) is the lasting answer.

## 8. The pack

| San Francisco, MB | As written | Sent today (gzip) | With brotli |
|---|--:|--:|--:|
| `ground.bin`, all at the start | 4.45 | 4.45 | 4.45 |
| `streets.json`, at the start | 4.13 | 0.85 | 0.60 |
| `city.json`, `far.bin` | 0.79 | 0.13 | 0.10 |
| 528 tiles, as you ride | 16.39 | 5.31 | 4.04 |

A middle tile is 31 KB as written and 11 KB sent; the largest 67 and 21. Saskatoon: ground 0.95 MB, streets 0.25, 120 tiles 0.53.

Other ways of writing the same things, tried on the real pack by `scripts/probes/pack.mjs`. Sizes only; nothing was loaded this way.

| Change | MB sent | Against today |
|---|--:|--:|
| Ground, the same heights, low and high bytes apart | 3.62 | 19% less, nothing lost |
| Ground in 2 cm steps | 2.93 | 34% less |
| Ground in 5 cm steps | 2.22 | 50% less |
| Ground every 4 m, 1 cm steps | 1.46 | 67% less |
| Ground every 16 m, 10 cm steps: enough for far hills | 0.09 | 98% less |
| Buildings and trees in tiles as whole centimetres in short numbers | 3.05 | 43% less than 5.31 |
| The same with brotli | 2.78 | 48% less |

Buildings are 13.7 of the 16.4 MB of tiles: 53,202 of them with 656,447 corners, written as text. In `streets.json` the streets are 2.37 MB as written, places 0.93, sidewalks' centre lines 0.44.

**Whether coarser ground changes the ride or a route's climb was not tested.** That is a truth question, not a size one: [RQ-6](10-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes). [FRQ-29](../frq/frq-29-a-binary-city-pack.md).

## 9. What the commands cannot see

| Blind spot | Evidence |
|---|---|
| **The graphics card's time** | With the 60 Hz limit off, the time between frames was 0.2 to 0.4 ms above script time at 1920 by 1080, and the same at 3840 by 2160: four times the dots, no change. Either the card has room to spare or the method cannot see it. Nobody knows which |
| **A sharp screen** | Every command draws one dot per pixel. A MacBook's screen has two: the high picture is then 3840 by 2160 with four samples a dot |
| **A visible window** | Everything here ran with no window. The commands take `--window`; it was not used, the machine being shared |
| **What a slow frame was** | `npm run perf` keeps the gaps between frames and one middle script time. A 300 ms frame cannot be told from a busy machine |
| **Memory behind number arrays, and the card's** | `npm run perf:tiles` reads script memory only. Finding 5 hid there |
| **The title screen, the press, the second visit, Saskatoon** | `npm run perf:load` goes straight into a ride in San Francisco |
| **The simulation** | No command. The `perf-check` skill says to write a throwaway script |
| **Key to screen** | Never measured |
| **The budget's machine** | Never named or measured |

Times with the limit off, for the record: 7.5 to 10.1 ms a frame at `high` at either size, 4.7 to 6.6 at `low`.

## 10. The simulation

Four minutes of a rider carried across San Francisco, 7,200 steps, timed by the thread's own processor time, outside the browser.

| | Middle step | 99th | Worst | Over 4 ms | Memory collected |
|---|--:|--:|--:|--:|--:|
| Normal traffic, 6 m/s | 0.9 ms | 1.8 | **4.0** | 0 | 130 times |
| Heavy traffic, 6 m/s | 1.7 ms | 2.4 | 5.5 | 3 | 218 times |
| Normal traffic, 11 m/s | 0.8 ms | 1.3 | 1.9 | 0 | 86 times |

By the wall clock the middle step is 0.47 ms at normal traffic; reading the processor's clock adds to it. In the browser the simulation took 0.4 ms of a frame, 4% of script time.

Where it goes: deciding what each vehicle does 32 to 35%, people on foot 13 to 18%, moving vehicles 13 to 15%, meetings at junctions 5 to 8%.

**An earlier run on the same code, with the machine far busier, showed steps of 7 to 27 ms of processor time.** The calmer run did not. They may be the machine and not the game; this record cannot say. Either way the worst step at normal traffic has no room under its 4 ms budget, and a step makes enough garbage to be collected every two seconds. [BUG-23](../bugs/bug-23-uneven-simulation-steps.md).

Outside the step: a route of 2 km takes 5 to 28 ms to find and 8 km takes 13 to 61 ms, on the page's thread. Fine today; it grows with the map.

## 11. Smaller things done every frame

From the 30 second profile:

| What | Cost | Why |
|---|--:|---|
| People on foot, `Walkers.update` | 5.3% of busy time | For each person, each frame: the sidewalk's height is looked up again (`Pavement.lift`, 3.3%), and seven colour names are read as text (`Color.setStyle`, 1%) |
| Ground squares, `Land.update` | 3% | The whole tree is walked and sorted each frame though the rider has moved 20 cm |
| Sidewalks, `Slabs.update` | 2.7% | Marching over a half-metre grid on the page's thread |
| Signal lamps, `Signals.update` | 1% | Every lamp on every open tile is written every frame; they change a few times a minute |
| The small map, `drawMap` | 1.1% | Redrawn in full every fourth frame |
| Hiding far small things, `View.cull` | 1.1% | 2,700 objects in tiles measured against the rider every frame |

[BUG-20](../bugs/bug-20-people-on-foot-cost.md) is the largest. The rest are in [BUG-19](../bugs/bug-19-garbage-while-riding.md) and [FRQ-26](../frq/frq-26-a-lighter-scene.md).

## What was not measured

- **A quiet machine, a base laptop, a visible window.** Every time here.
- **The graphics card:** its time, its real memory, its heat. No tool we have reads them.
- **WebGL 2.** Every run was WebGPU. The fallback's budget is 30 frames a second and nothing here checks it.
- **Safari, Firefox, Windows, Linux, any phone or tablet.**
- **A real network.** Only a line held to 50 Mbit/s on one machine.
- **Thirty minutes of riding.** Six, at five times riding speed.
- **Key to screen.**
- **Dusk, fog, heavy traffic in the browser, Saskatoon while riding.**
- **Whether any change proposed would look or ride the same.** Nothing was changed.

## To take the numbers again

`npm run data:build`, `npm run build`, then the table in [`scripts/probes/README.md`](../../scripts/probes/README.md). Results land in `artifacts/perf`. Record the load on the machine beside every time: `uptime` prints it.
