# FRQ-17: A first two minutes that teach by doing

Status: partly in [cycle 9](../cycles/cycle-9-photoreal.md): keys shown on the first ride, no tutorial. Before: requested 2026-12-27. From the player's ask for "a better designed experience"; the parts below are a playtest's reading, to be confirmed ([critique](../critiques/cycle-3-design-and-feel.md), [direction](../design/experience-direction.md)). Requirements: RIDE-1, RIDE-2, EXPL-1. Size: medium. Continues backlog item 15, "a livelier first two minutes". Owners: `game-designer` agent to design, `gameplay-engineer` and `rendering-engineer` agents to build.

## Request

A new player should know what to do, and want to go on, within two minutes, without reading a list.

## Today

Commit `de14df6`, a fresh save, real key presses. Pictures in [the first-minutes sheet](../critiques/pictures/cycle-3-design-first-minutes.jpg).

| When | What the player meets |
|---|---|
| 0 to 3.6 s | A bar. It stands still for the last 1.9 s, with empty cards over it ([BUG-10](../bugs/bug-10-start-shows-nothing.md)) |
| Title | Good: a street scene, one clear button with the focus on it, a tagline. One press starts the ride |
| The press | 2.3 s of a still picture and no word |
| First frame | A path over bare grass between two blank walls, beside the streetcar's ramp. Over it: the street's name, a stress card, a turn card, a note "Steepest climb: 9%", the speed card, a corner map, a place label, and **a list of 13 keys** |
| 0 to 12 s of riding | Holding W reaches 20 mph, and steering help keeps the path. The key list goes after 90 m, all at once, and does not come back |
| About 10 s | **The best moment: the mural on the left, and "Found: Wiggle Bike Mural".** The note is the worst drawn on the screen ([BUG-8](../bugs/bug-8-found-note-style.md)) |
| About half a minute | The first thing to decide: a stop sign at Church Street. Nothing has said how to brake since the list went |

Nothing says what the aim is, apart from the tagline on the title. The keys for looking behind, for "about this street" and for going back five seconds are the game's best ideas, and they are three rows in a list that is gone before they are needed.

For comparison, Saskatoon's first frame is a riverside path under trees, and its ride starts 0.1 s after the press, because its title scene is where the ride begins.

## Scope

1. **A first view worth riding into.** Start the suggested ride somewhere that looks like the city, facing something: the mural, or the park. Make the title scene the same place, so the press needs no second wait, as in Saskatoon. The `rendering-engineer` agent looks at the blank walls and the dark strips of track across the grass at the ramp.
2. **The aim in one line.** As the ride starts, where the turn card is: where you are going and what the line means. For example "To the Panhandle, 1.2 mi. The blue line is the lower-stress way." Four seconds, or until the first pedal.
3. **One prompt at a time, when it is needed.** In place of the list:

   | Prompt | Shown when | Goes when |
   |---|---|---|
   | Pedal | The ride starts | The player pedals |
   | Steer | The first bend is near, if steering help is off | They steer |
   | Brake | The first stop sign or red light is 40 m ahead | They stop |
   | Look behind | A car is first close behind | They look |
   | About this street | The stress level first changes | They open it, or 8 s |
   | Map, pause | The first stop of more than 3 s | They open either, or they move |
   | Go back 5 seconds | After the first touch. The game already does this by itself | |

   Each names the player's own key or pad button, with its shape. Each is shown once and remembered in the save. The other keys are learned from Pause, where the full list stays.
4. **"Show the hints again"** in Settings, and a line in Pause that names the three keys used least so far.
5. **The first find lands.** A proper note, the place's name on the corner map, and the sound that exists for it.
6. **A goal for the first ride that is not only "arrive".** The `game-designer` agent proposes one with the `creative-design` skill, for example "find three places on the way". It must not reward speed.

## Watch out

- One press from the title to riding stays, and the time to first pedal must not grow. Parts 1 and 5 touch the scene: they need an allowance from the `performance-engineer` agent.
- A prompt is never the only way to learn something that keeps a rider out of trouble: stop signs and lights still teach by their own notes.
- Prompts sit in the middle third, above the rider, never over the road ahead. With larger text they still fit at 1280 by 720.
- Reduced motion: no sweeping camera at the start; prompts appear and go without sliding.
- A returning player sees none of this. A player on a gamepad never sees a key's name.
- Never reward dangerous riding: no prompt praises speed, and the brake prompt comes before the line, not after it.
- The tagline and the notes on what is real and what is invented stay on the title.

## Done when

- A fresh save never shows more than one prompt at once, and never the list of 13, unless the player opens Controls.
- A check starts a fresh ride and finds each prompt at its moment, by keys and by a simulated gamepad.
- From opening the page, a first pedal is possible within the budget in [the quality PRD](../prd/02-quality.md), and no press goes unanswered for a second.
- A person who has never seen the game pedals within 5 s of the ride appearing, stops at the first stop sign, and after two minutes can say what the game is for. **Only a person can show this.**
- Matt says the first two minutes are better, with the reason.

## Questions for the player

- Should the first ride start at the mural, at Duboce Park, or where it does now?
- Is a goal such as "find three places" welcome, or is arriving enough?
- The game is called "Wiggle" in both cities, and "the Wiggle" is also one ride in San Francisco. Keep the name, or is it the ride's name only?
