# BUG-10: The start shows empty cards, then nothing

Status: fixed in [cycle 9](../cycles/cycle-9-photoreal.md): the world map shows first. Before: open, found by playtest 2026-12-27 ([critique](../critiques/cycle-3-design-and-feel.md)), not reported by the player. Severity: medium. Two small faults in the first ten seconds of every session. It does not make loading faster: that is [BUG-1](bug-1-slow-first-load.md). Owner: `gameplay-engineer` agent.

## What happens

**1. Empty cards over the loading screen.** While the bar stands at "Painting the road", the ride's cards appear with nothing in them: an empty street-name box, two blank pills, an empty speed card with only "Legs", a blank square where the corner map goes, and a dark pill at the bottom. They stay until the title screen comes. Seen at 3.0 s; the title came at 3.6 s.

**2. Nothing after pressing Ride.** Press "Ride the Wiggle". The menu goes, the view jumps to the start of the ride and stands still. No word, no bar, no cards. The ride begins 2.3 s later. "Ride this" in the planner took 2.0 s the same way, and "End ride" took about 3.5 s to bring the title back.

**Expected:** nothing of the ride shows before a ride. A press that takes more than a second says it was heard and shows that work is going on ([research 8](../research/08-design-and-feel.md): Nielsen's one-second limit).

## To reproduce

1. `npm run build`, `npm run preview`, open the address in a new private window.
2. Watch the corners of the loading screen as the bar nears its end.
3. Press Enter on the title screen and count.

Pictures 1 and 3 in [the first-minutes sheet](../critiques/pictures/cycle-3-design-first-minutes.jpg).

## Measured

Commit `de14df6`, built game, Chrome without a window, WebGPU, 1440 by 900, no line limit, empty save, a busy computer. One run each.

| What | Seconds |
|---|--:|
| Opening the page to the title screen, San Francisco | 3.6 |
| The bar standing at 95% | 1.9 |
| Pressing Enter to riding, San Francisco | 2.3 |
| "Ride this" in the planner to riding | 2.0 |
| Opening the page to the title screen, Saskatoon | 2.5 |
| Pressing Enter to riding, Saskatoon | 0.1 |
| Changing city from the title screen | 2.8 |

Saskatoon's ride starts where its title scene is, which is why it is quick. That suggests a cheap gain for San Francisco: [FRQ-17](../frq/frq-17-first-two-minutes.md) asks for the title scene and the first ride to share a place.

## Why

- `src/ui/main.ts` line 87 adds the cards to the page, and line 91 hides them inside the frame loop. The first frame is the long one, so the page is painted once with the cards showing.
- `go` in `src/ui/main.ts` line 50 calls `shell.wait()`, which puts up an empty layer (`src/ui/shell.ts` line 52), then waits for `game.begin`.

## Why no check caught it

`npm run play:menus` and `npm run play:shots` wait for the title or the ride before they take a picture. `npm run perf:load` measures the time and not what is on screen during it.

## Done when

- No part of the ride's cards is visible while loading or on the title screen. A check takes a picture, or reads the page, at "Painting the road" ([CHORE-13](../chores/chore-13-checks-for-design.md)).
- Within 0.1 s of pressing a button that starts or ends a ride, the screen shows it was pressed. If the ride is not there within 1 s, a card names what is being started, for example "The Wiggle: Market Street to the Panhandle", with a moving bar.
- The same card serves "Ride this", "Ride it again", "End ride" and a change of city.
- Larger text and reduced motion are honoured: with reduced motion the bar steps and does not slide.
- `npm run perf:load` is no slower.

## Not tested

A slow connection, where the first wait is much longer. Whether the bar's last step can be split so it keeps moving: that belongs to BUG-1.
