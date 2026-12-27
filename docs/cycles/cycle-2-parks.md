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

**Speed:** 7 seconds of riding in a visible Chrome window at 1920 by 1080, frame limit off, `main` (`2b09535`) and this branch, once each. Median and 99th percentile, in ms. The budget is 16.7 and 33.

| Place | WebGPU, main | WebGPU, this | WebGL 2, main | WebGL 2, this |
|---|--:|--:|--:|--:|
| Panhandle | 8.5, 12.3 | 7.2, 9.4 | 7.5, 10.4 | 8.6, 11.2 |
| Beside Buena Vista | 7.7, 10.5 | 6.6, 9.2 | 7.2, 27.6 | 8.2, 12.5 |
| Beside Alamo Square | 6.8, 9.7 | 7.4, 10.0 | 9.4, 30.6 | 7.5, 14.1 |

Other work was running on the machine, so differences of a millisecond or two mean nothing. Loading takes about a second longer. On WebGL 2 the first ride had one stall of 234 ms; `main` had 29 ms there and 88 ms elsewhere.

Measured on: Apple M1 Pro, Chrome, pack `ae9b62398239`, seed 1.

Not tested: any park in person, Safari, Firefox, Windows, slower machines, the kind of any single tree, trees felled or planted since April 2023, and a second round with the critics after the fixes.

Surprises: the middle tree in the Panhandle is about 25 m tall; the game had drawn 4 to 8 m. Lamp posts look like thin trees to a laser. A test that uses the code it checks cannot find that code's blind spots.
