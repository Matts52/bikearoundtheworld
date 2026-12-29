# BUG-43: The bike rides through mailboxes, sheds, steps and planters

Status: fixed in cycle 11, 2026-12-28, but for the things named below; not yet reviewed. Found while building [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: medium. Owner: `gameplay-engineer` agent.

## What happens

Trees, walls and parked cars stop the bike. The new things on the sidewalk do not: mailboxes, news boxes, planters, scaffold sheds, café tables, signal posts, and the front steps that come out up to 2.4 m from a wall.

## Where to start

`src/world/solid.ts` takes tree trunks since cycle 9; the same list could take what `src/render/furniture.ts` places, if placing moves to `src/world`.

## What was done

What stands on the sidewalk is placed in `src/world/furniture.ts`, and drawing (`src/render/things.ts`) and `src/world/solid.ts` read one list. The places are the same as before to the last digit in San Francisco, Saskatoon and New York; in Baku only what stood in the strips of BUG-39 is gone.

- The bike is stopped or slides along, as at a trunk: at lamps, signal posts, bins, hydrants, mailboxes, news boxes, racks, cabinets, benches, planters, bags of rubbish, crates, café tables and front steps. Nobody falls.
- A scaffold shed has solid legs only. Its rail towards the street now lies at 2.15 m and not at 1.05 m, so one can ride in and out between the legs.
- A thing that stands in a lane or path is not solid, so no way the game rides is barred: 2.7 million places on lanes and paths were tried in four cities, none is newly blocked.
- Someone held between two things, rocking to and fro, is turned out of it after a second or so. 501 rides into things around Orchard Street and Second Avenue: 4 riders were still there after 12 seconds of nothing but pedalling (5 of 581 with the things taken away), none after backing and turning.
- Cost: 0.001 ms more for each step, and no new garbage.

Tests: `tests/street-things.test.ts`.

## Not solid still

Posts of street signs, flexible posts beside bikeways, guards round trees, and what stands in parks.
