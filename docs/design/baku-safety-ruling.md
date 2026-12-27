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

# Amendment 3: bikeways of unknown kind, the suggested ride, joins

2026-12-27, by the `cycling-safety-expert` agent. Checked on the built pack of that day. **Corrected the same day:** the parts marked "corrected" below, and section E, which holds where they differ. The scripts are throwaway work and are not in the repository.

## A. Bikeways whose kind is contradictory or unexplained (6.0 km)

**Busy is right as the hard end for 5.5 km, and wrong for 0.5 km** (corrected: Calm for 292 m of that, Easy+ for 173 m). Beside all of the 5.5 km but 17 m runs a street that carries cars and has a limit of 60 km/h, or none on the map and 60 as the high end of its range. A painted lane there is Busy by the 35 mph row of the [LTS tables](https://peterfurth.sites.northeastern.edu/level-of-traffic-stress/). None reaches Hard.

**1. Əziz Əliyev Street, the lower 292 m (way 1447551308 in the pack): Calm.** (Corrected: I wrote 475 m. The upper 173 m, way 1447551306, runs beside service ways open to cars; see E.) For the lower part the map says `highway=pedestrian` and `motor_vehicle=no` for the street beside it. The bikeway is paint, but there are no cars to part it from. Two photos of 2025-03-14 ([lower end](https://commons.wikimedia.org/wiki/File:%C6%8Fziz_%C6%8Fliyev_k%C3%BC%C3%A7%C9%99si.jpg), [by the wall](https://commons.wikimedia.org/wiki/File:%C6%8Fziz_%C6%8Fliyev_k%C3%BC%C3%A7%C9%99sinin_%C4%B0%C3%A7%C9%99ri%C5%9F%C9%99h%C9%99r_qala_divarlar%C4%B1na_d%C3%B6nd%C3%BCy%C3%BC_hiss%C9%99.jpg)) show a two-way painted bikeway and no moving cars that I can see; in the second, people walk in it. Two moments, not a count.
- **Change `pipeline/baku.ts`:** a street closed to cars (`highway=pedestrian`, or `motor_vehicle=no`) never goes into `painted`. Test: the lower part scores 1 (corrected).

**2. "At least Busy" is the wrong way round.** On these cycleways Busy is the most it can be: a kerb or posts would make it Calm.
- **Change `src/route/stress.ts`,** for a `path` with `disputed`: `atLeast: false`, in both cases.
- *The map contradicts itself* (Bülbül): stays Busy. One record says paint, and the worst governs. Reason: "The map calls this both a painted lane and a cycleway of its own. Scored as paint, the harder of the two."
- *Nothing is said* (2.8 km): rule 1 applies, a range. `level: 3, low: 1`: "Not known: Calm to Busy". Dots on the map, and its metres on the open line of the summary. `chances` must give it Busy alone, so that a route never seeks it on a guess (opinion).

## B. The suggested ride

**Replace it.** 566 m of its 1,805 m, all at the start, are Bülbül: Busy, on the left of three lanes of cars, kind unknown. That is a poor first promise of "lower stress". Severity: misleading.

New stops (end corrected, see E): `[49.85062, 40.37161]`, `[49.84331, 40.36931]`, `[49.83636, 40.36883]`. The seafront from near Azadlıq Avenue to the Old City, 1,506 m, about 15 m of climb. All three modes give the same way.

Corrected, on the pack rebuilt after change A1:

| | Calm | Other |
|---|--:|--:|
| Ending at the top, `[49.83491, 40.36915]` | 1,507 m | 169 m (Busy in that pack, Easy+ by E) |
| **Ending at the lower end** | **1,506 m** | **0 m** |

Station to the Old City still plans (2.7 km, 1.2 km of it Busy after change A1). Do not suggest it.

**Words**
- Start: "Bike path along the sea. People may be walking on it: give them room."
- Before Neftçilər: "Cross Neftçilər Avenue at the lights. Six lanes, one for buses. Wait for green, and watch for turning cars." Today the route says only "Right to stay on the path". Signals are mapped 17 and 19 m from the crossing; that they show bikes a light of their own is not known.
- Əziz Əliyev: "A painted bikeway on a street closed to cars, says the map. People walk in it. It climbs, about 7% at the steepest." (Corrected: the 8% is on the upper part.)
- Bülbül, when a player plans it: "Bikeway on the left of three lanes of cars. The map does not settle whether paint or more parts you from them. Bikes come both ways: drivers turning may not look your way."

## C. Azadlıq: the doubt covers the whole lane

Amendment 2 said "a touching piece". That was wrong for Azadlıq, the case it named: 106 m lie between. Looking up to 150 m along the same street is accepted (my choice too, not measured).

But the lane goes on past the 104 m piece for 145 m and 87 m with the same tag, and the code scores those two Busy+. One lane does not turn round in mid-block.
- **Change `turned` in `src/route/stress.ts`:** first gather the touching pieces of the same street with the same unstated left lane, then look 150 m from the ends of that run. If one piece is in doubt, all are. In today's pack this changes only these two pieces: 336 m become a range instead of 104 m.

## D. Joins at a cycleway point on a side street

**Keep the code. The text of Amendment 2 holds; my trial was too narrow.** The rider pushes a few metres, and people on foot may go against a one-way street. Of 58 joins in the pack, 39 are at such points; 36 of those have a mapped crossing, and at the other three the bikeway is on the rider's right. No join crosses another street on the way.

82 trips on the built pack, of which 7 have no way with or without the rule:

| Lower stress | Longest detour | Short pushes | Long stretches beside a bikeway |
|---|--:|--:|--:|
| Without these joins | x1.08 | 35 | 18 |
| **As built** | x1.08 | 20 | 8 |

Direct and shortest: x1.20 at most as built. "Three or fewer" long stretches in Amendment 2 came from the rough pack and no longer holds.

**Not checked:** signs or rules for bikes on the seafront, the crossing of Neftçilər by photo, whether Əziz Əliyev is open to deliveries, any bikeway of the other 5.5 km by photo.

## E. Correction, 2026-12-27: the upper part of Əziz Əliyev, and streets with a low limit

**What was wrong.** I took the whole 475 m for closed to cars, and checked only streets that are in the pack. Service ways are not in it. The upper 173 m run beside two of them, 1502989773 (40 km/h) and 639403533 (20 km/h): one-way downhill, open to cars, tagged `cycleway:right=lane`, lanes and parking not mapped. A [photo of 2019-04-15](https://commons.wikimedia.org/wiki/File:BakuFortress_ShamakhyGate_004_1121.jpg), taken 11 m from the bikeway's line and older than it, shows cars and taxis standing there and a 20 km/h sign.

**1. The score by the [tables](https://transweb.sjsu.edu/sites/default/files/1005-low-stress-bicycling-network-connectivity.pdf).** One lane is assumed, as the game does for small one-way streets.

| If it is | Table | Level |
|---|---|---|
| Paint, parking not known | 2: one lane, under 25 mph (40 km/h is 24.9), any width | **Easy** |
| Paint, no parking, 6 ft or wider | 3 | Calm |
| Paint, cars often stopped in it | 2 and 3, blockage | Busy |
| A path of its own | 1 | Calm |

The map contradicts itself, so paint governs: **Easy, "at least"**. The plus stays because nobody has recorded blockage or width, and the 2019 photo makes blockage plausible. It is not enough for Busy: it is older than the bikeway.

**2. The rule for all disputed cycleways: score them as a painted lane on the street beside them.** Busy for all was a result of 60 km/h or of two or more lanes, not a rule.
- Limit: the street's own. None on the map: both ends of rule 1's range for its class.
- Lanes: those counted; else 2 on main roads, 1 on others. Parking not mapped: as if there.
- Table 2 then gives: two or more lanes, Busy; else up to 34 mph Easy, 35 to 39 Busy; 40 or more, Hard.
- Several streets beside it: the hardest governs.
- `level` is the high end. `low` is the low end where the map contradicts itself, and 1 where nothing is said; left out where it equals `level`.
- `atLeast: level < 3`. This replaces "false in both cases" in A2.

| Disputed cycleways | Metres | Score |
|---|--:|---|
| Contradicts itself, by streets at 60 or with more lanes (Bülbül among them) | 2,151 | Busy, as before |
| Contradicts itself, by small streets without a limit (ways 1445985048 and 1596639302, in part) | 547 | **Not known: Easy to Busy** |
| Contradicts itself, upper Əziz Əliyev | 173 | **Easy+** |
| Nothing is said | 2,784 | Not known: Calm to Busy, as before |

**What the code must do**
- **`pipeline/baku.ts`:** for each disputed cycleway, store what runs beside it (a third of its length or more), service ways included: class, limit or none, lanes or none. They come from the ways in `painted` where the map contradicts itself, and from `streetsBy` where nothing is said. A new field on `PackBike`, for example `beside`.
- **`src/route/stress.ts`:** for a `path` with `disputed`, replace the fixed 3 by the rule above. `chances` keeps pricing a path at its high end.
- **Reason, upper Əziz Əliyev:** "The map calls this both a painted lane and a cycleway of its own. Scored as paint: one lane of cars, 40 km/h at most."
- **Tests:** 1447551306 is Easy, at least; 1447551308 Calm; Bülbül Busy; 1445985048 beside Zərifə Əliyeva Easy to Busy.

**3. The ride ends at the lower end,** `[49.83636, 40.36883]`, 1,506 m. The reason is the place, not the score; I would end it there with the upper part at Easy too (my opinion):
- It is where the Old City is. A lane comes out of it there through a covered passage (165508017 and 1070396089), and the gate photo was taken 24 m away.
- From there on, cars turn in a loop, and may wait. A rider going up has them coming the other way.
- The top is a junction with İstiqlaliyyət, limit 60, not a place to arrive.

The scene may still run to the top. **Words on arrival:** "The Old City. The map says no bikes on the lane through the wall: get off and push." **Words on the upper part, for a player who rides on:** "Bikeway beside a lane where cars turn and may stop. Going up, they come towards you on your right."

**Not checked:** how many cars use the loop, parking and blockage since the bikeway was made, its width, the rule built in code.

## F. Pushing: what the law asks, and what is only our caution

2026-12-27. Measured on the pack and `src/route` of that hour: 82 trips a mode, my own random draw, so the counts differ a little from the routing agent's.

**The routes are acceptable. The words are not honest yet.** Lower-stress mode: 182 push steps on 221 km, 0.82 a km, at most 7 in one ride. All read like the law's order. By reason:

| Push step, lower stress | Number | Who asks |
|---|--:|---|
| Left off a street with two or more counted lanes | 27 | The law: Article 46, part II, point 4 |
| Left off a main road, lanes not counted | 14 | The law, very probably |
| Left off a small street, lanes not counted | 73 | **Our guess** |
| To or from a bikeway on the street's left | 33 | The law asks for the bikeway (point 3). Crossing on foot is our way there |
| To or from a bikeway on the right | 35 | **Our caution**: no lane is crossed, the map only lacks the join |

The guess in row 3 is mine, from Amendment 1. It rests on 4.3 km of counted small one-way streets, 78% of it with two lanes, against 30.2 km not counted. Those who count lanes may count the wide streets first. A rider can see the lanes; the map cannot. A warning that is often wrong teaches riders to skip the true ones (opinion). Severity: misleading.

**What the code must do** (`src/route/router.ts`, `describe`; prices stay)
1. **Row 3 becomes a turn with a condition.** Step: "Turn left on X. If this street has two lanes your way, get off and push across: the law bans that left from the saddle." No separate note 40 m before. Keep a mark that pushing is right here, because `game.ts` reads `push` to accept it, but do not count or draw it as a push.
2. **Row 2 stays a push:** "Get off and push across, then left on X." Note: "The map does not count the lanes here. A main road probably has two your way, and then the law bans this left from the saddle."
3. **Row 5 is no push:** "Move right onto the bikeway. The map shows no way onto it here: get off if there is a kerb." Leaving it: "Leave the bikeway for the street. Give way to traffic, and get off if there is a kerb." The same mark as in 1.
4. **Rows 1 and 4 stay as they are.** One exception: from a bikeway of one's own on the *left* of a one-way street there is nothing to push across (9 of the 114 turns). Say "Get off, then left on X". Whether the ban holds there, the law does not say; walking is the careful reading.

After this, 74 push steps are left: 0.33 a km, at most 3 in a ride, none at all in 27 of the 82. Direct 74, shortest 70.

**Fewer pushes in lower-stress mode: no change.** They are priced at 25 s already. Tried with row 3 free, a price of 60 s instead of 25 takes rows 1, 2, 4 and 5 from 1.5 to 1.2 a ride and adds 2.2 km of Hard in 222 km. That trade is wrong for this mode. Row 3 keeps its price too: made free, routes take 99 such turns instead of 74, and add 8 joins to a bikeway on the right.

**Merging: no.** Only 1 of the 182 push steps came within 60 m of the one before, and no two joins within 150 m.

**The worst trip,** 2.8 km and 11 min, read "Get off and push" seven times, four of them guesses on small streets. By these rules it reads so at most twice.

**Two wordings changed by the routing agent: accepted.** "People may be walking in it" is truer than mine: one photo is not a habit. "A drive of 2019 seems to have gone the other way" is right too, since positions may have slipped (research 7).

**Not checked:** kerbs, real lane counts, what riders in Baku do, the changed words in the game.
