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
37. ~~Downtown, the Embarcadero and tall buildings~~: built in [cycle 3, downtown](cycles/cycle-3-downtown.md). Waiting for the player to ride it
38. Larger map leftovers, from its [critique](critiques/cycle-2-larger-map.md): the auditor's look at Harrison and Harriet; frames of 25 to 45 ms while tiles open just after a start; script memory of 390 to 590 MB on a fast ride; critics on the merged build; lanes unknown on Judah and 9th Street; starts and doors beside one-way bikeways; 166 bikeway and 83 stop sign records not placed; the list of places the records do not settle; frame times on a quiet machine; a few lamps swallowed by walls at tile edges
39. Touching at walking pace when squeezing past a queue, by the test pilot
40. Baku ([FRQ-10](frq/frq-10-baku.md)): planned as five stages in [the Baku lifecycle](cycles/baku-lifecycle.md), nothing built. Put last by its author, not ordered by the director. First: stage 0 (ten streets on fitted ground for Matt to ride, the licences, the law, whether it can be checked) beside stage A (six latent bugs, [BUG-2 to BUG-7](bugs/README.md), and a source for each fact). The [chores](chores/README.md) carry the rest
41. ~~Wide one-way streets scored too low~~: fixed in all three cities, [BUG-12](bugs/bug-12-one-way-lanes.md)
42. Design and feel, small and in the first minutes: a wrong instruction after a missed turn ([BUG-9](bugs/bug-9-turn-around-told-as-left.md)); empty cards over the loading screen and a silent wait after "Ride" ([BUG-10](bugs/bug-10-start-shows-nothing.md)); the "Found" note in the wrong style ([BUG-8](bugs/bug-8-found-note-style.md)); cards behind panels ([BUG-14](bugs/bug-14-panels-over-the-ride.md)). Then [BUG-11](bugs/bug-11-held-against-parked-car.md), [BUG-13](bugs/bug-13-search-misses-known-names.md), [BUG-15](bugs/bug-15-small-truths.md) and [BUG-16](bugs/bug-16-touch-screens.md) when someone has the file open
43. Design and feel, as three cycles, after Matt plays the five-minute script in the critique: the first two minutes and less on screen ([FRQ-17](frq/frq-17-first-two-minutes.md), [FRQ-18](frq/frq-18-lighter-hud.md), [FRQ-23](frq/frq-23-text-and-contrast.md)); hills and sound ([FRQ-19](frq/frq-19-hills-you-can-feel.md), [FRQ-22](frq/frq-22-sound.md)); arrival and the planner ([FRQ-20](frq/frq-20-arrival.md), [FRQ-21](frq/frq-21-route-on-the-map.md)). How they fit: [the experience direction](design/experience-direction.md). Items 9, 15 and 19 above are parts of these
44. Checks for what that audit found by eye: text size, contrast, what shows while waiting, a missed turn, a list of searches ([CHORE-13](chores/chore-13-checks-for-design.md)). Small print has now been found in two cycles
45. **World-class speed, asked for by Matt on 2026-12-27: [FRQ-24](frq/frq-24-world-class-speed.md).** Thirty-two tasks in an order, from [measurements](research/09-performance-investigation.md): [BUG-17 to BUG-23](bugs/README.md), [CHORE-14 to CHORE-21](chores/README.md), nine [research questions](research/10-performance-open-questions.md) and FRQ-25 to FRQ-31. It takes in the speed leftovers of items 22, 23, 25 and 38. First: [BUG-17](bugs/bug-17-memory-grows-as-you-ride.md), memory that grows by about 50 MB a kilometre, small to fix. The budgets are proposals until Matt agrees them. Put last by its author, not ordered by the director
46. New York's shape: streets still too steep where the survey misreads them (Columbia Heights 21%, York Street 19%, a path by Pier 36 14%); towers and cables on the three bridges; buildings that step back; five places on the Brooklyn Bridge path where a rider can cross onto the roadways and drop a level. Found in [cycle 3, New York](cycles/cycle-3-new-york.md)
47. New York's records: 21 stop signs that both sources have and the game does not; lanes against the cars that only the map has (Lafayette, 4th Avenue, Avenue B); the FDR's side roads at 40 mph; what "Curbside" means; people walking on shared sidewalks; closures by hour. The [critique](critiques/cycle-3-new-york.md) has the places
48. The side of a one-way street's bikeway, where the map does not say, is worked out in New York only. San Francisco and Saskatoon still draw it on the right as if known. Not counted there
49. **A photoreal city, asked for by Matt on 2026-12-27: [FRQ-34](frq/frq-34-photoreal-city.md).** Thirty tasks in an order: [BUG-24 to BUG-27](bugs/README.md), [CHORE-22 to CHORE-26](chores/README.md), five [research questions](research/13-realism-resource-library.md#questions-to-settle-first) and FRQ-35 to FRQ-49. First, and without waiting for any decision: [BUG-24](bugs/bug-24-san-francisco-houses-in-saskatoon.md), San Francisco's houses in Saskatoon. Then [Matt's answers](chores/chore-26-agree-direction-and-budgets.md): photoreal looks are out of scope in the product PRD today, and pull against item 45's memory and download budgets. Put last by its author, not ordered by the director
50. Downtown's streets, from its [critique](critiques/cycle-3-downtown.md): bike paths drawn a second time inside the car lanes of the same street, about 650 m (Beale, 3rd, 7th); stop signs that only OpenStreetMap has, 62, such as Union and Taylor; Sansome's one-way that ends at 20:00; three blocks of 5th Street; 11 km with a lower speed limit on the map than in the city's list; dead ends that cars drive into
51. Downtown's look: tunnel mouths are ramps without a portal; the transit terminal covers half of Natoma Street; Hallidie Plaza has no pit; freeways end in mid-air at the south edge; few people walk on the promenade, and some walk in the road by Pier 39; the bay is white from Twin Peaks, and towers float in haze; piers drawn as offices with shop fronts; bare brown ground at the ballpark, Piers 30-32 and Pier 39
52. A GPX file made of tracks that cross the corner no box covers invents the stretch between
53. Route advice, from the same critique: a door warning where parking is assumed but not drawn (Page Street, Water Street); New York's own ride starts on Delancey Street instead of Chrystie; very steep dirt paths such as "Chad and Joey's" in Saskatoon cost a route too little; streets closed for part of the day (Hayes, Berry); streetcars on Market are not named; a ride that starts on Market at Powell sets off the wrong way
54. The map and the words downtown: the map opens on Duboce Park and shows no landmark by name when zoomed out; the inside of the L is blank and unexplained; "Turn left on Howard Street" where the route stays on the shore; "Car behind" on a path
55. Frame time on old scenes after downtown: Scott 1 ms and Market 4 ms slower, over the allowance. First step: join plain ground squares into fewer meshes (`src/render/land.ts`), up to 80 draw calls; belongs with [FRQ-26](frq/frq-26-a-lighter-scene.md)

## Answered by the user, 2026-12-26

- **First player:** Matt himself.
- **Money:** none. The game is free and open.
- **A local to check the Wiggle in person:** nobody. Accuracy rests on records and dated photos; see the `fidelity-check` skill.
