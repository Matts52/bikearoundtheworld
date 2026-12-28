# Cycle 6: Baku, stage B, rideable

Goal: plan and ride from 28 May station to the Old City on a pack built by the same commands, with every fact carrying its source and every guess marked as one.

Stage B of [the Baku lifecycle](baku-lifecycle.md), which holds the items, their "accepted when" and the lanes. Built 2026-12-27 beside [stage C](cycle-7-baku-c.md); the two were not kept apart as planned, because the ruling, the pack and the picture were ready at different times.

## Changed from the plan

| Change | Why |
|---|---|
| The critics judged stages A, B and C in one round, [critique round 1](../critiques/baku-round-1.md) | They were built together on one day |
| Walking the bike was built. The plan had left it out (FRQ-15, part B) | The law asks riders to get off and push on many rides, and the playtester could not do it |
| Main was merged in the middle: New York, and a larger San Francisco | 38 files conflicted, and most of what was left to build would have been built twice |

## Result

| Item | Result and evidence |
|---|---|
| B-1 The pack | Built by the same two commands, the same bytes twice. San Francisco, Saskatoon and New York are byte for byte main's, 1,182 files |
| B-2 The ground | Copernicus radar heights fitted to the streets, every grade an estimate with a band. In the trial the band held at 19 of 20 blocks against a source kept out of it. **On the built pack it holds at 15 and 14 of 17 blocks** against two such sources, and the plain number is within 1 point at 9 and 11 of 20: right about half the time. It was set to hold at 9 in 10. With 17 blocks the difference may be chance, so nothing was tuned; a city with no hills would pass 11 of the trial's 20 After the critique more streets on a hillside say "not known" ([research 7, heights](../research/07-baku-heights.md)) |
| B-3 Bikeways | As the map has them, by direction and side. What parts a cycleway from the cars is not known for much of their length, and is scored so by [the ruling](../design/baku-safety-ruling.md) |
| B-4 Unknowns | A range and dots where no limit is known. At a junction the game says that nobody knows who must stop |
| B-5 Settings and the ride | The rules point to articles of the law. The first suggested ride was too busy, the second had no sea in sight; the third starts at the harbour |
| B-6 The date | A download in the race window of September 2027 stops with a message. `npm run data:changes` downloaded the map again after nine hours: 17 of 17 counts the same, no street, bikeway, signal or sign changed ([what to watch, and when](../chores/chore-8-map-date-and-refresh.md#to-watch)). The map's date is on the scout map and beside each fact; the title screen does not say it yet |
| B-7 Names | Azerbaijani with English beside it, or either, by a setting |
| B-8 Buildings and trees | 31 of 1,653 buildings have a mapped height; the rest are guesses and the game says so. Trees only where the map has them |

What the critics found, and what became of it, is in the critique. Not repeated here.

Speed: first look on commit baa7452, before the merge, on an Apple M1 Pro with WebGPU at 1920 by 1080 and high picture, machine not quiet: median frame 4.2 to 4.8 ms, 99th percentile 7.6 to 10.8 ms, first pedal 2.55 s, 1.7 MB. All inside the [allowance](cycle-4-baku-0.md). The release measurement is in stage D's record.

Not tested: anything on the street in Baku. A real gamepad, a screen reader, a real recorded ride. Matt has given no verdict on the hills.

Surprises: a bikeway's green light turned out to be the green of the cars it crosses, in every city ([BUG-35](../bugs/bug-35-bikeway-shares-green-with-crossed-cars.md)). Routes that avoided every doubt became far too long. A rider was told so much that the notes had to be cut from about 7 to 4.5 per km.
