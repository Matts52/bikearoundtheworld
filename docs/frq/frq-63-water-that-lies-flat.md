# FRQ-63: Water that lies flat, in every city

Status: A, B and C built in cycle 11 for Saskatoon, C also in the other cities, not yet reviewed. Requested by Matt on 2026-12-28: "the water has a lot of messed up areas". Requirement: CITY-1. Evidence: [research 16](../research/16-saskatoon-and-baku-truer-to-life.md); the faults are [BUG-56](../bugs/bug-56-the-river-is-not-level.md) and [BUG-57](../bugs/bug-57-near-and-far-water-disagree.md).

## Request

Wherever the game shows water — the bay, the Caspian, the South Saskatchewan, the East River — it is one flat, water-coloured surface with a clean shore, near and far, in every light.

## Today

Each city got its own water by accident of its data:

| City | Shore | Level | Result |
|---|---|---|---|
| Baku | Mapped coastline rings | One, from the radar survey | Right: flat sea, cut shore, a brink on the land |
| San Francisco | None; ground under 0.7 m is "sea" | Implied zero | Works for an ocean; the far bay goes white against the sun |
| Saskatoon | None | None | The river is ground painted blue: it climbs banks and swells 17.6 m ([BUG-56](../bugs/bug-56-the-river-is-not-level.md)) |
| New York | `sea: true` | Zero | Rivers are tidal and near zero, so it passes; not checked closely |

And two renderers draw it: tiles near the rider, `far.ts` beyond, each with its own colour and light ([BUG-57](../bugs/bug-57-near-and-far-water-disagree.md)).

## Scope

**A. One water model.** `Sea` in `src/world/ground.ts` grows from "rings with one level" to rings with a level each, so a river is a chain of reaches. The pipeline takes each ring's level from the low median of the height survey's cells under it, held monotone downstream, and writes how it knew (`surveyed`, as everything else does). Saskatoon's river gets rings and levels; San Francisco's bay may stay as it is or join, whichever is less code.

**B. One shore.** The `brink` cut in `src/render/land.ts`, today only for mapped sea rings, runs for every water ring with a level: land ends as high as it came, a 40 cm brink, flat water below. Riders are already held out by the ring (`src/world/solid.ts`); that must not regress, and paths over water stay open.

**C. One look.** Near water and far water share colour and light; the far glint stops saturating to white. The waves of `src/render/ground.ts` run on river water too, scaled down: a river is calmer than a bay. Making the surface alive beyond that — current, a shore that acts, things standing in the water — is [FRQ-65](frq-65-water-that-acts-like-water.md), which starts where this one ends.

## Watch out

- A river's level is the survey's, on the survey's day. Say so; never call it current.
- The weir by the university is a real step in the river. A monotone-downstream rule keeps it; a single level would flood it away.
- The Saskatoon river ring runs far past the riding box over the coarse far grid. The far mesh needs the same levels, or the seam of [BUG-57](../bugs/bug-57-near-and-far-water-disagree.md) only moves.
- Speed is part of done: an allowance from the `performance-engineer` agent, and `npm run perf -- --city saskatoon` plus `perf:counts` before and after.

## Done when

- The done-when of [BUG-56](../bugs/bug-56-the-river-is-not-level.md) and [BUG-57](../bugs/bug-57-near-and-far-water-disagree.md), in all four cities' tour pictures.
- A pack test: inside any water ring with a level, the drawn surface varies under 0.2 m across and never rises downstream.
- The licence and report lines say where each level came from.

## What was built, cycle 11

- **A.** `Flow` in `src/world/pack.ts`: a line down the river with a level at each place and how it is known. `Ground.water(x, y)` gives the level for a river and for Baku's sea. San Francisco and New York stay as they were.
- **B.** The land is cut along the river's shore as along Baku's, with a strip of bare earth in place of stone. The far mesh takes the same levels.
- **C.** See [BUG-57](../bugs/bug-57-near-and-far-water-disagree.md).

Still open: lakes in San Francisco are not level; the count is in [BUG-56](../bugs/bug-56-the-river-is-not-level.md).
