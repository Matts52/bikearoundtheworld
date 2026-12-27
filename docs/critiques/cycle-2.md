# Critique, cycle 2

Build judged: `89668e4`, pack `3813cb75085b`, seed 1, Apple M1 Pro, Chrome, WebGPU. Three critics who did not build it, working apart: code review, cycling safety, playtest from pictures.

Skipped: fidelity and route advice, because no street, sign, score or word changed; QA, whose part here was the automated tests; performance, which **the builder measured, so it is not independent**. No human has played this build.

## Findings

No blockers. "Fixed" means changed by the builder and covered by a test or a new picture; the critics did not look again.

| Severity | Finding: place, expected, shown | Found by | Outcome |
|---|---|---|---|
| Major | Wheels of cars, vans and buses jumped each time the stored angle wrapped, up to 105 degrees on a bus | Code | Fixed, test |
| Major | Indicators showed 38 to 50% of the old area from ahead and behind on cars | Safety, code | Fixed, test: at least the old 450 square cm at both ends |
| Major | Nothing tested how large the lamps are | Safety | Fixed, test |
| Major | Bus trim broken: a stripe in dashes, slivers through panels, doors dark only below the windows | Playtest, safety | Fixed, pictures. The stripe is no longer amber, which could pass for a lamp |
| Major | Backpack stood off the back and its straps ended in mid-air | Playtest | Fixed, pictures |
| Minor | Other cyclists vanished beyond 170 m | Code, safety | Fixed: a simple figure is drawn as far as the simulation goes |
| Minor | A new ride gave cyclists the clothes of the last one | Code | Fixed, no test |
| Minor | Wheels turned for one frame on pausing | Code | Fixed, test |
| Minor | Two tests checked less than their names said | Code | Fixed |
| Minor | Mirrors reached up to 7 cm past the box you can hit | Safety | Reduced to 5 cm at most, test |
| Minor | Torn lamps, light through seams, the van's overhanging top, sawtooth hems, trousers like shorts over leggings, barred headlamps | Playtest | Fixed, pictures |
| Minor | A mannequin's face | Playtest | Improved: smaller glasses and nose, a mouth. Still plain |
| Minor | Posing cyclists makes many short-lived objects each frame | Code | Reduced: only cyclists within 55 m are posed, colours are kept. The rest is in the backlog |
| Minor | Dark vans with dark glass are hard to make out | Playtest | Backlog |

## Disagreements

None. Two critics found the small indicators separately.

