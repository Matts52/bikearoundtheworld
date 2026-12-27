# BUG-12: Wide one-way streets are scored as if half as wide

Status: fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md), after the safety expert agreed; the expert has not re-checked the fix. Found 2026-12-27 while reading the stress card during a playtest ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. **Severity: high, and a blocker for release if the safety expert agrees: it is route advice.** Found by a session that is not the safety critic, so the `cycling-safety-expert` agent must rule on it with the `route-safety-review` skill before anyone changes the score. Owner after that: `gameplay-engineer` agent for `src/route`.

## What happens

Oak Street and Fell Street are one-way, three and four lanes wide, with no bike lane for most of their length. The game shows their three-lane parts as:

> **2 Easy**: suits most adults. No bike lane: you share with cars. 3 lanes, 25 mph

and their four-lane parts as "3 Busy". The lower-stress way treats level 2 as fine, so it will route along them.

**Expected:** by the method the game cites, level 4 for both. The game uses Furth's criteria, as the first lines of `src/route/stress.ts` say. For one-way streets [his page](https://peterfurth.sites.northeastern.edu/level-of-traffic-stress/) says the "number of lanes should be doubled, and the street treated as though it has a median", and gives the example that a one-way street with 2 through lanes is as stressful as a two-way street with 4 lanes divided 2 and 2. Table 4 of [the criteria](https://peterfurth.sites.northeastern.edu/files/2014/05/LTS-Tables1.pdf), mixed traffic, up to 25 mph: level 1 or 2 for 2 or 3 lanes, level 3 for 4 or 5, level 4 for 6 or more. Both read 2026-12-27.

## Measured

Commit `de14df6`, pack `sf-wiggle 5cb614006250`, read from the running game. One-way streets that are not one side of a divided street, with two lanes or more and no bike lane of their own:

| Lanes, speed | Length | Shown now | With lanes doubled |
|---|--:|--:|--:|
| 2 lanes, 25 mph | 1.6 km | 2 | 3 |
| 3 lanes, 25 mph | 3.6 km | 2 | 4 |
| 4 lanes, 25 mph | 3.7 km | 3 | 4 |
| 5 lanes, 25 mph | 1.7 km | 3 | 4 |
| 2 or 3 lanes, 30 mph | 0.1 km | 3 | 4 |

**10.6 km of the pack's 497 km of streets would rise**, most of it on Oak (2.5 km), Fell (1.4), 10th (1.1), 9th (1.1), Harrison (0.9), Bryant (0.8), Gough (0.5), 15th (0.5), Mission and Franklin (0.3 each).

What the route finder does with it today, from eight pairs of crossings tried:

| From, to | Way | On such streets |
|---|---|---|
| Fell and Laguna to Fell and Baker | **Lower stress** | 880 m of three-lane Fell, as level 2 |
| Oak and Baker to Oak and Octavia | Direct and shortest | 1,040 m of three-lane Oak, as level 2. Lower stress goes round |
| 10th and Market to 10th and Bryant | All three | 960 m of four-lane 10th, as level 3 |

The other five pairs used none. Pairs that start and end on the street itself are the worst case; they show what the finder allows, not how often.

## Why

`streetStress` in `src/route/stress.ts`, in the part for mixed traffic:

```
const lanes = Math.max(e.whole, 2 * fewest(e))
```

`e.whole` is every lane of the street. For a two-way street that is both directions, as Table 4 means. For a one-way street it is one direction only, and it is not doubled. Divided streets are handled: `src/world/graph.ts` line 87 adds the other side's lanes and marks the street divided.

## Why no check caught it

The safety review of cycle 1 checked the table's cells, and they are right. The rule for one-way streets is in the page's text and not in the table. No test in `src/route` has a one-way street of three lanes.

## Done when

- The safety expert has ruled, with the source quoted, on mixed traffic, and on whether the bike-lane tables need anything. They count "thru lanes per direction", so probably not.
- If agreed: a one-way street that is not half of a divided one counts twice its lanes in the mixed-traffic table. The card says so in words a rider follows, for example "3 lanes, all one way".
- Tests: a 3-lane one-way street at 25 mph is level 4; a 2-lane one is level 3; a 1-lane one is unchanged; a divided street is unchanged.
- **Crossings are not changed.** Crossing a one-way street of three lanes is three lanes to cross.
- Saskatoon is checked as well. It was not counted here.
- The Wiggle's two ways and the suggested rides are compared before and after. `npm run data:build` is not needed: the score is worked out in the game.
- [The fidelity matrix](../prd/fidelity-matrix.md) and the map's legend still tell the truth.

## Watch out

[BUG-7](bug-7-two-way-bikeway-one-direction.md), for Baku, is also about one-way streets in the graph and the score. Fix them with one owner, and run both sets of tests after each.

## Not tested

Whether the lane counts themselves are right on these streets: the `fidelity-auditor` agent's question. Streets with a bus lane, a turn lane in the middle, or a contraflow bike lane. How many of the game's routes between ordinary places change: only eight pairs were tried.
