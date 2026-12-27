# Critique, cycle 3, downtown

**Unfinished.** Build judged: commit e94ee3a, pack `sf-wiggle dc61d5049a22`, Apple M1 Pro. Critics that reported: `cycling-safety-expert`, `fidelity-auditor`, `code-reviewer`. The `playtester` was stopped before its report; its pictures are in `artifacts/playtest`. Not run yet: `qa-engineer`, `performance-engineer`, `release-critic`. No human played. The critics have not re-checked any fix.

## Findings

| Severity | Finding | Found by | Outcome |
|---|---|---|---|
| Blocker | Wide one-way streets shown as "Easy" ([BUG-12](../bugs/bug-12-one-way-lanes.md)); the safety expert agrees with it | safety | Fixed, with a test. 59 km of San Francisco's 736 km of streets and 0.8 km in Saskatoon score higher |
| Blocker | Two-way bikeways split over both kerbs, 4.2 km: Folsom, the Embarcadero, Battery, 3rd | fidelity | Fixed, with a test |
| Major | A rider on the 3rd Street bridge falls into the creek and is stuck | code | Fixed, with a test |
| Major | Ferry Building without its tower, City Hall without its dome | fidelity | Fixed, with a test. The Transamerica Pyramid is now a pyramid |
| Major | The Embarcadero ride does not say that it shares a promenade with people on foot | safety | Fixed in the ride's text, the card, the facts and a note |
| Major | Descent advice wrong for blocks over 15%, names no street, and costs nothing in routing | safety | Fixed |
| Major | Market: a piece shown as a path; who may still drive there incomplete and wrongly sourced | safety | Fixed. Streetcars are still not named in the reason |
| Major | Southbound Embarcadero shows protection the city does not record; 710 m of bikeway missing | fidelity | Records joined again: now a painted lane, or "not known" where the city's compass letter is wrong |
| Major | Stop signs lost to street names; Union and Taylor has none | fidelity | Names fixed, and "not known" near lost records. Signs only OpenStreetMap has are still missing |
| Major | Bike paths drawn a second time beside the same street's bikeway, about 650 m: Beale, 3rd, 7th | fidelity | Open |
| Major | Private cars on Powell | fidelity | Fixed |
| Minor | Skyline built in one go; its shapes change outside downtown | code | Fixed |
| Minor | "Alamo" found car rentals first; parked cars claimed on closed streets | code, safety | Fixed |
| Minor | GPX tracks through the corner that is not on the map; three dead ends for cars; Sansome's part-time one-way; three blocks of 5th; few people on the promenade | code, fidelity, safety | Open |

Seen by the builder, open: the transit terminal covers half of Natoma Street; people walk in the road by the path near Pier 39; tunnel mouths are ramps.

## Error rate

1 wrong, 3 unverified and 24 right of 28 random places; 11 wrong of 21 hard places. Before the fixes.
