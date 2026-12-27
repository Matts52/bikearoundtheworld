# Critique, cycle 3, design and feel

Asked for by Matt on 2026-12-27: "some deep investigation of the design and end user feel of the game", by playtesting and by reading best practice, with bugs and requests written for others to build. No code was changed.

Build: commit `de14df6`, pack `sf-wiggle 5cb614006250` and the Saskatoon pack built from it, seed 1, the built game (`npm run build`, `npm run preview`), Chrome 159 without a window, WebGPU, Apple M1 Pro with 32 GB. Mostly 1440 by 900; the tour at 1920 by 1080; small windows where said. No line limit. **The computer was busy throughout (load 11 to 17 on 10 cores), so times may be faster on a quiet one.** Main has since gained the plan for Baku, which changes documents and no code.

Critics: **one session took the playtester's part and a designer's reading, one after the other. It was told not to start other agents, so independence is reduced:** the session that found a thing also ranked it. Skipped: fidelity, safety, QA, code review, performance and the release gate. One finding belongs to the safety critic and waits for them ([BUG-12](../bugs/bug-12-one-way-lanes.md)). No scores: this is not a gate.

**No human played.** A program pressed real keys and looked at pictures and logs. It cannot feel fun, speed or nausea, and it cannot hear. No real gamepad was used.

What follows from this: [the experience direction](../design/experience-direction.md). What was read: [research 8](../research/08-design-and-feel.md).

## What was done

| Session | Did | Result |
|---|---|---|
| The tour | `npm run play:shots -- --tour`, 28 pictures | Passed, no problems logged. Pictures looked at |
| Menus | `npm run play:menus`: every menu by keys and by a simulated gamepad, six window sizes | Passed. Pictures looked at |
| First two minutes | A fresh save. Watched the load, pressed Enter, held W, then tried every key | Every key worked. Timings below |
| The Wiggle, both ways | `npm run play:shots -- --keys --for 420 --every 20`, the way round and `--ride shortest` | The direct way arrived in 400 s. The way round had 78 m left after 420 s |
| Make a route | Typed places, compared three ways, saved, rode, opened the map mid-ride, added a stop, went on | All worked. The ride outlasted the script, so **GPX export and "Change this route" after arriving were not reached** |
| Something goes wrong | Into a parked car; onto grass; straight on at a turn; 180 s of careless riding; an ordinary bike pushed until the legs emptied; wandering; against a one-way street | See findings. **The one-way warning was not reached:** the bike met a parked car first |
| More | Four lights; Saskatoon's first minute; changing city; 1280 by 720, 1024 by 640, 390 by 780; searches; lane counts read from the running game; the share of the screen under cards | See findings |

The scripts and about 300 pictures are in `artifacts/pt`, `artifacts/tour` and `artifacts/menus`, which are not kept in the repository. Four sheets of the pictures that matter are beside this file.

## Measured

| What | Value |
|---|--:|
| Opening the page to the title screen, San Francisco | 3.6 s |
| Of that, the bar standing at 95% | 1.9 s |
| Pressing Enter to riding | 2.3 s |
| So, first pedal if nothing is read | about 6 s |
| Saskatoon: title, then Enter to riding | 2.5 s, 0.1 s |
| Changing city | 2.8 s |
| Holding W from rest to 20 mph | 10 s |
| The key list stays for | 90 m, about 12 s |
| A missed turn to a new line | about 10 s |
| Frame time on both Wiggle rides, median, 99th, worst | 16.7, 16.8, 33.4 ms; no frame over 33 ms |
| Script memory at the end of each | 652 and 661 MB |
| Stopped, of the samples taken every 20 s | 5 of 22 the way round; 4 of 21 direct, with over 60 s at one light on Baker Street |
| Cards over the picture at 1280 by 720, riding | 19%, 48 words; 27% with larger text |

The route cards said "about 5 min" for both ways. The key pilot took 6 min 40 s and more than 7. The pilot is cautious and the estimate does count waiting, so this does not show the estimate is wrong. A person should time it.

## Findings

