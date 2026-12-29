# FRQ-62: More landmarks for Baku: Government House, the Old City's palaces and the boulevard

Status: built, 2026-12-28, ten of eleven; the Palace of Happiness is open, and no critic has judged them yet. Asked for by the player: more landmarks in every city, researched with photographs to build from. Requirements: CITY-1, CITY-3, EXPL-1. Size: medium, in slices; each landmark ships alone.

## Why

Baku has the Flame Towers, the Maiden Tower and the Old City's walls — and nothing else of its own. The [fidelity matrix](../prd/fidelity-matrix.md) already notes that Government House is not built: the largest front in the city, facing the seafront ride. Inside the walls, the rider finds the Maiden Tower and then nothing: the Palace of the Shirvanshahs, the reason the Old City is a World Heritage Site, is a plain block.

## Today, counted in the downloaded data (data/raw, 2026-12-28)

Every candidate stands in OpenStreetMap with a footprint, and that is all: Baku has no height survey ([FRQ-16](frq-16-buildings-and-trees-without-a-survey.md)), so the map's storey counts and published figures are what there is. Heights stay `unknown` or name their source; never a calm-looking default.

- Government House: `w152809510`, ten storeys in the map.
- Palace of the Shirvanshahs: `w299450008` with the family tomb `w299450764` beside it, no height at all.
- The Ismailiyya Palace is a named point (`n12868294043`), not a named building: find which footprint it sits in, as `pipeline/sights.ts` does by point.
- The rest carry storey counts only: Carpet Museum 4, Philharmonic 2, Palace of Happiness 3, Taza Pir Mosque 3, Four Seasons 9, Juma Mosque 2, Hilton 25.

## Candidates, researched 2026-12-28

Photographs are on Wikimedia Commons: looked at to model by eye, never stored, copied or traced, as `src/render/flames.ts` and `monuments.ts` already do. Licences shown are the photos', read the same day.

