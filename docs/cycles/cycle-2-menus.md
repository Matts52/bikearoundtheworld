# Cycle 2, menus: get to a ride quickly

Goal: build [FRQ-6](../frq/frq-6-better-menus.md): get to a ride, a kept route or a setting quickly, in any window, by keys or by gamepad.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| M-1 | 0 | Home screen: ride again, your routes and rides | New player rides in one press; a returning one rides a saved route in two; older saves open |
| M-2 | 0 | Planning by name | From and To take streets, crossings and places in the pack; short cards, details on request |
| M-3 | 0 | Settings in groups, with controls of our own | Every change shows at once, traffic too; keys and labels still work |
| M-4 | 0 | Pause | "Keep riding" first, traffic beside it, "End ride" apart |
| M-5 | 0 | Any window size | Nothing cut off or covering the route, from 390 to 1280 wide and with larger text |
| M-6 | 1 | Split `src/ui/main.ts` by screen | One file a screen |

## Design

- **Controls:** the browser's own radio buttons, checkboxes and sliders, drawn our way, so keys and screen readers keep their meaning.
- **Search:** `src/route/search.ts`, from the city pack alone. With nothing typed it lists the places, so a gamepad can plan too.
- **Ride again:** rides now keep their route. Older ones are matched from the places they passed.
- **One search:** [cycle 2, places](cycle-2-places.md) was built at the same time, with a search box of its own. Joined here: From and To find its places as well as crossings, and its Find a place box is gone. Its kinds, stories, record dates and "Go here" on the map stay. Choosing only To starts at Market Street, and the game says so.
- **Traffic during a ride:** less takes the farthest away first; more comes in out of sight. With traffic off, the ride says so. Joined later with [cycle 2, traffic and people](cycle-2-traffic-and-people.md): three choices instead of one, whoever is near fades, and going back five seconds now does bring back the level of that moment, as FRQ-3 asks.
- **Settings** sit beside the street, not over it. Comfort comes before Picture, not last, so it is in view without scrolling.

## Not this cycle

- A switch for people, and one each for cars and cyclists: added when FRQ-3 was joined in.
- A third route card (FRQ-2), a choice of city (FRQ-1).

## Result

| Item | Result | Evidence |
|---|---|---|
| M-1 | Met | `npm run play:menus`, tests |
| M-2 | Met | The same. Crossings whose nearest rideable point is on another street, at the map's edge, are left out |
| M-3 | Met | The same; `tests/menus.test.ts` for traffic |
| M-4 | Met | Keys and simulated gamepad |
| M-5 | Met | Six window sizes, checked by measurement and by looking |
| M-6 | Met | `src/ui` |

Critique: `docs/critiques/cycle-2-menus.md`.

Measured on: Apple silicon Mac, macOS 27, Chrome without a window, seed 1. The critics saw pack `3813cb75085b`, before places were joined in. All checks were run again after that, on pack `11bfc2807e94`; the critics have not seen the joined version.

**Not tested:** a real gamepad, a screen reader, touch, Safari, Firefox, and any person. FRQ-6 asks for a real gamepad and for the player's own verdict, so it stays open until then.

**Surprises:** parks that run off the map, the Panhandle among them, were never places, so the destination named on the title screen could not be found.
