# FRQ-2: More direct routes, and a larger San Francisco

Status: built in [cycle 2, larger map](../cycles/cycle-2-larger-map.md), waiting for the player to ride it. Requirements: ROUTE-2, ROUTE-4, RIDE-1.

| Done when | |
|---|---|
| Direct within 1.1 times the shortest for nine pairs in ten | Met: 1.08, by `tests/direct.test.ts` |
| Every named place reachable from every other, or the game says why not | Met |
| `route-safety-review` has passed "Direct" | Met, at the third try |
| The player has ridden the routes that annoyed them and agrees | **Open** |

The text below is the request as it was written, about the earlier build.

## Request

A richer map of San Francisco, because routes between places are not direct at all.

## Today

The map is 2.6 by 1.8 km. The planner offers "Lower stress", chosen at first, and "Shortest".

Measured on pack `3813cb75085b`: 300 random pairs of the game's 78 named places, at least 500 m apart in a straight line. 259 pairs had a route.

| | Middle pair | Worst tenth, at least |
|---|--:|--:|
| Shortest, against a straight line | 1.33 times | 1.67 times |
| Lower stress, against a straight line | 1.47 times | 1.87 times |
| Lower stress, against the shortest | 1.06 times | 1.28 times |

### Why

**1. The rule against busy streets causes most of the long detours.** `find` in `src/route/router.ts` first works out a sensible lower-stress way. It then swaps it for one with no busy street at all, even if that takes 1.6 times as long plus two minutes. Tried without that swap, on the same pairs:

| | With the rule (today) | Without |
|---|--:|--:|
| Pairs over 1.25 times the shortest | 32 | 11 |
| Worst tenth, against the shortest | 1.28 times | 1.19 times |
| Busy or hard street on the average route | 124 m | 157 m |

So about 33 m more of busy street, on average, removes two thirds of the long detours.

**2. Seven places cause all 41 failed pairs.**

| Place | Why |
|---|---|
| Alamo Square, Buena Vista Park, Corona Heights Park | The game aims for the middle of the park, over 80 m from any street it can ride |
| Two Van Ness stops on Market Street | At the edge of the map: they can be left but not reached |
| Sea + Sky, on South Van Ness Avenue | Can be reached but not left |
| Adah's Stairway Garden | On a path joined to nothing |

**3. The rest is the city.** Blocks, one-way streets and turn bans make even the shortest route a third longer than a straight line. A larger map would not change that, except near its edges.

**Not a cause:** routes are still chosen for an ordinary bike although the default is now electric. Choosing them for the electric bike did not make them more direct (worst tenth 1.32 times the shortest).

## Scope

**Part A, routing (small):**
- Add a third choice, "Direct", between the two: a little busy street is allowed when it saves a real detour. Without the rule above, today's code already gives a first version.
- Decide which choice is picked at first. Say what each costs in distance, time, climb and busy street, as the cards do now.
- Aim for a park's nearest entrance or edge, not its middle.
- When there is no route, say which end is the problem and offer the nearest place that works.

**Part B, a larger area (large):**
- Grow in steps to whole neighbourhoods, such as the rest of the Mission, the Haight and Golden Gate Park, then downtown.
- Load the city in tiles. The built game is 3.8 MB for 4.7 square km. At that rate the 30 MB budget in [the quality PRD](../prd/02-quality.md) would run out near 37 square km, under a third of the city.

## Watch out

- "Lower stress" keeps its meaning. "Direct" is a separate, named choice with its hardest part shown, never a quiet change to the first.
- No route may break a one-way or a turn ban to look shorter, or leave the rideable map. The route tests already guard this; run them on the new choice too.
- The signed Wiggle must still be found turn by turn.
- New kinds of route are saved with a name (`mode` in `src/app/save.ts`): old saves must still open.
- Each step of part B needs its own `fidelity-check` and `perf-check` skill runs.

## Done when

- The first table is a test in `tests/route.test.ts`, with limits agreed before the work starts. Suggestion: "Direct" is within 1.1 times the shortest for nine pairs in ten.
- Every named place can be reached from every other, or the game says why not.
- The `route-safety-review` skill has passed "Direct".
- The player has ridden the routes that annoyed them and agrees they are better.

## Questions for the player

Not answered yet. What was built in the meantime:

- Which trips felt wrong? Two or three starts and ends would become the first test cases. *Random pairs were used instead.*
- Should "Direct" or "Lower stress" be picked at first? *Lower stress, and after that whatever was picked last.*
- Which neighbourhood should be added first? *The rest of the Mission, the Haight, the Sunset and Golden Gate Park. Downtown is next.*
