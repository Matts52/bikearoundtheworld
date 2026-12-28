# BUG-23: Simulation steps are uneven, and the worst sits at the budget

Status: better in [cycle 9](../cycles/cycle-9-photoreal.md); worst step about 5 ms, over the budget of 4. Before: open, found by measurement 2026-12-27 ([research 9, finding 10](../research/09-performance-investigation.md#10-the-simulation)). Severity: low. **The evidence is mixed; read "Measured" before acting.** Owner: `traffic-engineer` agent. Size: medium. Part of [FRQ-24](../frq/frq-24-world-class-speed.md).

## What happens

A step of traffic and people is cheap in the middle and several times dearer now and then. The budget in [the quality PRD](../prd/02-quality.md) is 4 ms a step at normal traffic.

## Measured

Four minutes of a rider carried across San Francisco, 7,200 steps, outside the browser, by the thread's own processor time. Same code, two sittings.

| | Middle | 99th | Worst | Steps over 4 ms | Memory collected |
|---|--:|--:|--:|--:|--:|
| **Calmer machine (load 7).** Normal traffic, 6 m/s | 0.9 ms | 1.8 | **4.0** | 0 | 130 times, 67 ms |
| Heavy traffic, 6 m/s | 1.7 ms | 2.4 | 5.5 | 3 | 218 times, 94 ms |
| Normal traffic, 11 m/s | 0.8 ms | 1.3 | 1.9 | 0 | 86 times, 40 ms |
| **Busier machine (load 12 to 36).** Normal traffic, 6 m/s | not kept | not kept | **26.6** | 4 | 135 times, 236 ms |
| Heavy traffic, 6 m/s | not kept | not kept | 15.8 | 84 | 219 times, 390 ms |

**The long steps of the busier sitting did not come back on the calmer one.** Processor time should not count time spent waiting for other programs, but on a machine that full it counts a processor made slower by them. So the 16 and 27 ms steps may be the machine. In the browser, on a 75 second ride, the simulation's worst frame was 2.0 to 2.4 ms.

What holds in both sittings:

- The worst step at normal traffic is at the budget with nothing to spare, and heavy traffic goes over it.
- A step makes enough garbage for memory to be collected every one to three seconds.
- Deciding what each vehicle does is 32 to 35% of step time, people on foot 13 to 18%, moving vehicles 13 to 15%. The slowest steps are led by people (`People.step`, up to 2.8 ms) or by deciding (`decide`, up to 2.5 ms).

## To reproduce

`node scripts/probes/sim.ts`. Half a minute. It prints the slowest steps with their parts, by processor time and by the clock.

## Where to start

1. **Settle the evidence.** [CHORE-17](../chores/chore-17-a-simulation-benchmark.md) on a quiet machine, three runs. If the worst step stays near 4 ms, this is about room and garbage, not stalls.
2. **Find what a slow step does that a fast one does not.** The same step numbers are slow on every run (690, 4232, 5938): it follows the ride, not chance. Likely many people starting to cross at once, or a queue forming.
3. **Stop making garbage in a step**: slice 2 of [BUG-19](bug-19-garbage-while-riding.md). `Traffic.step` builds maps, lists and text keys afresh each time.
4. The larger change, vehicles and people as plain arrays of numbers, is [RQ-7](../research/10-performance-open-questions.md#rq-7-can-the-simulation-run-without-making-garbage-and-off-the-pages-thread).

## Done when

- On a quiet, named machine: the worst step at normal traffic is under 2 ms and at heavy under 4 ms, in both cities, three runs.
- Memory is collected fewer than ten times in the four minutes.
- **Behaviour is unchanged:** `npm run check` passes with no test edited, the same seed gives the same traffic, and `npm run traffic:report` prints the same counts.

## Not tested

A quiet machine. Saskatoon. The step inside the browser at heavy traffic. Whether a long step is ever seen as a late frame by the player: the bike steps at 60 a second and traffic at 30, and one late step of 5 ms fits in a frame.
