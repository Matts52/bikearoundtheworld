# BUG-15: Small things that say or show the wrong thing

Status: **five of six parts closed 2026-12-28; part 4, the tracks, is open** and belongs to `src/render`. See [Today](#today). Before: found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: low each. They are together because each is small; the owners differ, so each part can be taken alone. Parts 2 and 6 were seen once and must be confirmed first.

## What happens

Commit `de14df6`, San Francisco. Pictures 5 and 6 in [the sheet](../critiques/pictures/cycle-3-design-goes-wrong.jpg), and picture 4 of [the first-minutes sheet](../critiques/pictures/cycle-3-design-first-minutes.jpg).

| # | Where | Shown | Expected | Seen | Owner |
|--:|---|---|---|---|---|
| 1 | On park grass beside a path | "Off the road you walk the bike. In San Francisco nobody over 12 may ride on the sidewalk." | The sidewalk law only on a sidewalk. On grass: that you walk the bike here | Every time | `gameplay-engineer` agent; wording by the `cycling-safety-expert` agent |
| 2 | On the same grass, 500 ft from the route | The chip "Red light", for a light on a street the rider is not on | No chip unless the light governs where the rider is heading | Once | `gameplay-engineer` agent |
| 3 | One-way Oak Street | Parked cars on the left side face against the traffic | On a one-way street both rows face the way the traffic goes | Two places | `rendering-engineer` agent; the `fidelity-auditor` agent to confirm |
| 4 | Duboce Avenue by the streetcar's ramp, the first frame of the first ride | Dark strips like roads across the grass, and pale lines on the street that read as lane lines | Tracks that look like rails | Every time | `rendering-engineer` agent; the `fidelity-auditor` agent to confirm against a dated photo |
| 5 | The start of a ride | The note "Steepest climb: 9%", with no word of where or when | Where it is: the street, and how far ahead. Or nothing until it is near | Every time | `gameplay-engineer` agent |
| 6 | Four-lane Duboce Avenue, away from a crossing | A person on foot standing in the second lane | People cross at crossings, or wait at the kerb | Once | `traffic-engineer` agent |

One more, which is a choice and not a fault: **going back five seconds also undoes a traffic setting changed in those seconds**, with the note "Motor traffic: normal, as it was then." The code means to (`rewind` in `src/app/game.ts`). A setting is not part of the ride, so a player may not expect it. The `game-designer` agent decides.

## Why, where known

1. `watch` in `src/app/game.ts` says the same words for any ground that is not road. `pavementOf` in the same file knows a sidewalk from other ground.
2. The chip follows the nearest street's next junction (`src/app/game.ts`, about line 400), whether or not the rider is on that street.
3. `edgeOf` in `src/world/section.ts` gives each side's parking the direction of that side. On a one-way street the far side has no direction of its own.
5. `src/route/router.ts` line 368 writes the note with the grade only, though it has the place (`profile.steepestAt`).

Parts 4 and 6 were not traced.

## Done when

- Each part is fixed, or closed as "not a bug" with the reason, by its owner.
- Part 1 has a test for grass, a plaza and a sidewalk, in both cities.
- Part 3 is right on Oak, Fell and one one-way street in Saskatoon, in `npm run play:shots`.
- Part 5 reads well with [FRQ-19](../frq/frq-19-hills-you-can-feel.md), which adds a profile of the climb ahead.

## Not tested

Saskatoon, for any of these. Whether part 3 also turns the cars that pull out of those spaces.

## Today

Each part against the game of 2026-12-28, after cycle 9 took away route planning and changed every screen.

| # | Verdict | Evidence |
|--:|---|---|
| 1 | Void | Cycle 9 took the note away: nothing is said on leaving the road, and nothing walks the bike. The words it used are now out of `src/world/cities.ts` too |
| 2 | **Fixed** | The light on the screen was still that of the nearest street up to 12 m past its edge, whichever way the rider faced. It is told now only on that street or its sidewalk, and only to who goes along it (`facing` in `src/app/game.ts`). `tests/lights-told.test.ts`, in San Francisco and Saskatoon, fails without it |
| 3 | Fixed before | `tests/parked-cars.test.ts` holds the parked cars of all four cities to the way of the nearest lane, and allows two in a thousand to be wrong. One picture of Oak Street was looked at too |
| 4 | **Open** | Seen again at the start of the Wiggle: the ramp beside the path is a pale slab with two faint white lines, which reads as a road with lane lines and not as rails. The `rendering-engineer` agent owns it |
| 5 | Void | Notes on the steepest climb went with the planner |
| 6 | Not seen again | Three minutes with 90 people at each of four places, two of them on Duboce Avenue: nobody stood still on a road more than 8 m from a junction. A few walked there, by Market and Castro. One seed; no test keeps it |

Going back five seconds is gone as well, and with it the question whether it should undo a setting.

Found on the way and fixed: a trail named like its neighbourhood was said twice ("Meewasin Trail, Meewasin Trail"), while riding and on the pause screen.
