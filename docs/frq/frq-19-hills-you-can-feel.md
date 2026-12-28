# FRQ-19: Hills and speed you can feel

Status: partly in [cycle 9](../cycles/cycle-9-photoreal.md): camera, standing, tricks. Before: requested 2026-12-27. From the player's ask for "a better designed experience"; the parts below are a playtest's reading, to be confirmed ([critique](../critiques/cycle-3-design-and-feel.md), [direction](../design/experience-direction.md)). Requirement: RIDE-1, "hills that feel like hills". Size: medium, in slices. Owners: `game-designer` agent to design and tune, `gameplay-engineer` agent for `src/sim/bike.ts`, `rendering-engineer` agent for the camera and the rider.

## Request

The Wiggle exists because of a hill. Riding the direct way and the way round should feel different in the hands and the eyes, not only in a table at the end.

## Today

Commit `de14df6`, the default bike (electric, steady), ridden by real key presses. Pictures 1 and 2 in [the sheet](../critiques/pictures/cycle-3-design-hills-arrival.jpg).

| | The direct way, up Duboce Avenue | The way round |
|---|---|---|
| Steepest | 27%: one of the steepest blocks in the city | 9% |
| Speed on the steepest part | 7 mph | Not sampled there; 14 to 20 mph when nothing was in the way |
| The "Legs" bar | Full all the way | Full all the way |
| What the street looks like | Level. Only "27% up" and a small tilted line say otherwise | Nearly level, as it is |
| What is heard, by the code | Wind by speed, a tick when coasting. Nothing changes with effort | The same |
| Time by e-bike, on the arrival screen | 5 min | 5 min |
| Down the other side | 35 mph down 12%, shown by the number alone | |

So on the default bike the hill costs nothing the player can notice, and the reason for the lower-stress way is not felt.

Why, from the code:

- **Effort.** In `src/sim/bike.ts`, an ordinary bike works harder on a hill (`hillPush`) and its legs drain. With the motor the rider's part stays the same, and the legs change only while "push harder" is held. The bar is shown all the time and almost never moves.
- **Sight.** In `src/render/view.ts`, lines 208 to 217, the camera drops and its aim rises with the slope, so the road ahead stays in the same place on screen whatever the hill.
- **Sound.** `src/audio/sound.ts` has no pedalling, motor, breath or brake.

The ordinary bike, relaxed, with "push harder" held, emptied its legs in about 100 s and fell to 6.6 mph, with the note "Your legs are empty. Ease off and they come back." That works; few players will see it, because electric is the default.

## Scope

1. **See the slope.** Keep the horizon nearer level on a climb, so the road rises in the picture and falls away on a descent. The rider stands on the pedals above a set grade and tucks when coasting fast. The speed card's slope line grows with the grade, and changes shape, not only colour, when it is steep.
2. **Pay for the slope, on the default bike too.** A motor has a limit. Above a grade the designer sets, the e-bike slows more than it does today or the legs drain, so the direct way costs time or effort. The bar shows only while it is changing, or when under half.
3. **A climb ahead.** When a climb over a set grade is within 300 m, a small profile of it appears by the speed card: how long, how steep, where you are on it. It goes at the top.
4. **Speed that reads as speed, and as risk.** Wind and a wider view exist already. Add what a fast descent means on a street: a note the safety expert words, once, about driveways and doors at that speed. The brake prompt that exists comes earlier.
5. **Hear it.** Cadence, motor and breath, in [FRQ-22](frq-22-sound.md).
6. **Say it at the end.** The arrival table adds what the hill cost: minutes above a set grade, or legs used ([FRQ-20](frq-20-arrival.md)).

Slices 1 and 3 need no change to the ride's physics and could go first.

## Watch out

- **The player found the realistic bike too slow** (backlog item 1). Speed on the flat must not drop, and the default stays electric unless Matt says otherwise.
- Never reward dangerous riding: no praise, sound or effect that makes a fast descent the thing to seek.
- Motion comfort: every camera change here is off with reduced motion, where the profile and the rider's pose carry the meaning. Nobody has judged nausea yet; this FRQ could make it worse.
- `src/sim` is deterministic. Tuning numbers live with the bike, and the tests in `src/sim` are updated with them.
- Time estimates on route cards use the same model (`pace` in `src/route/router.ts`), so they change with it. The lower-stress route must not start choosing steeper streets.
- Baku will get its hills from rougher heights ([FRQ-11](frq-11-hills-from-rough-heights.md)). What a hill costs here should not depend on fine detail that city will not have.
- Grades come from the ground data. 27% on Duboce Avenue between Alpine Terrace and Buena Vista Avenue agrees with what is commonly listed for that block, but the `fidelity-auditor` agent has not checked it.

## Done when

- With the cards hidden, a person shown ten seconds of the 27% block and ten seconds of a 9% bend can say which is steeper. **Only a person can show this.**
- On the default bike the direct way costs more than the way round in something the player notices while riding, and the arrival screen names it.
- The legs bar is hidden when it has nothing to say.
- A climb of over 8% for 100 m shows its profile before it starts.
- Reduced motion changes nothing in the camera compared with today.
- `npm run perf` is no worse, and `npm run check` passes with the tuned numbers.
- Matt rides both ways and says they feel different.

## Questions for the player

- On the e-bike, should a steep hill cost speed, legs, or both?
- Is 35 mph downhill fun, frightening, or neither?
- Would you rather feel the hill in the camera, or keep the picture steady and read it from the bike and a profile?
