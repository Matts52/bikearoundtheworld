# BUG-27: A double yellow line down service lanes

Status: fixed in [cycle 9](../cycles/cycle-9-photoreal.md), no test of its own. Before: open, found 2026-12-27 by looking at a picture, then in the code, then counted. Severity: medium: the game paints a road marking that no record holds. Owner: `rendering-engineer` agent; the `cycling-safety-expert` agent checks the wording. Size: small.

## What happens

Back lanes and service roads have a fresh double yellow line down the middle, as on a main street (picture 5 [here](../research/realism-today.jpg)). A quiet residential street beside them has none.

**Expected:** no centre line, unless a record says so. That back lanes are rarely marked is general knowledge, not a count.

| | Service lanes | Drawn with a centre line |
|---|--:|--:|
| Saskatoon | 40.1 km | 39.6 km |
| San Francisco | 10.8 km | 6.9 km |
| New York | 4.1 km | 1.1 km |

By length, from the packs, short links inside junctions left out, counting lanes whose two directions lie side by side.

## To reproduce

Saskatoon at -106.6500, 52.1150, or any back lane there.

## Why

In `src/render/paint.ts`, two driving strips in opposite directions get the double line if `e.src.cls !== 'residential'`. A service lane's class is `service`, so it gets one.

## Where to start

1. Leave out `service` as well as `residential`.
2. Then look at the lane as a whole: one unmarked width, as people drive and ride it.
3. Say in "About this street" that centre lines are assumed from the kind of street. They are, everywhere.

## Done when

- No service lane has a centre line in any city (test on the packs or a fixture).
- Other streets are unchanged.
- Traffic in lanes behaves as before: only the paint changes.

## Not tested

No fix has been tried.
