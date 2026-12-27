# Ruling: FRQ-13 part A (lane 0f)

> By the `cycling-safety-expert` agent, 2026-12-27, for [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) and [cycle 5](../cycles/cycle-5-baku-a.md). Where an amendment and an earlier rule differ, the amendment holds. One wording was changed since: [the design](baku-unknown-and-estimated.md), "Settled by the main session". The scripts and hand scores behind it were throwaway work and are not in the repository.

**A range, not a level.** Its ends come from the city's mapped limits; the law's default can only raise the top. For cities where `facts.speeds.kind` is `map`; the other two keep today's rule.

## Evidence

A rough pack from the raw tags, flat ground, FRQ-10's box: 65.0 km of streets, 55% without a limit. Share of length:

| Option | Calm | Easy | Busy | Hard | Open |
|---|--:|--:|--:|--:|--:|
| 1. Law, 60 | 5% | 9% | 11% | 75% |
| 1. Draft, 50 | 5% | 10% | 44% | 41% |
| 2. No level | 5% | 8% | 6% | 30% | 52% |
| **3. Range** | 5% | 8% | 10% | 41% | **37%** |

Nearly all of the 37% is Easy to Hard.

- 1 rejected: one assumption moves a third of the map. [Furth](https://peterfurth.sites.northeastern.edu/level-of-traffic-stress/) says a limit that does not match real speeds is "not appropriate to use".
- 2 rejected: it hides what is known. Bülbül's lane is Busy at any limit here: three car lanes.
- **Lean test**: 80 trips, limits hidden on half the streets that have one, three draws. Metres ridden there, hidden against shown (1.00 = no lean): scored low 1.19, at 60 0.89, **class average 0.97** (0.94 to 1.02). Direct mode: 1.01.
- **Hand scores, written first**: 17 streets, 5 crossings. Streets match, but only after I set the "tenth" below: Niyazi came out too low. One crossing is a blocker (rule 5).

## Build this

**1. Range.** For each class, links included, from the pack's mapped limits by length:
- *low*: the slowest limit that, with slower ones, covers a tenth of the length (my choice).
- *high*: the larger of the law's default and the highest mapped limit.
- Under 500 m mapped: both are the default.

Score the street at both. `level` = high end, new `low` = low end. Now: residential 30 to 60, tertiary 20 to 60, secondary 50 to 60, trunk and primary 60. Make the table once, at load.

**2. Never lower.** With the table fixed, taking away each of 489 known limits (street and direction) lowered no score, at a default of 60 or 50. Today's code fails 8 at 50. So 60 to 50 moves only classes with no 60 mapped: living streets change from "Easy to Hard" to "Easy to Busy". Test the one-line change there.

**3. Words.**
- Ends differ: "Not known: Easy to Hard. No speed limit on the map. Easy at 30 km/h, Hard at 60."
- Ends equal: "Hard+. No limit on the map; Hard at every usual limit here."
- An open range has its own look, unlike any level's, and not by colour alone.

**4. Router.** A street without a limit costs the length-weighted average of `CALM` over its class's mapped limits, scored with its own lanes and bikeway. No 0.08 extra. Now: residential 3.54, main roads about 5. The "no busy street" pass uses `level`: an open street never counts as Easy.

**5. Crossings.** Use the high end. **Blocker:** `crossingStress` takes uncounted Neftçilər (trunk, 60) for 2 lanes and says 2; by hand 3 to 4. Use the highest lane count on the next pieces of the same street, else `fewest` plus bus lanes.

**6. Unknown junctions.** Never "no sign". Add 2 s, like a yield sign (opinion, not tested). Say: "Nobody knows who must stop here. Slow down, look both ways, be ready to stop."

**7. Route summary**, always:
- "1.6 of 3.6 km have no known speed limit. At 14 of 22 junctions nobody knows who must stop." (28 May to the Old City)
- Open metres on their own line, never inside Easy or Hard.
- "Hardest known part: ...", then "0.9 km could be Hard".
- The map date, and when two modes give one line.

**8. Traffic, until the law is read.** `rank` sends the busier class first. Riders on an avenue learn that side streets wait: **a dangerous habit**. Where `unsure`, all arms rank equal: cars slow until they can stop, the first to arrive goes, and a rider in the junction or there first is waited for. Never tell riders they have priority or penalise stopping.

**9. Estimated hills** may shape time and climb. The steep surcharge uses grade minus its band; no known grade, no surcharge. Warn of a descent at grade plus band: "may be steep".

**10. Bus lanes** count as car lanes, never as a bikeway. `rideSide` puts the rider between buses and cars: never teach that. Say "Not known whether bikes may use the bus lane".

**11. Shoulder**: mixed traffic.

**12. Two-way tracks**: Calm in both directions (Table 1), a two-way lane by Table 2. Against the cars, warn at junctions: "Drivers turning here may not look your way". [IIHS](https://www.iihs.org/news/detail/some-protected-bike-lanes-leave-cyclists-vulnerable-to-injury) found much higher risk on two-way street-level tracks than on major roads.

**13. Lane on the left**: same table, parking read on the left. Warn of left-turning cars and doors on that side (opinion).

**14. Stone** (sett, cobbles; not paving stones): beside the score, 0.3 extra like loose ground (opinion). "Stone paving: rough, slippery when wet. Brake before it, not on it."

**15. Walking streets and seafront.**
- Silent: "The map does not say whether bikes may ride here. Routes go round it."
- Forbidden: "No bikes, says the map."
- Seafront cycleway: "Bike path, shared with people on foot. Give them room."

## Not checked

The law, photos, real hills, Furth's version 2, NACTO's guide (download refused). Rerun hand scores, shares and the lean test on the built pack.

# Amendment 1: the law

Baku only. Source: Law 517-IQ, joined up to 26 October 2026 (research 7); I checked Articles 1(36), 46, 48 and 77 in the Azerbaijani text. A new law may start on 1 July 2027: keep each rule a dated city setting.

**1. Left turns and U-turns (46, II, 4).** Push across; do not forbid the turn. No trams are mapped.
- *When:* two or more lanes your way, bus lanes counted. Not counted: assume two on main roads and one-way streets (80% of counted small one-way length has two), one each way on small two-way streets.
- *Router:* add 25 s (opinion), all modes. Of 82 test trips, forbidding such turns left up to 11 with no way, against 1 today; pushing lost none.
- *Turn card:* "Get off and push across, then left on X." *Note:* "The law bans this left turn from the saddle." Uncounted: "This street may have two lanes your way: get off and push."
- **Dangerous advice, remove in Baku:** "Move over early when it is clear, or go straight over and turn from the far side" (`router.ts`). The law describes no two-stage turn from the saddle.
- Under 6 km/h on the crossing counts as pushing (opinion).

**2. Compulsory bikeway (46, II, 3).** All three modes change.
- A bikeway on either side of the street is the rider's if it runs their way. Far side: "The bikeway is on the left. Cross at the crossing to join it." One that runs only the other way binds nobody (our reading).
- A cycleway drawn apart, parallel within 20 m for four fifths of a street piece (3.5 km): routes leave that street alone, except on the first and last piece or where there is no other way. Then: "A bikeway runs beside this street. The law says to use it."

**3. Against one-way.** Only where the map shows a bikeway running that way. Never on `oneway:bicycle=no` alone (1.4 km): `bikeBack` needs `bikeB`.

**4. Unsigned junctions (77, III).** "The map does not say who must stop here. If there is no sign, traffic from the right goes first. Slow down, look both ways, be ready to stop." Rule 8 stands, with one change: of cars that arrive together, the one from the right goes. A car never uses its right against a rider in the junction. Never tell riders that cars from the left will wait.

**5. Bus lanes (48, IV).** "Bus lane: closed to bikes by law." Where it is the right-hand lane with no bikeway (up to 7.1 km): "The law does not say where to ride instead. Get off and push, or go another way." Draw the rider in the nearest open lane, and never call that the right place. Drop "taxis may use some": I found nothing in the law for it.

**6. Words.**
- `sidewalk`: "In Baku the law gives no permission to ride on the sidewalk. Pushing the bike, you count as a person on foot."
- `doors`: "about a metre and a half", marked assumed.
- Walking streets: rule 15, plus "You may push your bike here."
- Shoulder: still mixed traffic. "The law lets bikes use the shoulder if they do not hinder people on foot."

**7. The design's two changes:** both accepted. "The map does not say" is truer than my words.

**First ride: rejected as drawn.** On the raw map:
- **Azadlıq, 181 to 390 m:** 106 m with no lane, then 103 m whose left lane has no stated direction; an earlier piece marks its left lane *against* the cars. Possibly 209 m of Hard, over the design's 110 m limit, and three lanes to cross.
- **28 May Street, 884 m:** a left off four lanes, banned from the saddle.
- **Bülbül:** the path lies 8 to 10 m from a street that also has a two-way painted lane on that side. Probably one bikeway mapped twice. Score it Busy, not Calm, until a photo settles it.

**Instead:** start at 28 May Street and Bülbül Avenue, `[49.84337, 40.37502]`, and keep the rest: 1.8 km, all on mapped cycleways. The signals at Neftçilər still need confirming.

**Not checked:** photos, fines, park rules. Rerun these tests on the built pack.

# Amendment 2: detours, and lanes with no stated direction

Tested on a rough pack with flat ground: the same 82 trips, all law rules on. Scripts and outputs: `artifacts/ruling/a2`.

## A. The compulsory bikeway: join, push, and a cap

**What went wrong.** All ten lower-stress detours over 300 m avoid three streets, mostly Neftçilər. Its cycleway lies 11 to 20 m away, but the map joins the two at few places. In five trips the whole reason is 58 m and 68 m of street.

**Drop the factor of 20.** Instead, wherever `useBikeway` holds:

1. **Join.** Link a street node to the nearest cycleway node within 25 m, for riders going either way between them, if
   - a mapped crossing lies within 20 m of the street node and 25 m of the cycleway node, or
   - the cycleway is on the rider's right, so no lane is crossed.

   Cost: 25 s, plus the distance at 1.4 m/s. Shortest: 125 m plus the distance. Words: "Get off and push across to the bikeway", or "... to the street".
2. **Push.** A piece beside a bikeway costs its length at 1.4 m/s (walking, assumed), with no stress factor. Shortest: 3.6 times its length. First and last piece stay free. Its metres keep the street's level in the summary.
3. **Cap.** Search again with the joins but without the price in 2. If the first way is over 1.25 times as long as today's route without `useBikeway`, take the second. If that is over too, take the route without the rule. The words below still apply to it.

Why 1.25: in [Metro Vancouver](https://doi.org/10.3141/2190-01) at least 90% of trips were within 25% of the shortest distance. Bike trips were 360 m longer on average. That study had 50 bike trips and measured against the shortest way; using it here is my step.

| Mode | Without the rule | As built: total, longest | Ruled: total, longest | Capped |
|---|--:|--:|--:|--:|
| Lower stress | 205.6 km | 215.0 km, x2.08 | 204.8 km, x1.17 | 1 trip |
| Direct | 194.4 km | 204.8 km, x2.08 | 195.6 km, x1.22 | 2 |
| Shortest | 191.9 km | 203.7 km, x2.06 | 193.0 km, x1.22 | 2 |

All three modes do the same. Direct keeps its own limit of 1.1 times the shortest way, both measured after this rule.

**Words**, for each stretch left beside a bikeway. Pieces under 50 m apart count as one stretch (untested).
- Up to 150 m (my choice): "A bikeway runs beside this street. The law says to use it. Get off and push 126 m." Riding time uses walking speed.
- Longer, bikeway on the right: "The bikeway is on your right, about 16 m away. The map shows no way onto it here. Push across where you can, and ride it for 470 m."
- Longer, on the left: "The bikeway is on your left. Cross to it on foot at the next crossing. The map shows no way onto it here."

Three or fewer such longer stretches are left in each mode. Never say "ride on along the street".

## B. A bikeway whose direction the map does not state

Only the panel is not enough, but a mark on all 200 would hide the network. The [map's own guide](https://wiki.openstreetmap.org/wiki/Bicycle) reads a lane on the left of a one-way street, with nothing more said, as running with the cars. So the score follows that reading, and three cases show more:

| Case | Ways in the download | Do |
|---|--:|---|
| On the right, or on a two-way street | about 140 | Score as now. Panel only |
| On the left of a one-way street | 44, 5.1 km | `atLeast`, "which way the bikeway runs" in `unknown`, and a route note: "The map does not say which way the bikeway on X runs. If its arrows point at you, do not ride it: get off and push." |
| Used against the cars, by `oneway:bicycle=no` and a track | 16, 1.9 km | The same, and the note comes before the rider turns in: "Look for arrows before you ride against the cars." |
| A touching piece of the same street marks that side as running the other way | Azadlıq | A range, as in rule 1: `low` with the lane, `level` without it. Dots on the map |

**Correction to Amendment 1.** By that guide, the 103 m on Azadlıq more likely has a lane going with the cars. The first ride stays rejected: the lane changes from the right side to the left across three lanes, and the left off 28 May Street is banned from the saddle.

**Not checked:** photos, kerbs and fences between street and bikeway, the built pack.
