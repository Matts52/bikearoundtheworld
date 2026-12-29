# FRQ-61: More landmarks for New York: Civic Center, the Lower East Side and both banks

Status: requested, 2026-12-28, by the player: more landmarks in every city, researched with photographs to build from. Requirements: CITY-1, CITY-3, EXPL-1. Size: medium, in slices; each landmark ships alone.

## Why

New York has four modelled sights inside the riding area and five on the skyline beyond it ([BUG-50](../bugs/bug-50-sights-as-plain-blocks.md)). That leaves the rides themselves poor: over the Brooklyn Bridge the Municipal Building — the largest thing in the view — is a plain slab, and along the Brooklyn shore Dumbo's Clocktower, Empire Stores and the Domino Refinery, the reasons people ride there, are boxes. BUG-50 modelled the Woolworth Building, 8 Spruce Street, One World Trade Center and the Chrysler Building **from general knowledge only**, because no photo could be fetched that day; this request supplies checked photographs for new sights so that is not repeated.

## Today, counted in the downloaded data (data/raw, 2026-12-28)

Buildings and heights are the city's footprints (`height_roof`, feet). Where a candidate stands:

- Municipal Building 552.4, Grace Church 170, the Clocktower at 1 Main Street 265, Empire Stores 86.5, the Williamsburgh Savings Bank dome at 175 Broadway 99, Cooper Union 106.7: all present and plausible.
- **The Eldridge Street Synagogue reads 12.4 feet** — one storey, for a landmark front with a rose window. The record is wrong and the model will need a published height, said so.
- **The Domino Refinery reads 15 feet** where the 1884 brick building stands; it was being rebuilt when surveyed. Same care needed.
- **The Jarmulowsky Bank's block reads about 56 feet** — the 12-storey bank with the round tempietto on its roof is far taller. Check which record is its before building.
- The Bayard-Condict Building reads 80.7 feet; published figures say about twice that. Unsettled.
- **The Manhattan Bridge Arch and Colonnade may not be in the footprints at all**: the records around Canal and the Bowery are ordinary blocks. If absent, place it from OpenStreetMap as Baku's double gate was, keeping one source per property.

## Candidates, researched 2026-12-28

Photographs are on Wikimedia Commons: looked at to model by eye, never stored, copied or traced, as `src/render/sights-new-york.ts` already does. Licences shown are the photos', read the same day.

