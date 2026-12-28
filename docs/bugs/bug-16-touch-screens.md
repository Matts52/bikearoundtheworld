# BUG-16: On a touch screen the ride starts and cannot be ridden

Status: open; touch controls written in [cycle 9](../cycles/cycle-9-photoreal.md), never tried on a device. Before: open, found 2026-12-27 by reading the code after a playtest at phone size ([critique](../critiques/cycle-3-design-and-feel.md)). **Not seen on a real phone or tablet.** Severity: low while the first player uses a laptop; high the day a link is shared. Owner: `gameplay-engineer` agent. Whether the game should be playable by touch is the player's decision, and would be a feature request.

## What happens

The menus are laid out for a window 390 wide, and `npm run play:menus` checks that size. Buttons work by touch, because they are ordinary buttons. So on a phone the title screen appears, "Ride the Wiggle" can be pressed, and the ride begins.

Then nothing on the screen pedals, steers or brakes, and nothing says a keyboard or a gamepad is needed. Pictures 5 and 6 in [the HUD sheet](../critiques/pictures/cycle-3-design-hud.jpg).

**Expected:** either the ride can be ridden by touch, or the game says before the ride what it needs.

## To reproduce

Open the game on a phone, or in the browser's device mode at 390 by 780 with touch. Press "Ride the Wiggle".

## Why

`src/app/input.ts` reads keys and a gamepad. It has no pointer or touch input. The narrow layout came from [FRQ-6](../frq/frq-6-better-menus.md), "any window size", which was about windows and not about devices.

## Why no check caught it

The checks drive the game by keys and by a simulated gamepad at every size, so the narrow sizes always had a way to ride.

## Done when

- On a device with touch and no keyboard or gamepad seen, the title screen says what the ride needs, before "Ride" is pressed: for example "Riding needs a keyboard or a gamepad. You can plan a route and look at the map here."
- Planning, the map, saved routes and Settings still work by touch.
- If a gamepad or a keyboard is used, the message goes.
- The decision on touch riding is recorded in [the backlog](../backlog.md): build it, or not, with the reason.

## Not tested

Any real device. A tablet with a keyboard. Whether the game runs at an acceptable speed on a phone at all: nobody has measured it.