| Landmark | Where | What the data holds | Photographs |
|---|---|---|---|
| Government House | the seafront, 40.3738, 49.8526 | `w152809510`, ten storeys | [its category](https://commons.wikimedia.org/wiki/Category:Government_House_of_Azerbaijan); CC BY 2.0 pair of 2008-03-01, [with the Hilton, 2024-03-13](https://commons.wikimedia.org/wiki/File:Hilton_Hotel_and_Government_House,_Baku.jpg) (CC BY-SA 4.0) |
| Palace of the Shirvanshahs | the Old City, 40.3662, 49.8331 | `w299450008` and tomb `w299450764`, no height | [its category](https://commons.wikimedia.org/wiki/Category:Palace_of_the_Shirvanshahs); CC BY-SA 4.0 of 2026-09-11, CC BY 4.0 set of 2024-05-12 |
| Azerbaijan Carpet Museum | the boulevard, 40.3600, 49.8356 | `w253082269`, four storeys | [its category](https://commons.wikimedia.org/wiki/Category:Museum_of_Azerbaijan_Carpet_and_Applied_Art); CC BY 4.0 of 2014-08-26, CC BY-SA 4.0 of 2020-01-21 |
| State Philharmonic Hall | by the Old City's south gate, 40.3643, 49.8313 | `w152190848`, two storeys | [its category](https://commons.wikimedia.org/wiki/Category:Azerbaijan_State_Philharmonic_Hall); CC BY 2.0 set of 2008-03-04 |
| Ismailiyya Palace | Istiglaliyyat Street, 40.3685, 49.8337 | a named point: see above | [its category](https://commons.wikimedia.org/wiki/Category:İsmailiyye_palace); a public-domain view of about 1920, fire-scarred: prefer newer photos before building |
| Palace of Happiness | Mukhtarov Street, 40.3686, 49.8317 | `w387070885`, three storeys | [its category](https://commons.wikimedia.org/wiki/Category:Palace_of_Happiness); CC BY-SA 3.0 of 2014-04-30, CC BY-SA 4.0 of 2020-01-21 |
| Taza Pir Mosque | above Fountain Square, 40.3721, 49.8286 | `w174900792`, three storeys | [its category](https://commons.wikimedia.org/wiki/Category:Taza_Pir_Mosque); CC BY 2.0 of 2008-03-04, CC BY-SA 4.0 of 2019-06-15 |
| Four Seasons Hotel | by the Old City's east wall, 40.3635, 49.8351 | `w152190583`, nine storeys | [its category](https://commons.wikimedia.org/wiki/Category:Four_Seasons_Hotel_Baku); CC BY-SA 4.0 of 2016-09-10, Grand Prix view of 2019-04-28 (CC BY 4.0) |
| Minaret of the Juma Mosque | inside the Old City, 40.3654, 49.8356 | `w299418024`, two storeys | [the minaret's own category](https://commons.wikimedia.org/wiki/Category:Minaret_of_Juma_Mosque,_Baku); CC BY-SA 4.0 set of 2015-09-21 |
| State Puppet Theatre | the boulevard, 40.3669, 49.8392 | `w152184311`, no height | [its category](https://commons.wikimedia.org/wiki/Category:Baku_Puppet_Theatre); CC BY-SA 4.0 set of 2014-10-19 |
| Hilton Baku | the seafront, 40.3721, 49.8496 | `w152192792`, 25 storeys | [its category](https://commons.wikimedia.org/wiki/Category:Hilton_Baku); CC BY-SA 4.0 of 2024-03-13 |

## Scope

1. **Government House first**: a named gap in the fidelity matrix, the whole length of a block, and the thing every seafront photograph of this stretch is of. Its tiers, arches and corner towers, not every ornament.
2. **The Old City's inside**: the Shirvanshahs' palace with its domed tomb and the Juma minaret, so the walls hold more than one tower.
3. **Istiglaliyyat Street**: Ismailiyya, the Palace of Happiness and the Philharmonic's rotunda, the three fronts of the oil-boom city, with Taza Pir's gilt minarets above them.
4. **The boulevard**: the Carpet Museum — a rolled carpet, the easiest building in the game to tell at a glance — the Puppet Theatre, the Four Seasons' dome, and the Hilton's glass cylinder beside Government House.

## Watch out

- An allowance from the `performance-engineer` agent first; the Flame Towers set the pattern and the budget precedent, and `npm run perf:counts` holds the line.
- No height survey exists: each model's heights are storey counts or published figures, `how` says which, and what the photos alone decided says INVENTED, as `flames.ts` does.
- The Carpet Museum's roof is the building: a curved shell, not walls under a roof. Cheap to get wrong; compare against photos from both ends.
- The Shirvanshahs' complex steps down the hill in courtyards; the ground under it comes from rough heights ([FRQ-11](frq-11-hills-from-rough-heights.md)), so check the palace does not float or sink.
- Names in two languages ([FRQ-14](frq-14-names-in-two-languages.md)) apply to these labels too.
- Photographs are looked at, never stored, copied or traced ([ADR 0005](../adr/0005-photographed-materials-and-models.md)); each model cites its photos' dates.

## Done when

- Riding the boulevard from the funicular to 28 May, the player can tell Government House and the Carpet Museum before any label.
- The Shirvanshahs' palace reads as the Old City's centre from the Maiden Tower.
- Each new sight holds in `tests/sights.test.ts` (or Baku's equivalent), in its place, with every invented height marked, and `npm run perf:counts` and `npm run perf:load` stay within the allowance given.

## Built, 2026-12-28

- Ten candidates have a model in `src/render/sights-baku.ts`, each with the dates of its photos over it. `how` is the map's count of storeys for all but the Puppet Theatre, whose height is `unknown`. Towers, domes and minarets above that are judged by eye, and each model says so.
- The Shirvanshahs' palace is six buildings of the map: the palace, the family's tomb, the mosque, the Divankhana, its court, and Bakuvi's tomb. Each stands on its own ground. `tests/sights.test.ts` checks that every part goes into the ground at its foot and shows above the ground uphill.
- Names are the map's own, so `streets.names` finds the second one for six of them. The Four Seasons and the Hilton need none. The Juma Mosque and the Philharmonic have no second name on the map.
- The Juma Mosque, Ismailiyya, the Philharmonic and the Puppet Theatre come and go with their tile. The rest stand from the start.
- Added: 14,966 triangles and 0.9 MB of geometry, of the 15,000 and 1.2 MB allowed; the download before the first pedal is 16.7 MB, 16.6 before. First pedal on a busy Apple M1 Pro, two runs each: 5.05 and 5.06 s, against 5.01 and 4.99 s before. That is 40 to 70 ms more where 25 were allowed, and single runs differ by 100 ms, so the allowance is neither shown kept nor shown broken: measure again on a quiet machine. At the Old City the busier of two views the count can meet draws 456 calls, 447 before.

Left open:

- **The Palace of Happiness.** Its front is a cut corner with three gables, and neither the photos nor the map say for sure which end of the outline that is.
- INVENTED or worked out: the corner the Juma minaret stands on; the porch of Taza Pir on the north, away from Mecca.
- **From the seafront street six low white houses hide the lower half of Government House**, up to 10 m. They are the map's ways 1413599163 to 1413599168, tagged `building=yes` and nothing else, so the pack gives them the usual height of their street. The photo of 2024-03-13 shows the stands of the race there, which are not houses.
