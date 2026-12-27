# BUG-9: An exported ride can come back cut short

Status: **partly fixed**: rides that go there and back or in laps can still come back short ([critique](../critiques/baku-round-1.md)). Two-stop rides fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/round-trip.test.ts`. The screen says what could not be followed and what lies off the map. Found by the `gameplay-engineer` agent with a test, 2026-12-27, while building [cycle 5](../cycles/cycle-5-baku-a.md). Severity: high: a lost route is a blocker by the `critique-cycle` skill. Owner: the `geospatial-engineer` agent.

## What happens

Saskatoon's own lower-stress suggested ride, 1,330 m, exported to a GPX file and opened again, comes back as 214 m. The direct and the shortest way, and 55 random trips, came back whole when it was first found. A larger sample showed it was common: see below.

**Expected:** the ride that comes back is the ride that went out, or the game says which part it could not follow.

## Why

The fault was in `match` in `src/route/router.ts`. It lays a point on the nearest line about every 200 m, then joins the points one after the other, each to the last one it kept. In this ride the point at 216 m fell on a short dead-end piece of path beside the Meewasin Trail (edge 625). The way to it was the right length, so it was kept. No way leads on from it, so all six later points were refused, and the ride ended there.

It was not only this ride. Of 412 rides sent out and in again over the three city packs, 37 came back more than 1% too long or too short, and 10 of those by more than 3% and 40 m. The worst lost 5.4 km of 9.2.

| City | Rides | Off by over 1%, before | After |
|---|---|---|---|
| San Francisco | 169 | 7 | 0 |
| Saskatoon | 183 | 24 | 0 |
| Baku, a rough pack | 60 | 6 | 0 |

## What changed

- `match` now keeps the chain of points that follows most of the ride, so a point on the wrong line is left out instead of ending it.
- The ride begins and ends where it did, also inside a junction. That was most of the small differences.
- `fromGpx` says what is left over, in metres: `missed` anywhere, `before` the route begins, `after` it ends, and `outside` the area. Before, the part outside the area was dropped without a word.
- Planned routes are the same: 363 of them in San Francisco and Saskatoon, byte for byte.

## Done when

- The cause is written here.
- A test sends the suggested ride of every city, in all three modes, out and in again, and gets the same length back within 1%.
- If a file cannot be followed to its end, the player is told.
