# Design: the whole experience

Status: a proposal, 2026-12-27. Not a run of the `creative-design` skill: this is a direction drawn from one playtest and from published guidance, for the `game-director` agent and Matt to accept, change or refuse. **One session played, read and wrote it; nothing here is built, accepted, or judged by a person.** Evidence: [the critique](../critiques/cycle-3-design-and-feel.md) and [research 8](../research/08-design-and-feel.md).

## The question

- **Moment:** Matt asked for "a deep investigation of the design and end user feel", and "how we should be refactoring this whole game to a better designed experience".
- **Goal:** when someone opens the game for the first time, within ten minutes they have ridden a real street, felt why one way is easier than another, and want to try a way of their own. Kinds of fun: discovery, and getting better at something real. The need: to feel able.
- **What pulls against what:**
  - Honesty against a clear screen. The game tells the truth at length: reasons, unknowns, what is invented. That is its character, and it is also seven cards and small print.
  - Realism against pace. Matt found the realistic bike too slow, and a real red light lasts a minute.
  - Teaching against nagging.
  - Reward against the rule never to reward dangerous riding.

## What the game already is, and must stay

These are why it is worth improving. Each was seen working.

- One press from the title screen to riding.
- It never fails the player. A touch sends the ride back five seconds with a kind sentence about what to do next time.
- It says what it does not know: "at least", "by what is known", "assumed", and a table of where each fact came from.
- Levels differ by shape and pattern as well as colour. Cards over the picture have a solid ground.
- Reduced motion follows the system's setting and switches off the widening view and the bobbing marker.
- Streets, houses, trees, people and the paint at junctions look good, and frames are steady.
- Finding the mural in the first ten seconds.

## Six principles

Each says what changes. None asks for less truth.

| | Principle | Today | So |
|--:|---|---|---|
| 1 | **The street is the screen.** While moving, the picture carries the meaning; cards speak when something changes | Up to seven cards, four ways to show the next turn, the reason for stress in a corner at 13.6 px, a thick line over the lane paint the game wants noticed | [FRQ-18](../frq/frq-18-lighter-hud.md) |
| 2 | **One thing at a time.** One prompt, one note, one main button | 13 keys at once, then none. Four equal buttons on arrival | [FRQ-17](../frq/frq-17-first-two-minutes.md), [FRQ-20](../frq/frq-20-arrival.md) |
| 3 | **Every press is answered**, at once, and a wait says it is working | 2.3 s of nothing after "Ride". A bar that stands still. A bike held against a car with no word | [BUG-10](../bugs/bug-10-start-shows-nothing.md), [BUG-11](../bugs/bug-11-held-against-parked-car.md), [BUG-1](../bugs/bug-1-slow-first-load.md) |
| 4 | **The body knows before the number does.** Slope, effort and speed are seen and heard | A 27% block looks level and costs nothing by e-bike. 35 mph is a number | [FRQ-19](../frq/frq-19-hills-you-can-feel.md), [FRQ-22](../frq/frq-22-sound.md) |
| 5 | **End on the reason.** A ride ends by showing what the choice of route cost and saved | The right facts, in a table and small print | [FRQ-20](../frq/frq-20-arrival.md), [FRQ-21](../frq/frq-21-route-on-the-map.md) |
| 6 | **True, and at a size people read.** What the game says about a street is its product | Wide one-way streets scored too low. A wrong instruction after a missed turn. Seven sizes of text under 16 px | [BUG-12](../bugs/bug-12-one-way-lanes.md), [BUG-9](../bugs/bug-9-turn-around-told-as-left.md), [FRQ-23](../frq/frq-23-text-and-contrast.md) |

## The first ten minutes, as they should go

| Minute | Today | Aim | Work |
|---|---|---|---|
| 0 | A bar that stalls with empty cards over it; a title after 3.6 s | A title in about 2 s, with a bar that keeps moving | BUG-1, BUG-10 |
| 0 | One press, then 2.3 s of a still picture | One press, and the ride is there, because the title scene is where the ride begins | FRQ-17 part 1 |
| 0 to 1 | Bare grass between walls. 13 keys and six cards | Somewhere that looks like the city. One line of aim, then "pedal", then nothing but the road | FRQ-17, FRQ-18 |
| 1 | The mural, and a note in the wrong style | The mural, a proper note, a sound, its name on the corner map | [BUG-8](../bugs/bug-8-found-note-style.md), FRQ-22 |
| 1 to 2 | A stop sign, with braking never taught | "Brake" appears before the line, once | FRQ-17 part 3 |
| 2 to 4 | Level 2 turns to level 3 in the corner card | The change is said once, large, where the eye is: "Busy from here: no bike lane, 4 lanes". Then it folds to the badge | FRQ-18 |
| 3 | A missed turn: about ten seconds, then "turn left" for a street behind | Told at once. A way on ahead if there is one; if not, "turn around when it is clear" | BUG-9 |
| 4 to 6 | The hill costs nothing and looks level | The climb is announced with its profile, seen, heard and paid for | FRQ-19, FRQ-22 |
| 5 to 7 | A red light of up to a minute with nothing to do | The same wait, with something to look at: who has the green and why. The designer decides whether a "shorter lights" setting belongs under Comfort | FRQ-18, a question below |
| 7 | "You made it", a table, four buttons | The route drawn, one sentence of what the choice cost and saved, one next step | FRQ-20 |
| 8 to 10 | The planner: a blue line over the stress colours | The other way shown beside the one ridden, with its stress and its climb along the line | FRQ-21 |

