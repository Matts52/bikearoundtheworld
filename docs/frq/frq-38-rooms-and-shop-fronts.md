# FRQ-38: Rooms behind windows, and real shop fronts

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirements: CITY-1, EXPL-1. Owner: `rendering-engineer` agent. Size: medium. After [FRQ-37](frq-37-each-citys-own-buildings.md) part C.

**2026-12-28, after the player said the buildings do not look great:** the grid of coloured blocks that stood for shop goods is gone. Shops are cafes, shelves, clothes or offices, chosen by chance and not by the map's trade, with things in the window. Glass reflects softer houses and trees, and walls carry patches, stains and splashed dirt. Shading only. The wall wear is faint. Part 2 as written below is not built.

![Before on the left, after on the right: Canal Street, Haight Street, Broadway Avenue](frq-38-before-after.jpg)

## Request

Windows you can look into, and shops that look open.

## Today

A pane is a dark colour, sometimes a blind, with a little reflection, and a warm light at dusk (`walls` in `src/render/buildings.ts`). Every shop has the same dark glass front. Names are real, from OpenStreetMap, in one typeface on one kind of board.

## Scope

1. **Rooms by trick.** One flat pane that a shader turns into a box with back wall, floor, ceiling and sides (interior mapping). About a dozen rooms a city, with curtains and blinds in front. Lit at dusk.
2. **Shop fronts by trade.** The map says cafe, laundry, bicycle shop or grocer. A dozen fronts: door, glass, base, awning, and a few things in the window.
3. **Signs that differ.** Boards, letters on glass, blade signs, a neon or two at dusk. A dozen open typefaces, drawn as distance fields so they are sharp at any distance.
4. **Glass that reflects** the photographed sky ([FRQ-35](frq-35-light-and-sky.md)) and, near by, the street opposite in rough shape.

## Resources

- Typefaces from [Google Fonts](https://github.com/google/fonts) under the [OFL](https://openfontlicense.org/). The reference uses about 40, among them Alfa Slab One, Anton, Bebas Neue, Lobster, Pacifico and Righteous. A dozen is enough here.
- Room surfaces: WoodFloor, Carpet, Tiles and Wallpaper sets at [ambientCG](https://ambientcg.com/), CC0.
- Interior mapping is an old and well described method (Joost van Dongen, 2008). Its page did not answer when checked today.

## Watch out

- **The name on record stays the name.** Style is invented, words are not. No logos.
- Shops close. The date of the record stays one press away.
- Nothing lit may be taken for a signal: no red or green light at signal height near a junction.
- No people at the windows of homes.

## Done when

- Riding down Valencia Street and Broadway Avenue, no two neighbouring shops look the same.
- Every name shown is the map's, letter for letter, in every typeface used, with é and ñ.
- No more than one more draw call a tile, and the card's time is on record.

## Not tested

Whether the picture holds when a rider looks along a wall, where this trick is weakest.
