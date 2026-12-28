# FRQ-22: Sound that carries the ride

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md); nobody has listened to it yet. Before: requested 2026-12-27. From the player's ask for "a better designed experience"; the parts below come from reading the code, to be confirmed by ear ([critique](../critiques/cycle-3-design-and-feel.md), [direction](../design/experience-direction.md)). Requirements: RIDE-1, LIFE-1, and "captions or signs for sounds that matter" in [the quality PRD](../prd/02-quality.md). Size: medium, in slices. Owners: `game-designer` agent to choose, `gameplay-engineer` agent for `src/audio`. **First step: Matt listens. Nobody has judged the game's sound by ear** (backlog item 9).

## Request

Half of how a ride feels is heard: effort, speed, what is coming from behind. The game's sound should answer what the player does and tell them what is near.

## Today

Not heard: this session cannot hear. From `src/audio/sound.ts`, everything is made in the game, with no files:

| There is | There is not |
|---|---|
| Wind, louder with speed | Pedalling, a chain, a freewheel that changes with speed |
| A low hum for the city | The motor of the e-bike, which is the default bike |
| Up to four car engines, placed left and right | Brakes, tyres on tracks, grass or a kerb |
| A tick when coasting | Breath or effort on a climb |
| A bump on hitting something | A bell |
| A chime for a found place, a pin and arriving | Signals, streetcars, people, birds in a park, the sea at Ocean Beach |
| One volume slider, and a key to mute | Any sound in the menus; any sound for a turn coming, a note, or going back five seconds |

The pill "Car behind, 80 ft" is a good sign for a sound that matters. Most other sounds have no sign yet, and most signs have no sound.

## Scope

In the order a player would notice:

1. **The bike answers.** Cadence that follows the legs, a motor that rises under load, brakes that match how hard they are held, a freewheel when coasting. This is where effort on a hill is heard ([FRQ-19](frq-19-hills-you-can-feel.md)).
2. **What is near.** A car behind grows as it closes and passes on its side. A streetcar and a bus are their own sounds. Each has its sign on screen already, or gets one.
3. **Cues.** One short sound before a turn, one for a note by its kind, one for a light turning green while waiting, one for going back five seconds. Each has a sign, so none is needed to play.
4. **Places.** A park, a busy street and the shore sound different.
5. **Menus.** A quiet sound on moving and on choosing.
6. **Three sliders:** the bike, the street, and cues and menus.

## Watch out

- **No essential information by sound alone**, and none by a sign alone where a sound would help someone who is not looking.
- No sound makes a fast descent or a close pass exciting. Never reward dangerous riding.
- Sounds stay made in the game where they can be, so the first download stays within its budget. If files are needed, the `performance-engineer` agent gives an allowance first.
- Browsers start sound only after a press. The first sound must not be a burst.
- Reduced motion says nothing about sound, but sudden loud sounds are a comfort matter too: no sound is much louder than the rest.
- `src/audio` sits beside `render`, above `sim`: it reads the ride, and never changes it.

## Done when

- Matt has listened first, with the script in the critique, and said what is missing and what is wrong. This list is then changed to match.
- With the picture hidden, a person can tell pedalling from coasting, a climb from the flat, and which side a car passes on. **Only a person can show this.**
- With the sound off, nothing in play is lost: every sound that matters has its sign.
- Three sliders, kept between sessions. An older save still opens.
- `npm run perf` is no worse.

## Questions for the player

- With sound on, what did you notice first, and what did you miss?
- Should the city be quiet enough to hear the bike, or loud like the real street?
- Music: none, as now, or something quiet on the title screen?

## Resources, added 2026-12-27

If Matt's ears say that sounds made in the game are not enough: recordings, their makers and licences are listed in [research 13](../research/13-realism-resource-library.md#sound). The game that [FRQ-34](frq-34-photoreal-city.md) points to ships 3.7 MB of them. Any recording needs a row in [the ledger](../chores/chore-23-asset-ledger-and-credits.md) first.
