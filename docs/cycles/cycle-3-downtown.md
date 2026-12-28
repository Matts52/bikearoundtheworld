# Cycle 3, downtown: the towers, the Embarcadero and the bay

Goal: ride from the old map into downtown San Francisco and along the whole Embarcadero, among buildings as tall as they are. Asked for by Matt on 2026-12-27.

Requests: [FRQ-50](../frq/frq-50-downtown-and-the-embarcadero.md), [FRQ-51](../frq/frq-51-towers.md), [FRQ-52](../frq/frq-52-the-bay-shore.md). Bugs: [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md), [BUG-28](../bugs/bug-28-the-bay-has-no-surface.md), [BUG-29](../bugs/bug-29-private-cars-on-market.md), [BUG-30](../bugs/bug-30-tower-heights-are-the-median.md), [BUG-31](../bugs/bug-31-bridges-and-freeways-lie-on-the-ground.md). Chores: [CHORE-27](../chores/chore-27-areas-of-several-boxes.md), [CHORE-28](../chores/chore-28-a-source-for-tall-buildings.md).

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| T-1 | 0 | The map grows to an L: Van Ness to the bay, Mission Bay to Fisherman's Wharf (CHORE-27) | One rideable map; a route from Ocean Beach to the Ferry Building; nothing rideable outside the boxes, by test |
| T-2 | 0 | Building outlines of today and surveyed heights and shapes (CHORE-28, BUG-30) | Ten tallest within 5% or 5 m of OpenStreetMap's figure, or explained; by test |
| T-3 | 0 | A level bay with a shore, and piers (BUG-28) | No height below the sea; a rider pushed at the water from ten places stays out, by test |
| T-4 | 0 | Market Street without private cars (BUG-29) | No private car starts, turns or parks there, by test |
| T-5 | 0 | Tunnels off the surface (BUG-6) | Named in the build report; no street drawn over the hill |
| T-6 | 1 | Bridges and freeways at their height (BUG-31) | Decks from the survey; no step over 0.4 m where a bike rides on; no way on to a freeway |
| T-7 | 1 | Fronts for large buildings, and a skyline seen from across the city | Pictures from Market, the Embarcadero, Dolores Park and Twin Peaks |
| T-8 | 1 | The Embarcadero as a suggested ride, landmarks and places downtown | The test pilot rides it end to end; the menu run passes |

## Design

- **Where the map ends** is a list of boxes in the pack, and one function that reads it.
- **Two building sources with a line between them.** In the downtown box: outlines from OpenStreetMap, heights from the 2023 laser survey. Elsewhere, as before: DataSF, 2010.
- **A tall building is a stack.** Its outline is pulled up to the height of its lower roof. On that stand upper parts, each an outline found in the survey with a height of its own. The bike only ever meets the lowest.
- **Skyline.** Everything over 60 m is also in one small file that loads after the start. It is drawn as plain blocks until the tile it stands on is open.
- **Decks and tunnels.** Bridges reuse what Saskatoon has. Streets in tunnels are left out and named: a road the game cannot draw is not offered.
- **The sea** is a level, not a depth. Its edge is a wall for the bike, wherever no street, path or pier crosses it.

Allowance (`performance-engineer` agent, set before building; old and new builds compared in turns on the same machine):

- Old scenes: median no more than 0.5 ms slower, 99th percentile no higher. Downtown: median within 2 ms of Valencia in the same session, 99th percentile under 33 ms.
- Start: first download 9.2 MB (6.5 before), first pedal at most 0.5 s later, no longer block.

| Item | ms a frame | Draw calls | Triangles | MB down | Start, s | Memory, MB |
|---|--:|--:|--:|--:|--:|--:|
| T-1 map | 0.2 | 0 | 0 | 2.3 | 0.4 | 15 |
| T-2 buildings | 0.5 | 0 | 150k | 0.1 | 0 | 20 |
| T-3 bay | 0.1 | 5 | 20k | 0.1 | 0.03 | 2 |
| T-6 decks | 0.3 | 12 | 80k | 0.05 | 0.05 | 8 |
| T-7 fronts | 0.4 | 40 | 0 | 0 | 0.02 | 1 |
| T-7 skyline | 0.1 | 1 | 10k | 0.05, after the start | 0 | 1 |
| T-8 ride | 0.2 | 8 | 25k | 0.05 | 0 | 2 |

T-4 and T-5 were allowed nothing.

## Not this cycle

