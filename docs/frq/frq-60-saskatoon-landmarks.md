# FRQ-60: More landmarks for Saskatoon: spires on the riverbank, Broadway and Civic Square

Status: built 2026-12-28, all eleven candidates modelled (see Built). Requested 2026-12-28 by the player: more landmarks in every city, researched with photographs to build from. Requirements: CITY-1, CITY-3, EXPL-1. Size: medium, in slices; each landmark ships alone.

## Why

Saskatoon has three modelled sights: the Bessborough and the two River Landing towers. The riverbank ride, the heart of this map, passes two cathedrals whose spires stand over the trees, and Broadway — the street the map is named for — has nothing of its own. [BUG-50](../bugs/bug-50-sights-as-plain-blocks.md) names Knox Church, St John's and St Paul's as still plain blocks.

## Today, counted in the downloaded data (data/raw, 2026-12-28)

All candidates stand in OpenStreetMap with a footprint; almost none carries a height there. Heights can come from the 2019 and 2021 height surveys, as the Bessborough's wings and the Nutrien Tower's did — with the spire problem of [BUG-30](../bugs/bug-30-tower-heights-are-the-median.md) in mind: a thin spire needs the survey's highest point, not its middle one.

- **The Broadway Theatre has no name in the map**: its building (`w551753628`) carries only an address and `amenity=cinema`. The game cannot label what the map does not name; the model's file must say where the name came from.
- **Third Avenue United Church is also named St. Vincent of Lerins Orthodox Church** in the map: the congregation changed. Show the name the building wears today; its stone castle front is unchanged.
- The Sturdy Stone Building carries height 35 and the old CP station one storey; the rest carry none.

## Candidates, researched 2026-12-28

Photographs are on Wikimedia Commons: looked at to model by eye, never stored, copied or traced, as `src/render/sights-saskatoon.ts` already does. Licences shown are the photos', read the same day.

