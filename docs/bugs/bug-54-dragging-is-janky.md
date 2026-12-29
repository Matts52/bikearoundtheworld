# BUG-54: Dragging with the mouse is janky

Status: fixed, 2026-12-28, `tests/game.test.ts` and `tests/flight.test.ts`. Reported by Matt the same day: "very janky and awkward". Severity: high, it is how one looks round. Matt has not yet tried the fix. Since then [FRQ-66](../frq/frq-66-the-view-goes-where-the-hand-goes.md) turned the direction on the bike round, and took the run-out there away.

## What happened

- **On the bike**, the view jumped by a whole mouse step at a time, about three pixels of picture for each pixel of hand, and stopped dead when let go. Behind the rider, the tilt went on counting past where the camera stops, so a hand coming back moved nothing at first.
- **Over the city**, the ground trailed behind the pointer, and the eye rose and fell with every hill under the middle of the picture. A drag could also select the words on the screen.
- **On the world map**, a city that passed under the pointer during a drag became the chosen one, and the light changed with it.

## What was done

- On the bike the view follows the hand within a few frames and runs out softly when let go in motion. It turns a third less for the same hand. The tilt behind the rider ends where the camera does. The wheel is eased too.
- Over the city the ground that was taken hold of stays under the pointer in every frame, whatever the hills or the wheel do, and runs on for a moment when let go. Turning with the right button keeps up with the hand.
- The world map keeps its city during a drag.
- With calm motion on, nothing runs on.

## Evidence

One drag of 0.7 s in San Francisco, 1280 by 720, Chrome without a window, low quality, one run each:

| | Before | After |
|---|--:|--:|
| Over the city: ground away from the pointer, mean | 66 px | 0 px |
| Over the city: the same, worst | 79 px | 0 px |
| Over the city: rise and fall of the eye | 61 m | 33 m |
| On the bike: turn for 400 px | 103° | 69° by the hand, 79° with the run-out |

The change of speed between frames on the bike is not compared: the run before had a frame that hung.

## Assumed, and not tested

- How far the view turns for a hand, and how long it runs on, were chosen by reasoning, not by a player: `DRAG` and `FOLLOW` in `src/app/input.ts`.
- Two fingers on a touch screen work as before and were not tried on a device.
- A wall behind the rider still brings the camera in at once, so that it never looks through it.