The Marina, Pacific Heights, the Richmond, the Presidio. Real kerb widths. Moving cable cars and streetcars. Heights from the laser survey for the rest of the city. Ground in tiles ([FRQ-9](../frq/frq-9-load-as-you-ride.md) part A).

## Result

T-1 to T-8 are built. Main, with New York, was merged in during the cycle. What the critics found, what was fixed and what is open: [the critique](../critiques/cycle-3-downtown.md).

| ID | Result |
|---|---|
| T-1 | One map of two boxes, 736 km of street. The map's edge stops the rider; the test allows streets to run 60 m past it |
| T-2 | Downtown outlines from OpenStreetMap, heights from the 2023 laser survey, 1,325 buildings in several heights |
| T-3 | A level bay, piers, and a shore that holds. Only San Francisco's low ground counts as sea |
| T-4 | No private car starts, turns or parks on the closed part of Market Street, by test. 63 m near 1st Street that the map leaves open is not part of it |
| T-5 | Tunnels left out and named |
| T-6 | Decks from the survey; the Bay Bridge is modelled by eye. A rider who pedals at a freeway ramp is stopped near its foot: by test for San Francisco's ramps of 40 m or more, along their middle; off the middle a rider got up to 45 m |
| T-7 | Tower fronts and a skyline from across the city; judged from pictures, no test: they read well from the street, the Embarcadero and Dolores Park, and float in haze from Twin Peaks. The Transamerica Pyramid, City Hall and the Ferry Building have their shape |
| T-8 | "Ride the Embarcadero", 4.1 km from the ballpark to Pier 39, all of it at level 1. It ends on the promenade |

**Scores changed in every city.** One-way streets with several lanes now count as the method says ([BUG-12](../bugs/bug-12-one-way-lanes.md)): 58 km of San Francisco, 11 km of New York and half a kilometre of Saskatoon score higher than before. Routes there may differ.

**Two old faults showed up in the ride tests and are fixed.** The test pilot went round a stopped car as if it stood in the middle of its lane; on main it touched a car in 1 of 24 runs of the Wiggle, now in none. And 90 people were put on whatever sidewalk there was, which filled the promenade.

## Speed

Old and new builds in turns, Apple M1 Pro, headless Chrome, 1920x1080, `high`, other work on the machine (load 4 to 5). For comparing, not for what a player sees. The first three rows are the final code, four rounds; the rest were timed one to three commits earlier.

| | Before | After | Allowance |
|---|--:|--:|---|
| Valencia, median | 9.4 ms | 10.0 ms | +0.5: **missed**, by 0.1 |
| Scott, median | 7.5 ms | 9.3 ms | +0.5: **missed** |
| Market at Van Ness, median | 8.8 ms | 12.2 ms | +0.5: **missed** |
| The Wiggle, 99th percentile | 16.5 and 18.3 ms | 18.4 and 19.7 ms | no higher: **missed**. The engineer saw 34 ms, not seen again |
| Downtown scenes, median | | 5.1 to 8.6 ms, Valencia 8.2 to 9.6 | within 2 ms of Valencia: met |
| Downtown scenes, 99th percentile | | 8.7 to 11.4 ms | under 33: met |
| First download | 6.5 MB | 8.7 MB | 9.2: met |
| First pedal | 5.2 and 5.4 s | 5.8 and 5.7 s | +0.5 s: met on average (+0.4), missed in one pair |
| Longest block at the start | 553 and 649 ms | 484 and 473 ms | no longer: met |
| Script memory after loading | 94 MB | 120 MB | |

Market used to look over the empty edge of the map and now looks into downtown: 904 draw calls for 695. The sea, the skyline and the bridges cost 0.1 to 0.3 ms each. The engineer's cheapest next step, not tried: join the plain ground squares, up to 80 calls and perhaps 1 ms. In the backlog.

## Not tested

- Nobody has played it but a program and a critic that reads pictures. Fun, comfort and the sense of speed are not judged.
- Checked against records and OpenStreetMap, not against photos or a visit.
- A sharp screen, `medium` and `low`, WebGL 2, long rides and memory growth downtown.
- The height service of the USGS did not answer, so the counts in the data audit are not saved for downtown.

## Surprises

- A tall building's own record can describe the building next to it: OpenStreetMap gives the Westin St. Francis 60 m, the survey 119.
- The city's compass letters are wrong for part of the Embarcadero, which made one side look protected and the other bare.
- A rule that took assumed parked cars off a bike path narrowed the street, and that moved its car lanes on to the path in New York.
- A rule for one city's shore turned another city's riverside paths into water, and only a reviewer saw it. A test now rides every bikeable metre of all three.
