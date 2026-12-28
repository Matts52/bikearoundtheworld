# FRQ-12: Every fact names its own source

Status: **built 2026-12-27, not closed**. The panel, the GPX note and the credits read `facts`, and the old `records`, `ground` and `bikeways` are gone. Baku has its settings and pack since. Open at the time: `play:menus` has not checked its credits, and the `route-safety-review` skill has not read the new words. Requested 2026-12-27. Raised by part A of [FRQ-10](frq-10-baku.md); the player has not asked for it by itself. Requirement: CITY-2 (what is this, how do we know, how old is it).

## Request

For any street in any city, the game says where each fact came from: the city, the map, a survey, the law, or nobody.

## Today

The game knows one owner of records for each city, and one switch.

| Where | What is fixed |
|---|---|
| `CitySettings` in `src/world/cities.ts` | `records`: one name for "whose records these are". `bikeways`: `'city'` or `'map'`. `ground`: one name |
| `evidence` in `src/world/evidence.ts` | A known speed limit is always `recorded`, by `records`. So is the sign or light at the next junction. An assumed limit is "the city default" |
| `src/route/gpx.ts` | Every exported route says speeds, signals and signs come from `records` |
| `credit` in `src/ui/facts.ts` | "City data: " and the same name |
| `src/ui/home.ts` | "Streets, hills and bikeways come from public records" |

In Baku there is no city record at all. Limits, lights and signs would come from the map, the default limit from the law, the ground from radar. Every line above would then be false.

It is not wrong in San Francisco or Saskatoon today, so this is a request, not a bug.

## Scope

1. **Settings name a source for each kind of fact**: ground, bikeways, speed limits, the default limit, signals, signs, buildings, trees. Each has a name, a kind (city record, map, survey, law, model) and a date.
2. **Each also says what silence means.** San Francisco's list of stop signs is complete, so no record means no sign. A map is never complete, so no sign on the map means not known.
3. **Words follow from that**: the street panel, the GPX note, the credits and the title screen.
4. **The law's default has its own words.** Not "the city default", but which law, which number, and that nothing is posted on the map here.

## Watch out

- **The other two packs must not change.** FRQ-10 asks for byte for byte. So this belongs in the settings, or in fields old packs do not have. The `architect` agent decides.
- `Fact` already tells `recorded` from `mapped`. Use it, do not add a third word for the same thing.
- The graph already knows whether junction records are complete (`complete` in `src/world/graph.ts`). One meaning, in one place.
- Do not let "the map" become the new "the city". Where the map is silent, the game says nothing is known.

## Done when

- No fact in Baku is called a city record, and every one shows its source and date. This is FRQ-10's own line.
- A test walks every fact of sampled streets in each city: a fact that is not `unknown` has a source and a date.
- The words for 20 sampled streets in San Francisco and 20 in Saskatoon are what they were, letter for letter.
- An exported route from each city names the right sources. `npm run play:menus` checks the credits of all three.
- The `route-safety-review` skill has read the new words.

## Not checked

Where else a city's name is written into a sentence. The table lists what a search for `records` found.
