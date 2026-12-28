# FRQ-57: A rider of our own

Status: built 2026-12-28, waiting for the player's verdict. Requirements: CITY-1, LIFE-1. Follows [FRQ-41](frq-41-people-and-rider.md).

## Request

Matt, 2026-12-28: "can we make the rider look different than bikearoundnyc rider, I want this game to be unique from it in some ways."

## Before

Looked at side by side on 2026-12-28, in both views. The rider of [the reference](https://bikenyc.netlify.app/) wears a dark hooded top, dark jeans and dark gloves, has a bare head, and rides a silver bike. Three of our five riders wore a dark top, gloves were black, helmets were black or missing, and the first bike was silver.

## Built

- **A marigold jacket**, the yellow of the game's own sign, with a cream band round the chest and each forearm. The forearms are what a player sees over the handlebars.
- **A cream helmet on every ride**, teal wool gloves on every second one.
- **A painted bike**: teal first. No silver and no black.
- The five people, their faces and their trousers stay, and still change from ride to ride. The jacket is what stays the same.

The jacket is painted over the clothes the figures came in, in the material (`crewMaterial` in `src/render/crew.ts`): folds and seams stay, colours go. It adds no download, no shape and no draw call. Hair that would come through the helmet is pressed down under it. Colours are in `LOOK`; where each jacket ends is in `jacketOf`.

`npm run play:shots -- --closeup` gave black pictures since the picture got its finishing passes. It works again.

![Before above, after below: over the handlebars, from behind and from the front](frq-57-before-after.jpg)

Speed, one run of each build on Valencia Street (`npm run perf -- --only valencia`, M1 Pro, WebGPU, high, other work running): median 13.2 ms before and after, 99th percentile 48 and 44.6 ms, 792 draw calls and 6,035,651 triangles in both. Still 34 MB before the first pedal.

## Left

- The jacket has the cut of the clothes under it, so on one rider it is a close-fitting top with a low neck.
- The bars, the display and the view over them still resemble the reference. Not asked for here.
- No choice of rider or colour in the menu.

## Not tested

Dusk and night, by eye. Whether Matt likes it.
