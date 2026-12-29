# FRQ-69: Roads with a history, and richer shade

Status: built, 2026-12-29; waiting for the player's verdict, and no critic has judged it. Asked for by Matt the same day. Requirements: LOOK-1. Size: medium.

## Request

Two ideas from a list Matt was given and asked to have built:

- **Roads with a history.** "Darker tyre tracks, oil spots in parking bays, patched trenches, worn paint and repairs at manholes. Some cracks and patches exist, but the road still reads as one even grey, and it fills nearly half the screen."
- **Richer shade.** "Sunlight bouncing off a bright wall into the shaded side, in that wall's colour. Shaded cars and walls look flat and grey today." Marked as needing a trial.

## Why the road read as one grey (commit `a793119`)

The tyre tracks were there, but the oil between them was painted as dark as each layer of the tracks, so a lane came out even. Old asphalt had nearly the colour of the usual kind (`#5a5855` beside `#575653`). Corners were always the usual kind, whatever street they belonged to.

## What was built

**Roads** (`src/render/paint.ts`, `pen.ts`, `ground.ts`), all of it INVENTED, the same every time:

- Two dark tracks in each lane, with paler road between them, and oil down the middle where cars wait at a light or a sign.
- On about half of the streets that are not new, one long trench down the block with short ones from it to the kerbs; more and larger square repairs.
- Covers every 24 to 56 m, most in a round or sawn square of newer asphalt.
- A pool of oil in seven of ten parking bays, with drops round it.
- Paint wears most where tyres run, and never by more than four fifths.
- Old asphalt is paler, new asphalt darker, and all of it drifts more in tone. A corner takes the asphalt of its street.

**Shade** (`src/render/bounce.ts`, `bounce-work.ts`): the trial worked and is what ships.

- A worker takes the walls of the open tiles, with the places and colours they are drawn in, finds which pieces the sun reaches, and works out what each gives to a net of 64 x 16 x 64 points round the rider, 3 m apart and 4 m in height. Houses in between stop it.
- One lamp in the scene reads that net, so roads, walls, cars, people and trees all take the light with no change to their materials.
- A new net is made when the rider has gone 15 m, the sun has turned a degree, or houses have been put up. Points lie on whole steps, so a place keeps its light from one net to the next.
- Not on Low, and not without a sun: in fog and by night nothing changes.

Pictures: [roads before and after](../cycles/pictures/frq-69-roads.jpg); [the same streets with the bounced light off and on](../cycles/pictures/frq-69-shade.jpg).

## Judged by eye or left out

- By eye: how dark tracks and oil are, how often anything was dug up, and that 72% of a front is wall and not glass.
- Left out of the bounced light: a second bounce, light off the road and off cars, trees in the way, and landmarks with a model of their own, which neither give light nor stop it.
- The light from all round still holds an even share for lit fronts (`FRONTS` in `src/render/sky.ts`), so a street with a bright side is counted a little twice.

## Cost

Apple M1 Pro, High, 1920 x 1080, other work running on the machine throughout (load 18 to 40). The graphics card was not measured. No allowance was asked of the `performance-engineer` agent beforehand.

| | Measured |
|---|---|
| Bounced light on and off in one page, Valencia, four turns | median frame 10.5 to 11.0 ms on, 9.5 to 10.4 ms off: 0.2 to 1.3 ms, about 0.6 |
| `perf`, both changes against `main`, two turns | Valencia 14.4 and 15.1 ms against 13.0 and 13.2; the ride 10.2 and 12.5 against 9.8 and 10.2 |
| One net, in the worker | about 120 ms, up to 1.5 s with the machine full; the page spends at most 0.4 ms asking for it |
| Graphics memory | 1 MB for the two pictures of the net |
| `perf`, Valencia on its own, three more runs of the final build | 15.1, 14.3 and 13.7 ms; slowest frames 120, 112 and 34 |
| `perf:memory`, 50 seconds | 12.7 MB of arrays a km, of 40 allowed |
| `perf:tiles` | 0 frames held |
| `perf:load` | no heavier than recorded |
| `perf:counts` | shapes held says HEAVIER, and says so on `main` too: 519 and 606 against 524 and 602 there. The record was not rewritten |

One `perf` run of four on the new build had frames of 684 to 900 ms on Valencia. It did not come back, and its cause was not found.

## Evidence

- `tests/bounce.test.ts`: a lit red wall reddens the shade before it, from where it stands; nothing comes from behind a house, past a tower or without a sun; a house between stops it; the same place always gets the same light.
- Pictures of the four cities at midday, and of two San Francisco streets in late sun, at dusk, in fog, on Low and on WebGL 2.

## Left open

- Matt's verdict on how strong both are. The knobs are the numbers in `gutters` and `worn`, and `SOLID` in `bounce.ts`.
- Measure again on a quiet machine, with the graphics card.
- Not tested: a long ride watching for light that jumps when a new net arrives.
