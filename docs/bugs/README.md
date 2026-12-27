# Bugs

Things that are wrong, as against things that are wanted ([requests](../frq/README.md)) or missing from the tools ([chores](../chores/README.md)). A bug says what happens, how to see it, why, and how we know it is fixed. Reported by the player, or found by measurement and marked so.

| ID | Bug | Found by | Severity | Owner | Status |
|---|---|---|---|---|---|
| [BUG-1](bug-1-slow-first-load.md) | The first loading screen is far too slow | The player, 2026-12-26 | High | With [FRQ-12](../frq/frq-12-instant-start.md) | open; partly better |
| [BUG-2](bug-2-memory-grows-as-you-ride.md) | Memory grows as you ride | Measurement, 2026-12-27 | High | `rendering-engineer` agent | open; cause found, fix tried from outside |
| [BUG-3](bug-3-ground-painting-stalls-frames.md) | Painting the ground stalls frames | Measurement, 2026-12-27 | Medium | `rendering-engineer` agent | open |
| [BUG-4](bug-4-garbage-while-riding.md) | Riding makes 102 MB of garbage a second | Measurement, 2026-12-27 | Medium | One slice per owner | open |
| [BUG-5](bug-5-people-on-foot-cost.md) | People on foot cost a twentieth of every frame | Measurement, 2026-12-27 | Low | `rendering-engineer` agent | open |
| [BUG-6](bug-6-graphics-memory.md) | The graphics card holds 650 to 880 MB | Measurement, 2026-12-27 | Medium | `rendering-engineer` agent | open |
| [BUG-7](bug-7-tile-slices-overrun.md) | Tile work overruns its slice | Measurement, 2026-12-27 | Low | `rendering-engineer` agent | open |
| [BUG-8](bug-8-uneven-simulation-steps.md) | Simulation steps are uneven, and the worst sits at the budget | Measurement, 2026-12-27 | Low; evidence mixed | `traffic-engineer` agent | open |

BUG-2 to BUG-8 come from the [performance investigation](../research/07-performance-investigation.md) and belong to [FRQ-11](../frq/frq-11-world-class-speed.md), which has the order to take them in.

**Life of a bug:** `open` > `in cycle N` > `fixed`, with the measurement that shows it, or `not a bug` with the reason. Numbers are never reused. To add one: copy the headings of an existing file, take the next number and add a row above.
