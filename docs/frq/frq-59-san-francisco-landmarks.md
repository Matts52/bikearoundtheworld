# FRQ-59: More landmarks for San Francisco: the park, the west side and North Beach

Status: built 2026-12-28, all eleven candidates modelled (see Built). Requested 2026-12-28 by the player: more landmarks in every city, researched with photographs to build from. Requirements: CITY-1, EXPL-1. Size: medium, in slices; each landmark ships alone.

## Why

Since [BUG-50](../bugs/bug-50-sights-as-plain-blocks.md) the game models twelve San Francisco sights of its own (eighteen records, counting the Painted Ladies one by one), but all of them stand downtown or on the Wiggle. West of Divisadero the only modelled sight is the Conservatory of Flowers: a rider who crosses Golden Gate Park to Ocean Beach — half the map — passes the windmills, the de Young's tower and the bandshell and sees plain blocks, or nothing at all. BUG-50's own list of what is still a plain block starts here.

## Today, counted in the downloaded data (data/raw, 2026-12-28)

The west side's heights are the city's 2010 survey; downtown's are OpenStreetMap ([CHORE-28](../chores/chore-28-a-source-for-tall-buildings.md)). Both fail in places a landmark model must know about:

*Corrected when built, 2026-12-28.* Four of the places first written here were wrong, and so was what followed from them. At their true places all three west-side sights **are** in the pack and in the city's survey of 2010:

- **Dutch Windmill**, 37.77044, -122.50941: building 4632, highest point 35.4 m; the laser survey of 2023 saw a sail's tip at 39 m.
- **Murphy Windmill**, 37.76500, -122.50870: building 27841, highest point 34.4 m; 38.7 m in 2023.
- **St Ignatius Church**, 37.77552, -122.45248: building record with a median of 21.6 m and a highest point of 62.3 m. The towers were lost because the pack kept the median, as in [BUG-30](../bugs/bug-30-tower-heights-are-the-median.md).
- **Saints Peter and Paul Church carries height 23 in OpenStreetMap**, which is its nave. The 2023 laser survey, already in the pack's sources, has the towers and the spires, 58 m over the ground.
- The de Young's Hamon Tower (45.4 m at its peak) and Mission High School's tower (44.2 m) **are** in the survey; what they lack is a shape and a front.

## Candidates, researched 2026-12-28

Each was checked against the downloaded data as above, and against Wikimedia Commons for dated photographs to model from, as `src/render/sights-san-francisco.ts` already does: looked at, never stored, copied or traced. Licences shown are the photos', read the same day.

