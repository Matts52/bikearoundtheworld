# Bugs

Something the game does wrong today. A bug says what happens, what should happen, how to see it, why, and how we would know it is fixed. A wish for something new is a [feature request](../frq/README.md). Work nobody plays is a [chore](../chores/README.md).

| ID | Bug | Found by | Severity | Status |
|---|---|---|---|---|
| [BUG-1](bug-1-slow-first-load.md) | The first loading screen is far too slow | Matt, in play | High | partly: the first screen is up in under a second since [cycle 9](../cycles/cycle-9-photoreal.md); the city still takes about 10 s or more |
| [BUG-2](bug-2-heights-below-sea-level.md) | Ground at or below sea level is read as "no data" | Reading the code | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-pipeline.test.ts` |
| [BUG-3](bug-3-low-land-drawn-as-sea.md) | Land lower than 0.7 m is drawn as sea | Reading the code | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-picture.test.ts` |
| [BUG-4](bug-4-search-misses-letters.md) | Search cannot find names with ə or ı | Reading the code, then run | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-words.test.ts` |
| [BUG-5](bug-5-street-signs-wrong-capitals.md) | Street signs write Azerbaijani names with the wrong capital I | Reading the code, then run | Medium | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-picture.test.ts` |
| [BUG-6](bug-6-tunnel-streets-on-the-surface.md) | A street in a tunnel is drawn on the surface | Reading the code | Low; blocked downtown | fixed in every city in [cycle 3, downtown](../cycles/cycle-3-downtown.md); paths too, for a city that asks, in [cycle 5](../cycles/cycle-5-baku-a.md) |
| [BUG-7](bug-7-two-way-bikeway-one-direction.md) | A two-way bikeway on a one-way street serves one direction only | Reading the code | Blocks Baku | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/baku-pipeline.test.ts` |
| [BUG-8](bug-8-found-note-style.md) | The "Found" note wears the search list's style | Playtest | Low | closed: that screen is gone since [cycle 9](../cycles/cycle-9-photoreal.md) |
| [BUG-9](bug-9-turn-around-told-as-left.md) | After a missed turn, the new line needs a turn-around and says "Turn left" | Playtest | High | closed: no routes since [cycle 9](../cycles/cycle-9-photoreal.md) |
| [BUG-10](bug-10-start-shows-nothing.md) | The start shows empty cards, then nothing | Playtest | Medium | fixed in [cycle 9](../cycles/cycle-9-photoreal.md): the world map shows first |
| [BUG-11](bug-11-held-against-parked-car.md) | Held against a parked car, the bike crawls and nothing says why | Playtest | Low to medium | fixed in [cycle 9](../cycles/cycle-9-photoreal.md): the bike slides along cars and walls |
| [BUG-12](bug-12-one-way-lanes.md) | Wide one-way streets are scored as if half as wide | Playtest, then reading the code | High: route advice | fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |
| [BUG-13](bug-13-search-misses-known-names.md) | The place search misses names the game itself uses | Playtest | Low to medium | fixed in [cycle 11](../cycles/cycle-11-many-hands.md), `tests/search.test.ts` |
| [BUG-14](bug-14-panels-over-the-ride.md) | The ride's cards show behind and beside open panels | Playtest | Low | closed: new screens in [cycle 9](../cycles/cycle-9-photoreal.md) |
| [BUG-15](bug-15-small-truths.md) | Small things that say or show the wrong thing | Playtest; two parts seen once | Low each | five of six parts closed in [cycle 11](../cycles/cycle-11-many-hands.md); the streetcar tracks at Duboce are open |
| [BUG-16](bug-16-touch-screens.md) | On a touch screen the ride starts and cannot be ridden | Reading the code; not seen on a device | Low for now | open; touch controls written in [cycle 9](../cycles/cycle-9-photoreal.md), never tried on a device |
| [BUG-17](bug-17-memory-grows-as-you-ride.md) | Memory grows as you ride: about 50 MB a kilometre | Measurement | High | the growth is fixed in [the Baku lifecycle](../critiques/baku-round-2.md), `tests/memory.test.ts`; the long rides are still to be measured |
| [BUG-18](bug-18-ground-painting-stalls-frames.md) | Painting the ground stalls frames | Measurement | Medium | better in [cycle 9](../cycles/cycle-9-photoreal.md): worst paint 11.8 ms, was 21; still over 8 ms at times |
| [BUG-19](bug-19-garbage-while-riding.md) | Riding makes 102 MB of garbage a second | Measurement | Medium | better in [cycle 9](../cycles/cycle-9-photoreal.md): a traffic step makes half to a quarter of the garbage; the whole frame not re-measured |
| [BUG-20](bug-20-people-on-foot-cost.md) | People on foot cost a twentieth of every frame | Measurement | Low | better in [cycle 9](../cycles/cycle-9-photoreal.md): 0.70 to 0.30 ms of script for drawing them |
| [BUG-21](bug-21-graphics-memory.md) | The graphics card holds 650 to 880 MB | Measurement | Medium | ground pictures fixed in [cycle 9](../cycles/cycle-9-photoreal.md) (477 to 660 MB, now about 110); the total is worse: [BUG-46](bug-46-memory-over-budget.md) |
| [BUG-22](bug-22-tile-slices-overrun.md) | Tile work overruns its slice | Measurement | Low | open; see the file |
| [BUG-23](bug-23-uneven-simulation-steps.md) | Simulation steps are uneven, and the worst sits at the budget | Measurement | Low; evidence mixed | better in [cycle 9](../cycles/cycle-9-photoreal.md); worst step about 5 ms, over the budget of 4 |
| [BUG-24](bug-24-san-francisco-houses-in-saskatoon.md) | San Francisco's houses in Saskatoon | Matt; cause from the code | High | fixed in [cycle 9](../cycles/cycle-9-photoreal.md), `tests/fronts.test.ts` |
| [BUG-25](bug-25-a-garage-every-three-metres.md) | A garage and a front door every three metres | Pictures, then counted | Medium | fixed in [cycle 9](../cycles/cycle-9-photoreal.md), `tests/fronts.test.ts` |
| [BUG-26](bug-26-bare-ground-beside-saskatoon-streets.md) | Lawns drawn as concrete, up to 6.5 m wide | Pictures, then counted | Medium | fixed in [cycle 9](../cycles/cycle-9-photoreal.md), no test of its own |
| [BUG-27](bug-27-yellow-lines-on-service-lanes.md) | A double yellow line down service lanes | Pictures, then counted | Medium | fixed in [cycle 9](../cycles/cycle-9-photoreal.md), no test of its own |
| [BUG-28](bug-28-the-bay-has-no-surface.md) | The bay has no surface, and nothing stops a rider at the shore | Reading the survey | Blocks downtown | fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |
| [BUG-29](bug-29-private-cars-on-market.md) | Private cars drive on Market Street, where they are not allowed | Reading map tags | Blocks downtown | fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |
| [BUG-30](bug-30-tower-heights-are-the-median.md) | A tower on a wide base gets the height of its base | Reading the records | Major downtown | fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |
| [BUG-31](bug-31-bridges-and-freeways-lie-on-the-ground.md) | In San Francisco, bridges dip and freeways are missing | An earlier critique | Major | fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md) |
| [BUG-32](bug-32-route-cards-in-feet.md) | Route cards in a metric city say feet | An agent, in the running game | Medium | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/unknown-screen.test.ts` |
| [BUG-33](bug-33-exported-ride-comes-back-short.md) | An exported ride can come back cut short | An agent, with a test | High | fixed in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/round-trip.test.ts` |
| [BUG-34](bug-34-crossing-told-at-a-stop.md) | A stop in mid-block, or an imported ride, tells of the next crossing far too early | An agent, with a test | Medium | closed: no route directions since [cycle 9](../cycles/cycle-9-photoreal.md) |
| [BUG-35](bug-35-bikeway-shares-green-with-crossed-cars.md) | A bikeway's green light is also the green of the cars it crosses | An agent, in the running game | High | fixed in [cycle 11](../cycles/cycle-11-many-hands.md), `tests/crossings-held.test.ts`: 124 of 561 ways, by name, cross cars that are never all held |
| [BUG-36](bug-36-crossing-from-a-street-in-baku.md) | In Baku, a rider who crosses from a street is not always told when the cars are held | An agent, by riding 320 routes | High | closed in [cycle 11](../cycles/cycle-11-many-hands.md) but for what is under Still open |
| [BUG-37](bug-37-badge-says-no-bike-lane.md) | In Baku, the badge says "No bike lane on the map" where the map has one | An agent; cause from the code | Medium | closed: the badge is gone since [cycle 9](../cycles/cycle-9-photoreal.md) |
| [BUG-38](bug-38-assumed-lanes-jump-in-baku.md) | In Baku, an assumed number of lanes jumps from one block to the next | An agent; cause from the code | Low | fixed in [cycle 11](../cycles/cycle-11-many-hands.md), `tests/baku-pack.test.ts` |
| [BUG-39](bug-39-raised-sidewalk-beside-baku-track.md) | A raised sidewalk drawn between cars and cycle track on Azərbaycan Avenue | An agent, beside a photo | Medium | fixed in [cycle 11](../cycles/cycle-11-many-hands.md) |
| [BUG-40](bug-40-small-north-gate-may-be-shut.md) | The Old City's small north gate is drawn open and may be shut | An agent, beside a photo | Medium | fixed in [cycle 11](../cycles/cycle-11-many-hands.md) |
| [BUG-41](bug-41-cutting-a-bend-takes-you-off-the-bike.md) | In Baku, cutting a bend of a path takes you off the bike | An agent, in the running game | Medium | fixed in [cycle 9](../cycles/cycle-9-photoreal.md): nothing takes the rider off the bike |
| [BUG-42](bug-42-freezes-just-after-the-start.md) | The game freezes for seconds just after a ride starts | Measurement | High | open; the first picture no longer freezes since [cycle 11](../cycles/cycle-11-many-hands.md), one frame of 100 to 125 ms is left, a cold driver not tested |
| [BUG-43](bug-43-street-things-are-not-solid.md) | The bike rides through mailboxes, sheds, steps and planters | Reading the code | Medium | fixed in [cycle 11](../cycles/cycle-11-many-hands.md) but for sign posts, bikeway posts, tree guards and things in parks |
| [BUG-44](bug-44-shop-floors-are-too-low.md) | Shop floors are 3 m high in New York, and long fronts on a slope get a tall blank base | Pictures | Medium | fixed in [cycle 11](../cycles/cycle-11-many-hands.md) |
| [BUG-46](bug-46-memory-over-budget.md) | At high, New York holds 1.5 GB on the graphics card | Measurement | High | open; script's second copy halved in [cycle 12](../cycles/cycle-12-smooth-fast-riding.md), 1,177 to 508 MB; the card is still over budget and fills sooner |
| [BUG-45](bug-45-things-appear-late.md) | Trees, cars and the rider show as plain shapes until their files arrive | Pictures | Medium | open |
| [BUG-47](bug-47-flame-towers-wrong-shape.md) | The Flame Towers do not look like the ones in Baku | Matt, in play | High | fixed, `tests/baku-picture.test.ts` and pictures beside dated photos |
| [BUG-48](bug-48-starting-a-city-blocks-six-seconds.md) | Starting a city does about six seconds of work on the page's thread | Measurement | High | open; about 6 s became 2.4 to 3.2 in [cycle 11](../cycles/cycle-11-many-hands.md), the target is 1.5 |
| [BUG-49](bug-49-the-cast-downloads-before-the-first-pedal.md) | The whole cast downloads, and its sheets are built on the thread, before the first pedal | Measurement | Medium; high within BUG-1 | open, mostly done in [cycle 11](../cycles/cycle-11-many-hands.md): 11 to 13 MB less before the first pedal |
| [BUG-50](bug-50-sights-as-plain-blocks.md) | The sights of San Francisco, New York and Saskatoon are plain blocks | Matt, in play | High | fixed for 28 sights, `tests/sights.test.ts`; others are still blocks |
| [BUG-51](bug-51-parked-cars-face-the-traffic.md) | Parked cars face the traffic, and stand along medians | Matt, in play | High | fixed, `tests/parked-cars.test.ts` |
| [BUG-52](bug-52-nutrien-tower-missing.md) | Nutrien Tower is missing, and its neighbour is a block of flats | Matt, in play | High | fixed, `tests/sights.test.ts` and pictures beside dated photos |
| [BUG-53](bug-53-baku-not-photoreal.md) | Baku does not look like a photograph of itself; the ground of every city could stay without its photographs | Matt, in play | High | fixed, `tests/surfaces-read.test.ts`, `tests/green.test.ts`; what is left is listed |
| [BUG-54](bug-54-dragging-is-janky.md) | Dragging with the mouse is janky, on the bike and over the city | Matt, in play | High | fixed, `tests/game.test.ts` and `tests/flight.test.ts`; Matt has not tried it yet |
| [BUG-55](bug-55-stopped-screens-draw-at-full-rate.md) | Stopped screens are drawn at full rate: paused costs 38 to 43% of a core, the 2D map 99.9% | Measurement | Medium; sharpest piece of FRQ-58 | fixed in [cycle 10](../cycles/cycle-10-quiet-when-stopped.md) |
| [BUG-56](bug-56-the-river-is-not-level.md) | The South Saskatchewan River is not level: it climbs banks and swells 17.6 m | Matt, in play; then measured | High | fixed in Saskatoon in [cycle 11](../cycles/cycle-11-many-hands.md), `tests/river.test.ts`; San Francisco's lakes are BUG-61 |
| [BUG-57](bug-57-near-and-far-water-disagree.md) | Near water and far water are two different waters; far goes white against the sun | Matt, in play; then pictures | High | fixed in [cycle 11](../cycles/cycle-11-many-hands.md): rivers were painted as asphalt |
| [BUG-58](bug-58-riding-fast-works-the-machine-hard.md) | Riding fast makes the machine work far harder than standing on the same street: 118% of a core against 70% | Matt, in play; then measured | High | open; slow frames mended in [cycle 12](../cycles/cycle-12-smooth-fast-riding.md), worst 28 to 20 ms; 92% of a core at speed, was 103, where 75 is the aim |
| [BUG-59](bug-59-hard-work-near-landmarks.md) | The machine works hard near landmarks | Matt, in play; then measured | High; partly reproduced | open: riding up is no heavier than a street, standing costs by the number of objects ([research 17](../research/17-smooth-fast-riding.md)); which landmark, and riding or standing? |
| [BUG-60](bug-60-a-lane-over-the-cycleway-in-baku.md) | A car lane is drawn over the cycleway beside Zərifə Əliyeva Street | A test of the merged cycle; counted | Medium | open |
| [BUG-61](bug-61-lakes-that-are-not-level.md) | Lakes in San Francisco are not level | Measurement, by the builder of the level river | Medium | open |
| [BUG-62](bug-62-houses-before-government-house.md) | Six low houses hide Government House from the seafront street | The builder of the landmark, beside a photo of 2024 | Medium | open |
| [BUG-63](bug-63-traffic-after-the-held-crossings.md) | Holding cars at bikeways made some junctions worse, and a step dearer | `npm run traffic:report` and `perf:sim`, by the builder | Medium | open |
| [BUG-64](bug-64-search-stalls-when-first-opened.md) | The first press on the search box stalls the page | Measurement, by the builder | Low | open |
| [BUG-65](bug-65-water-brown-after-dark.md) | Water looks brown after dark | Pictures, by the builder | Low | open |
| [BUG-66](bug-66-street-things-depend-on-loading-order.md) | A hydrant may stand or not by the order in which tiles arrive | Reading the code, in review; not seen | Low | open |
| [BUG-67](bug-67-second-sky-photograph-never-shown.md) | The second photograph of the sky was never shown | Pictures, by the builder | Medium | fixed 2026-12-29 |
| [BUG-68](bug-68-five-tests-fail-in-the-full-run.md) | Five tests of people and street things fail when every sample is tried | `npm run test:all`; the same before cycle 12 | Medium | open |
| [BUG-69](bug-69-automatic-never-steps-down.md) | Automatic picks a heavy picture for a weak computer and never steps down | Matt's aim for a modest Windows laptop; then measured on a slowed Mac | High | mended in [cycle 12](../cycles/cycle-12-smooth-fast-riding.md); to be tried on Windows |
| [BUG-70](bug-70-southeast-saskatoon-lights-limits-and-zones.md) | Southeast Saskatoon: lights, limits and zones that are missing or old | `fidelity-auditor` agent, cycle 13 | Medium | open |
| [BUG-71](bug-71-southeast-saskatoon-ground-and-buildings.md) | Southeast Saskatoon: ground and buildings that are off | `fidelity-auditor` agent, cycle 13 | Low to medium | open |

**Latent** means the fault is in the code and cannot be met in San Francisco or Saskatoon as they are built today. Each of these would show in Baku. BUG-2 to BUG-7 belong to [the Baku lifecycle](../cycles/baku-lifecycle.md), stage A. BUG-6 left that list on 2026-12-27: the Broadway and Stockton tunnels are downtown.

BUG-8 to BUG-16 come from the [design and feel critique](../critiques/cycle-3-design-and-feel.md) of 2026-12-27, commit `de14df6`. They can be met in San Francisco today. A program played, not a person.

BUG-17 to BUG-23 were found by measuring the game as built, commit `de14df6` ([research 9](../research/09-performance-investigation.md)). They happen today in San Francisco. They belong to [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed, which has the order to take them in.

BUG-48 and BUG-49 were found by measuring commit `cc9c5ec`, after the photoreal cycle ([research 14](../research/14-the-start-after-photoreal.md)). With BUG-42 they are the three causes of the slow start the player reported as [BUG-1](bug-1-slow-first-load.md); [FRQ-25](../frq/frq-25-instant-start.md) holds the plan around them.

BUG-55 was found by measuring commit `70fb678` at rest ([research 15](../research/15-what-the-machine-does-when-the-player-stops.md)), after the player asked about system load on 2026-12-28. It belongs to [FRQ-58](../frq/frq-58-no-work-the-player-cannot-see.md).

BUG-56 and BUG-57 came from Matt's words of 2026-12-28 — "the water has a lot of messed up areas" — pinned down in pictures and in the Saskatoon pack ([research 16](../research/16-saskatoon-and-baku-truer-to-life.md)). They belong to [FRQ-63](../frq/frq-63-water-that-lies-flat.md), water that lies flat.

BUG-58 and BUG-59 came from Matt's words of 2026-12-28 — "the game works extremely hard when the rider is moving fast and it also works extremely hard when near landmarks" — and were measured the same day at commit `27c1978` with `scripts/probes/near-and-fast.ts`. The first was reproduced in every run; for the second, landmarks cost no more than busy streets when standing. They belong to [FRQ-24](../frq/frq-24-world-class-speed.md). On 2026-12-29, at commit `a793119` on a quiet machine, [research 17](../research/17-smooth-fast-riding.md) found where the work goes, with BUG-46's memory, and set the order of fixes.

BUG-24 to BUG-27 are why "every city looks the exact same", in the player's words of 2026-12-27, commit `8ec54dc`. They can be met today, mostly in Saskatoon, and can be mended without any photograph. They belong to [FRQ-34](../frq/frq-34-photoreal-city.md), wave 1.

BUG-32 and BUG-33 came out of building Baku, are in every city, and were fixed in [cycle 5](../cycles/cycle-5-baku-a.md). They were called BUG-8 and BUG-9 on that branch until it met this list.

BUG-36 to BUG-41 come from the [second critique of Baku](../critiques/baku-round-2.md) and are left for after its first release.

BUG-60 to BUG-66 are what cycle 11 found and did not mend ([record](../cycles/cycle-11-many-hands.md)).

## Life of a bug

`open` > `in cycle N` > `fixed`, with the test or the measurement that shows it, or `not a bug` with the reason. A bug found by reading the code says so, and says whether anyone has seen it happen.

To add one: copy the headings of an existing file, take the next number and add a row above. Numbers are never reused.
