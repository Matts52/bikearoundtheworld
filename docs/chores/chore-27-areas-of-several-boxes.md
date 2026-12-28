# CHORE-27: A map area made of several boxes

Status: done in [cycle 3, downtown](../cycles/cycle-3-downtown.md), 2026-12-27. For [FRQ-50](../frq/frq-50-downtown-and-the-embarcadero.md). Owner: the `geospatial-engineer` agent; the `architect` agent reviews the format.

## Why

An area is one box of longitude and latitude (`pipeline/pilot-area.ts`). Downtown and the old map together are an L. The box around both is 81 square km, half of it neighbourhoods nobody has checked. The game needs to know which part it covers.

## Scope

1. An area is a list of boxes that touch. The first keeps San Francisco's old numbers, so its downloads stay pinned.
2. The pack holds the list. One function in `src/world` says whether a place is on the map, and how far to push back someone who is not. The planner, the ride, the places, the search and the scout map all use it.
3. Downloads for the new box go in files of their own. The build joins them and drops what is in both.
4. Ground beyond the boxes comes from the coarse survey, so it costs next to nothing to store and hills still stand there.
5. The scout map shows where the map ends.

## Done when

- A test with an L: in, out, near the inner corner, and the nearest place inside.
- Saskatoon's pack is the same but for the list and the version number.
- No file but the one in `src/world` compares a place with the map's bounds. The code reviewer has looked.
