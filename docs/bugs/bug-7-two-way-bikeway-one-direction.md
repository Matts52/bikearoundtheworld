# BUG-7: A two-way bikeway on a one-way street serves one direction only

Status: fixed in cycle 5 in the pipeline and the street's cross-section, 2026-12-27, not yet reviewed by the `cycling-safety-expert` agent. Tests: "BUG-7" in `tests/baku-pipeline.test.ts`, seen to fail without the fix. The route advice that names the bikeway is in `src/route`, not tested here. Found by reading the code for [the Baku lifecycle](../cycles/baku-lifecycle.md), 2026-12-27. **Nobody has seen it happen:** Saskatoon has no such street, and its pack is byte for byte the same. Severity: blocks Baku. A wrong bikeway type on a street you can ride is a blocker by the `critique-cycle` skill. Owner: the `geospatial-engineer` agent; the `cycling-safety-expert` agent reviews.

## What happens

Where bikeways come from the map, `lanesOf` and `fit` in `pipeline/saskatoon.ts` read them. On a one-way street they give the bikeway to the direction of the cars and nothing to the other:

- `lanesOf` answers `{ along: right ?? left, against: null }` for any one-way street.
- `fit` then stores `b: edge.oneway ? null : b`.

The graph still lets a bike ride against the cars where the map says `oneway:bicycle=no`. So on a street with a two-way track, a rider going against the cars is told "No bike lane on the map: you share with cars" and scored for mixed traffic. The rider has a track.

**Expected:** each direction gets the bikeway that serves it. A contraflow lane belongs to the riders going against the cars, not to those going with them.

## Where it would show

Baku's central box has 3.0 km of this on 28 ways ([research 7](../research/07-baku-data.md)):

| Map tags | Length | Streets |
|---|--:|---|
| One-way, track on the right, bikes both ways | 1.9 km | Azərbaycan Avenue, İstiqlaliyyət, Mirzəağa Əliyev |
| One-way, lane on the left marked two-way | 0.8 km | Bülbül Avenue |
| One-way, lane on the right marked two-way | 0.3 km | Mirzəağa Əliyev |

That is 30% of the bikeways on streets there. A further 3.3 km are lanes on the left of a one-way street, running with the cars. The graph has `bikeLeft` for those; nobody has checked that it holds for a lane on the map.

## Why

The rule was written for Saskatoon's few lanes and lives in Saskatoon's file. Baku would copy it.

## Done when

- The rule for reading bikeways from the map is in one place that both cities use.
- A test for each row of the table, and for a contraflow lane alone: each direction reports its own bikeway, and the stress score follows.
- The route advice for riding against a one-way street names the bikeway where there is one.
- The Saskatoon pack is byte for byte what it was, or each street that changed is named and looked at.

## Not tested

What `cycleway:left=lane` with no word on direction means on Baku's one-way streets. We read it as running with the cars. Photos would settle it: [CHORE-6](../chores/chore-6-checking-without-official-records.md).
