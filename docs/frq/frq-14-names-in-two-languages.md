# FRQ-14: Names in two languages

Status: **built, but for part 4**, plates in the style of Baku's, 2026-12-28. Requested 2026-12-27. Raised by a question in [FRQ-10](frq-10-baku.md); the player has not asked for it by itself. Requirements: CITY-2, EXPL-1. Evidence: [research 7](../research/07-baku-data.md).

## Request

Find and read Baku's streets and places in Azerbaijani and in English.

## Today

| Where | What it does |
|---|---|
| `pipeline/build.ts` | A street carries one name, the map's `name`. In Baku that is Azerbaijani: Nizami küçəsi |
| `pipeline/places.ts` | A place also carries other names: alternative, old, short and English |
| `plain` in `src/world/places.ts` | Cannot match ə or ı: [BUG-4](../bugs/bug-4-search-misses-letters.md) |
| `nameSheet` in `src/render/things.ts` | Signs in capitals, with English shortenings: [BUG-5](../bugs/bug-5-street-signs-wrong-capitals.md) |
| `src/ui/map.ts` | Shortens " Street" to " St" on the map |

What the map holds for the 107 street names in the central box: an English name for 98, a Russian one for 93, an old name for 3. 87 end in `küçəsi` (street), 5 in `prospekti` (avenue). The map itself shortens a few: `küç.`, `pr`.

## Scope

1. **Streets carry a second name** where the map has an English one. The same for cycleways and squares.
2. **Search finds either**, typed on an English keyboard (BUG-4), and the old or Russian name where the map has one. People still say Torgovaya for Nizami Street.
3. **One choice for what is shown**: Azerbaijani, English, or both. The player's answer sets the default.
4. **Signs that look like Baku's**, in Baku's capitals (BUG-5) and with its own short forms. What a street plate there looks like has to be seen in photos first.
5. **The same names in the street panel, the turn notes and exported routes.**

## Watch out

- **Only names the map has.** We do not translate a name ourselves: one source for each property.
- A second name is a change to the pack. It needs the `architect` agent, and it must leave the other two packs as they are.
- The sign sheet holds 1,024 names. Baku's box has 107, so two per street fits. A larger area may not.
- The sign font is whatever `sans-serif` is on the player's machine. Ə, İ, Ğ and Ş must be looked at, on more than one machine.
- Azerbaijani menus are not asked for. This is about names.

## Done when

- `nizami`, `nizami kucesi`, `nizami street` and `torgovaya` each find Nizami Street, if the map has that old name; if it does not, the test says so.
- The setting changes signs, map labels and turn notes together, and is remembered.
- A picture of a Baku sign has been looked at beside a dated photo of a real one.
- San Francisco's and Saskatoon's names, signs and searches are what they were.

## Questions for the player

- **Azerbaijani, English, or both?** FRQ-10 asked this first.
- Do you read Cyrillic, and would you type a Russian name?

## Not checked

- What Baku's street plates look like. No photo was opened.
- Whether the map's English names are the ones on the plates, or a mapper's translation.
