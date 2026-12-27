# Cycle 2, parks: each park is itself

Goal: riding past or through the parks of the pilot area, a player can tell which one it is without a label. This is [FRQ-8](../frq/frq-8-better-parks.md). Other requests were being built at the same time on their own branches, so this record has its own name.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| K-1 | 1 | Real park trees | Place, height and width come from the 2023 survey; at least 70% of trees mapped one by one in Alamo Square and Duboce Park have a tree of ours within 5 m |
| K-2 | 1 | Nothing in the way | No trunk, fence, wall or furniture stands where a bike may ride, by test |
| K-3 | 1 | Kinds of tree by park | Each named park has its own mix, with the source written beside it; the game says kinds are assumed |
| K-4 | 1 | Ground of its own | Lawn, dry grass, woodland floor, rock, dirt, steps, sand and courts look different |
| K-5 | 2 | Things people use | Benches, tables, bins, fences, walls, nets, hoops and play equipment stand where the map has them |
| K-6 | 1 | Told apart | Six parks recognised from pictures without labels by a critic who did not build them |
| K-7 | 1 | Still fast | Frame budget holds beside Buena Vista and in the Panhandle, WebGPU and WebGL 2 |

## Design

- **Trees are measured, their kinds are not.** A tree is a separate top in the laser survey (one height for each square metre), with its height and the width of the canopy round it. Its kind is drawn by chance from a mix written for its park. `pipeline/planting.ts` says what each source supports; the rest is our guess.
- **Trunks give way.** The survey sees crowns. A trunk that would stand on a street, path, sidewalk, walk or court moves up to 5 m, or the tree is left out.
- **The street trees stay the city's.** A survey tree within 3.5 m of one on the city's list is dropped.
- **What the map does not say looks unknown:** a walk with no surface has a colour of its own.
- **Drawing** goes through the pools of the graphics cycle (FRQ-5), so all trees of one build are one draw call at each level of detail. Its invented benches in parks are gone: the map has real ones.

## Not this cycle

Riding on grass, parks outside the pilot area, people in the parks, seasons, street trees.

## Result

![Before and after: the Panhandle and Corona Heights](cycle-2-parks.jpg)

Both sides are from before FRQ-5 was merged, so the difference is this cycle's alone.

Critique: [`docs/critiques/cycle-2-parks.md`](../critiques/cycle-2-parks.md).

| Item | Result and evidence |
|---|---|
| K-1 | Met. With each tree used once, 76% of 107 mapped trees in Alamo Square and 90% of 21 in Duboce Park have one of ours within 5 m. The same trees moved 15 m aside give 34% and 24%, so it is not luck. 1,999 trees, 264 bushes and 25 rocks |
| K-2 | Met. One test uses the game's own streets; a second uses every way on the raw map. 414 trunks were moved, 57 trees had no room |
| K-3 | Met, after the critics: six parks have a mix and a source. The start screen and each park's card say kinds are assumed |
| K-4 | Met in the builder's judgement, from pictures |
| K-5 | Met for what the map has: 173 things and 81 stretches of fence, wall and cliff. 11 things had no room. Heights are assumed |
| K-6 | Met: eleven of eleven pictures named by a critic who saw no labels, seven parks in all. Duboce Park and Patricia's Green were known partly by what is round them, and one picture of Alamo Square showed a street sign. The pictures were taken before the last fixes and before the new light of FRQ-5 |
| K-7 | Met. See below |

**Speed:** 7 seconds of riding in a visible Chrome window at 1920 by 1080, frame limit off, best quality, `main` (`0af6ff3`) and this branch in turn. Median and 99th percentile, in ms. The budget is 16.7 and 33.

| Place | WebGPU, main | WebGPU, this | WebGL 2, main | WebGL 2, this |
|---|--:|--:|--:|--:|
| Panhandle | 9.4, 13.8 | 9.8, 15.5 | 9.4, 18.8 | 8.2, 13.0 |
| Beside Buena Vista | 9.1, 16.5 | 8.3, 11.6 | 8.6, 16.1 | 7.5, 14.8 |
| Beside Alamo Square | 9.1, 12.6 | 9.0, 11.8 | 8.8, 14.5 | 11.1, 30.8 |

The machine was very busy with other work, and part of the WebGL 2 run overlapped another run of ours. So this shows the budget holds and no clear cost, not a fine comparison. Loading took one to two seconds longer in most pairs, under the same conditions.

Measured on: Apple M1 Pro, Chrome, pack `ae9b62398239`, seed 1.

Not tested: any park in person, Safari, Firefox, Windows, slower machines, the kind of any single tree, trees felled or planted since April 2023, and a second round with the critics after the fixes.

Surprises: the middle tree in the Panhandle is about 25 m tall; the game had drawn 4 to 8 m. Lamp posts look like thin trees to a laser. A test that uses the code it checks cannot find that code's blind spots.
