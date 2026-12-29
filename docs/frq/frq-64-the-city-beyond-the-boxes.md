# FRQ-64: The city beyond the boxes

Status: requested by Matt on 2026-12-28: "buildings just aren't there yet". Requirement: CITY-1. Evidence: [research 16](../research/16-saskatoon-and-baku-truer-to-life.md).

## Request

Looking out from a bridge or along the seafront, Saskatoon looks like Saskatoon and Baku like Baku past the edge of the riding area — not an empty grey plain with roads and no town.

## Today

From Traffic Bridge in Saskatoon the far bank is a bare paved sheet with a handful of boxes; the pictures in research 16 show it. Three facts make it so:

| | Saskatoon | Baku | New York |
|---|---|---|---|
| Buildings in the pack | 6,425, riding area only | 1,653, riding area only | 16,683 |
| "Tall buildings kept for the skyline" (build report) | **0** | **0** | kept |
| Overview buildings "around" the riding area | **0** | **0** | from the city's own list |

`pipeline/build.ts` keeps a skyline only inside `core`, which Saskatoon and Baku do not set. The overview's `around` layer (`pipeline/overview.ts`) knows one source, New York's city list. And the map is queried for the riding box alone, with the build keeping buildings within 150 m of the area, so the far mesh — built to draw "every building" cheaply — has nothing to draw out there.

The near scene is not the problem: inside the riding area every street edge has a building within 200 m (counted on pack `5bb0b8ce724e`).

## Scope

**A. Buildings for the far frame.** Widen the OSM building download to the frame the far mesh covers (for Saskatoon, both banks and the near suburbs; for Baku, up the hill and along the bay). Outlines and the map's heights or floors only — no walls, no shops, drawn as the overview already draws its parts: flat-shaded prisms in the far mesh and on the flying map. Mark the heights as the map's or inferred, as [FRQ-16](frq-16-buildings-and-trees-without-a-survey.md) does.

**B. A skyline for both.** Set `core` (or lift the rule) so towers near the boundary are kept: downtown Saskatoon's towers should stand when seen from the east bank, Baku's from the bay.

**C. Only then, more ground.** If the far bank still reads as pavement, that is the far picture, not buildings; file it separately rather than stretch this request.

## Watch out

- One source per property stands ([ADR 0002](../adr/0002-data-and-licences.md)): OSM outlines with OSM heights. No Microsoft, Google or Bing footprints, even where OSM is thin — they trace imagery we may not use.
- Where OSM simply has no buildings (parts of the west bank may be thin), the honest result is thin. Count coverage in the build report; do not invent blocks.
- Speed is part of done. The headroom is real — Baku and Saskatoon sit at roughly half of New York 2nd Avenue's proven draw calls and a third of its triangles (`scripts/counts.json`) — but it is spent through an allowance from the `performance-engineer` agent, with `perf:counts` entries for Saskatoon first ([CHORE-32](../chores/chore-32-counts-and-tiles-for-saskatoon-and-baku.md)) and a before-and-after. Memory is the tight budget ([BUG-46](../bugs/bug-46-memory-over-budget.md)): far buildings must be a few meshes, not thousands.
- The download grows. `npm run perf:load` before and after; the far buildings may not move the time to first pedal.

## Done when

- The build report counts buildings beyond the boxes and how each height is known, per city.
- Tour pictures from Traffic Bridge, River Landing, University Bridge and the Baku seafront show town, not plain, past the boundary; Matt judges them.
- `perf:counts`, `perf -- --city`, `perf:load` and `perf:memory` within the agreed allowance.
- The flying map shows the same city the ride does.
