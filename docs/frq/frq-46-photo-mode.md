# FRQ-46: Photo mode, and a clean screen

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md), from the player's screenshots of another game's menus ("Photo", "Hide all this", "Street and map"). Requirements: EXPL-1, RIDE-2. Owner: `gameplay-engineer` agent. Size: small.

## Request

Stop, look round, take a picture. And ride with nothing on the screen when I like.

## Today

No way to hide the cards. No way to look anywhere but ahead or behind. A screenshot has six cards over it.

## Scope

1. **A key that hides everything** and brings it back. What a rider needs to be told, a signal or a car behind, is still shown unless they say otherwise.
2. **Photo:** the world stops; the camera moves round the rider within a few metres; field of view, light and hour can be changed; one press saves a PNG on the player's own machine.
3. **Credits on every picture**, small, in a corner: "© OpenStreetMap contributors" and the city's records. [ADR 0002](../adr/0002-data-and-licences.md) point 6 asks for it.
4. **Street name and place** as a line under it, if wanted.

## Watch out

- **The camera stays outside buildings** and near the rider, so a photo never shows the unfinished back of the city as if it were the place.
- Pictures are never sent anywhere. The place and date are not hidden inside the file.
- Hiding the cards must not hide a pause, a warning about the machine or the way back. Say the key once, when it is pressed.
- P is Pause's second key today. Leave it.

## Done when

- By keys and by gamepad alone, someone hides the screen, takes a picture and rides on.
- The saved picture is the size of the screen or larger, with its credit.
- `npm run play:menus` covers both.

## Not tested

Any of it. Whether a WebGPU canvas can be saved at twice the size on a weak machine is unknown.
