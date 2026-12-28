# FRQ-53: A world map to choose a city from

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested by the player, 2026-12-28. Requirements: RIDE-2, CITY-3. Size: medium. Follows [FRQ-6](frq-6-better-menus.md). Owners: `game-designer` agent to design, `gameplay-engineer` agent to build.

## Request

Make the menu a world map that you choose a city from, with a collapsible menu at the side for the settings and the like.

The two parts are the player's. The details under Scope are a reading of them, to be confirmed.

## Today

Read from the code at commit `47a62ca`; the game was not run for this.

- The title screen is one card over a moving street scene (`src/ui/home.ts`). It holds the city buttons, up to six ways to start, Settings, Controls, and a paragraph on what is invented.
- The cities are three buttons in a row, with nothing to say where they are. Baku ([FRQ-10](frq-10-baku.md)) would be a fourth.
- Choosing a city reloads the page (`move` in `src/ui/main.ts`). That took 2.8 s in one run of an [earlier build](../bugs/bug-10-start-shows-nothing.md).
- The title waits for a whole city to load, even when the player wants another one.
- Settings and Controls are separate panels that replace the title card.

## Scope

1. **The world map is the first screen.** Land and water, drawn in the game's own style, with a named pin for each city in `src/world/cities.ts`. A new city gets its pin from its entry there, with no change to the menu.
2. **Choosing a city** marks its pin and opens a small card: its name and tagline, "Ride again" if there is one, its suggested rides, Plan a route, Wander, and its saved routes and past rides. The city played last is already chosen when the game opens.
3. **A side menu that folds away,** on the map screen: Settings in the groups they have now, Controls, and About (credits, and what is real and what is invented). Folded, it is one labelled button. It starts folded, and the game remembers how it was left.
4. **The same side menu on the pause screen,** beside the street, in place of the separate Settings and Controls panels. "Keep riding", the traffic switches and "End ride" stay where they are.
5. ~~**A list of the cities** beside the map, always there in narrow windows. It does the same as the pins.~~ Built, then taken away on the player's request, 2026-12-28: the cities are only dots on the map. A city out of view waits as a ring at the edge of the window, on its side, so every city can still be pressed on a phone.

**Not asked for here:** a globe that turns, a street map of the world, pins for cities that cannot be ridden, new settings, or a new planner. The planner's own city map stays as it is.

## Watch out

- **One press to ride stays.** With the last city already chosen, focus starts on its main ride button. A new player gets San Francisco chosen, as now.
- **The pins are close together.** All three cities are in North America. With the whole world across a 1,280-pixel window, San Francisco and Saskatoon are about 56 pixels apart; at 390 pixels, about 17, too close to press reliably. Open on the part of the world that holds the cities, or lean on the list. Labels must not overlap.
- **The map must not wait for a city.** It is plain page content, shown before any city pack or 3D scene. That is also part A of [FRQ-25](frq-25-instant-start.md): build them together. The card's ride lengths and "Ride again" need the city's streets today, so the card must make sense before they arrive.
- **Answer every press.** If Ride is pressed before the city is ready, say which city is opening and start when it is. This shares [BUG-10](../bugs/bug-10-start-shows-nothing.md)'s waiting card.
- **Some settings need a street to judge.** Camera, field of view, light and detail change nothing you can see on a world map. Keep them there, say they show in the ride, and let the pause screen be where they are tuned. Units are kept per city, so the menu must say which city it is changing.
- **Keys and gamepad.** Left and right on the map go from city to city; one button goes between the map, the card and the side menu; back folds the side menu. A folded menu holds no focus. Pins are real buttons with names for screen readers, and the chosen one differs by more than colour.
- **Reduced motion:** the map does not glide and the menu does not slide. Larger text must still fit.
- **The outline needs a source.** No Google, Apple or Bing content and no live map service. Natural Earth is the first to try: check its licence with the `data-audit` skill, then record source, date and credit ([ADR 0002](../adr/0002-data-and-licences.md)). Prefer an outline without country borders: the game does not need them, and some are disputed.
- **It costs start-up time.** The `performance-engineer` agent sets the allowance. Proposed: at most 50 KB downloaded for the map, and no later first pedal.
- **Keep what is honest.** The notes on what is invented differ by city. They may move to About, but the card needs a line that leads there. Map credits stay in view.
- **Old saves and links must work:** saved routes and rides, `?city=` and `?ride=`.
- **Shared files.** `src/ui/home.ts`, `settings.ts`, `shell.ts`, `main.ts` and `style.css` are also wanted by FRQ-17, FRQ-23, FRQ-25 and FRQ-44 to FRQ-48. One owner at a time. FRQ-17 wants the title scene to be where the ride begins; with a map there is no title scene, so settle that first.

## Done when

- The game opens on the world map, and every city in `cities.ts` can be chosen from its pin, in any window and wherever the map is dragged.
- From opening, a returning player rides in the last city in one press. A different city takes two: choose, then ride.
- The map can be used before any city pack has finished loading, and choosing another city does not first wait for the last one.
- The side menu opens and folds by mouse, by keys and by gamepad, stays as it was left after a reload, and reaches every setting that exists today.
- Changing a setting from the pause screen still shows on the street at once.
- `npm run play:menus` covers the map, the card and the side menu by keys and by simulated gamepad, and finds nothing cut off or covered in its six window sizes, larger text included.
- `npm run perf:load`, before and after, shows a first pedal no later than today.
- The player says it is better, with the reason.

## Questions for the player

None of these stops the design from starting. The first answer to each is what Scope assumes.

- After you choose a city: a card of its rides on the map, or straight into the city's own title screen as it is now?
- Should the side menu start folded or open? And should it replace Settings on the pause screen too?
- Should the map open on the whole world, or on the part that holds the cities? The whole world leaves most of the screen empty until there are cities elsewhere.
- The moving street behind the title goes away. Do you want it kept somewhere, for example in the city's card?

## Not tested

Nothing here is built or drawn. The pixel distances are worked out from the cities' longitudes on a map with evenly spaced degrees. The 50 KB is a proposal, not a measurement.
