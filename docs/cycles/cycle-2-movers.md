# Cycle 2, movers: riders and vehicles that look real

Goal: make the bike, its rider, other cyclists, cars, vans and buses look and move like real ones ([FRQ-7](../frq/frq-7-realistic-riders-and-vehicles.md)), on every street of the pilot area. Riding, routes, scores and traffic do not change.

Asked for by Matt on 2026-12-26, ahead of the order suggested in the [requests list](../frq/README.md).

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| M-1 | 0 | A jointed rider on a bicycle with its real parts | Limbs keep their length, feet stay on the pedals and hands on the grips through a whole turn (test); close-ups looked at |
| M-2 | 0 | Bars and front wheel steer, the head looks into a turn, one foot goes down at a stop | Pictures of riding, turning and stopped |
| M-3 | 1 | Other cyclists pedal, and differ in clothes, skin and bike | The same seed gives the same people (test) |
| M-4 | 0 | Saloon, hatchback, tall estate, van and bus with curved bodies | Bodies fit the box the simulation uses (test); close-ups looked at |
| M-5 | 1 | Wheels roll and steer; bodies lean and dip | Wheels of every size turn evenly, and not while paused (test) |
| M-6 | 0 | Brake lights and indicators at least as easy to read as before | Lit area no smaller than the old blocks, ahead and behind (test) |
| M-7 | 0 | Within the frame budget | A run before and after on one machine, WebGPU and WebGL 2 |

## Design

- **Made in code**, like the rest of the game: no model files, no licences, a small download. A vehicle is a skin over cross-sections set by a few numbers; lamps, glass and trim are laid on that skin.
- **One material** for all of it, with colour, roughness and metalness on the vertices, so a whole car is one or two draws. It reflects a made-up sky and street, not the real one.
- **Two levels of detail:** full models within 60 m (moving), 42 m (parked) and 55 m (cyclists); simple versions beyond.
- **The simulation is untouched.** The picture works out wheel turn, lean and pedalling from where things were drawn last.

## Not this cycle

People on foot, drivers inside cars, opening doors, choosing your own rider, trees, buildings and light (FRQ-5).

## Result

![Before and after: rider, saloon, estate, van and bus](cycle-2-movers.jpg)

The rider pictures are from the same place. The vehicles stand on the same path but not at exactly the same spots.

Critique and score: [`docs/critiques/cycle-2-movers.md`](../critiques/cycle-2-movers.md).

| Item | Result and evidence |
|---|---|
| M-1, M-2 | Met. `tests/models.test.ts`; close-ups |
| M-3 | Met within 55 m. Beyond that they are a simple figure that does not pedal and keeps only the colour of the shirt |
| M-4 | Met. Bodies are within 3 cm of the box; mirrors reach up to 5 cm past it |
| M-5 | Partly shown. Tests cover wheels rolling and standing still; steering, leaning and dipping of vehicles have no test, and nobody has judged them in motion |
| M-6 | Met after a fix: the first version's indicators were about half the old size |
| M-7 | Met on this machine. See below |

Frame time with the 60 Hz limit lifted (`--free`), median / 99th percentile in ms, 18 s each:

| Place | Runs | Before | After |
|---|--:|--:|--:|
| Riding the Wiggle, WebGPU | 2, taken in turn | 5.3 / 7.7 and 7.5 / 11.0 | 6.4 / 9.2 and 8.8 / 11.8 |
| Riding the Wiggle, WebGL 2 | 2, taken in turn | 6.7 / 10.6 and 6.4 / 8.6 | 7.6 / 9.9 and 8.7 / 13.4 |
| Valencia at 16th, WebGPU | 1 | 4.0 / 5.1 | 6.0 / 7.3 |

The same build differs by up to 40% between runs, for reasons not found, so read this as "one or two milliseconds more, and well inside the budget", not as an exact cost. The budget is 16.7 / 33. Triangles on Valencia went from 1.2 to 2.4 million, draw calls from 341 to 517.

Measured on: the machine of cycle 1 (Apple M1 Pro, macOS 27), headless Chrome, 1920 by 1080, pack `3813cb75085b`, seed 1, before = `1b8ecfc`. Headless times compare two builds; they do not describe a player's screen.

Not tested: a base laptop, a visible window, heavy traffic, Safari, Firefox, long sessions, the first-person view, and the look of anything in motion by a human.

Surprises: smooth curves hide flat trim, so every strip needs as many cuts as the skin beneath it. And a realistic indicator is much smaller than a readable one, so the glow is drawn larger than the lens.
