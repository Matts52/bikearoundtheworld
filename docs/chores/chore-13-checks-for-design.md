# CHORE-13: Checks for what the design audit found by eye

Status: **built 2026-12-28**, see [Built](#built). Before: open, 2026-12-27. From the [design and feel critique](../critiques/cycle-3-design-and-feel.md), not part of the Baku lifecycle. Owner: the `qa-engineer` agent.

## Why

The audit found its faults by looking at pictures and by doing what the test pilot never does: missing a turn, standing against a car, watching the loading screen. Small print was found by the first playtest too (backlog item 15) and is still there. The critique rule is that a kind of finding seen in two cycles gets a check, not a third fix.

| Found by eye | Why no check saw it |
|---|---|
| Empty cards over the loading screen, and nothing after pressing Ride ([BUG-10](../bugs/bug-10-start-shows-nothing.md)) | Checks wait for the title or the ride before looking |
| The "Found" note in the search list's style ([BUG-8](../bugs/bug-8-found-note-style.md)) | Nothing looks at how a note is drawn |
| "Turn left" for a turn-around ([BUG-9](../bugs/bug-9-turn-around-told-as-left.md)) | The pilot never leaves the line |
| Text of 11.5 to 13.6 px ([FRQ-23](../frq/frq-23-text-and-contrast.md)) | Nothing measures text |
| The ride's cards under a panel ([BUG-14](../bugs/bug-14-panels-over-the-ride.md)) | "Cut off or covering the route" does not include it |
| Search that misses "ocean beach" ([BUG-13](../bugs/bug-13-search-misses-known-names.md)) | No list of searches is kept |
| Seven cards at once on a first ride ([FRQ-18](../frq/frq-18-lighter-hud.md)) | Nothing counts them |

## Scope

Added to `npm run play:menus`, or to a new command beside it if the minute it takes would grow much. A new command goes into `CLAUDE.md` when it exists.

1. **What is on screen while waiting.** Read the page during loading, on the title screen, and in the second after pressing Ride. Fail if any card of the ride is visible before a ride, or if a wait of over a second shows no sign of work.
2. **Text size.** On every screen, at every size already checked, read the size of each visible piece of text. Fail under the floor that FRQ-23 settles.
3. **Contrast.** Work out the ratio for each pair of text and ground colour that the style sheet can produce, and for each map line against the map's ground. Fail under the floors in FRQ-23.
4. **Cards over panels.** Fail if a card of the ride overlaps an open panel.
5. **Cards while riding.** Count the cards and the share of the picture they cover, on a first ride and a later one. Report it; fail over the number FRQ-18 settles.
6. **A wrong turn.** Ride past one turn in each city by real key presses and read the turn card at 2, 5 and 10 seconds.
7. **Held against something.** Ride into a parked car and hold the pedal: a note must come.
8. **Searches.** A list of typed words and the first result expected, for each city, as a test in `src/route`. It starts with the tables in BUG-13 and [BUG-4](../bugs/bug-4-search-misses-letters.md).
9. **Class names.** Fail if one class name in `src/ui/style.css` is used for two unlike things. A simple form: every class that a note's kind can take is listed, and no other rule may use that name alone.

The scripts used for the audit are a starting point. They are in `artifacts/pt`, which is not kept in the repository; the critique lists what each did.

## Done when

- Each check fails on commit `de14df6`, where the fault is, and passes once its bug or request is done. A check that cannot fail is not a check.
- The whole run still takes about a minute, or the new part is its own command.
- `npm run check` does not need a browser, as now.

## Watch out

- Checks 2 to 5 measure; they do not judge. A screen can pass them all and still be hard to read. Only a person can say.
- A check that counts cards must not push the design toward hiding what a rider needs: stress with its reason, and missing facts, stay reachable in one press.
- One owner at a time for `scripts/menus.ts`.

## Built

A new command, `npm run play:looks`, 99 to 127 seconds on a busy machine, beside `play:menus`, which takes 52. The parts that need no browser are in `npm run check`.

| # | Check | Where | Its fault, put back |
|--:|---|---|---|
| 1 | From the press on a city until the ride: no card of the ride, and never a second without words of what goes on | `play:looks` | A card on the world map; the wait with its words left out |
| 2 | Every visible text is 16 px or more | `play:looks` | Small print of 13 px |
| 3 | Text to its ground 4.5 to 1, large text 3 to 1, edges of switches and choices 3 to 1, over the worst picture that can lie behind a see-through ground | `play:looks` | Fainter grey; a switch with no edge |
| 3 | Lines of the small map to its ground, 3 to 1 | `tests/looks.test.ts` | Fainter lines |
| 4 | No card of the ride with a panel open | `play:looks` | The cards left on when paused |
| 5 | At 1280 by 720 with nothing happening: under a tenth of the picture, under 15 words (FRQ-18) | `play:looks` | Four more cards |
| 6 | A wrong turn | Void: cycle 9 took away routes and turn cards | |
| 7 | Held against a wall with a real key: the bike comes away within five seconds. No note is due any more, for the bars go round by themselves | `play:looks`; many places in `tests/game.test.ts` | What it meets stops the bike, and the bars stay as they are |
| 8 | 76 searches in four cities | `tests/search.test.ts` | See [BUG-13](../bugs/bug-13-search-misses-known-names.md) |
| 9 | A word for a state never has a rule of its own, and no rule fits two unlike things | `tests/looks.test.ts` | `.found`, `.plain p`, and the help over the city |

`npm run play:looks -- --prove` puts each fault of the browser's checks back and fails if its check stays quiet. All eight were seen on 2026-12-28, in 46 seconds. The faults are put into today's game and not taken from commit `de14df6`, whose screens are gone.

**What the checks found when they were built, all fixed:** the help over the city from above ("Choose a place, or click anywhere") had never been visible, because it shared the class name `hint` with the first rider's keys, the same kind of fault as BUG-8; text of 10.6 to 15 px on every screen; switches and choices without an edge; the speed's unit and the credit at 3.5 to 1 over a white picture, now on a darker ground.

**What it does not say.** Text that lies on the picture itself has no ground to work out. The command prints the four least contrasts of one picture and does not fail on them: the next street is another picture. The text sizes are those of the page, not of the names drawn in the city. A wide window, larger text and a phone are looked at in Saskatoon only, unless `--city` says otherwise.
