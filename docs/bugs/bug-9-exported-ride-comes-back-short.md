# BUG-9: An exported ride can come back cut short

Status: open. Found by the `gameplay-engineer` agent with a test, 2026-12-27, while building [cycle 5](../cycles/cycle-5-baku-a.md). Severity: high: a lost route is a blocker by the `critique-cycle` skill. Owner: the `geospatial-engineer` agent.

## What happens

Saskatoon's own lower-stress suggested ride, 1,330 m, exported to a GPX file and opened again, comes back as 214 m. The direct and the shortest way, and 55 random trips, came back whole.

**Expected:** the ride that comes back is the ride that went out, or the game says which part it could not follow.

## Why

Not known. The fault looks to be in `match` in `src/route/router.ts`. Whether any other ride is hit was tried on 55 trips only.

## Done when

- The cause is written here.
- A test sends the suggested ride of every city, in all three modes, out and in again, and gets the same length back within 1%.
- If a file cannot be followed to its end, the player is told.
