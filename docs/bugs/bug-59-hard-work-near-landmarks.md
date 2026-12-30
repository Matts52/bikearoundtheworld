# BUG-59: The machine works hard near landmarks

Status: open, [cycle 12](../cycles/cycle-12-smooth-fast-riding.md) did not change the standing cost, and found that neither smoothing between frames (0.5 ms) nor keeping shadows (0.3 ms) is the way: fewer objects is. Before: open, **partly reproduced**; on 2026-12-29 riding up to two landmarks was measured and is no heavier than a street, and the standing cost was traced to the number of objects: see [Found, 2026-12-29](#found-2026-12-29). Before: 2026-12-28. Reported by Matt, in play: "it also works extremely hard when near landmarks". Measured the same day, commit `27c1978`. Severity: high as the player's own complaint; the cause he met is not yet pinned down. Owner: `performance-engineer` agent to find it, then the `rendering-engineer` agent. Part of [FRQ-24](../frq/frq-24-world-class-speed.md).

## What happens

Standing 80 m from a landmark and facing it, script alone takes 6 to 16 ms of the 16.7 a frame has. **That is hard work, as reported. But an ordinary busy street of the same city takes as much**, and the landmark itself is not what costs.

Standing still at `high`, without the 60 Hz limit. "Without it" is the same place with the landmark's model taken out, in turns.

| City | Place | Script, ms | Without it | Draw calls | Triangles, millions |
|---|---|--:|--:|--:|--:|
| San Francisco | *Valencia, a street* | 10.2 | 9.9 | 597 | 4.6 |
| | *Scott, a street* | 11.7 | 10.1 | 624 | 4.1 |
| | Coit Tower | **14.0** | 13.3 | 701 | 4.8 |
| | Mission Dolores Basilica | 11.8 | 10.9 | 678 | 3.9 |
| | City Hall | 11.1 | 10.4 | 675 | 5.2 |
| | Castro Theatre | 11.1 | 10.8 | 652 | 4.6 |
| | 710 Steiner | 10.1 | 9.8 | 640 | 3.6 |
| | Transamerica Pyramid | 9.4 | 9.5 | 535 | 3.5 |
| | Conservatory of Flowers | 9.3 | 9.5 | 438 | 4.0 |
| | Sutro Tower | 9.2 | 8.2 | 430 | 2.9 |
| | St Mary's Cathedral | 8.7 | 7.4 | 386 | 2.8 |
| New York | *Chrystie, a street* | 13.4 | 13.6 | 885 | 6.3 |
| | *2nd Avenue, a street* | 12.7 | 13.0 | 734 | 6.8 |
| | 8 Spruce Street | **16.0** | 15.2 | 979 | 6.0 |
| | Washington Square Arch | 12.3 | 11.7 | 775 | 5.6 |
| | Woolworth Building | 9.9 | 9.7 | 544 | 4.8 |
| Saskatoon | *Broadway, a street* | 9.5 | 9.5 | 575 | 3.0 |
| | *Downtown, a street* | 8.9 | 7.9 | 541 | 2.7 |
| | Nutrien Tower | **11.9** | 10.5 | 578 | 2.3 |
| | Bessborough | 8.7 | 8.3 | 511 | 2.8 |
| Baku | *Nizami, a street* | 8.3 | 8.5 | 489 | 2.1 |
| | *Seafront, a street* | 6.5 | 6.5 | 422 | 1.8 |
| | Maiden Tower | 6.4 | 6.3 | 414 | 1.8 |
| | Flame Towers (Tower 2) | 6.1 | 5.7 | 391 | 2.3 |

On the streets nothing was taken out, and the two readings still differ by up to 1.6 ms. **So no difference in the "without it" column is larger than chance.** Milliseconds also move between sittings: Coit Tower read 14.0 once, 9.6 to 11.4 a quarter of an hour later, and on the next commit of main (`0bb1fd9`) 10.1 against Valencia's 12.3. The bold rows are the highest readings, not proven the heaviest places. Calls and triangles are steadier.

**Expected:** a landmark is where a rider slows down and looks. It should be among the easiest places to draw, with room to spare.

## To reproduce

`npm run build`, then `node scripts/probes/near-and-fast.ts --what near --sights valencia,coit --away 80`; `--kinds` says what each kind of thing costs there, `--city new-york --sights spruce` is the heaviest place found. Each about a minute or less.

## Why

**Not the models.** Each is 400 to 9,600 triangles in two or three meshes, of 2 to 7 million in the picture.

**What stands around them.** Milliseconds of script saved by leaving out one kind of thing, one run each; differences under about 1 ms mean nothing:

| Left out | Coit Tower | 8 Spruce Street |
|---|--:|--:|
| Walls of houses | 1.8 | 3.0 |
| Ground and sidewalks | 2.0 | 2.5 |
| Drawing the sun's shadows anew | 2.2 | 2.1 |
| Trees and street things | 2.0 | 1.5 |
| More than half of the dots | 0.7 | -0.3 |

Most triangles are trees at Coit Tower (2.3 of 4.5 million) and, at 8 Spruce Street, shadows and walls (1.8 and 1.7 of 5.6 million). No one thing stands out in script: it is the weight of the whole scene, which [FRQ-26](../frq/frq-26-a-lighter-scene.md) and [FRQ-27](../frq/frq-27-detail-by-distance.md) are about. Script does not fall with fewer dots, so drawing smaller, which is how the game defends its frame rate (`Pace` in `src/render/presets.ts`), does not help here.

**What Matt may have met instead.** Not measured:

- **Arriving, not standing.** Everything above was read after the tiles had come. Riding up to a landmark opens dense tiles at speed: that is [BUG-58](bug-58-riding-fast-works-the-machine-hard.md), and the first readings after arriving were the highest (City Hall 14.3 ms, then 10.6).
- **The graphics card.** A model's walls and mirrored glass (`src/render/facade.ts`, `src/render/mirror.ts`) are costly for each dot and fill the screen up close. No command can see that ([CHORE-14](../chores/chore-14-time-the-graphics-card.md)). A try with three.js's timer gave a time that only followed the script's.

## Found, 2026-12-29

Commit `a793119`, load 3 to 12, one run of each. All of it is in [research 17](../research/17-smooth-fast-riding.md#3-near-landmarks).

**Arriving is not it, at these two.** Carried 400 m up to the landmark (`scripts/probes/threads.ts --to coit`, `--city new-york --to spruce`):

| | Page's process | Script, 99th | Worst | Over 16.7 ms |
|---|--:|--:|--:|--:|
| The Wiggle, 11.4 m/s | 95% | 15.5 | 27.6 | 8 of 993 |
| To Coit Tower, standing half way | 62% | 11.5 | 12.5 | 0 of 721 |
| To Coit Tower, 11.4 m/s | 87% | 14.4 | 19.2 | 2 of 1,046 |
| To 8 Spruce Street, standing half way | 79% | 13.3 | 15.6 | 0 of 721 |
| To 8 Spruce Street, 11.4 m/s | 105% | 14.8 | 21.2 | 3 of 1,046 |

The work more at speed is what [BUG-58](bug-58-riding-fast-works-the-machine-hard.md) found on any street: the ground's workers and the browser's compiler.

**Why standing costs what it does.** three.js goes through every object's own numbers, writes them and sends them again in every pass of every frame: 620 objects a frame on the Wiggle, none skipped (`scripts/probes/refresh.ts`). Ground squares are 168 of them, houses 163, trees and street things 115. It never skips an unchanged object, for two reasons: our materials are made of nodes, which three.js 0.188 takes as always changing; and under that, the main pass writes how far each dot moved, for the smoothing between frames, which makes three.js refresh everything. So script time goes with the **number of objects in each pass**, which is why fewer dots did not help. The graphics process works 50 to 60% of a core standing still as well.

**Step 2 below is done. Steps 1 and 3 stand:** nobody has asked Matt, and the card is not timed.

## Where to start

**Since 2026-12-29:** fewer objects in a pass, the ground's squares and the houses first: [research 17, step E](../research/17-smooth-fast-riding.md#e-fewer-objects-in-a-pass-bug-59). The list of 2026-12-28:


1. **Ask Matt which landmark, in which city, and riding or standing.** One answer settles most of this.
2. Ride up to Coit Tower and 8 Spruce Street at 6 and 11.4 m/s from 600 m, and compare with the same length of ordinary street.
3. Time the card there, close to a wall of glass, at two dots per pixel: CHORE-14.
4. If it is the standing scene after all: the order of the table above, by FRQ-26 parts C, E and G.

## Fixed when

- The place Matt met is named here, with a measurement that shows it.
- There, and at Coit Tower and 8 Spruce Street, script takes at most as long as on the ordinary streets of the same city in the same sitting, standing and riding up. Riding up already does, 2026-12-29.
- The card's time there is known, and leaves room at 60 a second on Matt's screen.
- The landmarks look the same: `npm run play:shots -- --tour`.

## Not tested

- **A quiet machine.** Load was 15 to 35, from other programs. Read differences between places, not the milliseconds.
- One spot for each landmark, on a street about 80 m off; from some of them trees or houses hide it, as at Coit Tower. Closer, inside a square, and from above were not tried.
- One World Trade Center: the probe found no street of the game about 80 m from it. The Empire State and Chrysler Buildings, the Statue of Liberty and the Williamsburgh Savings Bank Tower were not tried: they stand outside the riding area.
- Salesforce Tower and the Ferry Building were read only with the 60 Hz limit on, and drew less than any San Francisco street here (2.2 and 2.1 million triangles).
- Dusk and night, when windows are lit; a visible window; WebGL 2; levels other than `high`. Two dots per pixel was tried at Valencia and Coit Tower only: 11.5 and 11.8 ms of script.
