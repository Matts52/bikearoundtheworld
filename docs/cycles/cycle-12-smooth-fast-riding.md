# Cycle 12: smooth fast riding

Goal: riding fast through the Wiggle works the machine less and does not stall at corners, by steps A to D of [research 17](../research/17-smooth-fast-riding.md).

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| A, [BUG-58](../bugs/bug-58-riding-fast-works-the-machine-hard.md) | 0 | The ground's workers keep their canvases and lists | Every picture is the same to the byte; workers and compiler do less |
| B, BUG-58 | 0 | What is out of sight goes to the card a few meshes a frame | At 11.4 m/s no frame over 25 ms, 99th percentile at most 16.7 ms; `perf:tiles` holds 0 frames |
| C, BUG-58 | 1 | Pools move copies in place of writing all of them again | Copies written a second fall from 18,000 to hundreds; the same copies are drawn, held by a test |
| D, [BUG-46](../bugs/bug-46-memory-over-budget.md) | 1 | Script lets go of pictures and shapes that the card has | Number arrays in New York fall by 400 MB |
| Trial | 1 | Smoothing between frames off, for a reading | A number; a question for the `game-director` agent only if it is large |
| E, [BUG-69](../bugs/bug-69-automatic-never-steps-down.md) | 0 | Automatic suits a weak computer. Added by Matt during the cycle: "this thing needs to work on a not great windows for reference and be relatively smooth" | A ride that cannot keep up goes to `low` by itself, and the next start remembers; a machine that can is left alone |
| Question | 1 | Shadows kept between frames; the ground as rings that follow the rider | An answer with numbers, nothing built |

## Design

- **First sight** (`src/render/firsts.ts`). three.js sends a mesh when it first draws it, so new meshes are drawn once wherever the camera looks: 2 to 4 a frame, 1.2 MB at most, one if the last frame took over 11 ms of script, and one new material at a time. What is in view is drawn in any case and is not counted. Lists of copies that are still empty (cars, cyclists, trees) are drawn once at no size, so that their programs are written before they are needed.
- **Copies keep their slot** (`Slots` in `src/render/pool.ts`). The last one takes the place of one that leaves, and only what changed is sent. Tiles that are wholly in or out of reach cost one look. Far trees use the same.
- **Letting go.** `once()` marks a shape that nobody reads or changes after it is sent. Shapes that share a list with others must not be marked.

### Shadows kept between frames: not worth building for script

They are already partly kept: at `high` the ring of 16 m is drawn every frame, that of 64 m every 3rd and that of 280 m every 12th. `node scripts/probes/rings.ts`, standing: a frame that draws the second ring takes 0.8 to 0.9 ms of script more, and one that draws the third as well 0.1 to 0.3 more. Spread out that is about **0.3 ms a frame**, the most that keeping them could save. The ring of 16 m holds what moves and must be drawn. What the card would save is not known ([CHORE-14](../chores/chore-14-time-the-graphics-card.md)).

### The ground as rings that follow the rider: recommended, not begun

