# Backlog

Ordered. The `game-director` agent moves items into a cycle.

1. Matt keeps playing and says what is wrong. First answer: "make the bike faster", done
2. People on foot, and yielding to them at crosswalks: done in [cycle 2](cycles/cycle-2-traffic-and-people.md). Left: an independent look, people at stops and in groups, and whether parked cars get a switch
3. Kerb lines and street widths from the city's own kerb data, instead of inferred ones. It would also bring back the median trees of Octavia, Guerrero, Divisadero and Market
4. Opening car doors as something to ride clear of
5. Slow Streets: show them, and decide how they count for stress. Several cross the larger map
6. Streetcars that move, and tracks that catch a wheel
7. Buses with routes and stops
8. Junction by junction review of the ten hard places against dated photos, and how bikeways really end there
9. Gamepad and sound checked by someone with a pad and ears, menus too: FRQ-6 waits for it, and for Matt's verdict
10. Exploration rewards beyond the filled-in map (EXPL-1). Three ideas to try, not yet chosen by anyone but their author: [design record](design/exploration-rewards.md)
11. Part-time rules: turn bans, transit lanes and parking lanes by hour
12. Ground where the survey sees walls (Palm Lane), and 2 m steps over 30% on 17th Street
13. Oak Street's protected lane, planned for 2026-27: watch for new records
14. GPX files that wander: a few round trips take a longer way, and not all of them say so; the test allows a share per km
15. Playtest leftovers: larger small print, a livelier first two minutes, dead ends that say so
16. A few reversals on divided streets are still told as a plain left, without the warning
17. Traffic leftovers: a blocking car that fades after 45 seconds instead of driving round; a car and the rider ending a standoff at the same moment and touching; tests for standoffs and for passing the electric bike; vehicles overlapping (Castro worst), cars stopping across bike lanes when they turn, queues over a minute at Market and Church, Duboce and Church, and Castro. `npm run traffic:report` counts these
18. Fidelity leftovers: Saturn at Temple, an all-way stop by its signs but not in the stop records; Church's transit lane from 16th to Market; the Market path held twice; two halves of Market overlapping near -122.4335, 37.7638
19. A message when a download stalls. Menu leftovers: the planner's sheet at 600 by 800, arrival's many buttons, plainer words for "at least"
20. Electron app and smart trainers (HW-1)
21. Places leftovers: 42 at the map edge with no street a rider can reach and leave, some of them on Castro at 18th; about 100 shops with no street wall near enough for a sign; shops the map still lists after they closed; an independent look at the landmarks
22. Graphics leftovers: the player's view of the new pictures; frame times on a base laptop; an independent look at fog and dusk
23. Movers leftovers: Matt's verdict on the new rider and cars in motion; choosing your own rider; dark vans that are hard to make out; a plain face; posing cyclists without making objects every frame; frame times at heavy traffic and in a visible window
24. Parks leftovers: Matt's verdict; a second blind look at Corona Heights; houses that face Duboce Park, now blank walls; undergrowth and earth steps in Buena Vista; the dome and artwork on Patricia's Green; a larger McKinley on round steps; hill edges taken for bushes; one hoop where the map says one; hard bends in the Panhandle path; a second or two of extra loading
25. **The first loading screen is far too slow, and the player calls it unacceptable: [BUG-1](bugs/bug-1-slow-first-load.md).** Other speed leftovers: two seconds of unbroken work under "Planting trees" while loading, and about 580 MB of script memory just after it; an automatic 30-minute memory run; the delay from key to screen; load time on a quiet machine. `npm run perf:load` shows the first two
26. Saskatoon: 19th at Avenue B, a signal or stop signs? And critics who did not build it, and someone who knows the streets. Dated photos of the stop signs, which only 26 places could check
27. Saskatoon: signed on-road bike routes that the map lacks (64 blocks in the city's guide), by asking the city to list its guide or by mapping them
28. Saskatoon: use the city's traffic counts, so quiet residential streets need not score "busy"
29. Dirt and rough trails on the riverbank count as calm paths, though some climb 20% and more: tell surface and steepness
30. Button signals and flashing crossings that work; Nutrien Tower, missing from both surveys; street-name signs as they look in Saskatoon
31. The electric bike helps up to 40 km/h when pushed; Canada's limit is 32 km/h
32. Places in Saskatoon: say why a find matters, as in San Francisco; 41 places with no street a rider can reach; `check:places` against a record of its own
33. Winter
34. Trees leftovers: Matt's verdict on how they look; a jacaranda with its June flowers (80 trees); naming the tree when the player asks about a street; near-to-far changes judged in motion; heights checked against dated photos; about 460 trunks inside building outlines in San Francisco
35. Saskatoon's trees have measured heights but no species: no open record names them, so they are drawn as plain trees. Find a source for its elms, ashes and spruces
36. Sidewalk leftovers: six ramps in 13,444 start with a step of up to 9 cm, half of them on Judah; see the joints in motion at 25 mph; the kerb hook at McCoppin; wandering joints at Castro; people cutting rounded corners; over a second of extra loading; a second look by the designer in the new light; Matt's verdict
37. Downtown, the next step of the larger map ([FRQ-2](frq/frq-2-richer-san-francisco.md)). Matt's verdict on the routes comes first
38. Larger map leftovers, from its [critique](critiques/cycle-2-larger-map.md): the auditor's look at Harrison and Harriet; bridges that dip during the ride; frames of 25 to 45 ms while tiles open just after a start; script memory of 390 to 590 MB on a fast ride; critics on the merged build; lanes unknown on Judah and 9th Street; starts and doors beside one-way bikeways; 166 bikeway and 83 stop sign records not placed; the list of places the records do not settle; frame times on a quiet machine; a few lamps swallowed by walls at tile edges
39. Touching at walking pace when squeezing past a queue, by the test pilot
40. Baku ([FRQ-10](frq/frq-10-baku.md)): being built by [the Baku lifecycle](cycles/baku-lifecycle.md), hidden in the game until its last gate. Open: Matt's ride on the hills
41. Baku, streets: a photo of each bikeway the map draws twice or does not explain (5.7 km), and of the four one-ways a drive of 2019 speaks against ([chore 10](chores/chore-10-errors-back-to-the-map.md)). The new traffic law, proposed to start on 1 July 2027. Buses may ride against traffic on Azadlıq by the map, which we ignore. The law on yielding to people crossing, not read
42. Baku, picture: name plates in the city's own style; black lamp posts with one lantern in the Old City; no pavement on the wall side of Kiçik Qala Street, and the step in the ground there; canopy trees by the sea, where the map holds 214; Government House; the funicular; the floors above passages; building 556192429
43. Walking the bike through a gate or a street closed to bikes: Qoşa Qala's service lanes are not in the pack
44. San Francisco and Saskatoon: people on foot whose line lies on a cycleway (0.3% and 2.4% of sampled places); wide crossings scored too low at 9 and 6 places; a street through a parking ramp in Saskatoon (way 23495583); cars overlapping in lanes, at signals and at joins, in Baku too
45. Baku, traffic: the untagged circle at 49.8268, 40.3585 jams for up to two minutes; queues of over a minute at Həzi Aslanov, where four mapped lanes meet a street nobody counted; cars overlap on the first 30 m of Niyazi, where the map draws the two halves 1 to 5 m apart, and at Neftçilər near 49.8600, 40.3746, where the end of Kövkəb Səfərəliyeva lies inside the avenue
46. Every city, traffic: where the number of lanes changes at a plain join, a car's path jumps sideways (1.6 and 3.1 m at two places in Baku; not measured in the others), and cars take tight bends too fast (about 55 km/h at one near right angle in Baku). Slowing them alone raised overlaps from 55 to 98
47. San Francisco and Saskatoon: some one-way streets say more lanes than are drawn (101 counted pieces, 8.9 km, in San Francisco draw 1 and say 2). Fixed for Baku only, by `lanesOf` in `src/world/evidence.ts`
48. Baku, the first ride: an optional stop on the quay, 430 m on foot there and back, for the open sea. The map does not say whether a bike may be ridden on the promenade (about 7,660 m of paths near the water), so nobody is sent to ride there

## Answered by the user, 2026-12-26

- **First player:** Matt himself.
- **Money:** none. The game is free and open.
- **A local to check the Wiggle in person:** nobody. Accuracy rests on records and dated photos; see the `fidelity-check` skill.
