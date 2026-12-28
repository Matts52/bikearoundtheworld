# BUG-33: An exported ride can come back cut short

Status: **fixed** in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/round-trip.test.ts`. The first fix held for two-stop rides only: see "The second time". The screen says what could not be followed and what lies off the map. Found by the `gameplay-engineer` agent with a test, 2026-12-27, while building [cycle 5](../cycles/cycle-5-baku-a.md). Severity: high: a lost route is a blocker by the `critique-cycle` skill. Owner: the `geospatial-engineer` agent.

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

## The second time

The [first critique of Baku](../critiques/baku-round-1.md) sent rides out that go there and back, and laps. 33 of 152 came back short or long, one as 5,183 m of 9,758 with only 456 m named as missing. A file of 50 km held the page for 2 to 11 s.

**Why.** One point every 200 m says nothing of where the rider turned round, so the way between two points took a short cut. And what was missing was counted by how close the track lies to the whole route: a lap ridden once lies close to a lap ridden twice.

**What changed.** `src/route/match.ts` follows the track point by point, every 8 m, and keeps the way through the streets that lies closest and is as long as the track. It knows a rider who turns round in the middle of a street. Only where the track leaves the streets does `match` in `router.ts` look for a way between two parts, and it compares the track with that way alone. So a lap left out is counted, whatever else lies near it. A track with no street near it gives a plain answer; it threw an error.

| | Rides | Off, before | Off, after |
|---|---|---|---|
| There and back once and twice, by over 3% and 60 m | 152 | 33 | 0 |
| There and back, or by way of a stop, by over 3% | 139 | 36 | 0 |
| Two stops, by over 1% | 415 | 0 | 0 |
| With a made-up GPS error of 3 m, by over 3% and 30 m | 81 | 7 of 76 | 0 |
| With a made-up GPS error of 6 m, by over 3% and 30 m | 81 | 29 of 76 | 10 |

50 km now takes 0.1 to 0.3 s of processor time here. No real recorded ride was tried: the GPS error is made up, and wanders over about 50 m.

## Done when

- The cause is written here.
- A test sends the suggested ride of every city, in all three modes, out and in again, and gets the same length back within 1%.
- If a file cannot be followed to its end, the player is told.
