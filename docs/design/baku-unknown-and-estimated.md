# Design: Baku, where most is unknown and hills are estimates

Status: ready to build, 2026-12-27. Steps 1 to 6 of the `creative-design` skill for the look of an unknown map; specs for the rest. One `game-designer` agent did all of it, playing the hands one after another: **the hands were not independent, and nobody else chose.** Nothing here has been ridden. Matt has seen none of it. For [FRQ-11](../frq/frq-11-hills-from-rough-heights.md) part B, [FRQ-13](../frq/frq-13-a-mostly-unknown-city.md) part B, [FRQ-14](../frq/frq-14-names-in-two-languages.md), [FRQ-15](../frq/frq-15-streets-for-walking.md) part A.

**On scoring this page yields to the ruling of the `cycling-safety-expert` agent** (lane 0f, 2026-12-27): a street without a limit gets a range from its class's mapped limits. Its words are used as written.

## In short

One mark for each idea, the same on the map, the HUD, the bars and the panels:

| Mark | Means | Never means |
|---|---|---|
| **Dots** | Not known: the map does not say | Calm, or Hard |
| **"About"**, a wavy line, a `~` | Estimated | Surveyed |
| **A hollow line, `+`** (as today) | At least this | Not known |
| **A struck-out bike** | Bikes may not | The map does not say |

## Settled by the main session, 2026-12-27

- **"The map does not say who must stop here. Slow down, look both ways, be ready to stop."** replaces the ruling's "Nobody knows who must stop here". Someone who lives there knows; it is our map that does not. In the route summary: "At 14 of 22 junctions the map does not say who must stop." The other two cities keep their words.
- **"Shared with people on foot" only where the map says so.** On the rest of the seafront cycleway: "Bike path on the map. People walk in this park: ride slowly."

The `cycling-safety-expert` agent accepted both on 2026-12-27.
- **The first ride below is not to be built as drawn.** The same agent rejected its first 880 m: up to 209 m of Hard on Azadlıq Avenue, and a left turn from 28 May Street that the law bans from the saddle. It starts instead at 28 May Street and Bülbül Avenue, `[49.84337, 40.37502]`, and is 1.8 km, all on mapped cycleways. The bikeway on Bülbül is scored Busy, not Calm, until a photo shows whether it is one bikeway mapped twice. A ride from the station itself can still be planned.
- **Words for sidewalks and doors**, from the law: "In Baku the law gives no permission to ride on the sidewalk. Pushing the bike, you count as a person on foot." and "about a metre and a half", marked assumed.

