# Critique, cycle 2: Saskatoon

Build: branch for FRQ-1, Saskatoon pack `760b8e6f53fc`. Places and the new menus were joined in afterwards, giving pack `fc0b7e3f6c71`: a comparison shows only its list of places differs, so the numbers below still hold. **No independent critic ran.** The builder did the fidelity check and the code tests alone, so every result here is weaker than cycle 1's. Skipped: the safety, playtest, code and QA critics and the release gate. No human has played it.

## Fidelity check, Saskatoon

Sample drawn before looking, seed 20261226: 10 junctions and 10 blocks at random, plus 3 hard junctions and 4 bridge roadways. Evidence: records not used in the pack (the city's sign points, signals, lane counts and cycling guide; the 2019 ground survey; signs and heights on OpenStreetMap). **No photos were looked at**, so nothing below has the two kinds of evidence the skill asks for in its "exact" rows, and "agrees" means with one other record. Some of those records come from the same city.

| Check | Sample: agrees, wrong, unverified | Whole area against the other record |
|---|---|---|
| Signal, sign or nothing | 3, 2, 8 of 13 | Signals: 66 of 67. Yield signs: 137 of the pack's 141 have a sign point; of the city's 192 points, 43 have no yield in the pack, 19 of them at signals, probably turn lanes. Stop signs: only 26 could be checked; 20 agree, 6 did not and now show as unknown |
| Directions | 14, 0, 0 of 14 | 1,071 of 1,085 blocks; most of the other 14 are streets the city draws as one line |
| Number of lanes | 14, 0, 0 of 14 | 77 of 1,071 differ, **7%** |
| Grade within 1 point | 13, 0, 1 of 14 | |
| Speed limit | 14, 0, 0 of 14: the city's record against itself, so no evidence | 44 of 576 differ from the map, **8%** |
| Bikeway on the street | not in the sample | Painted lanes and bike streets are there. 64 blocks of signed on-road routes in the city's guide are not on the map. 14th Street is a bike street on the map and has painted lanes in the guide |
| Building height within 2 m | not sampled apart | 32 of 51 mapped heights: **37% outside**, median 0.3 m low |
| Kerb width, parking, trees | unverified | |

The two wrong in the sample: Elliott at Munroe, where the city has more yield signs than we show, and Spadina north of 25th, where a yield sign and a flashing crossing are missing.

## Findings

| Severity | Finding: place, expected, shown | Outcome |
|---|---|---|
| Blocker | On a bridge the rider dropped to the river on the first step | Fixed, test |
| Blocker | 19th Street climbed 6 m over the Idylwyld freeway; it goes under | Fixed in the pipeline, test |
| Blocker | Six stop signs on the map that the city record denies were shown as "no sign", such as Spadina at 22nd | Fixed: not known who must stop |
| Major | 12 towers of 40 to 90 m stood one storey high | Fixed with the 2019 survey, test. Nutrien Tower is still one storey: backlog |
| Major | Bike streets (14th, 23rd West, Munroe) shown as having no bikeway | Fixed |
| Major | "No bike lane" said where the map is only silent | Now "No bike lane on the map" |
| Major | Crossings with a button signal said "with no signal" | Fixed: told, and that the game does not run it |
| Major | Passing beside the low end of a bridge lifted the rider onto it | Fixed: 0.4 m is the most a wheel climbs |
| Major | After places were joined in: River Landing, Friendship Park and a toilet under a bridge were "reached" from its deck | Fixed in the pipeline, test |
| Major | 19th at Avenue B: a signal in one city record, stop signs in the one we use | Open: backlog |
| Major | Rough dirt trails score "calm" | Open: backlog |
| Minor | Steps of about 1 m where a path runs under a bridge end, 2 places | Open |
| Minor | The scripted rider brushes parked cars or walls for up to 9 s on a few rides | Open |

## Scores

Not given: the builder does not score their own work.

**Decision:** another cycle. Before anyone relies on Saskatoon, independent critics, dated photos of its stop signs, and ten minutes with someone who knows the streets.
