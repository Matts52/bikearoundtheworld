# BUG-14: The ride's cards show behind and beside open panels

Status: closed: new screens in [cycle 9](../cycles/cycle-9-photoreal.md). Before: open, found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: low. Owner: `gameplay-engineer` agent, for `src/ui`.

## What happens

Commit `de14df6`. Picture 3 in [the HUD sheet](../critiques/pictures/cycle-3-design-hud.jpg).

| Where | Seen | Expected |
|---|---|---|
| Pause, "About this street", Settings and Controls opened from a ride | The ride's cards stay on screen behind the panel, dimmed. At 1024 by 640 the pause panel covers half of the turn card and cuts the speed card's "1% down" to "1% dow". With a fresh save the list of 13 keys is behind it as well | Only the panel, over the street |
| Settings | The label "Light" wraps onto a row of its own above its four choices, unlike every other row | Rows that line up |
| Planner, "About" a place | Its text is larger than the rest of the panel | One size |
| A window 390 wide, at the start of a ride | The first note lands on the place label in the middle of the picture | Notes clear of labels |

## To reproduce

1. `npm run build`, `npm run preview`, open the address in a window of 1024 by 640.
2. Press "Ride the Wiggle", ride a few seconds, press Escape.

`npm run play:menus` takes the same pictures: `artifacts/menus/1024x640-8-pause.png`.

## Why

`src/ui/main.ts` line 91 hides the cards only when no ride is on or the map is open. A paused ride keeps them, and the style sheet dims them.

## Why no check caught it

`npm run play:menus` fails when something is cut off or covers the route. A card under a panel is neither.

## Done when

- While any panel is open over a ride, the ride's cards are hidden, from screen readers too. The corner map may stay where it is not covered. The pause panel already gives distance, climb, time and the share of calm streets.
- At each of the six sizes of `npm run play:menus`, no card of the ride overlaps a panel, and the check fails if one does ([CHORE-13](../chores/chore-13-checks-for-design.md)).
- The Settings rows line up, and the planner's panel has one text size.
- At narrow widths notes sit under the top cards.
- Nothing else moves: pictures before and after differ only in these places.

## Not tested

A real gamepad. A screen reader: showing the cards again must not read them all out.