Pictures kept for Matt: [the pick, dots](../cycles/pictures/baku-design-unknown.jpg), [today's hollow line](../cycles/pictures/baku-design-unknown-hollow.jpg), [two levels side by side](../cycles/pictures/baku-design-unknown-two-levels.jpg), [estimated hills](../cycles/pictures/baku-design-estimated.jpg).

## The question

- **Moment:** FRQ-13 asks, "Does a map that is mostly 'not known' still make you want to ride it?" Matt has not said anything in play about this. It is a question we raised.
- **Goal:** when most of the map is unknown, the rider feels trusted, because the game draws boldly what it knows and says exactly which one fact is missing. Discovery; the needs are choice and skill.
- **What pulls against what:** the gaps must be plain, but if they shout, the network that is known disappears.
- **Frames:** What if the map were a sea chart, with depths only where someone measured? What if a gap were a question, not a warning? What if a friend drew it on paper? The first two were kept.

## Ideas

- **The usual kinds:** grey it out, fade it, fog of war, question marks, hatching, hollow lines, a "53% known" meter, a warning that pops up, a switch for "show assumed", filling gaps in for points.
- **Hands:** `npm run design:deal -- "when most of the map is unknown, what should the rider feel"`, round 1.

| Hand | Titles |
|---|---|
| 1. Visitor with a free afternoon | The blank is the view. Turn where it goes quiet. Follow the missing name. A map drawn behind the wheel. The pause before the corner. Nobody's shortcut. A street that waits. Lost in good company |
| 2. Retired bus driver | What to look for on the pole. Ask the driver. Dots that fall in autumn. Signs to read for real. The way he would not take at five. One question a street. Last looked at, this season. The stop you know by its tree |
| 3. Sound recordist | A line with rests in it. Kerbs without a road. Ink where sure, pencil where not. A hum where the map is silent. The guess, crossed out. The note in the margin. Fold lines. A city on tracing paper |
| 4. Out of breath | High and low stress, like high and low water. The hill first, the number after. A band you can ride inside. Slack water. Depth soundings. Two clocks for one street. The doubt in front. What the hill might be |
| 5. Twelve-year-old | Guess the sign, then look. My own legend. Dotted going out, inked at home. A question for the next rider. The dare I said no to. Yesterday's corner. Ask which way. The secret is nobody knows |
| 6. Moved here last week | Learn one corner. A name said right. Neighbour's directions. The tune you know, the bridge you don't. Leave the solo empty. Same block, another tempo. Count-in at the junction. First friend: the crossing |

- **Joined:** "Kerbs without a road" with "a line with rests in it" became option B. "High and low water" became C. "Pencil where not" became the wavy line for hills. "What to look for on the pole" became the words: the panel names the sign that would settle it.
- **Turned down:** "Dotted going out, inked at home", where the player fills a gap. A player's guess would then look like a fact, and one source for each property is a rule. [CHORE-10](../chores/chore-10-errors-back-to-the-map.md) is the honest form.

## 1. How an unknown street looks

Pictures: `artifacts/design/unknown-a.png`, `-b.png`, `-c.png`, and B in grey, `unknown-b-grey.png`. That folder is not in git: copy the ones worth keeping to `docs/cycles/pictures`. They show the real streets of the 2026-12-27 download, drawn as `src/ui/map.ts` draws, with the game's own styles. The scoring behind them is a sketch: 35% of the street length in FRQ-10's box came out open, beside 37% in the ruling's rough pack.

| Option | What the rider sees | What I saw in the picture | Feeling | New |
|---|---|---|--:|--:|
| **A. At least, hollow** (today) | The law's 60 km/h, then a hollow line | A red city. The calm network drowns, and one assumption reads as a finding | 0 | 0 |
| **B. Dots** | Two thin kerbs, white between them, a row of dots | The green network and the red avenues stand out, and the dotted streets are plainly streets. A first try with dark kerbs looked like railways, so they are grey now | 3 | 2 |
| **C. Two answers** | Lowest and highest level side by side | Red and green stripes on every block. The eye takes the red. Hard to read for anyone who confuses the two | 1 | 3 |

**Pick: B.** It is the only one that looks neither calm nor Hard. It holds in grey. And it leaves the known network as the thing you see first, which is what a rider can use. C's knowledge is kept, in words, where there is room: "Not known: Easy to Hard".

### Build

A street is **open** when the ruling's two ends differ (`low` < `level`).

| Where | Exactly |
|---|---|
| Scout map | Three strokes on the street's line, butt ends: `#7d8890` 6.4 px, `#ffffff` 4.4 px, then dots `#2a3540` 2.8 px (round ends, dash `[0.01, 11]`). Pixels on screen at every zoom |
| Order | Open streets are drawn after the scored ones, so a dot is never cut at a corner |
| Small map while riding | The same three strokes, dash `[0.01, 9]`. No text |
| Hard, where only the limit is missing | Solid, not hollow. Nothing is worse than Hard, and in grey a hollow Hard line was the one thing that looked like dots. The `+` stays in the words. Only where limits come from the map: the other two cities do not change |
| Badge | 2.2 rem circle, white, a dotted ring 3 px `#16202b`, "?" inside. Screen readers hear the words, as today |
| Key, short | A sample, "Not known" |
| Key, open | "Dots: not known. The map does not say enough to score this street." |
| Junction on the chosen route where nobody knows who must stop | White disc, 8 px radius, dotted ring, "?". Only from 0.4 px a metre up. If two are closer than 18 px, one |

The dots are one dashed stroke, not a shape for each dot. On a map 37% dotted that still adds two strokes a street: measure `drawMap` before and after.

**Words**, from the ruling:

| Case | Bold | Below |
|---|---|---|
| Ends differ | Not known: Easy to Hard | No speed limit on the map. Easy at 30 km/h, Hard at 60 |
| One step apart | Not known: Easy or Busy | The same, with its two limits |
| Ends equal | Hard+ | No limit on the map; Hard at every usual limit for such a street here |

**What the rider sees, decides, does, learns:** a dotted street; whether it is worth a look; rides or goes round; that the sign on the pole is what decides, there and on the real street.

First open street of the player's first ride in such a city, one note: "Dots mean the map does not say. The speed sign on the street decides how it feels." Once ever, kind `info`.

### Not known who must stop

At 77% of junctions this is true, so it must be steady and not nag.

- The signal card stays as it is: "Not known who must stop", yellow diamond, from 40 m.
- The ruling's full sentence, "Nobody knows who must stop here. Slow down, look both ways, be ready to stop.", shows as a note at the first two such junctions of a ride. After that the card alone.
- Never "no sign". Never a word that the rider has priority. Slowing is never counted against them, and waiting never costs a mark.

## 2. Estimated hills

Picture: `artifacts/design/estimated.png`.

`gradeKnown` in `src/world/evidence.ts` says `measured`, `estimate` with a `band`, or `unknown`. With `g` the size of the grade, up or down, and `b` the band, both in points of percent, use the first line that fits:

| # | When | HUD | Line beside it |
|---|---|---|---|
| 1 | Measured | "6% up", "flat": as today | Straight, as today |
| 2 | Unknown, or `b` over 6 | "grade" / "not known" | Four dots, level |
| 3 | `b` at least as large as `g`, and `g + b` under 3 | "about" / "flat" | Wavy, level |
| 4 | `b` at least as large as `g` | "under" / "4%": `g + b`, rounded up to an even number. No up or down: we cannot tell | Wavy, level |
| 5 | Otherwise | "about" / "6% up": rounded to an even number, at least 2 | Wavy, tilted as today |

- The small word sits above the number at .85 rem, 600, so the card keeps its width. "Grade not known" is two lines of the same size.
- An estimated number changes only when the grade has moved 1.3 points past the last one, and stays at least 0.8 s. A flickering guess looks like a measurement.
- Row 4 is why a street is never flattened: "under 10%" is a true sentence where "flat" is not.
- **"About 6%", not "4 to 8%", while moving**: one number at a glance. The band is in the street panel. This is one of Matt's open questions, and the choice here is a default.
- Numbers 6, 3, 1.3 and 0.8 are guesses to tune. If the fit's bands turn out wider than 6 on most blocks, the HUD says "not known" most of the time. That is a finding for G0, not a reason to raise the 6.

| Place | Estimated | Not known |
|---|---|---|
| Map arrows | A `~` (700 13 px, white edge) 11 px behind the first arrow. Arrows only where `g` is over `b` | A dotted ring, 8 px radius, no "?", on blocks over 60 px on screen. Also where `b` is at least `g` and `g + b` is 8 or more |
| Key | "Arrows point uphill: › 5%, ›› 10%, ››› 15% or more. ~ means estimated. A dotted ring: not known" | |
| Street panel | "About 6% on average over this block, between 4 and 8" | "Grade not known" |
| "How do we know?" | New row **Grade**, "Estimated": "Fitted to the street from heights measured from orbit", then the source and date from `sourceOf(city, 'ground')` | "Unknown": "The heights here disagree, or see only roofs" |
| Route card | "about 15 m" climb, to the nearest 5, "under 5 m" below that. "about 6%" steepest, even numbers | "steepest known" as the label |
| Under the figures, once | "Hills are estimates: no street here was surveyed." | And: "For 120 m the grade is not known." |
| Beside the shortest way | Climb is left out of that sentence. The ruling: never call a route flatter on estimates alone | |
| Pause and arrival | "about 15 m climbed", and the same in the comparison | |
| Climb ahead | "Steepest climb: about 8%" | |
| Way down | Decided at `g + b`: "May be a steep way down, up to 12%. Brake before it, not on it" | |

**Exported rides (GPX).** In the description: "Heights are estimates, fitted to the streets from measurements made from orbit. Do not plan a hard climb on them." The track gets `<src>` after `<name>`, with the height source and date. Track points and waypoints on a street whose grade is not known have **no `<ele>`**: the format allows it, and a gap is honest. The descriptions of points to watch carry the same "about". The game reads its own file back without heights today: keep a test on that.

A climb has no band of its own (ADR 0004), so none is shown.

## 3. The route summary

On every route card where limits come from the map, even when the answer is good:

> 1.6 of 3.6 km have no known speed limit. At 14 of 22 junctions nobody knows who must stop.

| Piece | Rule |
|---|---|
| Kilometres | Metres on streets without a limit, over the whole route. Paths need no limit and never count as missing |
| Junctions | Ends of a street on the route, the last one left out, where three or more ways meet. Unknown: `unsure`. Both as in the ruling |
| None unknown | "Every street on this way has a known speed limit." and "It is known who must stop at every junction." |
| No junctions | Leave the second sentence out |
| Under 1 km | In metres: "740 m of 2.7 km have no known speed limit." |
| Bar | A fifth piece, last: dots 1.6 px every 8 px on white, a 1.5 px line above and below. Read out as "not known 48%" |
| Beside it | "760 m on busy or hard streets. 1.0 km not known, and could be Hard" |
| Hardest | "Hardest known part: ..." |
| About | "Prefers paths, bikeways and quieter streets, by what is known", not "Keeps off busy streets" |
| Date | "Map of 27 December 2026" |
| Two ways alike | "The same way as Lower stress here", as today |

`byLevel` stays for known levels only, and open metres get a field of their own on the route, on the ride and in the save (optional there, so old saves open). "% calm or easy" on the pause screen keeps the whole ride below the line, and gains "31% not known" beside it.

## 4. Names

Azerbaijani is what stands on the corner, so it comes first. English helps to remember it. **Only names the map has**, never our translation. A street without an English name shows one line.

| Where | Both (default) | Azərbaycanca | English |
|---|---|---|---|
| Sign on the corner | NİZAMİ KÜÇƏSİ | The same | NIZAMI STREET |
| Name plate while riding | Nizami küçəsi, below it Nizami Street (.8 rem, 500) | First line | Second line alone, full size |
| Turn card | "Turn left on Nizami küçəsi", below it "Nizami Street" | First line | "Turn left on Nizami Street" |
| Map label | "Nizami küç."; from 1.2 px a metre also "Nizami St" below, 10 px, `#52606d` | First line | "Nizami St" |
| Street and place panels | Title, then the English below | Title | English title |
| Search list | Azerbaijani, English in the grey line | The same | English, Azerbaijani in the grey line |
| Notes, saved names, GPX | "Nizami küçəsi (Nizami Street)" | Azerbaijani | English |

- **Setting:** Settings, group Ride, after Units. Label "Names", choices "Both", "Azərbaycanca", "English". Below it: "Azerbaijani is what signs in Baku say. English names come from the map." Shown only in a city whose pack has second names. Kept with the other settings, and works at once.
- **Search finds every name in any setting**: English, old and Russian ones too. The pedestrian part of Nizami Street has "Torqovaya", and on one piece "Torgovaya", as another name on the map, so `torgovaya` can find it. Then the grey line says "also Torgovaya".
- **Short forms on the map only:** `küçəsi` to `küç.`, `prospekti` to `pr.`. The map's own addresses write them so. On signs, no short form until someone has seen a real plate ([BUG-5](../bugs/bug-5-street-signs-wrong-capitals.md)).
- Mark Azerbaijani text `lang="az"`, so capitals and screen readers treat i and ı as two letters.
- Fit: "Turn left on" with the longest name must wrap to two lines in the turn card and never touch the name plate at 900 px width.
- Turn words are made in `src/route/router.ts`, which knows no settings. Suggested: a function the app sets, as it does for `pace`, giving the name to say.

## 5. Streets for walking, and the seafront

Picture: `artifacts/design/walking.png`.

**Three answers, never two.** Word for word from the ruling where it gives words:

| The map | Mark | Panel |
|---|---|---|
| Bikes may | None | "Bike path on the map." Where the map also says people walk there: "Bike path on the map, shared with people on foot. Ride slowly, give them room." |
| **Bikes may not** (`no`) | Ring, bike struck out, ink on white | "A street for walking. No bikes, says the map." Then "A bike path runs beside it.", if one lies within 15 m for most of its length |
| **Does not say** (`unsaid`) | Dotted ring, "?" | "A street for walking. The map does not say whether bikes may ride here. Routes go round it." |

Each ends with the source and date. In the park, "A park path" replaces "A street for walking".

Both cases are real. In the download, two pieces of Əziz Əliyev Street beside the Old City say no bicycles, and a cycleway runs beside them. The pedestrian part of Nizami Street says nothing.

| Drawn on the map | Exactly |
|---|---|
| Pedestrian street | Edge `#b9a98a`, fill `#efe6d3` 9 px, thin ties across it: `#a08e6b`, dash `[1.2, 5]`, 5.6 px wide. Paving, by texture and not by colour. Named like a street |
| Square | Fill `#efe6d3`, named |
| Park path, steps | A thin double line, 2.2 px, from 0.8 px a metre up. A path or stair is named when asked, not on the map |
| The mark | Once for each named street in view, from 1.2 px a metre. **Never on each park path**: 23 km of question marks would say nothing |

- **Go here** on such a street works as it does for a park: the nearest place to ride to, with the distance: "Your ride would end on Rəşid Behbudov küçəsi, 40 m away."
- **Riding on to one** with the bike: the game does what it does off the road today, with "Nizami küçəsi is a street for walking. Get off and push." No points, no blame. Pushing as a way to travel is FRQ-15 part B.
- **The seafront cycleway** carries no word about people on foot on its long middle part (way 1320036409); a shorter part does. So "shared" is said only there. On the rest: "Bike path on the map. People walk in this park: ride slowly." That goes one step from the ruling's line; its author should judge it.

**A route that goes round says so**, as the last line of "things to watch for":

> Goes round Nizami küçəsi, a street for walking: about 180 m further. The map does not say whether bikes may ride there.

Or "... No bikes there, says the map." The rule, so that it can be tested: join pieces of one name end to end. If both ends of the joined line come within 25 m of the route, at `s1` and `s2`, and the route between them is more than 1.3 times the line's length plus 40 m, say it, once for each name, at most two for each route, the longest detour first. 25, 1.3 and 40 are guesses.

## 6. The first ten minutes

**Feeling:** the city is loud, then the sea opens on the right-hand turn, and the towers you saw on the title screen are at the end of the path. Fantasy and sensation. Only Matt can say whether it does that.

### The ride

"The sea and the Old City", 2.7 km. Found by a small route search on the raw download, not by the game: **distances will move, and the built pack decides.**

| From | About | On the map | What the rider sees and learns |
|--:|--:|---|---|
| 0 m | 0:00 | Cycleway beside 28 May station | The keys. The plate in two languages |
| 140 m | 0:30 | Azadlıq Avenue. For 106 m the map shows no lane going this way: Hard | The hardest part, early and short, and said beforehand |
| 390 m | 1:30 | Right on 28 May Street, 490 m, lane on the left of a one-way street, a bus lane: Busy | Four junctions on these streets where nobody knows who must stop. Two full notes, then the card. The next turn is a left, and the lane is already on that side |
| 880 m | 3:15 | Left, on to a cycleway beside Bülbül Avenue, 600 m | The first deep breath. Side streets still cross |
| 1,440 m | 5:15 | Over Neftçilər Avenue. The map has signals within 30 m | Wait for the light |
| **1,480 m** | 5:30 | **Right, along the seafront cycleway, 710 m** | The Caspian on the left, about 160 m off beyond the park. The Maiden Tower and all three Flame Towers ahead |
| 2,200 m | 8:00 | Back over the avenue. Signals within 30 m | The Maiden Tower, about 120 m to the left |
| 2,240 m | 8:15 | Cycleway beside Əziz Əliyev Street, about 12 m of climb | "No bikes, says the map" on the street, and a path beside it. The first estimated hill |
| 2,700 m | 9:30 | End, about 80 m from the nearest Old City lane | Wander from here |

- Times assume 5 m/s and some waiting. Guesses.
- The station is only about 3 m above the shore in our rough heights. So the ride is not called "down to the sea".
- **Must hold on the built pack, or the ride changes:** no piece Hard for more than 110 m; signals at both crossings of Neftçilər Avenue; the cycleways joined; the `route-safety-review` skill passed. If a crossing has no signal, end the ride on the seafront by the Maiden Tower, at 2,190 m.
- Look at a photo of Azadlıq Avenue at 40.3779, 49.8481 before calling those 106 m Hard: a lane drawn for the other direction may serve both.
- The ride has no open street on it. The player meets dots on the map, or on the first wander inland. Better so: one new idea at a time.

The last two or three minutes are for the wander. The arrival panel offers "Change this route" and "Done" as today. Nothing new.

### The title picture

Sketch: `artifacts/design/title-1900.png`, boxes from the map's outlines and heights. The scene is the seafront cycleway, from 1,850 m to the end of the ride, light **Golden** only if the player chose it. In the sketch the three towers stand 9 to 10 degrees above the horizon straight up the path, behind the Maiden Tower, clear of the menu. At 1,640 m the menu hides part of the group, so the scene must not start earlier.

- Check in the build: tree crowns over the path. The map has few trees there, and a canopy source may add many. If they hide the towers, start later, never cut trees.
- The towers' bases and the hill come from estimated ground.
- Camera as in the other cities. No special move, and nothing extra with reduced motion.

### Words

For `src/world/cities.ts`. Coordinates lie on the mapped cycleways:

```ts
tagline: 'Ride the real streets of Baku, as far as the map knows them. Find your own lower-stress way to the Caspian.',
ride: { name: 'The sea and the Old City', button: 'Ride to the Old City', detail: (l) => `28 May station, the seafront and the Old City, ${l}`,
  stops: [[49.84913, 40.37908], [49.84331, 40.36931], [49.83491, 40.36915]] },
scene: [[49.84170, 40.36877], [49.83491, 40.36915]],
fogBank: false,
wander: { at: [49.84331, 40.36931], look: -149, detail: 'Start by the Caspian, go anywhere, find places' },
start: 'by 28 May station', covers: 'the centre, from 28 May station to the Old City and the Flame Towers', crossing: 'nizami azerbaycan',
```

- `covers` must match the area as built. `crossing` needs [BUG-4](../bugs/bug-4-search-misses-letters.md).
- **`sidewalk` and `doors` are not written here.** The law decides the first. The second needs a source, or Saskatoon's "about a metre and a half", marked assumed.
- The title screen's small print needs a line in this city: "Hills are estimates. About a third of the streets cannot be scored, because no speed limit is on the map." Take the share from the pack.
- No history, age or superlative is claimed anywhere above. **Needs a source first:** any line on why the Maiden Tower, the Old City or the Flame Towers matter. The map names the towers only "Tower 1" to "Tower 3", so "Flame Towers" itself needs one.

## Tests

| # | Test |
|---|---|
| 1 | A street with `low` < `level` is drawn with the three strokes and no level's colour; the badge is "?", and the words name both ends |
| 2 | In grey, someone who did not build it sorts twelve street samples into Calm, Easy, Busy, Hard and Not known without an error |
| 3 | The five rows of the grade table, at their edges: `g` 6 `b` 2; `g` 1 `b` 1; `g` 1 `b` 3; `g` 4 `b` 6; `b` 6.1; a piece with no entry |
| 4 | Grade swinging between 4.9 and 5.1 does not change the HUD |
| 5 | No screen or file in Baku shows a grade or climb without "about", "under", `~` or "not known": search the text of all screens and a GPX file |
| 6 | A GPX file across a piece of unknown grade leaves out `<ele>` there, and reads back as the same route |
| 7 | Counts on a route worked out by hand on the fixture: metres without a limit, junctions, unknown junctions. Metres by level plus open metres make the length |
| 8 | The names setting changes signs, labels, plate, turn card and search together, survives a restart, and is absent in San Francisco and Saskatoon |
| 9 | Panels for a street with `no`, with `unsaid`, and a cycleway: three different sentences, each with source and date |
| 10 | A route round a long pedestrian street says so. One that runs beside it does not |
| 11 | The word "safe" is on no new screen. No note says the rider has priority |
| 12 | Everything above by keys and by gamepad, at the six window sizes of `npm run play:menus`, with larger text |
| 13 | San Francisco and Saskatoon: pictures of the map, HUD, cards and a GPX file are what they were |

## What I expect, and what to ask Matt

Expected: the dots read within a few seconds without the key, "about" is noticed once and then trusted, and the seafront is the moment he remembers. None of this has been tested on a person.

Ride first, explain nothing, then ask:

1. What do you think the dotted streets are? Would you ride down one?
2. Was "not known who must stop" useful, or did you stop seeing it?
3. "About 6%", or "4 to 8%"? Did you believe the hill?
4. Which name did you use to find your way?
5. When did the ride feel good, and when not?

## Not checked

- The game. No pack of Baku existed, and every picture is a sketch outside it.
- Any photo. Lanes, crossings, signals, trees and views are the map's, unseen.
- The pictures use a simpler scoring than the ruling's: limits by class typed in by hand, and junctions counted by street arms only, so their counts are lower than the ruling's. Their climbs come from a crude fit, and "40 m", "120 m", "180 m" and the grades are examples.
- "Nobody knows who must stop" is the ruling's wording. Drivers there may well know; "the map does not say" would be truer. For its author to decide.
- What the dots cost a frame. How ə, ğ, ş and İ look in the sign font.
- The law: bus lanes, sidewalks, the Old City.
