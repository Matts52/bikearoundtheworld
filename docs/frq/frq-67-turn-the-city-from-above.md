# FRQ-67: Turn the city while hovering over it

Status: built, 2026-12-28, `tests/flight.test.ts`; waiting for Matt's verdict. Asked by Matt the same day. Requirement: MAP-1, RIDE-2. Size: small. Owner: `gameplay-engineer` agent. Follows [FRQ-43](frq-43-the-city-from-far-and-above.md).

## Request

Be able to rotate the map when hovering. "Hovering" was read as the flight over the city, and "the map" as the city seen from there.

## Before (commit `d9309a5`)

The city could already be turned: by a drag with the right button, a drag with Shift held, the Q and E keys, or two fingers on a touch screen. Nothing on screen could be pressed to turn it, one line of text named only the right drag, and a right drag is awkward on a trackpad. Nothing showed which way was north.

## What was built

In `src/ui/skymap.ts`:

1. **Three buttons**, at the top left (below the search box on a narrow window): turn left, north up, turn right. A press turns an eighth of a circle, round the place in the middle of the screen.
2. **An arrow on the middle button points north.** Pressing it turns the shortest way to north up.
3. **A sideways scroll turns**, by two fingers on a trackpad or by the wheel with Shift held. It goes the way a right drag does. A scroll up or down still comes closer and goes away.

The older ways are unchanged.

## Not done

- **The gamepad cannot turn, move or zoom the city from above.** It never could. That is a larger request than this one.
- Twisting two fingers on a Mac trackpad does nothing: browsers other than Safari do not report it.
- The plain map, shown until the city from above has come, does not turn.

## Evidence

The built game, Saskatoon, in Chrome without a window at 1280 by 720 and 390 by 780, low quality: each button, a button pressed by Enter, and a sideways and a downward wheel turned or zoomed as described, with the place in the middle unmoved. `npm run check`, `npm run play:menus` and `npm run play:looks` passed.

## Assumed, and not tested

- A real trackpad and a touch screen were not tried. The sideways scroll was a simulated wheel.
- The size of one press was not chosen by a player.
- Frame time was not measured. The arrow is redrawn only when the view turns, and nothing was added to the scene, the pack or the start.