| Landmark | Where | What the data holds | Photographs |
|---|---|---|---|
| Dutch Windmill | NW corner of Golden Gate Park, 37.77044, -122.50941 | footprint, 35.4 m peak | [its category](https://commons.wikimedia.org/wiki/Category:Dutch_Mill,_Golden_Gate_Park_(San_Francisco)); CC0 pair of 2017-10-09 (`17 31 126 windmill.jpg`) |
| Murphy Windmill | SW corner of the park, 37.76500, -122.50870 | footprint, 34.4 m peak | [its category](https://commons.wikimedia.org/wiki/Category:Murphy_Windmill,_Golden_Gate_Park_(San_Francisco)); CC BY-SA 4.0 set of 2018-03-11 |
| St Ignatius Church | Fulton and Parker, 37.77552, -122.45248 | footprint, 62.3 m peak | [St. Ignatius Church (151101961).jpg](https://commons.wikimedia.org/wiki/File:St._Ignatius_Church_(151101961).jpg), CC BY-SA 4.0, 2021-05-02 |
| Hamon Tower, de Young Museum | Golden Gate Park, 37.77204, -122.46833 | footprint and its 45.4 m peak | [its category](https://commons.wikimedia.org/wiki/Category:Hamon_Observation_Tower,_De_Young_Museum); CC BY-SA 4.0 of 2017-05-30 |
| Spreckels Temple of Music | Music Concourse, 37.7699, -122.4681 | footprint, 20.3 m peak | [its category](https://commons.wikimedia.org/wiki/Category:Spreckels_Temple_of_Music) |
| Beach Chalet | Great Highway at the park, 37.7695, -122.5102 | footprint, 11.6 m peak | [Beach Chalet exterior](https://commons.wikimedia.org/wiki/File:Beach_Chalet_exterior_-_San_Francisco,_CA.jpg), CC0 |
| Mission High School | Dolores Park's south side, 37.7617, -122.4272 | footprint and its 44.2 m tower | [its category](https://commons.wikimedia.org/wiki/Category:Mission_High_School_(San_Francisco,_California)); Dolores Park views of 2016-08-29, CC BY-SA 3.0 |
| Saints Peter and Paul Church | Washington Square, 37.8016, -122.4103 | `w29902626`, height 23: the spires are missing | [its category](https://commons.wikimedia.org/wiki/Category:Saints_Peter_and_Paul_Catholic_Church,_San_Francisco); CC BY-SA 4.0 set of 2025-01-24 |
| Grace Cathedral | California and Taylor, 37.7918, -122.4136 | `w32946942`, height 53 | [its category](https://commons.wikimedia.org/wiki/Category:Grace_Cathedral,_San_Francisco) |
| Oracle Park | King and 3rd, 37.7786, -122.3893 | `r7330762`, a stadium of height 30, unnamed in the map | [its category](https://commons.wikimedia.org/wiki/Category:Oracle_Park) |
| The Ghirardelli sign | Ghirardelli Square, 37.8059, -122.4229 | the square's buildings, not the sign | [its category](https://commons.wikimedia.org/wiki/Category:Ghiradelli_sign_at_Ghirardelli_Square); CC0 sign photo |

The California Academy of Sciences and SFMOMA, named in BUG-50, stay candidates too; their living roof and rippled front were not researched here.

## Scope

1. **The two windmills**, as one slice. Sails that turn would be the first moving landmark; still sails are fine first.
2. **The western skyline**: St Ignatius with its real towers, Hamon Tower, Mission High. All three stand over low neighbourhoods and are seen from across the park and Dolores Park, so they join the monuments that stand from the start, not with a tile.
3. **The park's places to stop**: Spreckels Temple of Music, Beach Chalet, the Academy later.
4. **North Beach and the water**: Saints Peter and Paul's spires, Grace Cathedral, Oracle Park, the Ghirardelli sign (lit after dark, as the shop signs are).

## Watch out

- An allowance from the `performance-engineer` agent comes first, as always; BUG-50's 28 sights cost 3.3 MB and 79 ms at the start in San Francisco, and this adds about ten more. `npm run perf:counts` holds the line.
- Oracle Park is a stadium: a bowl, not a box. Its inside can stay empty, but the model must read as one from the Embarcadero and from above.
- The Ghirardelli sign is letters on a frame, not a building; it may fit better beside the shop signs of [FRQ-38](frq-38-rooms-and-shop-fronts.md) than in `sights-*.ts`.
- Photographs are looked at, never stored, copied or traced ([ADR 0005](../adr/0005-photographed-materials-and-models.md)); each model's file cites its photos' dates, and invented parts say INVENTED.

## Done when

- Riding JFK Promenade west, the player can tell the Dutch Windmill before reading any label, and `tests/sights.test.ts` holds each new sight in its place at its height.
- St Ignatius and Mission High stand on the skyline from Twin Peaks and Dolores Park.
- `npm run perf:counts` and `npm run perf:load` stay within the allowance given.

## Built, 2026-12-28

All eleven candidates have a model: `src/render/sights-san-francisco-west.ts` and `src/render/sights-san-francisco-bay.ts`, with shared parts in `sights-parts.ts` and names in plain strokes in `sights-letters.ts`.

- **Heights**: all from surveys, none published or invented. The pack now keeps the highest point of the 2010 record (`peak` in `pipeline/san-francisco.ts`).
- **From the start**: St Ignatius, Hamon Tower, Mission High, Saints Peter and Paul. The other seven come with their tile, and are plain blocks from afar until then (`WITH_TILE` in `src/render/monuments.ts`).
- **The Ghirardelli sign** has no outline on record, so its place and size are written in `pipeline/sights.ts` (`bare`). Its letters are lit after dark.
- **Oracle Park** has an inside: two decks of seats, a field, bleachers, the score board. Its arcade stands five metres back from the path along the cove; no street or path meets a wall of any new sight.
- **Measured** on the development laptop while other builds ran, so times are rough. About 10,200 triangles for the eleven sights, of an allowance of 12,000. Time to first pedal 9.04 s before and 8.96 s after. `perf:counts` gives one of two readings at each place from run to run, with the old build as with the new (Valencia 4.29 or 5.38 million triangles); reading against like reading, the new build adds 2 draw calls and at most about 1,100 triangles.
- **Seen** by day, at dusk (the sign, the ballpark, Saints Peter and Paul, Mission High) and on WebGL 2 (the ballpark, Saints Peter and Paul).

Left open: the windmills' sails stand still. Trees planted inside a sight's surroundings are the pack's and hide some fronts. The California Academy of Sciences and SFMOMA were not modelled.
