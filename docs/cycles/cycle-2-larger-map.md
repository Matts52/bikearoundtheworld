# Cycle 2, larger map: direct routes, and the city from the Mission to the ocean

Goal: routes that do not wander, and a San Francisco large enough for a real trip. This is [FRQ-2](../frq/frq-2-richer-san-francisco.md). Other requests were built at the same time on their own branches, so this record has its own name.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| D-1 | 1 | "Direct", a third way between lower stress and shortest | Within 1.1 times the shortest for 9 pairs in 10, by test |
| D-2 | 1 | Aim at the edge of a park, not its middle | Every place worth finding can be reached from every other, or the game says why not |
| D-3 | 1 | When there is no route, say which end is the problem and offer the nearest place that works | Seen in the planner and tested |
| D-4 | 1 | The Mission, the Haight, the Sunset and Golden Gate Park | The area passes a fidelity check; open findings listed |
| D-5 | 1 | Load the city in tiles | First download under 30 MB; no frame waits for a tile on a fast ride; frame budget kept |
| D-6 | 1 | "Lower stress" keeps its meaning, old saves open, the signed Wiggle is still found | Existing tests, and the `route-safety-review` skill passes "Direct" |

## Design

- **Three choices, one default.** "Lower stress" is still offered first, because its meaning is a promise. The game remembers the last choice. Each card shows distance, time, climb and its hardest part.
- **Direct** allows a little busy street when it saves a real detour. It never uses a way that the lower-stress rules forbid: one-ways, turn bans and the edge of the map hold for all three.
- **Streets first, the rest in tiles.** Planning needs every street, so streets, records and ground come first and whole. Buildings, trees and shop signs come in squares of 256 m, fetched within 950 m of the rider and dropped beyond 1,250 m. A ride waits, and says so, if the streets beside it have not arrived.
- **Built a little per frame.** Each frame spends about 3 ms on new tiles, so arriving in a new neighbourhood does not stall the ride.
- **What stands on a tile never depends on what else is open.** Parked cars, park trees and street furniture are the same however you get there.

## Not this cycle

Downtown, which is the next step. Slow Streets, real kerb widths and moving streetcars stay in the [backlog](../backlog.md).

## Result

The map went from 2.6 by 1.8 km to 9.7 by 3.3 km: 486 km of street, 36 km of path, 4,773 named places.

| Item | Result and evidence |
|---|---|
| D-1 | Met: 1.08 times the shortest at the ninth pair in ten, by `tests/direct.test.ts`. Table below |
| D-2 | Met: all 300 random pairs of places worth finding had a route in all three ways. Before, 41 pairs in 300 had none |
| D-3 | Met, in the planner and by test |
| D-4 | Met with open findings. The auditor checked the area twice; its one remaining blocker, a wrong stop sign on Harrison at Harriet, was fixed afterwards and has a test, but the auditor has not looked again |
| D-5 | Met on this machine: 11 MB first download, 14 MB after a ride from the Panhandle towards the ocean, no frame held for a tile |
| D-6 | Met. "Direct" failed its safety review twice and passed the third time ([critique](../critiques/cycle-2-larger-map.md)) |

**The request is not closed.** Its last test is that the player has ridden the routes that annoyed them and agrees they are better. Nobody has done that yet.

### Routes

300 random pairs of the 276 places worth finding, at least 500 m apart.

| | Middle pair | Worst tenth, at least | Worst |
|---|--:|--:|--:|
| Shortest, against a straight line | 1.29 times | 1.62 times | |
| Direct, against the shortest | 1.03 times | 1.08 times | 1.12 times |
| Lower stress, against the shortest | 1.08 times | 1.26 times | 1.88 times |

| Average route | Length | Busy or hard street |
|---|--:|--:|
| Lower stress | 4,653 m | 28 m |
| Direct | 4,307 m | 119 m |
| Shortest | 4,148 m | 694 m |

In 171 of the 300 pairs Direct and Lower stress are the same route. The area differs from the request's own table, so the two cannot be compared line by line.

### Speed and size

Production build, hidden Chrome at 1920 by 1080, high picture, clear day, after everything else in cycle 2 was merged in. **The machine was very busy** (load 210 to 300), so read these as an upper bound.

| Scene, 60 Hz limit off | WebGPU median | 99th | WebGL 2 median | 99th |
|---|--:|--:|--:|--:|
| Valencia | 9.3 ms | 20.0 | 9.1 ms | 16.5 |
| Market | 8.3 | 15.3 | 8.2 | 48.0 |
| Scott | 7.7 | 15.4 | 7.7 | 13.4 |
| Wiggle ride | 9.2 | 17.2 | 8.9 | 17.3 |

One figure is over the 33 ms budget: Market on WebGL 2, one run. It was not repeated on a quiet machine.

`npm run perf:tiles` rides 2.7 km at 45 m/s, about five times riding speed, to force tiles in. Of 3,595 frames none waited for a tile on either backend; 99 in 100 kept to 16.8 ms. The worst was 66.5 ms on WebGPU and 33.4 on WebGL 2. Ready in 3.5 and 6.2 s. Going across the map and back three times left no dropped object in memory.

Measured on: Apple M1 Pro, Chrome, pack `5e9c5f5781e1`, seed 1.

Not tested: a base laptop, a visible window, Safari, Firefox, Windows, touch, a slow connection outside tests, a published site. No street was visited and no street photo was looked at. Nobody has played it.

## Surprises

- The rule against busy streets was not the only cause of long ways round. Missing links were: the Panhandle did not join Golden Gate Park across Stanyan, which alone cost up to 2.4 km on a trip to the beach.
- City records and the map disagree in kinds, not one by one. Stop signs on divided streets, bikeways drawn twice and signals listed under one name each needed a rule, and each rule was wrong somewhere at first.
- Where a path ends in a street, the drawn line kept to the oncoming lane for 9 m. Only a test ride among the new traffic showed it, by being hit. It now moves over within 4 m.
- After that fix, 48 random rides (76 km) among traffic and people had one contact: a bus at 3.5 m/s beside a rider at 3.2.
- Sidewalks for the whole city took seconds to work out at the start. They are now worked out a block at a time, with the same result at all 22,240 points compared.