| Landmark | Where | What the data holds | Photographs |
|---|---|---|---|
| St Paul's Co-Cathedral | Spadina at 23rd, 52.1278, -106.6582 | `w544425683`, no height | [its category](https://commons.wikimedia.org/wiki/Category:St._Paul%27s_Cathedral,_Saskatoon); CC BY-SA 4.0 set of 2024-08-26 |
| St John's Anglican Cathedral | Spadina at 24th, 52.1297, -106.6553 | `w544414805`, no height | [its category](https://commons.wikimedia.org/wiki/Category:St._John%27s_Anglican_Cathedral_(Saskatoon)); CC BY 2.0 set of 2015-05-21, sunset view of 2014-04-22 |
| Third Avenue United Church | 3rd Avenue at 24th, 52.1318, -106.6599 | `w427484088`, two names, no height | [its category](https://commons.wikimedia.org/wiki/Category:St._Vincent_of_Lerins_Orthodox_Church); CC BY 2.0 front |
| Knox United Church | Spadina at 25th, 52.1302, -106.6545 | `w427481992`, no height | [its category](https://commons.wikimedia.org/wiki/Category:Knox_United_Church_(Saskatoon)); CC BY-SA 3.0 of 2006-08-19, night shot of 2012-12-13 |
| Saskatoon City Hall | Civic Square, 52.1307, -106.6602 | `w266894973`, no height | [its category](https://commons.wikimedia.org/wiki/Category:Saskatoon_City_Hall); CC BY-SA 4.0 set of 2024-08-26 |
| Remai Modern | River Landing, 52.1230, -106.6676 | `w298718480`, no height | [its category](https://commons.wikimedia.org/wiki/Category:Remai_Modern); CC BY-SA 4.0 set of 2024-08-24 |
| Broadway Theatre | 715 Broadway Avenue, 52.1184, -106.6562 | `w551753628`, unnamed: see above | [its category](https://commons.wikimedia.org/wiki/Category:Broadway_Theatre_(Saskatoon)); CC BY-SA 4.0 of 2020-04-18, fringe-time front of 2008-08-03 |
| Old CP Railway Station | Idylwyld at 23rd, 52.1324, -106.6711 | `w299902687`, one storey | [its category](https://commons.wikimedia.org/wiki/Category:Saskatoon_CPR_Station); CC BY 2.5 pair of 2007-02-08, opening day 1908 (public domain) |
| Vimy Memorial Bandstand | Kiwanis Park, riverbank, 52.1245, -106.6593 | `w868346725`, no height | [its category](https://commons.wikimedia.org/wiki/Category:Vimy_Memorial_Bandstand); CC BY-SA 4.0 set of 2024-08-26 |
| Hotel Senator | 21st at 3rd Avenue, 52.1267, -106.6633 | `w467661659`, three storeys | [its category](https://commons.wikimedia.org/wiki/Category:Hotel_Senator); CC BY-SA 4.0 set of 2024-08-26 |
| Sturdy Stone Building | 3rd Avenue at 22nd, 52.1291, -106.6609 | `w469323526`, height 35 | no Commons category found; concrete brutalist slab pair, model from the survey alone and say so |

## Scope

1. **The riverbank skyline**, as the first slice: St Paul's, St John's, Knox and the Vimy bandstand. The ride everyone takes first; the spires join the monuments that stand from the start, seen across the river.
2. **Civic Square and downtown**: City Hall with its clock, Third Avenue United, Hotel Senator, Sturdy Stone.
3. **River Landing**: Remai Modern's stacked boxes and copper mesh, beside the two towers already built.
4. **Broadway and the station**: the theatre's marquee, lit after dark as the shop signs are, and the old CP station's front, by its photos.

## Watch out

- An allowance from the `performance-engineer` agent first; Saskatoon's sights today are 1,074 triangles, the smallest of the four cities, so there is room — but `npm run perf:counts` still holds the line.
- Spires and the survey: take the highest surveyed point inside the outline (`peak`, as `pipeline/sights.ts` does), not the median, or the spire is cut off.
- The Broadway Theatre's name is not the map's: keep its source written down. Same for any height no survey or map gives.
- The Remai's cantilevered top floor overhangs the riverbank path: check the rider can pass under it, as under the Bessborough's porte-cochère.
- Photographs are looked at, never stored, copied or traced ([ADR 0005](../adr/0005-photographed-materials-and-models.md)); each model cites its photos' dates, and invented parts say INVENTED.

## Done when

- Riding the Meewasin trail past Kiwanis Park, the player can tell the two cathedrals apart before any label.
- The Broadway Theatre's marquee reads from the street and is lit after dark.
- Each new sight holds in `tests/sights.test.ts`, in its place at its height, and `npm run perf:counts` and `npm run perf:load` stay within the allowance given.

## Built, 2026-12-28

All eleven candidates have a model: `src/render/sights-saskatoon-churches.ts` and `src/render/sights-saskatoon-town.ts`.

- **Heights** are from the surveys of 2019 and 2021. They see one point a metre and miss the last of a thin spire, so the tips of St Paul's and St John's go on 3 and 2 m past the highest point, by eye.
- **From the start**: the two cathedrals. The other nine come with their tile (`WITH_TILE` in `src/render/monuments.ts`); Knox has no spire, so it does too.
- **The Remai Modern was not in the pack at all**: a path runs through its outline, and the build takes such buildings away. `sightsOf` now also looks among those. The lowest point over the paths and the drive under it is 5.9 m, and no wall stands across them.
- **City Hall has no clock** in any photo found, so the model has none.
- **The Broadway Theatre's name** is from its Commons category, as the map gives none; **Third Avenue United** is shown as St. Vincent of Lerins Orthodox Church.
- **The Sturdy Stone Building** is made from its outline and the surveys alone; its windows and parapets are invented.
- **Measured** on the development laptop while other builds ran, so times are rough. About 6,300 triangles for the eleven sights, of an allowance of 8,000. Time to first pedal 5.75 s before and 5.79 s after. `perf:counts`: 7 more draw calls on Broadway and 24 downtown, triangles level.
- **Seen** by day from the street and from above the trees. At dusk: the lit marquee, the Remai Modern and four churches. On WebGL 2: the theatre and the Remai Modern.

Left open: in summer and autumn the street trees hide much of the churches' fronts, as they do in the photos of 2024.