It answers research 17's question of whether 0.84 pictures a metre are needed. After step A the ground's workers still take about 15% of a core at speed, and ground squares are 168 of the 620 objects gone through in a frame. Rings would change both, and bound the memory. It replaces the painter and touches road paint, which is information, so it is a cycle of its own: way C of [RQ-3](../research/10-performance-open-questions.md#rq-3-what-should-the-ground-be-made-of), with [FRQ-30](../frq/frq-30-ground-without-big-pictures.md)'s list of what to watch.

## Not this cycle

- **Fewer objects in a pass** (step E), **the far city as fewer meshes** and **smaller numbers in shapes** (step D3): each needs a design or a change to the pack.
- **People and cars far off updated less often:** people, cars and simulation together take about 0.6 ms a frame.
- **Drawing fewer dots when frames are late:** the game does it already (`Pace`, `src/render/presets.ts`).

## Result

| Item | Result and evidence |
|---|---|
| A | **Done.** 800 squares from San Francisco and New York, 691 million bytes, none different (`scripts/probes/ground-same.ts`). A picture takes 6.9 to 7.2 ms in place of 10.1 to 10.5 |
| B | **Done.** Most shapes sent in one frame 37 to 5. No frame over 25 ms in three runs; 99th percentile 14.2 to 15.3 ms |
| C | **Done.** 17,941 copies walked a second to 40 moved. Bytes sent fall by about two thirds, not as much: for the smoothing between frames three.js sends where all copies of a list were, after any change to it. Tests compare what the card would hold with a plain count, over 400 steps |
| D | **Done for D1 and D2.** Number arrays in New York 1,177 to 508 MB; pictures still held by script 356 to 50 MB |
| Trial | Off, script falls by 0.5 ms a frame and the page's process by 2 to 5 points of a core. **Small: smoothing stays** |
| E | **Done on a slowed Mac, not tried on Windows.** With the page's thread 4 times slower: 17 to 20 pictures a second for 17 seconds, one stop of 0.9 s, then 32. At full speed it stays at `high` with 60 |
| Question | Answered above |

**Speed at 11.4 m/s**, the same 200 m of the Wiggle, old build (`28b955e`) and new in turns, three pairs (`near-and-fast.ts --what fast --speeds 11.4`):

| | Before | After |
|---|--:|--:|
| Page's process, share of a core | 104.1, 103.3, 101.4% | 93.5, 92.6, 91.3% |
| Script in a frame, 99th percentile, ms | 18.6, 16.8, 16.5 | 15.3, 14.2, 14.5 |
| Worst frame, ms | 29.0, 28.2, 27.6 | 21.2, 20.2, 20.1 |
| Frames over 16.7 ms, of 1,050 | 14, 12, 10 | 6, 2, 1 |
| Script in a frame, mean, ms | 10.2, 10.0, 9.9 | 10.3, 10.1, 10.1 |

- **After the review's repairs**, two more runs of the new build with the old between: 97.3 and 93.6% of a core against 106.9; worst frame 24.3 and 21.3 ms against 31.7; 99th percentile 16.1 and 15.4 against 16.6. The aims for frames still hold.
- **On a weak processor steps A to D change little on average.** Page's thread 3 times slower, 8 m/s, two runs each: `low` 51 and 50 pictures a second against 45 and 53 before, `high` 32 and 30 against 33 and 32 (`scripts/probes/weak.ts`). What helps there is `low`, which is why Automatic must reach it.
- **Standing still is as it was:** 58 to 61% of a core, 8 ms of script.
- **The aim "at most a quarter more than standing" is missed.** It was about 70% more and is about 55% more. BUG-58 stays open for that.
- **At 45 m/s in New York nothing is gained:** 86 and 100 frames over 33 ms, 91 before. No frame was held for a tile.
- **Just after the start** the page's thread takes about 4 points of a core more while the queue empties (66 and 67% against 63 and 62), and the whole process the same (99 and 100% against 99 and 103). A stopped game rests as before (`npm run perf:still`).
- **Start:** first pedal 4.7 s, 28.8 MB, within budget. **Memory:** no growth over 2.3 km.

**The graphics card fills sooner.** Two places in each city hold 10 to 21% more graphics memory a few seconds after the start than `scripts/counts.json` said (New York, 2nd Avenue: 1,155 to 1,292 MB). It is mostly the same memory earlier: after the rider looks once round, the old build holds 1,229 and 1,242 MB at two places in San Francisco and the new one 1,244 and 1,264 (`scripts/probes/look-round.ts`). At 45 m/s across New York it holds about 100 MB more, 1,563 to 1,577 against 1,478. Both are over the proposed budget of 1,000. The new counts are recorded for this reason. The old build no longer met the recorded counts of shapes either, by up to 27%.

Measured on: M1 Pro, Chrome headless, WebGPU, 1920 by 1080, `high`, seed 1; packs `503de7d8e572` (San Francisco) and `72313e85fc3e` (New York). Load 3 to 9 for the table.

Checked: `npm run check`; eight places in four cities beside the old build, the same but for where people and cars had got to; 43 places of San Francisco, and 21 of New York on WebGL 2, looked at.

## Critique

One independent review of the code (`code-reviewer` agent). It found a blocker by playing, and all six findings are mended:

| Finding | Mended by |
|---|---|
| **Blocker:** a shape could be let go of after a frame that three.js had skipped; later the picture froze until the page was loaded again. Seen at the 4th click on the plain map | Script lets go only of lists that the card says it has. The reviewer's own script: 25 clicks, no error |
| Trees that grow after being let go of had no size to sort by | The size is kept; a test |
| Shadows on the street went out for up to 12 frames, 10 times in 25 s | Only for what no ring has drawn; 0 times in 25 s |
| 54 MB of ground buffers kept for bridge decks in New York | Squares only |
| "Only what changed is sent" was too strong | Said as it is, above |
| The tests missed the blocker | Five tests more; the three main faults were put back and each made one fail |

The repairs were checked by their builder, not reviewed again. Not reviewed: item E.

Not tested: **a real Windows computer, or any weak graphics chip.** The slowed runs brake script only. They say nothing of built-in graphics, of fewer cores for the ground's workers, or of graphics memory shared with the rest, and `low` still holds about 1.1 GB. A visible window, a steered ride, a hand on the view, 120 Hz, two dots per pixel, levels other than `high`, speed on WebGL 2 or outside San Francisco at 11.4 m/s, the card's own time, the fan. `npm run test:all`: 456 of 461 pass; the other five fail in the same way before this cycle ([BUG-68](../bugs/bug-68-five-tests-fail-in-the-full-run.md)).

Surprises:

- **The first version of the queue made fast crossings worse:** 89 and 98 frames over 33 ms, 74 and 75 without it. It drew each new mesh into every ring of shadows, and counted what was in view. Both are mended.
- **Chrome compiles one small function again and again:** `land` in `src/world/ground.ts`, 21 times a second at speed and 8 standing, before and after this cycle. With the workers mended it is most of what is left, 359 of 565. Writing its first line without destructuring changed nothing. Not found; next for BUG-58.
- Two kinds of slow frame are left: a program written while riding (5 to 8 ms, when a new kind of car or cyclist comes) and a tile's meshes built in one step (6.5 ms, [BUG-22](../bugs/bug-22-tile-slices-overrun.md)).
