# Cycle 1: ride the Wiggle, empty

Status: proposed, not started.

Goal: ride an empty but true Wiggle, from Market Street to the Panhandle, and learn whether the platform and data hold up.

No traffic, scores or menus yet. If the bare street is not worth riding, those will not save it.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| W-1 | 0 | Pack builder: ground, buildings, roads for the pilot area | One command builds it from pinned downloads; two builds are byte-identical; it prints measured, inferred and unknown counts |
| W-2 | 0 | Streets from data (gate G2) | osm2streets and SUMO `netconvert` compared on the same 10 hard junctions; one chosen with pictures; lanes right at 8 of 10 |
| W-3 | 0 | Rideable ground (gate G3) | 10 sampled blocks within 1 percentage point of grade; no steps or holes along the route |
| W-4 | 0 | Drawing at speed (gate G1) | Frame budget met on the reference machine, on both backends' targets, by the `perf-check` skill |
| W-5 | 0 | A bike that climbs | At equal power, the direct hill and the Wiggle differ in time as a power calculation predicts, within 5% |
| W-6 | 0 | Keyboard and gamepad, chase camera | Ride end to end without leaving the road by accident; reduced-motion setting works |
| W-7 | 1 | Bikeways drawn by class | Valencia, 15th to 19th, shows separated kerbside lanes; sharrows do not look like lanes |
| W-8 | 0 | Run and screenshot commands, and a skill named run-game that documents them | An agent can start the game, ride a recorded path and save pictures with one command |

Start with W-2 and W-4 as spikes: they can sink the plan.

## Not this cycle

Traffic, people, stress scores, routes, saving, sound, menus.
