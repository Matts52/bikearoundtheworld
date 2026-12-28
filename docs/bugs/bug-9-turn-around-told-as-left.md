# BUG-9: After a missed turn, the new line needs a turn-around and says "Turn left"

Status: closed: no routes since [cycle 9](../cycles/cycle-9-photoreal.md). Before: open, found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: high. It is on the first turn of the suggested first ride, and it gives a wrong instruction on a busy street. Owners: `gameplay-engineer` agent for the ride, `cycling-safety-expert` agent for the wording. Related: backlog item 16, reversals on divided streets told as a plain left.

## What happens

Ride the Wiggle and go straight on at Steiner Street instead of turning right. In order:

| Seconds after the turn | The turn card says | What is wrong |
|--:|---|---|
| 0 to about 5 | "0.1 mi Turn left on Waller Street" | That is the turn after the missed one. The card behaves as if the turn was made |
| About 5 to 10 | "Off your line. A new one is coming" | True, but for about five seconds there is no line on the road and no advice |
| After about 10 | "160 ft Turn left on Steiner Street", and the note "New line from here" | Steiner Street is behind the rider. The line on the corner map runs backwards. Nothing says "turn around" |

By then the rider is on four-lane Duboce Avenue, shown as "3 Busy", at 16 mph, with a car behind. Read as written, "turn left in 160 ft" sends them left at the next street ahead, which is not Steiner.

**Expected:** the card says at once that the turn was passed. The new line goes on ahead if that costs little. If the best way is behind, the card says to turn around when it is clear, with the turn-around arrow.

## To reproduce

1. `npm run build`, `npm run preview`, open the address, press "Ride the Wiggle".
2. Follow the line along Duboce Avenue. At Steiner Street keep W held and do not steer.
3. Watch the turn card for fifteen seconds.

One run, by real key presses, seed 1. The card was read every second and a half or so, so each time is good to about a second. Pictures 1 to 3 in [the sheet](../critiques/pictures/cycle-3-design-goes-wrong.jpg). The log is in the critique.

## Why

In `src/app/game.ts`, lines 441 to 455:

- The place on the line is the nearest point within 18 m. Past the corner, that point slides round the turn, so the step for Steiner counts as done and the next step shows.
- "Lost" starts only past 18 m, shows after 1.5 s, and a new line is asked for after 5 s more.
- The new line is found from the rider's position alone: `this.router.find([this.bike.p, ...])`. The router does not know which way the rider faces, so it may start backwards, and its first step is written as an ordinary turn.

The router already has words for a reversal along a route, with a warning to look or to walk across (`src/route/router.ts`, lines 337 and 338). They are not used for a reversal at the start of a line.

## Why no check caught it

The test pilot follows the line, so it never misses a turn. The playtest of cycle 1 found "wrong turns" but looked at whether a new line came, not at what it said.

## Done when

- Within 2 s of passing a turn by 15 m, the card says so, and it never shows the turn after the missed one.
- A new line, or the old one still drawn, is on the road within 3 s. Today it is about 10.
- The router is told the rider's heading. A line that goes on ahead is chosen when it is no more stressful and little longer. The `game-designer` agent proposes how much, and the safety expert agrees it.
- When the line does start behind, the card shows the turn-around arrow and words the safety expert has approved, for example "Turn around when it is clear, or walk across at the crossing. Then left on Steiner Street". It never tells a rider to turn across traffic without the warning.
- A test rides past Steiner Street by 40 m and checks the card's words at 2, 5 and 10 seconds. The same at one turn in Saskatoon.
- The lower-stress, direct and shortest ways all behave so.

## Not tested

Other missed turns. A missed left. What the card says when the new line cannot keep to the same stress.
