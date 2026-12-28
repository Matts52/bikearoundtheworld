# Critique, cycle 3, downtown

Builds: first look, commit e94ee3a; second look, commit cab11dd after New York was merged in, packs 59478543dbfe and 654960c3f544. Machine: Apple M1 Pro, shared with other work. Critics: `cycling-safety-expert`, `fidelity-auditor` and `code-reviewer` looked twice. `playtester` played the build of 1a511d6 and an older one by script, `performance-engineer` timed 0a6a5cb, `qa-engineer` tested 1a511d6. No human played.

## Findings

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| Blocker | Wide one-way streets shown as "2 Easy"; the method doubles their lanes ([BUG-12](../bugs/bug-12-one-way-lanes.md)) | safety | Fixed in all three cities, test, checked by the critic. 58 km of 736 score higher in San Francisco, 11 of 283 in New York, 0.5 of 142 in Saskatoon |
| Blocker | Two-way bikeways split over both kerbs, 4.2 km: Folsom, the Embarcadero, Battery, 3rd | fidelity | Fixed, test, checked by the critic |
| Major | New York's low riverside paths counted as sea: riders slowed and told to turn back. Came with the merge | code | Fixed: a city says whether its low ground is the sea. Test over every bikeable place in all three cities |
| Major | A rider who steers hard on the 3rd Street bridge falls into the creek and is stuck | code | Fixed, test, checked by the critic |
| Major | The Ferry Building without its tower, City Hall without its dome | fidelity | Fixed, test, checked by the critic. The Transamerica Pyramid is a pyramid |
| Major | The Westin St. Francis lost its top, 76 m for 120: a rule against cranes also cut towers the map leaves out | fidelity | Fixed: only thin parts are left out, 13 of them. Test |
| Major | The Embarcadero ride does not say that it shares a promenade with people on foot | safety | Fixed in the ride's text, the card, the facts and a note. In play there are still too few walkers |
| Major | The same ride ended on 55 m of level 4 before Jefferson Street | safety | Fixed: it ends at Pier 39, with nothing above level 2. Test |
| Major | Advice for blocks over 10% downhill wrong, without the street's name, and at no cost to the route | safety | Fixed, checked by the critic |
| Major | Market Street: a piece shown as a path; who may still drive there | safety | Fixed. Ride-hail is named only where the map lets it in, test. Streetcars are still not named |
| Major | Parking nobody recorded was scored as none on two closed streets | safety | Fixed: "parking not known", and the score stays higher. Test |
| Major | Southbound Embarcadero shows protection the city does not record; 710 m of bikeway missing | fidelity | Fixed: a painted lane, or "not known" where the city's compass letter is wrong |
| Major | Stop signs lost to street names; Union and Taylor has none | fidelity | Fixed: names, and 138 street ends where only OpenStreetMap has a stop now say "not known", all-way stops included. The release gate called this a blocker. Test |
| Major | Bike paths drawn a second time inside the car lanes, about 600 m: Beale, 3rd, 7th | fidelity | Fixed: one bikeway, on the kerb the map shows; 40 m left where paths meet junctions. The release gate called this a blocker. Test |
| Major | Private cars on Powell | fidelity | Fixed |
| Minor | Salesforce Tower as white stone | code | Fixed: glass where the map says glass |
| Minor | Skyline built in one go, and its shapes changed outside downtown; "Alamo" found car rentals first; parked cars claimed on closed streets | code, safety | Fixed |
| Minor | GPX tracks through the corner that is not on the map; dead ends for cars; Sansome's part-time one-way; 5th Street | code, fidelity | Open: backlog 50 and 52 |
| Minor | No door warning where parking is assumed and not drawn: 496 m in San Francisco, 778 m in New York | safety | Open: backlog 53 |
| Minor | New York's own ride starts on 22 m of Delancey Street; Saskatoon's routes can use a very steep dirt path; streets closed for part of the day are not mentioned | safety | Open: backlog 53 |
| Blocker | Walkers fill the promenade from the ballpark to the bridge: 84 m in 100 s | playtest | Fixed: beside a bike path people keep to its edge and leave a line to ride. The test rider takes 11 minutes with 90 people about. Test |
| Major | "Salesforce Tower" and "Oracle Park" cannot be found by name | playtest | Fixed: named towers of 100 m or more, and stadiums. Test |
| Major | Bare brown ground at the start, at Piers 30-32 and by Pier 39; piers look like offices with shop fronts and hide the bay | playtest | Open: backlog 51 |
| Major | From Twin Peaks the towers float in white haze | playtest | Open: backlog 51 |
| Major | A ride to the Ferry Building from Powell and Market sets off the wrong way, then turns round behind two buses | playtest | Open: backlog 53 |
| Major | The map opens on Duboce Park, and nothing on it says that downtown is there | playtest | Open: backlog 54 |
| Major | A rider can pedal up 35 of 41 freeway ramps from end to end | qa | Fixed: stopped near the foot, with the reason. Test over San Francisco's ramps of 40 m or more; the gate tried New York's |
| Major | "City Hall" cannot be found, and "Ferry Building" finds two tram stops first | qa | Fixed. Test. Sutro Tower is not in the downloaded data: backlog 54 |
| Major | The Embarcadero ride passes Pier 39, crosses the road and ends in a car lane facing back | playtest | Fixed: it ends on the promenade at Pier 39, all at level 1. Test |
| Minor | The survey gives the Aronson Building 132 m for 55 on the map, probably from the tower next door; people on foot still walk inside about 1.5 km of bike path; one 63 m piece of Market still lets cars in | qa | Open: backlog 50 and 51 |
| Minor | Flat-like windows on the Ferry Building and City Hall; distance counts while pressed against the water; no warning before Chestnut's 20%; "ballpark" finds nothing; two yellow lines on the bikeway | playtest | Open: backlog 51 and 54 |
| Minor | "Turn left on Howard Street" on a ride that stays on the shore; signs of traffic behind on a path; a kink in the route at Ferry Plaza | playtest | Open: backlog 54 |