## Screen by screen

| Screen | Keep | Change | Drop |
|---|---|---|---|
| Loading | The words for each step | A bar that never stands still; nothing of the ride showing | |
| Title | One press to ride; the street behind; the notes on what is invented | The scene is the ride's start. Small print at a readable size. A word for touch screens ([BUG-16](../bugs/bug-16-touch-screens.md)) | |
| Riding | Speed; the next turn; the signal chip with its shape; "Car behind"; kind notes; going back five seconds | Stress as a badge that speaks on change. One note at a time. A thinner line that shows the paint under it. A profile when a climb is near | The list of 13 keys. The legs bar when it has nothing to say. Trip distance and time while moving |
| Pause | "Keep riding" first; the traffic switches; "End ride" set apart | The ride's cards hidden ([BUG-14](../bugs/bug-14-panels-over-the-ride.md)). The three keys used least | |
| About this street | The table of facts and where each came from | Larger text | |
| Planner | Typing places; honest cards; things to watch for, with reasons; the legend's patterns | The route keeps its stress colours. A profile. One card when the ways are the same. Search that finds what the game names ([BUG-13](../bugs/bug-13-search-misses-known-names.md)) | |
| Arrival | Every fact on it; the warning before riding for real | A map, a profile, a sentence, one main button | Three of the four buttons as equals |
| Settings | Groups; changes that show at once; Comfort near the top | Text size in steps to 200%. Three sound sliders. "Show the hints again" | |

## What the code needs, so this is cheap

For the `architect` agent to judge. None changes a layer.

1. **One scale for text** in `src/ui/style.css`: a few named sizes, used everywhere, and a size setting that multiplies them. Class names that say which part they belong to, so two parts cannot share one by accident (BUG-8).
2. **The ride's cards as a list**, each with a place, a rank and a rule for when it shows, in place of fixed cards that are each switched on and off in `src/ui/hud.ts`. Then "one note at a time", "light or full" and the count in [CHORE-13](../chores/chore-13-checks-for-design.md) are settings and not rewrites.
3. **One queue** for notes and prompts, with kinds, ranks and "shown once" kept in the save.
4. **The rider's heading given to the router** when a new line is asked for (BUG-9).
5. **A waiting card** in `src/ui/shell.ts` that any slow step can use (BUG-10).
6. **`src/ui/main.ts` and `src/app/game.ts` are long and hold many things.** Several items here touch the same lines. Give each file one owner at a time, as the project rule says.

## Order of work

A suggestion for the `game-director` agent. The Baku lifecycle runs beside this and shares some files.

| When | What | Why |
|---|---|---|
| First, before anything else | The safety expert rules on [BUG-12](../bugs/bug-12-one-way-lanes.md). Matt plays the five-minute script in the critique | One is route advice. The other is the only way to learn whether any of this is right |
| Then, small and separate | BUG-8, BUG-10, BUG-9, BUG-14 | An hour to a day each, and all in the first minutes |
| Cycle A: the ride reads well | FRQ-17 and FRQ-18 designed together, then FRQ-23 and CHORE-13 | They share `src/ui/hud.ts` and the style sheet. The checks keep it from sliding back |
| Cycle B: the ride feels like riding | FRQ-19, then FRQ-22 | Needs Matt's ear and his view on the e-bike first |
| Cycle C: the reason for the ride | FRQ-20, FRQ-21, BUG-13 | The arrival and the planner share the map and the profile |
| When someone has the file anyway | BUG-11, BUG-15, BUG-16 | Small |

Files more than one item wants:

- `src/ui/hud.ts`: FRQ-17, FRQ-18, FRQ-19 part 3.
- `src/ui/style.css`: BUG-8, BUG-14, FRQ-23.
- `src/app/game.ts`: BUG-9, BUG-11, BUG-15.
- `src/route/search.ts`: BUG-13 here, and [BUG-4](../bugs/bug-4-search-misses-letters.md) and [FRQ-14](../frq/frq-14-names-in-two-languages.md) for Baku.
- `src/route/stress.ts`: BUG-12 here, and [BUG-7](../bugs/bug-7-two-way-bikeway-one-direction.md) for Baku. Both are about one-way streets.
- `src/sim/bike.ts`: FRQ-19 here, and [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) for Baku changes what a hill is made from.

## Still a guess

- That fewer cards is better for Matt. He may like the information.
- That a hill should cost more on the e-bike. He asked for a faster bike.
- That one minute at a red light is too long to do nothing. It is what the street is like.
- That the first ride should have a goal beyond arriving.
- The name: the game is "Wiggle" in Saskatoon too.
- Everything about sound, which nobody has heard.
- Touch screens: build riding by touch, or say plainly that a keyboard or a gamepad is needed.

Each has a question for the player in its request. The five-minute script in the critique asks the most important ones first.
