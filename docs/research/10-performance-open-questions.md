# Research 10: Questions to settle before the large speed work

2026-12-27. Each is a task for one agent: a question, why it matters, what is known, how to answer it in a fixed time, and what to hand back. They come from [research 9](09-performance-investigation.md) and serve [FRQ-24](../frq/frq-24-world-class-speed.md).

**An answer is a measurement on this game, not an opinion or a blog post.** Build the smallest thing that can be timed, on a branch that is thrown away, and write the result as `docs/research/NN-title.md` with the numbers, the machine and what was not tested. Do not merge the experiment. Read the documentation of the installed three.js version, not memory: it changes every month, and the names below were checked only against the source of 0.188 in `node_modules`.

| ID | Question | Owner | Time | Decides | Needs first |
|---|---|---|---|---|---|
| [RQ-1](#rq-1-which-of-the-renderers-fast-paths-pay) | Which of the renderer's fast paths pay? | `rendering-engineer` agent | 2 days | How FRQ-26 is built | CHORE-20 helps |
| [RQ-2](#rq-2-bake-it-build-it-in-a-worker-or-leave-it) | Bake it, build it in a worker, or leave it? | `architect` agent | 2 days | FRQ-25, FRQ-28, FRQ-29 | Nothing |
| [RQ-3](#rq-3-what-should-the-ground-be-made-of) | What should the ground be made of? | `rendering-engineer` agent | 3 days | FRQ-30 | CHORE-14 |
| [RQ-4](#rq-4-what-do-shadows-cost-and-what-is-cheaper) | What do shadows cost, and what is cheaper? | `rendering-engineer` agent | 1 day | Part of FRQ-26 | CHORE-14 |
| [RQ-5](#rq-5-how-many-dots-and-how-are-edges-smoothed) | How many dots, and how are edges smoothed? | `rendering-engineer` agent | 1 day | FRQ-31 | CHORE-14 |
| [RQ-6](#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes) | How coarse can the pack be before the ride changes? | `geospatial-engineer` agent | 1 day | FRQ-29 | Nothing |
| [RQ-7](#rq-7-can-the-simulation-run-without-making-garbage-and-off-the-pages-thread) | Can the simulation run without garbage, and off the page's thread? | `traffic-engineer` agent, with the `architect` agent | 2 days | BUG-23, FRQ-28 | CHORE-17 |
| [RQ-8](#rq-8-how-long-from-key-to-screen) | How long from key to screen? | `performance-engineer` agent | 1 day | A budget in FRQ-24 | Nothing |
| [RQ-9](#rq-9-what-does-world-class-mean-in-numbers) | What does "world class" mean in numbers? | `performance-engineer` agent | 1 day | The budgets in FRQ-24 | CHORE-19 helps |

Times are guesses. RQ-2 and RQ-6 can start today.

---

## RQ-1: Which of the renderer's fast paths pay?

**Why.** `renderer.render` is 94% of a frame's script time, and most of that is bookkeeping per object ([finding 1](09-performance-investigation.md#1-a-frame-is-nearly-all-renderer)). three.js has several ways to do less of it. Which help here, by how much, and what they cost, is not known.

**Known.** 3,200 objects, 770 draws, two passes. Present in the installed source, none used by the game: `Object3D.static` ("certain state checks can be bypassed"), `BundleGroup` (WebGPU render bundles; `static` by default), `BatchedMesh` (many shapes, one material, one object), `matrixWorldAutoUpdate`, `LightShadow.autoUpdate`. The game does set `matrixAutoUpdate = false` on most static meshes.

**Try, one at a time, on the Valencia scene and the 75 second ride:**
1. `static = true` on every mesh in a tile.
2. Each tile's group as a `BundleGroup`. Then one bundle for all open tiles.
3. `matrixWorldAutoUpdate = false` on tile groups, with the world matrix set once.
4. A tile's eight building meshes merged into one mesh with the style as a number per corner, so one material draws all of them.
5. All open tiles' buildings in one `BatchedMesh`: add on arrival, delete on leaving.
6. Far parked cars as one pool per model for the whole view (as trees are), in place of 1,792 meshes.

**Hand back.** A table: script time, draws, objects, memory, and cost to add or remove a tile, for each. Whether each works on WebGL 2. Which to build, in what order. Pictures before and after from `npm run play:shots -- --tour`, since a bundle that goes stale shows the wrong thing.

**Watch out.** Tiles come and go every second on a fast ride: a bundle or batch that is rebuilt on every change may cost more than it saves. Culling: one big object cannot be skipped when half of it is behind the rider. Measure with `scripts/probes/frames.ts` and `scripts/probes/calls.ts`.

## RQ-2: Bake it, build it in a worker, or leave it?

**Why.** Everything is built on the page's thread: 3.7 s of work before the title screen, and ground pictures, sidewalk pieces and tile meshes during the ride. Each could move to the pipeline (done once, downloaded), to a worker (done on the player's machine, off the thread), or stay. The choice sets the pack format and the module boundaries, so it comes before FRQ-25, FRQ-28 and FRQ-29.

**Known.** No worker anywhere in `src`. `geo`, `world`, `sim` and `route` have no clock, chance or page access, so they can run in a worker as they are. [ADR 0003](../adr/0003-load-the-city-in-tiles.md) keeps collision truth in the full-resolution data; [ADR 0001](../adr/0001-platform-and-architecture.md) keeps the game off live services.

**Answer for each of these:** the lane graph and router; ground heights; the plain far ground's colours (`plain`, `farLand`); sidewalk shapes (`Slabs.make`); building meshes (`raise` in `src/render/buildings.ts`); ground pictures (`Painter`); the search list.

| For each, find | How |
|---|---|
| Bytes if baked, after compression | Write it from the pipeline to a scratch file and measure. Sidewalk meshes may weigh more than the tile they come from |
| Time if built in a worker, and time to hand the result over | A scratch worker; transfer the arrays, do not copy them |
| What the page's thread still has to do | Upload to the card; measure that alone |
| What breaks | Vite's worker build, the layers rule, tests in Node, `npm run dev` |

**Hand back.** An ADR: what is baked, what is built in which worker, the message format, how a worker is tested in Node, how determinism is kept (same inputs, same arrays), and the fallback when a worker cannot start. A table of bytes against milliseconds for each item.

**Watch out.** Baked meshes are derived data: they must be rebuilt by `npm run data:build` and never hand-edited. A worker that paints with `OffscreenCanvas` depends on the browser: check Safari. Do not move anything the bike can touch behind a message that can arrive late.

## RQ-3: What should the ground be made of?

**Why.** Ground pictures are the cause of the stalls ([BUG-18](../bugs/bug-18-ground-painting-stalls-frames.md)), most of the card's memory ([BUG-21](../bugs/bug-21-graphics-memory.md)), 0.65 s of the start, and up to 152 draws. Painting the same thing faster may not be enough.

**Known.** 182 pictures held; 714 painted in 75 seconds; one paint 10 to 21 ms on the 2D canvas; 3 cm a dot nearest the rider.

**Compare, on one square kilometre round Valencia Street:**

| Way | Idea |
|---|---|
| A. Today's, in a worker | `OffscreenCanvas` paints; the page receives a finished bitmap |
| B. The card paints | Lane lines, crossings and kerbs as shapes drawn into a texture by the renderer, a few squares a frame |
| C. Rings that follow the rider | A fixed handful of textures, each twice as coarse as the last, updated at their edges as the rider moves (a clipmap). Memory stops depending on where you have been |
| D. No pictures | Asphalt as a plain material; paint as thin flat shapes on the road, built once per tile like buildings. Sharp at any distance, no texture memory |
| E. Distance fields | One small texture per tile holding distance to the nearest line; the shader draws crisp edges from it |

**Hand back.** For each: worst frame while riding at 11 and 45 m/s, memory on the card, draws, start-up cost, how lane lines look at 2 m and at 200 m and at dusk (pictures), and what it does to WebGL 2. A recommendation.

**Watch out.** **Road paint is information, not decoration.** A bike lane, a crossing, a stop line and a sharrow must be as readable as today at every distance at which today's can be read. Fine lines far away must not shimmer. Judge pictures side by side; ask the `fidelity-auditor` agent to look.

## RQ-4: What do shadows cost, and what is cheaper?

**Why.** The shadow pass is 15% of busy time on the script side alone: the scene is walked and drawn again from the sun every frame, about 195 draws ([finding 1](09-performance-investigation.md#1-a-frame-is-nearly-all-renderer)). Its cost on the card is unknown. The sun does not move during a ride and buildings never do.

**Try.**
1. `sun.shadow.autoUpdate = false`, updating when the rider has moved some metres or every Nth frame. Does the shadow of a moving car lag visibly?
2. Two maps: one for things that never move, redrawn rarely; one small one for the rider and traffic near by, every frame.
3. Fewer casters: only buildings and trees within the map's reach; no shadows from far parked cars.
4. Cascades (`CSMShadowNode` or `TileShadowNode` are in the three.js examples): sharper near, cheaper far?

**Hand back.** Script and card time for each, pictures at noon and at dusk, and whether the rider's own shadow still moves smoothly. It is one of the few things on screen that moves with every pedal stroke.

## RQ-5: How many dots, and how are edges smoothed?

**Why.** On a MacBook the high picture is 3840 by 2160 with four samples a dot: 33 million samples a frame. Nobody knows what that costs, since no command can see it ([finding 9](09-performance-investigation.md#9-what-the-commands-cannot-see)). A weaker card will pay for it first.

**Try, at two dots per pixel, in a visible window:** four samples; two; none with a smoothing pass after (FXAA, SMAA and TRAA nodes are in the three.js examples); drawing at 70% and scaling up. Read the card's time for each.

**Hand back.** Card time, memory and pictures for each, with thin things in view: wires, lane lines far off, railings. Which the `high`, `medium` and `low` levels should use, and whether resolution can change during a ride without the player noticing (for [FRQ-31](../frq/frq-31-steady-frames-on-any-machine.md)).

**Watch out.** Smoothing over time smears things that move across the view: a game seen from a moving bike is the hard case. Judge it in motion, not in a still.

## RQ-6: How coarse can the pack be before the ride changes?

**Why.** Ground heights are 4.45 MB of the 6.4 MB start. Coarser steps halve it or better ([finding 8](09-performance-investigation.md#8-the-pack)). But climb, slope and stress come from these heights, and the project's rule is that speed is never bought with truth.

**Measure, for each candidate (2 cm, 5 cm, 10 cm steps; 2 m and 4 m spacing):**
1. The largest and the 99th percentile change in height along every street.
2. The change in every street's slope, and how many change slope class or stress level. **This number should be zero.**
3. The change in total climb for the fixed routes in `tests`.
4. Where bridges and steep blocks (17th Street, Palm Lane) sit after the change.

The same for buildings in centimetres, trees in decimetres, and street lines: how far does any corner move, and does any building's wall cross a kerb it did not cross before?

**Hand back.** A table of size against error, and a recommended step for each property, with the error stated in the pack's own notes. A test that fails if a pack's rounding moves a street into another stress level.

**Watch out.** Collision uses buildings at full resolution today ([ADR 0003](../adr/0003-load-the-city-in-tiles.md)). A rounded wall is a moved wall: by at most 5 mm at centimetre steps, which should be said, not hidden.

## RQ-7: Can the simulation run without making garbage, and off the page's thread?

**Why.** The simulation is 4% of a frame, but it makes a large share of the garbage (people on foot alone 171 MB in 30 seconds), its worst step has no room under budget ([finding 10](09-performance-investigation.md#10-the-simulation)), and it shares a thread with drawing. World-class games run the world apart from the picture.

**Find out.**
1. Where a step allocates. `Traffic.step` builds maps, lists and text keys each step; `People.move` makes points. A list by function from `scripts/probes/profile.ts` and from `node --heap-prof`.
2. How far plain arrays of numbers for vehicles and people (one array per property, no object per vehicle) cut step time and garbage. Try it on `People` only, behind the same interface.
3. Whether the step can run in a worker and send positions over: what the delay is, how the bike (which must stay on the page's thread with the keys) meets traffic that is one step behind, and whether replays stay identical.

**Hand back.** Numbers for 1 and 2. For 3, a written design with its risks, and a clear yes or no. **The same seed and inputs must give the same ride, to the bit**: `tests/sim.test.ts` and `tests/people.test.ts` already check it and must pass unchanged.

**Watch out.** Do not change behaviour while changing layout. `npm run traffic:report` before and after must print the same counts.

## RQ-8: How long from key to screen?

**Why.** It is what "responsive" means to a hand, it has never been measured, and it is on the `perf-check` skill's own list of things not covered.

**Measure.** From a key press to the frame in which the bike's speed or lean first changes on screen. Inside the game: stamp the key event, the step that reads it and the frame that shows it. Outside: record the screen at 240 frames a second with a phone and count, once. At 60 and at 120 Hz if a screen allows.

**Known.** The bike steps at 60 Hz and the picture blends between the last two steps, so the picture is always up to one step behind by design.

**Hand back.** Milliseconds at each stage, and whether the blending can be skipped for the rider's own bike without it looking rough. A proposed budget for FRQ-24.

## RQ-9: What does "world class" mean in numbers?

**Why.** The player's words are "world class" and "blazing fast". [FRQ-24](../frq/frq-24-world-class-speed.md) proposes numbers from judgement. They should rest on something.

**Find.** Published targets and measurements for things a player would compare this with: browser games and map views that draw a city in 3D, and the public guidance for web pages on loading and responsiveness. For each: time to first picture, time to first input, frame time, download, memory, and on what machine. Dated sources only; say when a number is a vendor's own claim.

**Hand back.** A table of five to ten references beside our numbers, and a revised proposal for each budget in FRQ-24, with the reason. One page.

**Watch out.** No content from Google, Apple or Bing maps may be used as input to the game ([ADR 0002](../adr/0002-data-and-licences.md)). Reading their public performance figures is not input; copying how their city looks would be.
