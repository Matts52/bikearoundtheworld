# Cycle 2, traffic and people: turn the street up and down, with people on foot

Goal: in the pilot area, change how much motor traffic, how many cyclists and how many people on foot there are while riding, and have people on the sidewalks and crosswalks. This is [FRQ-3](../frq/frq-3-traffic-and-people-toggles.md), both parts. Other requests were being built at the same time on their own branches, so this record has its own name.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| T-1 | 0 | Three settings, off, light, normal or heavy, that work during a ride | By menu, key and gamepad; kept after a reload |
| T-2 | 0 | Nothing pops in or out near the rider | A test holds an agreed distance |
| T-3 | 0 | Scores and routes do not depend on the settings | A test compares every level; the screen says what is off |
| T-4 | 0 | People on foot, who mostly obey signals | They keep to sidewalks and crosswalks; drivers let them cross |
| T-5 | 0 | Hitting someone goes back and teaches | As with cars, nothing gained |
| T-6 | 0 | Known traffic faults fixed or measured first | Before and after table |
| T-7 | 0 | Whole rides still arrive, on both bikes, among people | Ride tests |

## Design

- **Distances:** no vehicle appears within 130 m of the rider, and none within 130 m goes without fading over 1.5 s. People appear beyond 60 m and fade in; within 110 m they fade out. The farthest go first. A car that is stuck leaves the same way.
- **Levels are input.** The same seed with the same changes at the same moments gives the same streets. Going back after a crash puts back the level of that moment, the saved setting too, and says so.
- **Menus:** the choices sit on the pause screen and in Settings, in the menus of [cycle 2, menus](cycle-2-menus.md), which was built at the same time. A change made while paused shows at once.
- **Keys:** T for motor traffic, Y for cyclists, U for people; D-pad left and right, and the right shoulder button. Each press is one step down, and from off it starts again at heavy.
- **Old saves:** "none" turns all three off. Any other old choice carries over to motor traffic and cyclists.
- **Walking network:** sidewalks, corners and crossings come from the lane graph. A crossing is put on every arm of a junction with more than two, painted or not.
- **Drivers** stop for people on a crossing or stepping out, and wait at the line, not half way round the corner. They no longer turn right across a cyclist beside them.

Assumed, with no count or source behind them: how many vehicles and people there are at each level, walking pace (1.1 to 1.6 m/s), and that 1 person in 20 will cross against a light when the road is clear. Settings says the numbers are assumed.

## Not this cycle

People at bus stops, in groups, with dogs or wheelchairs; people crossing mid-block; a switch for parked cars, which is a question for the player.

## Result

| Item | Result and evidence |
|---|---|
| T-1 | Met. Tests, and a live run in Chrome by key and by a simulated gamepad, with a reload |
| T-2 | Met. Test over five changes of level, 200 simulated seconds |
| T-3 | Met. Test over all four levels. With something off, a card says "The stress level is still the real street's" |
| T-4 | Met. 5,911 crossings in 96 simulated minutes, 29 against the light. A moving vehicle touched someone for 1.6 s in all |
| T-5 | Met. Test. A second hit within 20 s goes back without that person |
| T-6 | Partly: see below. Overlaps, long queues and stops across bike lanes are measured, not cured |
| T-7 | Met. 56 random rides and 3 Wiggle rides among 90 people all arrived; nobody on foot was touched. One slow touch with a car, below |

### Traffic, before and after

`npm run traffic:report`: 80 motor vehicles, 14 cyclists, 8 minutes for each of seeds 1 and 2. "Before" is the build of cycle 1, which had nobody on foot. "After" has 90 people.

| Place | Moving, % | Touching, % of close pairs | Late on red | Stopped over a bike lane, s | Stood over 60 s |
|---|---|---|---|---|---|
| Duboce and Church | 60 > 63 | 0.13 > 0.23 | 2/734 > 1/757 | 0 > 0 | 111 > 50 |
| Market and Octavia | 58 > 58 | 0.27 > 0.28 | 11/1735 > 9/1710 | 17 > 0 | 18 > 12 |
| Valencia and 16th | 74 > 74 | 0.39 > 0.52 | 4/2045 > 5/2098 | 0 > 0 | 3 > 14 |
| Market and Church | 52 > 54 | 0.29 > 0.34 | 6/1101 > 3/1066 | 88 > 112 | 74 > 70 |
| Fell and Divisadero | 72 > 71 | 0.35 > 0.47 | 6/2613 > 13/2504 | 44 > 48 | 0 > 0 |
| Castro and 18th | 63 > 61 | 0.81 > 0.72 | 10/1103 > 3/993 | 0 > 0 | 130 > 154 |

Traffic moves as well as before. Vehicles touch slightly more often at five of the six places. With two seeds, small differences are noise.

**Speed:** production build in a visible Chrome window at 1920 by 1080, 12 seconds on Valencia at 16th, once each. Median 8.3 ms and 99th percentile 10.2 to 10.3 ms with everything off, normal and heavy on WebGPU, and normal on WebGL 2. A simulation step takes 0.6 ms at normal and 1.0 ms at heavy; the budget is 4 ms. Other work was running on the machine.

Measured on: Apple M1 Pro, macOS 27, Chrome, pack `11bfc2807e94`. The 56 random rides ran on pack `3813cb75085b`, just before the places work was merged in; the tests were run again afterwards.

**Joined afterwards** with the rebuilt menus and the new vehicle models, both built at the same time. `npm run check` and `npm run play:menus` pass on the joined version. The table, the 56 rides and the frame times above are from before that and were not measured again.

Not tested: an independent critique, a playtest by a person, a real gamepad, screen readers, a slower laptop, Safari, Firefox, Windows, memory, rides longer than a few minutes at heavy, and any street in person.

Surprises: most contacts in the first whole rides among people were the scripted rider's own fault. It braked late, cut bends and did not look for people where a bike path crosses a sidewalk.