Seen by the builder and open: the transit terminal covers half of Natoma Street; people walk in the road by Pier 39; tunnel mouths are ramps (backlog 51).

## Disagreements

- The stress of wide one-way streets. The design critique found it, the safety expert confirmed it against the source, and the builder changed the score for every city.
- The crane rule. The builder's reading of the survey cut real towers; the auditor's published heights settled it.

## Error rate

| | Wrong | Not verified | Right | Of |
|---|--:|--:|--:|--:|
| First look, random places | 1 | 3 | 24 | 28 |
| First look, hard places | 11 | | | 21 |
| Second look, new random places | 0 | 2 | 8 | 10 |
| Second look, the same hard places | 3 | 2 | 16 | 21 |

Compared with the city's records and OpenStreetMap, not with photos or a visit.

## Scores

Given by `release-critic` on 252cf4f, before the two blockers below were worked on.

| Criterion | 0-5 | Evidence |
|---|--:|---|
| Ride | 0 | Not tested: no human has played |
| Truth | 2 | 3 of 21 hard places wrong, 2 not verified |
| Route honesty | 3 | None of 1,698 routes left the map; "Turn left on Howard Street" on a ride along the shore |
| Street life | 2 | No private cars on the closed part of Market; people stand in the road on Crestline Drive |
| Comfort and clarity | 3 | The freeway message is clear; on a narrow phone the credits cover part of the speed card |
| Performance and reliability | 2 | Within the budget for the whole game, over the cycle's own allowance on old scenes; 30 minutes of memory not tested |
| Engineering | 3 | Tests pass; some proved less than the documents said, now reworded |

**The gate's decision:** another short cycle, for two blockers: stop signs only the map has shown as certainly none, and bike paths drawn inside car lanes. Both were then fixed. `fidelity-auditor` checked twice more: the first fix had put 71 m of Polk and 8th Street's bikeway on the wrong side and missed all-way stops, and this cycle had pushed New York's car lanes over the bike paths on Delancey Street and Flushing Avenue. It confirmed San Francisco as fixed, with no blocker left among its findings. New York's fix came after its last look and is checked by a test and by measurement only. Sansome's one-way that ends at 20:00 stays open in backlog 50: the game shows it as one-way all day.

Three changes that would raise the score most: fix those two; have the player ride the Embarcadero and Market for ten minutes; win back the frame time (backlog 55) and test 30 minutes of memory downtown.