Ranked by the rules of the `critique-cycle` skill. "Playtest" was seen in play. "Reading" was found in the code or the style sheet and then checked in the running game where it could be.

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| **Blocker, if the safety expert agrees** | Oak and Fell, one-way, three lanes, no bike lane: shown "2 Easy: suits most adults". The method the game cites doubles the lanes of a one-way street, which gives level 4. 10.6 km of streets would rise. The lower-stress way ran 880 m along three-lane Fell | Playtest, then reading | [BUG-12](../bugs/bug-12-one-way-lanes.md). Reproduced by count. Not ruled on |
| Major | Straight on at Steiner on the first ride: the card shows the turn after the missed one for about 5 s, then "Off your line" for about 5 s with no line, then "Turn left on Steiner Street", which is behind, on a four-lane street marked Busy | Playtest | [BUG-9](../bugs/bug-9-turn-around-told-as-left.md) |
| Major | The first ten seconds: empty cards over the loading screen; a bar that stands for 1.9 s; 2.3 s of a still picture after pressing Ride | Playtest | [BUG-10](../bugs/bug-10-start-shows-nothing.md), beside [BUG-1](../bugs/bug-1-slow-first-load.md) |
| Major | The first frame of the first ride: 13 keys at once, six other cards, 76 words, over bare grass between blank walls. The list goes after 12 s and nothing teaches braking before the first stop sign | Playtest | [FRQ-17](../frq/frq-17-first-two-minutes.md) |
| Major | While riding: a fifth of a laptop's picture under cards; the reason for stress in 13.6 px in a corner; four ways to show the next turn; a line that hides the lane paint | Playtest, measured | [FRQ-18](../frq/frq-18-lighter-hud.md) |
| Major | RIDE-1 asks for "hills that feel like hills". A 27% block by the default bike: 7 mph, a full legs bar, a street that looks level. The two ways of the Wiggle take the same time | Playtest, then reading | [FRQ-19](../frq/frq-19-hills-you-can-feel.md) |
| Major | Arrival: the saving that the product exists for is four cells of a table. No picture of the route, no profile, and the main button goes back to the planner | Playtest | [FRQ-20](../frq/frq-20-arrival.md) |
| Major | Text comes in seven sizes under 16 px, the smallest 11.5. "Larger text" is one step of 125%, and the map's names do not grow. Small print was found in cycle 1 as well | Reading, measured | [FRQ-23](../frq/frq-23-text-and-contrast.md); a check in [CHORE-13](../chores/chore-13-checks-for-design.md) |
| Minor | "Found: Wiggle Bike Mural" is drawn in the search list's style: small, white, thin grey edge | Playtest, then reading | [BUG-8](../bugs/bug-8-found-note-style.md) |
| Minor | Held against a parked car the bike crawls at 1 mph for as long as the pedal is down, and nothing says why or how to get free | Playtest, twice | [BUG-11](../bugs/bug-11-held-against-parked-car.md) |
| Minor | "ocean beach" finds a cafe; "the wiggle" finds nothing; "dolores park" finds a church and two toilets first | Playtest | [BUG-13](../bugs/bug-13-search-misses-known-names.md) |
| Minor | Paused, the ride's cards stay behind the panel and are cut by it. "Light" in Settings wraps. A note lands on a label at 390 wide | Playtest | [BUG-14](../bugs/bug-14-panels-over-the-ride.md) |
| Minor | A note about the sidewalk on park grass; a chip for a light that is not the rider's; parked cars facing against a one-way street; tracks that read as roads and lane lines; "Steepest climb: 9%" with no word of where; someone standing in a traffic lane | Playtest | [BUG-15](../bugs/bug-15-small-truths.md). Two parts seen once |
| Minor | At phone size the ride starts and nothing on screen can ride it | Reading; not seen on a device | [BUG-16](../bugs/bug-16-touch-screens.md) |
| Minor | Planner: a blue line hides the stress it was chosen by; no profile; three cards when the three ways are one; the map opened mid-ride leaves the rider at its edge | Playtest | [FRQ-21](../frq/frq-21-route-on-the-map.md) |
| Minor | Sound, by the code: no pedalling, motor, brake or bell; nothing in menus; one slider | Reading. **Not heard** | [FRQ-22](../frq/frq-22-sound.md), after Matt listens |
| Minor | Waiting: red lights of 20 to more than 60 s with nothing to do or look at. Light timings are invented | Playtest | A question for Matt, in the direction |
| Minor | Going back five seconds also undoes a traffic setting changed in that time. Meant by the code | Playtest | A choice for the designer, in BUG-15 |
| Minor | The game is called "Wiggle" on Saskatoon's title screen | Playtest | A question for Matt, in FRQ-17 |

## What works, and must not be lost

- One press from the title to riding, with the focus already on the button.
- Steering help: holding W alone follows the path to 20 mph.
- The teaching notes. "You hit a parked car. Ride about a car door's width, four to five feet, away from them." "That light was red. Wait behind the line: drivers with a green are not expecting you."
- A touch with a car, a cyclist or a person sends the ride back five seconds, and the second time takes them away. There is no failing.
- The route cards' honesty: "The same way as Lower stress here", "Some facts are missing: may be busier".
- "How do we know?", with where each fact came from.
- Shapes and patterns for the levels; the signal chip's shape; "Car behind, 80 ft".
- Reduced motion follows the system's setting.
- Fog and dusk; the streets, houses, trees and junction paint; Saskatoon's river path.
- Frames: steady at the screen's rate on both rides.

