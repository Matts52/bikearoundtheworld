# FRQ-13: A city that is mostly unknown

Status: **built**, 2026-12-28 ([release record](../cycles/cycle-8-baku-d.md)). Requested 2026-12-27. Raised by the "Watch out" list of [FRQ-10](frq-10-baku.md); the player has not asked for it by itself. Requirements: ROUTE-1 (unknowns are shown), ROUTE-4, LIFE-1. Evidence: [research 7](../research/07-baku-data.md).

## Request

Where most speed limits and most junction rules are unknown, show that plainly, route through it honestly, and let traffic behave by the law.

## In short

- In San Francisco an unknown is an exception with a hollow line. **In Baku it is the usual case:** no limit on 54% of the street length, nothing mapped at 77% of junctions.
- **One assumed number would colour the map.** With the law's 60 km/h, 87% of streets without a bikeway score Hard. With the draft's 50, 35% do (FRQ-10). Neither is a fact about Baku.
- The `cycling-safety-expert` agent rules on this **before** anything is drawn.

## Today

| Where | What it does |
|---|---|
| `streetStress` in `src/route/stress.ts` | Scores an unknown limit with the city's default and marks the level "at least" |
| `speedOf` in `src/world/graph.ts` | Where unknown: the default, or more on a main road |
| The scout map | "Hollow line, or 2+: at least this. Some facts are missing" |
| `evidence`, `crossingStress` | "Not known who must stop: be ready to" |
| `rank` in `src/sim/traffic.ts` | At a junction with no sign, the busier class of street goes first |
| The route summary | Does not count what is unknown along a route |

## Scope

| Part | What it gives | Who |
|---|---|---|
| **A. The ruling** | How an unknown limit is scored and how it looks. Written, with sources, and with what was rejected | `cycling-safety-expert` agent |
| **B. Shown** | The map, the HUD and the route summary. "3.1 of 4.2 km have no known speed limit. At 9 of 14 junctions nobody knows who must stop" | `game-designer` agent, then build |
| **C. Traffic where no sign stands** | Cars follow the law's rule for such a junction, and hesitate as people do. The rider is told the rule | `traffic-engineer` agent, after [CHORE-2](../chores/chore-2-read-the-law.md) |
| **D. The default as a dated setting** | One number, with the law and its date, and a test. So a new law is one change | `geospatial-engineer` agent |

Three ways to score an unknown limit, for part A to judge. None is chosen here:

1. The law's default, marked "at least", as today.
2. No level at all: a look of its own that means "not known".
3. A range from what is known (lanes, class, bikeway): "Easy to Hard".

What the map can add: on residential streets with a limit, 4.5 of 13.2 km are 30 km/h or less. Main roads are 60 wherever mapped.

Part B is an open design question. Use the `creative-design` skill: when most of the map is unknown, what should the rider feel?

## Watch out

- **Unknown must not look calm, and must not look Hard as if that were known.** Both are FRQ-10's words.
- **Routes must not lean either way.** If unknown counts as low, routes seek out unmapped streets. If it counts as high, half the city is avoided and "lower stress" and "direct" may become the same line.
- **No meaning by colour alone.**
- **Who gives way.** The law is not read yet. Do not write a rule into traffic from a travel guide.
- **Roundabouts.** One in the box, Azneft. The rule there is not read either.
- **Never reward dangerous riding.** A rider who slows at an unsigned junction is right. Nothing may nudge them through.

## Done when

- The ruling is written and the `route-safety-review` skill has passed it, with Baku's own list: 15 streets and 5 crossings scored by hand first, unknowns among them.
- Take a speed limit away in a test: the score is never lower than before.
- The route summary counts unknown limits and unknown junctions. FRQ-10 asks for this.
- Lower stress, direct and shortest differ on at least two of three test trips in Baku, or the game says why not.
- At an unsigned junction in a test, traffic neither locks nor collides over a long run. `npm run traffic:report` covers Baku's hard places ([CHORE-5](../chores/chore-5-commands-for-any-city.md)).
- Changing the default from 60 to 50 is one line, and a test shows the map changing with it.

## Questions for the player

- Half the map unknown: would you rather see it scored by the law's 60 with a mark, or left without a level?
- Does a map that is mostly "not known" still make you want to ride it?

## Not checked

- The stress shares come from FRQ-10, on raw map tags. A built pack will differ.
- How many of the 280 unmarked junctions have a sign in real life. Photos will tell for a sample: [CHORE-6](../chores/chore-6-checking-without-official-records.md).
