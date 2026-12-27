# Critique, cycle 3: New York

Build: commit `5e1c33c`, New York pack `cb0c76b9db33`. Three critics who had not built it, working apart: fidelity, cycling safety, code. **Skipped:** playtest, quality engineer and the release gate, so nothing here says whether it is fun. All three looked a second time, at commit `7b5ebca`; what they found then is in the table.

## Findings

| Severity | Finding: place, expected, shown | Outcome |
|---|---|---|
| Blocker | Rivington Street through the park: bikes run west only; a calm route went east | Fixed: `oneway:bicycle` is read. Test |
| Blocker | Delancey Street: two-way bikeway missing westbound, riders put on a level 4 roadway | Fixed: the path stays where its street goes one way. The trip is 407 m, all on it. Test |
| Blocker | A nameless link at Centre Street, and 28 streets: "No bike lane" where nobody had looked it up | Fixed: "not known". Test |
| Blocker | Kent, Chrystie, Clinton and others, 7 km: both directions are on one kerb; shown split over two | Fixed. The first repair put 139 m of Chrystie Street on the wrong kerb, which all three critics found, and drew East 20th Street's bikeway twice. Both fixed. Test |
| Blocker | 1st Avenue and others (the critic first said 7.7 km, then found its script had misread the map; 2.4 km in the pack now): the side of the bikeway was not on the map and drawn as fact; it jumped sides | Fixed: the side comes from the nearest piece of the street that has one, and the game says it is assumed. Test |
| Blocker | Flushing Avenue: the eastbound lane denied | Fixed: the city's second column is read. Test |
| Major | All three bridges: riders steering into a railing fell into the river, 209 of 2,172 tries | Fixed for these: 0. It happened in Saskatoon too, 11 of 86 on one path. Of 12,024 harder tries over every deck, 19 still fell, 14 of them off ends that now have a railing. Backlog 46. Test |
| Major | Broadway climbs onto the elevated railway, 51% on a route | Fixed: under 10%. The first repair left 14%, and a bump on Borinquen Place. Test |
| Major | East Houston at the FDR, over 50% | Fixed. The critic took the high part for the error; the survey shows the dip was, cut down to the highway under the street. Test |
| Major | Lafayette, 4th Avenue, Avenue B: the map lets bikes go against the cars and shows a lane; the city lists none that way | Said, not solved: the route tells you no lane is on record. Backlog 47 |
| Major | 21 stop signs lost: at lights, or where only two streets meet | Backlog 47 |
| Major | Impossible grades in the survey itself: Columbia Heights 21%, York Street 19% | Backlog 46 |
| Minor | 65 stop signs could be for either of two streets | Fixed: both are unknown now |
| Minor | "No sign or light" credited to the city alone | Fixed |
| Minor | The FDR's side roads show 40 mph, the map 25 | Backlog 47; it errs to the harder side |
| Minor | Curbside lanes warn of car doors; paths beside sidewalks do not mention people walking; closures by hour | Backlog 47 |

## Fidelity check

Seed 20261227, 12 junctions and 12 blocks, listed before looking. Evidence: OpenStreetMap against the city's records.

| Property | Wrong of checked | Unverified |
|---|---|---|
| Bikeway kind and side | **3 of 10**, all fixed since | 2 |
| Speed limit | 0 of 9; 29 of 1,974 differ over the area | 3 |
| Who stops | 0 of 2; of 441 signs on the map 275 agree, 31 do not | 10 |
| Car directions, lanes, grade, building height | none could be checked | all |

A fresh sample after the fixes, seed 8128: 1 of 17 blocks disagrees (East Houston by 40.7196,-73.9780: shared by the city, a lane on the map), 3 unverified. Over the area five pieces, 164 m, still have a strip on a kerb where the map has none: two on Jay Street, one each on Montgomery, Spruce and Chrystie. **Verdict of the fidelity critic: cleared.** The safety and code critics did not look a third time; the fault that blocked both is the one cleared here.

**No recent photo of any street was found**, so this is two records compared, not a look at the city.