## The four riders

Read from the pictures and logs. Where each would stop is a guess from what was on screen.

| Rider | Best moment | Where they would stop |
|---|---|---|
| 1. Exploring from afar. Weighed most | Wandering: the card "To find: Duboce Park, to your left", and the mural ten seconds into the first ride | Not soon. But the reward for finding a place is the weakest thing on screen, and arriving does not show that streets ridden add up. They would drift away after a few rides for want of a reason to come back |
| 2. New to city cycling | The first touch: back five seconds, with a sentence about leaving room | At the missed turn, told to turn left on a busy street for a street behind them. And they are the rider most harmed if Oak Street is "Easy" |
| 3. Game player | Twenty miles an hour within ten seconds of one press | In the first two minutes: a list of 13 keys, no aim, then a minute at a red light. If they reach the hill, it costs nothing |
| 4. Motion-sensitive or low-vision | Reduced motion already on, from the system. Solid cards. Shapes, not colour alone | Reading the reason for a street's stress at 13.6 px, and the map's names at 11.5 px that never grow. **Whether the camera is comfortable was not judged** |

Could a rider tell where to go, who has right of way, and why the street is stressful? Where to go: yes, more ways than needed. Right of way: yes at lights and stop signs, by chip and by note. Why it is stressful: only by reading small text in a corner, or by pressing I.

Was the difference between the two ways of the Wiggle felt? In speed only, for about forty seconds on the steep block. Not in effort, sight or time.

## Disagreements

- **With the quality PRD's budget.** Ten seconds to first pedal is met at about six. BUG-1 already records that the player calls the load unacceptable. This critique adds that the waits are also silent.
- **With FRQ-5 and FRQ-6, "built, waiting for the player".** Both did what they set out to do. What is found here is mostly outside their scope: the first minute, the cards while riding, the hill, the end.
- **Within this critique.** Fewer cards and smaller text both come from "show less". The game's honesty comes from showing more. FRQ-18 keeps every fact one press away and says changes larger than today; whether that is enough is for Matt and the safety expert.
- **Hills against speed.** Matt asked for a faster bike. FRQ-19 asks for a hill that costs something. Both can hold if the flat stays fast; he should say.

## Top three changes

1. **Rule on the one-way streets (BUG-12), and fix the missed turn (BUG-9).** Both are what the game tells a rider to do.
2. **The first minute and the cards while riding, designed as one (FRQ-17, FRQ-18)**, with the two-line fixes that come before it (BUG-8, BUG-10).
3. **The hill and the arrival (FRQ-19, FRQ-20)**: the reason the Wiggle exists, felt on the way and shown at the end.

## Not tested

- Fun, the sense of speed, nausea, and sound. Any real gamepad. Any phone.
- GPX export, importing a GPX, and "Change this route" after arriving.
- The warning for riding against a one-way street.
- Saskatoon beyond its title, its first minute and a change of city.
- A slow connection or a slow computer.
- A screen reader.
- Whether the lane counts, the 27% grade and the light timings match the real streets.
- Each finding was seen in one or two runs, at seed 1.

## Five minutes for Matt

With sound on, a fresh private window, and nothing explained beforehand. Say what you think out loud, or write one line after each step.

1. **Open the game and start the first ride. Do not read anything twice.** When did you first feel you were riding? Was there a moment you did not know what to press?
2. **Ride to the first turn and deliberately go straight on.** What did the game tell you, and did you believe it?
3. **Pause, choose "Ride the Wiggle" again from the title, and this time follow the line to the end.** Then plan the same trip with "Shortest" and ride that. Did your hands, eyes or ears tell you which was the hill? Which would you ride tomorrow?
4. **On the way, ride into the back of a parked car and keep pedalling.** What did you expect to happen?
5. **At the arrival screen, look for ten seconds and then look away.** What did it tell you?
6. **Sound.** What did you hear first? What did you expect to hear and did not?
7. **Comfort.** Any moment the camera made you uneasy? Could you read everything without leaning in?
8. **One word for the first minute, one for the whole ride. Would you ride it again tomorrow, and where?**

His answers outrank everything above.

## Pictures

![The first minutes: loading, title, the wait, the first frame, the Found note, and Saskatoon](pictures/cycle-3-design-first-minutes.jpg)

![While riding: cards at three sizes, the pause panel, the line at a crossing](pictures/cycle-3-design-hud.jpg)

![Things going wrong: a missed turn, a parked car, grass, a one-way street](pictures/cycle-3-design-goes-wrong.jpg)

![The hill, the descent, arrival, and the planner](pictures/cycle-3-design-hills-arrival.jpg)
