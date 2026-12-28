# FRQ-18: Less on the screen while riding

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested 2026-12-27. From the player's ask for "a better designed experience"; the parts below are a playtest's reading, to be confirmed ([critique](../critiques/cycle-3-design-and-feel.md), [direction](../design/experience-direction.md)). Requirements: RIDE-2, ROUTE-1. Size: medium. Owners: `game-designer` agent to design, `gameplay-engineer` agent for `src/ui/hud.ts`, `rendering-engineer` agent for the line on the road. Design it together with [FRQ-17](frq-17-first-two-minutes.md): both decide what is on screen in the first minute.

## Request

While moving, the player should look at the street. What is on top of it should be little, large, and there for a reason.

## Today

Commit `de14df6`, the Wiggle by real key presses. Pictures in [the HUD sheet](../critiques/pictures/cycle-3-design-hud.jpg).

Measured from the page: the share of the picture under the ride's cards, and the words on them. The line on the road, the place label and the credits are not counted.

| Window | First frame of a first ride | Riding, key list gone | Most in the next 48 s |
|---|--:|--:|--:|
| 1920 by 1080 | 11%, 76 words | 9%, 50 words | 9% |
| 1440 by 900 | 18%, 76 words | 13%, 48 words | 14% |
| 1280 by 720 | 26%, 76 words | 19%, 48 words | 20% |
| 1280 by 720, larger text | 38%, 76 words | 27%, 48 words | 28% |

The cards are the same size in pixels whatever the window, so a laptop gives up twice the share that a large screen does.

What is there:

| Piece | What it does well | What stands out |
|---|---|---|
| Street name | Looks like a street sign | |
| Stress card | Level, shape, name and the reason, always there | Two or three lines of 13.6 px in the top corner, away from where a rider looks. It changes without drawing the eye. Up to 17 words |
| "Switched off" card | Honest about traffic being off | 16 more words under it, for the whole ride |
| Turn card | Arrow, distance, street | "1.2 mi, about 5 min to go" is on it all the time |
| The line on the road | Easy to follow | Wide, solid and bright. It covers the lane paint, the bike symbols and the crossings that the game wants noticed. At a junction it turns in a sharp corner. About 1.5 to 1 against asphalt by a rough reading |
| Corner map | Turns with the rider | A third way to see the next turn. No mark for the end, the next turn or north |
| A blue triangle over the next turn | | A fourth way. Nothing says what it is |
| Place label | Names what is ahead | Floats over the middle of the road ahead |
| Signal chip | Shape and colour; appears when needed | Shown once for a light the rider was not facing ([BUG-15](../bugs/bug-15-small-truths.md)) |
| Speed, grade, legs | Large and clear | The legs bar almost never moves on the default bike ([FRQ-19](frq-19-hills-you-can-feel.md)) |
| Notes | Kind and exact | Two can show at once, at the bottom, outside the eye-line, for about six seconds |
| "Car behind, 80 ft" | Exactly what a rider wants to know | |

Paused, the cards stay behind the panel ([BUG-14](../bugs/bug-14-panels-over-the-ride.md)).

## Scope

1. **Three kinds of piece.**
   - *Always:* speed, and the next turn with its distance.
   - *On change:* the street's name and stress level. When the level changes, one large line near the top middle says so with its reason, for about four seconds: "Busy from here: no bike lane, 4 lanes". Then it folds to the sign and the badge. One press, "About this street", shows the reason again at any time.
   - *On an event:* the signal chip, "Car behind", notes, the climb ahead.
2. **One note at a time**, in a queue, by rank: what keeps a rider out of trouble first. Teaching notes wait for a stop when they can.
3. **One way to show the turn in the world.** A thinner line, or marks along the lane's edge, that lets the paint show through, follows the curve a rider would take, and is plain against asphalt. The triangle goes, or gets a meaning the player is told.
4. **The corner map earns its place:** the end and the next turn marked, smaller by default, and a setting to turn it off.
5. **Trip distance and time** move to Pause and to stops.
6. **Cards that fit the window:** sized by the window's height, with a setting "Cards: full, light, off". "Light" is the default.
7. **Where the eye is.** Anything that must be read while moving sits in the middle third of the width, above the rider.

## Watch out

- **Missing data is unknown, never calm.** "At least" and the missing facts must stay visible on the badge itself, not only in the folded text.
- **No meaning by colour alone.** The badge keeps its shapes.
- The reason for stress is the product. Folding it away must not mean a rider never reads it: the line on change is larger than today's text, and the check counts whether it showed.
- Never reward dangerous riding: nothing here adds a score, a streak or a speed record.
- Reduced motion: pieces appear and go without sliding; nothing pulses.
- Larger text ([FRQ-23](frq-23-text-and-contrast.md)) at 1280 by 720 is the hard case. Design for it first.
- The line on the road is drawn in the scene: ask the `performance-engineer` agent before changing how.
- A gamepad player and a keyboard player see the same pieces.

## Done when

- At 1280 by 720, riding with nothing happening, the cards cover under a tenth of the picture and hold under 15 words. On a change or an event they may grow, for seconds. [CHORE-13](../chores/chore-13-checks-for-design.md) measures both.
- Never more than one note.
- A person can say, without stopping, what level the street is and when it last changed. A person can see the bike symbol and the crossing paint under the line. **Only a person can show these.**
- `npm run play:menus` passes at its six sizes, with larger text.
- Matt rides with "light" and with "full" and says which he keeps.

## Questions for the player

- While riding, which card do you look at, and which have you never read?
- The line on the road, the corner map, the turn card: which would you keep if you could have only one?
- Would you want the reason for a street's stress said out loud, as a navigation voice does?
