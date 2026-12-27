# ADR 0004: Cities without official records

Status: proposed, 2026-12-27. For Baku ([FRQ-10](../frq/frq-10-baku.md)), and any city like it. Adds to [ADR 0002](0002-data-and-licences.md), changes none of it. An engineering reading, not legal advice.

**Open:** every licence row below, the height source, and the numbers of the ground gate. They wait for [CHORE-1](../chores/chore-1-licences-for-baku.md) and the ground spike of [FRQ-11](../frq/frq-11-hills-from-rough-heights.md). **No pack is built from a source whose row is open.** The types in decisions 2 to 8 are in `src/world` and tested; nothing uses them for Baku yet.

## Why

The game knew one owner of records for each city and took ground from a laser survey. Baku has neither. Limits and signs come from the map, the default limit from the law, the ground from orbit. Every sentence that said "the city's records" would be false there.

## Decisions

| # | Decision | Why | Rejected |
|---|---|---|---|
| 1 | **Three roles for heights, never mixed.** One source gives the value. One sets the band. One only checks, and is kept out of both | A check that also set the band would pass itself | Averaging the sources: against ADR 0002 points 2 and 4, and no error could be traced |
| 2 | **One source for each kind of fact**, in the city's settings (`facts`): name, kind, date where the pack has none, and what silence means | The words follow from the kind. Changing a source is one line | One name for each city, as before. A source on every street piece: the same words thousands of times, and a changed pack for the other cities |
| 3 | **Silence has three meanings.** `none`: the list is complete. `unlisted`: none is listed, which proves nothing. `unknown`: said as not known | San Francisco lists stop signs but not street ends without one. Saskatoon lists both. A map promises nothing | Two meanings: San Francisco would have to claim more, or say less, than it does today |
| 4 | **The sea is inside the mapped coastline.** The pack carries its outline and one level with a source and a date. San Francisco keeps "lower than 0.7 m" as its own setting. `Ground.isSea` is the only answer | 69% of central Baku's street length lies below 0 m | A lower number for Baku: a dry hollow lower than the shore would flood, and the Caspian is falling. A mapped coast for San Francisco now: it would change that pack |
| 5 | **A grade is measured, an estimate with a band, or not known.** The pack keeps only the band, for each street piece. In a pack that has bands, a piece without one is not known | The number is the ground's, so the two cannot disagree. A forgotten piece reads as a gap, not as a survey | Storing the grade too. A band for a whole city: a seafront and a hill of towers are not equally sure |
| 6 | **A street's other names are one table by name**, only as the map has them | Names repeat over many pieces, and joining pieces is untouched | A field on every piece. Translating names ourselves |
| 7 | **A building may say how its height is known**: mapped, from floors, inferred, unknown | Half of central Baku's buildings have nothing to go by | One storey where nothing is known: it looks like a fact |
| 8 | **Ways on foot may say why no bike goes there**: the map says no, or does not say | The two are different answers to a rider | Adding them to the lane graph as closed streets: routing, traffic and scores would each have to leave them out |
| 9 | **A city can be hidden** by one mark. `?city=` and its id opens it. Its pack is still published | The address already chose a city, so this is a filter and not a feature | A second switch. Keeping hidden packs out of the published build: nothing in them is secret |
| 10 | **A street in a tunnel is left out where a city asks for it**, in the pipeline's `Records` | Saskatoon's pack holds one, a parking ramp (way 23495583). A rule for all would change that pack | A setting in `src/world`: the game never needs to know |
| 11 | **OpenStreetMap's shoreline is used, though its mappers traced it from Bing's pictures** (`source=Bing` on all six pieces) | Microsoft's terms [allow tracing into OpenStreetMap](https://wiki.openstreetmap.org/wiki/Bing_Maps), and what we take is OpenStreetMap's record, under its licence. ADR 0002 point 1 bars us from tracing Bing ourselves, and still does. Both present packs already rest on such records: 24 in San Francisco's download, 32 in Saskatoon's, counted 2026-12-27 | Drawing a shore from heights: the Caspian is falling, and low land would flood |
| 12 | **The traffic law is a list of dated rules in the city's settings** (`law`): each with its article and since when, and the day the text was read. A rule left out does nothing | A new law may start in Baku on 1 July 2027. Then it is a change of settings | Rules by the city's name. A clock that switches them: the same ride would differ by day, and nobody would have read the new text |