| Landmark | Where | What the data holds | Photographs |
|---|---|---|---|
| Manhattan Municipal Building | Chambers and Centre, 40.7126, -74.0040 | footprint, 552.4 ft | [its category](https://commons.wikimedia.org/wiki/Category:Manhattan_Municipal_Building) |
| Manhattan Bridge Arch and Colonnade | Canal at the Bowery, 40.7155, -73.9940 | likely missing: see above | [its category](https://commons.wikimedia.org/wiki/Category:Manhattan_Bridge_Arch_and_Colonnade); CC BY-SA 4.0 of 2017-03-13 |
| Eldridge Street Synagogue | Eldridge below Canal, 40.7146, -73.9935 | footprint, height wrong (12.4 ft) | [its category](https://commons.wikimedia.org/wiki/Category:Eldridge_Street_Synagogue); fronts of 2012-08-16 (CC BY-SA 3.0) and 2026-10-18 (CC BY-SA 4.0) |
| Jarmulowsky Bank | Canal and Orchard, 40.7146, -73.9909 | records nearby read about 56 ft: check | [its category](https://commons.wikimedia.org/wiki/Category:Jarmulowsky_Bank_Building); CC BY 4.0 set of 2024-08-16 |
| Grace Church | Broadway and 10th, 40.7305, -73.9924 | footprint, 170 ft | [Category:Grace Church (Manhattan)](https://commons.wikimedia.org/wiki/Category:Grace_Church_(Manhattan)) |
| Cooper Union Foundation Building | Cooper Square, 40.7296, -73.9906 | footprint, 106.7 ft | [its category](https://commons.wikimedia.org/wiki/Category:Cooper_Union_Foundation_Building); CC BY 4.0 set of 2024-10-17 |
| Bayard-Condict Building | Bleecker near Lafayette, 40.7255, -73.9941 | footprint, 80.7 ft, unsettled | [its category](https://commons.wikimedia.org/wiki/Category:Bayard-Condict_Building); CC BY 4.0 pair of 1993-09 |
| Old Police Headquarters | 240 Centre Street, 40.7203, -73.9971 | footprint, 65 ft; its dome is higher | [its category](https://commons.wikimedia.org/wiki/Category:240_Centre_Street); CC BY-SA 4.0 of 2023-01-18 |
| Clocktower Building | 1 Main Street, Dumbo, 40.7037, -73.9903 | footprint, 265 ft | [its category](https://commons.wikimedia.org/wiki/Category:Clocktower_Building_(1_Main_Street)) |
| Empire Stores | Water Street, Dumbo, 40.7034, -73.9899 | footprint, 86.5 ft | [its category](https://commons.wikimedia.org/wiki/Category:Empire_Stores_(Brooklyn)); CC BY-SA 4.0 set of 2023-03-07 |
| Domino Sugar Refinery | Kent Avenue, Williamsburg, 40.7143, -73.9666 | footprint, height wrong (15 ft) | [its category](https://commons.wikimedia.org/wiki/Category:Domino_Sugar_Refinery); CC BY-SA 4.0 of 2023-10-01, after the glass rebuild |
| Williamsburgh Savings Bank dome | 175 Broadway, Brooklyn, 40.7103, -73.9658 | footprint, 99 ft | [its category](https://commons.wikimedia.org/wiki/Category:Williamsburgh_Savings_Bank_Building_(175_Broadway)); CC0 dome photos |

**Beyond the riding area**, seen from the bridges: One Vanderbilt and 432 Park Avenue, named in BUG-50, join the five in `BEYOND` by the same one small download (`pipeline/download.ts` already fetches footprints by point).

## Scope

1. **The bridge views**, as the first slice: the Municipal Building and its Civic Fame statue, then the arch and colonnade. Both frame the rides the city is named for.
2. **The Brooklyn shore**: Clocktower, Empire Stores, the Domino Refinery, the Savings Bank dome. Seen across the water, so they join the monuments that stand from the start.
3. **The Lower East Side and the East Village**: Eldridge Street Synagogue, Jarmulowsky Bank, Grace Church, Cooper Union, Bayard-Condict, 240 Centre Street. Street-corner sights, fine to build with their tile.
4. **The far skyline**: One Vanderbilt and 432 Park Avenue in `BEYOND`.

## Watch out

- An allowance from the `performance-engineer` agent first; New York's sights today are 11,782 triangles and 0.9 MB, and this trebles the list. `npm run perf:counts` holds the line.
- Three candidates stand on wrong or doubtful city heights (Eldridge, Domino, Jarmulowsky). The model takes a published figure only where the record is shown wrong, keeps `how` saying so, and the difference is written down, as [FRQ-51](frq-51-towers.md) required downtown.
- The Domino Refinery was rebuilt in 2017-2020: glass inside the brick shell, a new roof barrel. Model what stands now, by the 2023 photo, not the ruin of 2007.
- The arch and colonnade stand in the bridge's traffic circle: the rider passes through them. Collision and the roadway must still work; see how the Old City's double gate rides in Baku.
- Photographs are looked at, never stored, copied or traced ([ADR 0005](../adr/0005-photographed-materials-and-models.md)); each model cites its photos' dates, and invented parts say INVENTED.

## Done when

- Riding the Brooklyn Bridge toward Manhattan, the player can tell the Municipal Building before any label, and the arch stands at the Manhattan Bridge's foot.
- Each new sight holds in `tests/sights.test.ts`, in its place at its height, with wrong city heights listed and their source named.
- `npm run perf:counts` and `npm run perf:load` stay within the allowance given.
