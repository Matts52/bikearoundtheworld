# Bugs

Something the game does wrong today. A bug says what happens, what should happen, how to see it, why, and how we would know it is fixed. A wish for something new is a [feature request](../frq/README.md). Work nobody plays is a [chore](../chores/README.md).

| ID | Bug | Found by | Severity | Status |
|---|---|---|---|---|
| [BUG-1](bug-1-slow-first-load.md) | The first loading screen is far too slow | Matt, in play | High | open, partly better |
| [BUG-2](bug-2-heights-below-sea-level.md) | Ground at or below sea level is read as "no data" | Reading the code | Blocks Baku | open, latent |
| [BUG-3](bug-3-low-land-drawn-as-sea.md) | Land lower than 0.7 m is drawn as sea | Reading the code | Blocks Baku | open, latent |
| [BUG-4](bug-4-search-misses-letters.md) | Search cannot find names with ə or ı | Reading the code, then run | Blocks Baku | open, latent |
| [BUG-5](bug-5-street-signs-wrong-capitals.md) | Street signs write Azerbaijani names with the wrong capital I | Reading the code, then run | Medium | open, latent |
| [BUG-6](bug-6-tunnel-streets-on-the-surface.md) | A street in a tunnel is drawn on the surface | Reading the code | Low | open, latent |
| [BUG-7](bug-7-two-way-bikeway-one-direction.md) | A two-way bikeway on a one-way street serves one direction only | Reading the code | Blocks Baku | open, latent |
| [BUG-8](bug-8-memory-grows-as-you-ride.md) | Memory grows as you ride: about 50 MB a kilometre | Measurement | High | open; cause found, a fix tried from outside the game |
| [BUG-9](bug-9-ground-painting-stalls-frames.md) | Painting the ground stalls frames | Measurement | Medium | open |
| [BUG-10](bug-10-garbage-while-riding.md) | Riding makes 102 MB of garbage a second | Measurement | Medium | open |
| [BUG-11](bug-11-people-on-foot-cost.md) | People on foot cost a twentieth of every frame | Measurement | Low | open |
| [BUG-12](bug-12-graphics-memory.md) | The graphics card holds 650 to 880 MB | Measurement | Medium | open |
| [BUG-13](bug-13-tile-slices-overrun.md) | Tile work overruns its slice | Measurement | Low | open |
| [BUG-14](bug-14-uneven-simulation-steps.md) | Simulation steps are uneven, and the worst sits at the budget | Measurement | Low; evidence mixed | open |

**Latent** means the fault is in the code and cannot be met in San Francisco or Saskatoon as they are built today. Each of these would show in Baku. BUG-2 to BUG-7 belong to [the Baku lifecycle](../cycles/baku-lifecycle.md), stage A.

BUG-8 to BUG-14 were found by measuring the game as built ([research 8](../research/08-performance-investigation.md)) and happen today in San Francisco. They belong to [FRQ-17](../frq/frq-17-world-class-speed.md), world-class speed, which has the order to take them in.

## Life of a bug

`open` > `in cycle N` > `fixed`, with the test or the measurement that shows it, or `not a bug` with the reason. A bug found by reading the code says so, and says whether anyone has seen it happen.

To add one: copy the headings of an existing file, take the next number and add a row above. Numbers are never reused.