## The pack format

All new fields are optional, and **the version stays 7**. A version bump would change the other two packs, and there is nothing in them to read differently. This is allowed only because each field's absence has one stated meaning: what the game did before.

| Field | File | Absent means |
|---|---|---|
| `sea` (rings) | `streets.json` | The settings' rule, or no sea |
| `names` | `streets.json` | One name |
| `walks[].name`, `walks[].bikes` | `streets.json` | The pack does not say |
| `walks[].shape` | `streets.json` | A path, steps, or a road the game leaves out |
| `landmarks` | `streets.json` | No sights drawn from far away |
| `bikeInferred` | `city.json` | No bikeway with an unknown direction is listed |
| `edges[].stone` | `streets.json` | Not stone blocks, or the map does not say |
| `edges[].shared` | `streets.json` | The map does not say that people on foot share the path |
| `edges[].bikeTogether` | `streets.json` | Bikeways of a one-way street lie one on each side |
| `grades` | `city.json` | Measured where the ground is a survey, else not known |
| `sea` (level, source, date) | `pack.json` | Level not known |
| `buildings[].how` | `tiles` | As the settings say for buildings |

A game older than these fields would open such a pack and miss them. Game and packs are published together, so we accept that. The next change that alters the meaning of an existing field takes version 8.

## Sources

| Source | Proposed role | Licence |
|---|---|---|
| OpenStreetMap | Streets, bikeways, limits, signals, signs, names, coastline, building outlines, floors | ODbL, as in ADR 0002 |
| The Law on Road Traffic, No. 517-IQ | The limit where none is posted; who gives way | **Open**: article and date from [CHORE-2](../chores/chore-2-read-the-law.md) |
| Copernicus 30 m heights | Gives the value, if it may be shipped fitted to OpenStreetMap streets under ODbL | **Open** |
| SRTM, NASA's reworked version | Sets the band. Gives the value if Copernicus may not | **Open** |
| AW3D30 | Only checks | **Open** |
| Canopy height map, Meta and WRI | Places trees or checks the map's, not both | **Open** |
| Commons, Mapillary, KartaView | Looked at, never stored (ADR 0002 point 7) | **Open**: how to cite one |
| Yandex panoramas, opendata.az, outlines by Microsoft or Google | None proposed | **Open**: to be ruled on in CHORE-1 |

If SRTM has to give the value, another source must set the band or check, and this table is written again.

**Files and credits, if the rows allow it.** `streets.json`, `city.json`, `ground.bin` and the tiles under ODbL, as today. `far.bin` holds heights alone, so it carries the height source's own terms. The credit lines are written when the licences are read.

## The ground gate

Gate G3 of [ADR 0001](0001-platform-and-architecture.md) asks for grades within 1 point of real on 10 blocks. **Where no true grade exists, it cannot be passed, and must not be reported as passed.** For such a city this takes its place. G3 stays as it is for the other two.

- At blocks sampled before looking, the checking source's grade lies inside the game's band. Proposed: 18 of 20.
- The width of the bands is reported beside that, or a band wide enough would always pass.
- No street point below the sea, and no step a wheel can feel.
- Every grade and climb on screen is marked as an estimate, and not by colour alone.

The numbers are open until the spike has reported. Matt has not ridden any of it.

## Consequences

- A city's settings are longer: eight sources instead of two names.
- `records`, `ground` and `bikeways` in the settings now say the same as `facts`. They stay until `src/route` and `src/ui` read `facts`, then go. A test holds them equal.
- The band is about grade. How sure a whole route's climb is does not follow from it, because errors along a street are not independent. If the screen must give a band for climb, that is a new number from the fit.
- Saskatoon draws one storey where no survey saw a roof, and its pack does not say which buildings. Marking them would change the pack: not done.

## Not checked

- Any licence in the table, at its source.
- What a mapped shore costs a frame. The coast of the downloaded area has 972 points, before it is closed into rings and cut.
- The types on real Baku data. The tests use made-up streets and ground.
