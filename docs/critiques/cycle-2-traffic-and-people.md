# Critique, cycle 2, traffic and people

Build: branch `complete-frq3-pr-54ed5823`, pack `11bfc2807e94`, seed 1, Apple M1 Pro, Chrome, WebGPU and WebGL 2. **Independence was reduced: the builder wrote this.** No other critic was run, because the player had not asked for more agents. No human has played it.

## Findings

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| Blocker | Random rides: a right-turning car cut across a cyclist beside it | Ride checks | Fixed: drivers follow the cyclist to the corner |
| Major | Drivers leaning out to pass a cyclist could mount the sidewalk | Contact report | Fixed: held to the lane |
| Major | Someone on foot stood for minutes facing a stopped rider | Contact report, ride checks | Fixed: they walk round |
| Major | No warning of people where a bike path crosses a sidewalk | Ride checks | Fixed: "People ahead" |
| Minor | A car and the rider ending a standoff at the same moment touch at walking pace: 1 in 56 rides | Ride checks | Open |
| Minor | Queues over 60 s at Duboce and Church, Market and Church, and Castro and 18th | Traffic report | Open, as before |
| Minor | Cars stop over bike lanes at Market and Church, and Fell and Divisadero | Traffic report | Open, as before |
| Minor | Turned up from off, the nearest blocks stay empty until people and cars arrive from farther away | Pictures | Kept: the price of nothing popping in |
| Minor | Going back undoes a change made in the last seconds, which may surprise | Reading the code | Kept: the request asks for it, and a note says so |

## Scores

Not given: the builder should not score the build. The final gate's three changes included people on foot, now there to be judged.

**Decision:** ready for the player to try. Before a release to others: the `cycling-safety-expert` agent on the yielding lessons and warnings, and a person riding among people for ten minutes.
