# Critique, cycle 2, larger map

Build: branch `pick-up-frq2-complete-986fdcce`, seed 1, Apple M1 Pro. The final pack is `5e9c5f5781e1`; the last safety and fidelity rounds saw `552cb7e950cc` at commit `788cc20`. Critics run: cycling safety and fidelity, three rounds each, and one code review. Skipped: playtester and release critic. No human has played it. No critic saw the build after FRQ-3, FRQ-5, FRQ-6 and FRQ-7 were merged in, or looked at the screens.

## Findings

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| Blocker | Panhandle to JFK Promenade: straight over Stanyan; two U-turns by Kezar Drive, and long loops for Lower stress | Safety, rounds 1 and 2 | Fixed at the second try, both ways. Passed in round 3 |
| Blocker | Kezar Drive: a 30 mph road with a path beside it; shown as a calm separated bikeway | Safety, fidelity | Fixed |
| Blocker | Great Highway, Lincoln to Balboa: 35 mph with a buffered lane; shown as 25 mph with none on record | Safety, fidelity | Fixed. Fidelity notes it still shows 30 mph where OpenStreetMap says 35 |
| Blocker | Stops and signals missing, doubled or facing the wrong way: Martin Luther King Jr Drive, Lower Great Highway, Judah, Church at 24th, Potrero at 23rd, Chain of Lakes and others. Some were caused by earlier fixes | Fidelity, rounds 1 and 2 | Fixed. Passed in round 3 |
| Blocker | Conservatory Drive East: no cars; cars both ways | Fidelity | Fixed |
| Blocker | Harrison at Harriet: no stop on Harrison; one shown | Fidelity, round 3 | Fixed, with a test. **Not audited again.** The same change should cover Clarendon at Galewood |
| Major | Direct could use more of the busiest streets than the shortest way does (3 of 250 trips) | Safety | Fixed: capped at the shortest route's amount, with 10 m allowed |
| Major | Potrero Avenue looked calm because its lane count is missing | Safety | Fixed for primary and secondary streets |
| Major | False hills at bridges, up to 34% | Safety | Fixed in the route figures. The ride itself still dips |
| Major | 770 m of dirt path without a word | Safety | Fixed: unpaved paths are warned about |
| Major | Slow Streets not mentioned; street widths over 1 m off in 9 of 10 blocks, then 8 of 10 | Fidelity | Open, known before |
| Major | Memory kept for tiles left behind, 192 MB after six crossings | Code | Fixed; measured again on the final build, nothing kept |
| Major | A start overtaken by a later one took over the ride; a stalled download blocked all others; the warning about it could be hidden; loading time changed the ride | Code | Fixed |
| Major | Opening the densest tiles stalls for 30 to 48 ms; the middle one takes 0.85 ms | Code | Open |
| Minor | Short hard pieces left out of a route's hardest part | Safety | Fixed: pieces from 5 m count |
| Major for Lower stress | Kezar crossing: 30 mph posted next to it, 35 assumed, so Lower stress went round by Page Street | Safety, round 3 | Fixed after the round, with a test |
| Minor | A card could say "no busy streets" beside a hard piece of a few metres | Safety, round 3 | Fixed after the round |
| Minor | Judah near 41st Avenue, and 9th Street: lanes unknown, so they look calmer than the next block | Safety | Open |
| Minor | A click on Fell or Oak starts 280 to 420 m longer than one on the two-way path beside it | Safety | Open |
| Minor | Four transit stops have their door on a very busy street | Safety | Open |
| Minor | Records do not settle: Roosevelt at Levant, Market at 10th, one-ways on Middle Drive West and Chain of Lakes, Guerrero's left bikeway, Kirkham's works | Fidelity | Open |

Fidelity's last random sample was 10 junctions and 10 blocks (seed 7340913). Signs and signals: 1 wrong, 4 not verifiable; the wrong one, Judah at 17th Avenue, is fixed. Bikeways: none wrong, 5 not verifiable. Grade: none wrong, 8 not verifiable, because the elevation service failed. Lanes rest on one source.

## Disagreements

None. The safety critic passed "Direct" while noting, in 500 trips, 2 with 23 m of the busiest streets where the shortest had none as drawn, and 3 over 1.10 times the shortest, the worst 1.11.

## Scores

Not given: the release critic was not run, and the builder should not score the build.

**Decision:** ready for the player to try. Before a release to others: the player rides the trips that annoyed them, the fidelity auditor looks at the final pack, and the safety critic looks at what the new stop and signal rules did to crossings, which it named as not covered.
