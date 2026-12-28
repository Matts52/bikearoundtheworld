# FRQ-31: Steady frames on any machine

Status: partly in [cycle 9](../cycles/cycle-9-photoreal.md): resolution follows the frame time. Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirement: RIDE-2. Evidence: [research 9, findings 2 and 9](../research/09-performance-investigation.md#9-what-the-commands-cannot-see). Owners: `rendering-engineer` agent for the picture, `gameplay-engineer` agent for the loop. **Parts A and B wait for [CHORE-14](../chores/chore-14-time-the-graphics-card.md) and [RQ-5](../research/10-performance-open-questions.md#rq-5-how-many-dots-and-how-are-edges-smoothed).**

## Request

The game finds what a machine can do and holds a steady frame there: 120 a second where the screen and the machine allow, 60 on a laptop, 30 on the fallback. Never a picture that stutters because it tried for too much.

## Today

In `src/render/presets.ts`:

- **Three levels.** `low`, `medium` and `high` change sharpness (0.6, 0.8, 1), the shadow map (none, 1,024, 2,048) and how far things are drawn.
- **A first guess** from the number of processor cores and whether WebGPU is there. Nothing about the graphics card.
- **A tuner that only steps down**, when the middle frame of 90 is over 21 ms. It never steps back up, and it reads the whole frame, so it cannot tell a slow processor from a slow card.
- **Four samples a dot at every level**, and up to two screen dots per pixel: 3840 by 2160 with four samples on a MacBook.

And the levels are close together where it matters. `low` draws 478 times and 1.7 million triangles against 781 and 3.5 million: script time is 4.5 to 5.8 ms against 7.5 to 8.5. A machine that cannot hold `high` gains about a third from `low`.

Nobody has run the game on a 120 Hz screen, on a machine with a weak card, or in Safari or Firefox ([CHORE-19](../chores/chore-19-name-the-machines.md)).

## Scope

| Part | What changes | Size |
|---|---|---|
| **A. Dots that follow the card** | The picture's size moves in small steps with the card's measured time, between limits. The screen's own controls and text stay sharp | Medium |
| **B. A tuner that reads the right things** | Script time and card time apart. Steps up as well as down, slowly, so it cannot swing. Remembers what it found on this machine | Medium |
| **C. Levels that differ** | `low` costs at most a third of `high` on both sides. Needs [FRQ-27](frq-27-detail-by-distance.md) part E | Small, after FRQ-27 |
| **D. 120 Hz** | Nothing assumes 60 frames a second: the small map's redraw, slices of background work, the camera. The bike already steps at a fixed rate and the picture blends between steps | Small |
| **E. One purse for background work** | Tile meshes, ground, sidewalks and pools share one allowance per frame, sized by what the frame has left. When a frame is late they wait | Medium |

## Watch out

- **Never change what the rider can do.** The bike, traffic and signals run at their fixed steps whatever the picture does. The same seed gives the same ride at 30, 60 and 120 frames a second.
- **A change of level must not be seen as a jump**, and must not happen in the middle of a hard junction. Judge it in a recording.
- **Text and road signs stay readable** at every picture size. No meaning by sharpness alone.
- **The player's own choice wins.** If they pick a level, the tuner leaves it.
- **Heat and battery.** A laptop on battery may prefer 60 to 120. Ask; do not guess.
- **Reduced motion** settings are not the tuner's to change.

## Done when

On the reference machine, a weaker one and WebGL 2, in a visible window:

- A five minute ride holds its target frame time with no frame over twice the target.
- On a 120 Hz screen the game runs at 120 when script time is under 4 ms and card time allows, and says what it is running at.
- Changes of level in a recorded ride are not found by someone who was not told where they are.
- `tests` prove the same ride at three frame rates.
- The level and picture size in use are shown in the overlay from [CHORE-20](../chores/chore-20-frame-parts-without-wrapping.md).

## Questions for the player

- Is 120 Hz worth the heat and battery on your laptop, or is a steady 60 the goal?
- When the machine cannot keep up, what should go first: sharpness, shadows, or how far things are drawn?

## Not tested

Nothing is built. Laptops with the M1 Pro have a 120 Hz screen, and the game has never been run on one in a visible window. What the card's time is at any setting is unknown.
