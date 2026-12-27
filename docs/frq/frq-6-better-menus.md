# FRQ-6: A better menu experience

Status: built in [cycle 2](../cycles/cycle-2-menus.md), 2026-12-26; waiting for the player's verdict and a real gamepad. "Today" below is the version before. Requirement: RIDE-2 (keyboard or gamepad; comfort settings).

## Request

A better menu experience. What exactly feels wrong was not said, so the list below is a reading of the screens, to be confirmed.

## Today

| Screen | What stands out |
|---|---|
| Title | Three clear choices. The last ride is one line of text you cannot press. Saved routes are not mentioned |
| Plan a route | Starts with "click a street"; you cannot type a place. Once a route is found, saved routes sit at the bottom of a long panel, under the watch list |
| Map | At 1280 by 720 the legend covers part of the route. Below 800 px wide the layout is not done (both in the [backlog](../backlog.md)) |
| Settings | One list of twelve mixed items in the browser's plain controls. Traffic waits for the next ride; the rest does not |
| Pause | Five buttons in a row that wraps, with "End ride" looking like the rest |
| Arrival | The fullest screen: compares both ways and lets you change, repeat or swap the route |

Past rides are saved, but no screen lists them. Menus can be used by gamepad, though only a simulated one has been tried.

## Scope

1. **Home screen.** "Ride again" for the last route, your saved routes and past rides one step away, then the Wiggle, Plan and Wander. A city choice appears when there are two ([FRQ-1](frq-1-saskatoon.md)).
2. **Planning.** "From" and "To" boxes with search ([FRQ-4](frq-4-places-and-landmarks.md)), beside clicking the map. Route choices as short cards, with details on request; there will be three with [FRQ-2](frq-2-richer-san-francisco.md).
3. **Settings in groups:** ride, traffic and people, picture, sound, comfort. Every change shows at once.
4. **Pause.** "Keep riding" first, quick switches for traffic and people ([FRQ-3](frq-3-traffic-and-people-toggles.md)), and "End ride" set apart.
5. **Any window size.** Fix the legend and the narrow layout.
6. **One style.** Our own switches, lists and sliders, matching the cards and buttons that already look right.

Steps 3 to 5 need no other request and could go first.

## Watch out

- Every screen works with keyboard alone and gamepad alone, with the focus always visible. Controls of our own must keep the labels that screen readers use. Check with larger text and reduced motion.
- Starting a ride must not get slower: today it is one press from the title screen.
- Keep the notes on what is real and what is invented, the warning before riding a route for real, and the map credits.
- Settings, routes and rides already saved must still open.
- `src/ui/main.ts` holds nearly every screen in one function. Split it by screen first, with no change in behaviour.

## Done when

- From the title screen, a new player starts a ride in one press, and a returning player opens a saved route in two.
- A player who has not seen it before finds how to turn traffic off without help.
- Every screen is used from end to end by keyboard and by a real gamepad, and nothing is covered at 1280 by 720.
- The `playtest` skill and the player both say it is better, with the reason.

## Questions for the player

- What annoyed you most: finding things, the look, planning a route, or something else?
