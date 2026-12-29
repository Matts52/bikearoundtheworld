# FRQ-66: The view goes where the hand goes, and looks ahead again when let go

Status: built, 2026-12-28, `tests/game.test.ts`; waiting for Matt's verdict. Asked by Matt the same day. Requirement: RIDE-2. Size: small. Owner: `gameplay-engineer` agent. Follows [BUG-54](../bugs/bug-54-dragging-is-janky.md), which made the drag smooth and kept its direction.

## Request

Dragging moves the view in the same direction as the drag, not the opposite one. When a drag is let go, the view goes back to looking forward.

## Before (commit `27c1978`)

- On the bike, a drag to the right turned the view to the left, and a drag up looked down: the hand pulled the picture. The gamepad's right stick, and turning with the right button over the city, already went the other way.
- When let go, the view ran on a little, stayed for 2.5 seconds and then came back, but only behind a rider who rode. Standing still, it never came back.

## What was built

In `src/app/input.ts`:

1. **Right looks right, left looks left, up looks up, down looks down**, over the handlebars, from behind and in photo mode, by mouse and by a second finger.
2. **Let go, the view sets off for straight ahead at once**, riding or standing still, and is there in about two seconds. It starts gently, and is slower with calm motion on. The run-out of BUG-54 is gone: it carried the view away from where it now goes.
3. **Holding still keeps the view** for as long as the button is down. Taking hold again on the way back stops it there.
4. With both mouse buttons down, letting go of the first one ends the look while the second still pedals.

## Left as it was

- **Photo mode** does not look ahead again when let go, or no picture could be framed.
- **Over the city and on the world map** the ground stays under the pointer, so it already moves with the hand, and stays where it was put.
- **The gamepad's right stick** keeps its direction, and its 2.5 seconds before the view comes back behind a moving rider.
- The distance chosen with the wheel stays.

## Evidence

A real mouse in the built game, San Francisco, 1280 by 720, Chrome without a window, low quality, one run. Yaw is in degrees, right less than 0.

| | Held | 0.5 s after | 1 s | 2 s |
|---|--:|--:|--:|--:|
| Standing still, dragged 200 px right, both views | -34° | -24° | -9° | -1° |
| Riding, dragged 200 px left | 34° | | | 1° |

## Assumed, and not tested

- "The same direction" was read as the bike's view turning towards the drag, since the maps already move with the hand.
- How fast the view comes back is the pace it had before, not chosen by a player.
- A touch screen was not tried on a device.
