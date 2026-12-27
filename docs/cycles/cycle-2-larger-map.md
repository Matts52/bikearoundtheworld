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
| D-5 | Met on this machine: 11 MB for the first ride with everything around it, 15 MB after a ride from the Panhandle towards the ocean, no frame held for a tile. Medians are within budget; the slowest frames are worse than `main`'s, see below |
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

Production build, hidden Chrome at 1920 by 1080, high picture, clear day, load 6 to 9, after parks, Saskatoon, street trees and sidewalks were merged in. `main` is commit `a6a19e2`, with its own smaller map, measured in turn with this branch. Milliseconds per frame, 60 Hz limit off; WebGPU is the last run here and the first there, and repeats agreed within 1 ms at the median.

| Scene | `main`: median, 99th, worst | Here: median, 99th, worst | WebGL 2, `main` | WebGL 2, here |
|---|--:|--:|--:|--:|
| Valencia | 5.4, 6.8, 7.5 | 7.1, 23.9, 33.2 | 5.8, 7.1, 7.5 | 7.5, 16.8, 26.2 |
| Market | 5.9, 7.7, 8.4 | 7.0, 14.3, 28.9 | 6.3, 8.7, 9.3 | 7.4, 15.2, 31.8 |
| Scott | 6.1, 7.9, 8.8 | 6.0, 14.3, 24.9 | 6.6, 7.9, 9.1 | 6.8, 15.5, 25.1 |
| Wiggle ride | 8.7, 12.5, 15.0 | 6.9, 14.4, 44.1 | 9.3, 13.0, 15.4 | 8.0, 14.9, 28.1 |

**What got worse:** the slowest frames. Tiles go on opening for some seconds after a start, and the scenes are measured in those seconds. Several small jobs then fall in one frame; no single step took over 10 ms. Valencia also has more to draw, because `main`'s map ended close to it.

| Start, from an empty cache at 50 Mbit/s | `main` | Here |
|---|--:|--:|
| First pedal, middle of three | 6.1 s | 4.5 to 4.6 s |
| Longest block of the page | 1.8 s | 0.6 s |
| Blocked in all | 4.6 s | 2.5 s |
| Script memory at the first pedal | 597 MB | 92 MB |
| Downloaded by then | 4.9 MB | 6.5 MB |

This helps [BUG-1](../bugs/bug-1-slow-first-load.md) and does not close it: its targets are 2 s to the title screen and no block over 0.2 s.

`npm run perf:tiles` rides 2.7 km at 45 m/s, about five times riding speed, to force tiles in. Of 3,578 frames none waited for a tile, and 99 in 100 kept to 16.8 ms; the worst was 50 ms. Script memory stayed between 390 and 590 MB with no upward trend. Before the last merges it was 260 to 360 MB; the cause of the rise was not looked for.

Measured on: Apple M1 Pro, Chrome, pack `5cb614006250`, seed 1.

Not tested: a base laptop, a visible window, Safari, Firefox, Windows, touch, a slow connection outside tests, a published site. No street was visited and no street photo was looked at. Nobody has played it.

## Surprises

- The rule against busy streets was not the only cause of long ways round. Missing links were: the Panhandle did not join Golden Gate Park across Stanyan, which alone cost up to 2.4 km on a trip to the beach.
- City records and the map disagree in kinds, not one by one. Stop signs on divided streets, bikeways drawn twice and signals listed under one name each needed a rule, and each rule was wrong somewhere at first.
- Where a path ends in a street, the drawn line kept to the oncoming lane for 9 m. Only a test ride among the new traffic showed it, by being hit. It now moves over within 4 m.
- After that fix, 48 random rides (76 km) among traffic and people had one contact: a bus at 3.5 m/s beside a rider at 3.2.
- Sidewalks for the whole city took seconds to work out at the start. They are now worked out a block at a time, with the same result at all 22,240 points compared.
- Main moved four times while this was built. Parks, bridges, street trees and sidewalks each read the whole city at the start and had to learn to take one tile at a time. One merge took the trees off the islands in the lakes, because an island lies inside the outline of its lake; there is now a test.

## Not judged

The critics (safety, fidelity, code) saw this before those merges, and none has looked since. The merged build was checked by the tests, the menu run and pictures of 18 places, 17 parks and 15 places in Saskatoon, looked at by its builder.
