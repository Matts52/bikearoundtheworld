# ADR 0004: Cities without official records

Status: **proposed**, 2026-12-27. For Baku ([FRQ-10](../frq/frq-10-baku.md)), and any city like it. Adds to [ADR 0002](0002-data-and-licences.md), changes none of it. An engineering reading, not legal advice.

**Every source has a verdict, and the height source is chosen.** What keeps this from "accepted" is one thing: **Matt has not yet accepted article 7 of the Copernicus licence**, by which whoever publishes the game protects its owners against claims ([below](#what-the-copernicus-licence-asks)). Every other duty was met on 2026-12-27. Hidden or not, a published pack is a published pack, so merging Baku is that decision.

## Why

The game knew one owner of records for each city and took ground from a laser survey. Baku has neither. Limits and signs come from the map, the default limit from the law, the ground from orbit. Every sentence that said "the city's records" would be false there.

## Decisions

| # | Decision | Why | Rejected |
|---|---|---|---|
| 1 | **Copernicus 30 m gives the ground and, with the map, its own band. NASADEM and AW3D30 only check**, and shape nothing we ship | The most accurate of the files tried, and Matt's choice, [below](#the-height-source). A check that also set the band would pass itself | NASADEM as the value: no restrictions, less accurate. It is the fallback. A second source in the band: it changed little and brings its own terms. A band from AW3D30: JAXA wants to hear of commercial use first, which MIT cannot pass on. Averaging: against ADR 0002 points 2 and 4 |
| 2 | **One source for each kind of fact**, in the city's settings (`facts`): name, kind, date where the pack has none, and what silence means | The words follow from the kind. Changing a source is one line | One name for each city, as before. A source on every street piece: the same words thousands of times, and a changed pack for the other cities |
| 3 | **Silence has three meanings.** `none`: the list is complete. `unlisted`: none is listed, which proves nothing. `unknown`: said as not known | San Francisco lists stop signs but not street ends without one. Saskatoon lists both. A map promises nothing | Two meanings: San Francisco would have to claim more, or say less, than it does today |
| 4 | **The sea is inside the mapped coastline.** The pack carries its outline and one level with a source and a date. San Francisco keeps "lower than 0.7 m", and says so in its pack (`sea: true`), because its survey was looked at along the shore. In a pack that says nothing, low ground at sea level is drawn as water and stops nobody: New York. `Ground.isSea` is the only answer to what is drawn, `Ground.sea` to where a rider is kept out | 69% of central Baku's street length lies below 0 m | A lower number for Baku: a dry hollow lower than the shore would flood, and the Caspian is falling. A mapped coast for San Francisco now: it would change that pack |
| 5 | **A grade is measured, an estimate with a band, or not known.** The pack keeps only the band, for each street piece. In a pack that has bands, a piece without one is not known | The number is the ground's, so the two cannot disagree. A forgotten piece reads as a gap, not as a survey | Storing the grade too. A band for a whole city: a seafront and a hill of towers are not equally sure |
| 6 | **A street's other names are one table by name**, only as the map has them | Names repeat over many pieces, and joining pieces is untouched | A field on every piece. Translating names ourselves |
| 7 | **A building may say how its height is known**: mapped, from floors, inferred, unknown | Half of central Baku's buildings have nothing to go by | One storey where nothing is known: it looks like a fact |
| 8 | **Ways on foot may say why no bike goes there**: the map says no, or does not say | The two are different answers to a rider | Adding them to the lane graph as closed streets: routing, traffic and scores would each have to leave them out |
| 9 | **A city can be hidden** by one mark. `?city=` and its id opens it. Its pack is still published | The address already chose a city, so this is a filter and not a feature | A second switch. Keeping hidden packs out of the published build: nothing in them is secret |
| 10 | **A street in a tunnel is left out in every city.** Paths in tunnels, and tunnels tagged another way, only where a city asks (`noTunnels` in the pipeline's `Records`) | The rule for all came with downtown San Francisco ([cycle 3](../cycles/cycle-3-downtown.md)). Tunnels on paths there are real underpasses | A setting in `src/world`: the game never needs to know. Leaving streets in to spare Saskatoon's pack, as this record first said: downtown needed the rule |
| 11 | **OpenStreetMap's shoreline is used, though its mappers traced it from Bing's pictures** (`source=Bing` on all six pieces) | Microsoft's terms [allow tracing into OpenStreetMap](https://wiki.openstreetmap.org/wiki/Bing_Maps), and what we take is OpenStreetMap's record, under its licence. ADR 0002 point 1 bars us from tracing Bing ourselves, and still does. Both present packs already rest on such records: 24 in San Francisco's download, 32 in Saskatoon's, counted 2026-12-27 | Drawing a shore from heights: the Caspian is falling, and low land would flood |
| 12 | **The traffic law is a list of dated rules in the city's settings** (`law`): each with its article and since when, and the day the text was read. A rule left out does nothing | A new law may start in Baku on 1 July 2027. Then it is a change of settings | Rules by the city's name. A clock that switches them: the same ride would differ by day, and nobody would have read the new text |
| 13 | **Trees the map does not have stand where a dated Sentinel-2 picture is green** (2026-12-28). The map's own trees come first and nothing is planted within 3 m of one | The map has 1,101 trees and dated photos show wooded hills and avenues. The licence is free, full and open and asks for one line, which the pack and the credits carry. It says that something grows; place, kind and size are INVENTED, and the game says so | Only mapped trees: a bare city, which is wrong too. Trees by rule along every street: no evidence at all. Tracing pictures by Google or Bing: ADR 0002 |

## The pack format

All new fields are optional, and none of them needed a new version: each field's absence has one stated meaning, what the game did before. **The packs are version 8**, for the boxes, bridges and skyline of [downtown and New York](../cycles/cycle-3-downtown.md). The two sets met on 2026-12-27. Where both had a field for one thing, one stayed: `bikeBoth`, which says the side, and not `bikeTogether`; `sea` in `pack.json`, which is `true` or a level; `shared`, which every city now has.

| Field | File | Absent means |
|---|---|---|
| `sea` (rings) | `streets.json` | What `sea` in `pack.json` says, or no sea |
| `names` | `streets.json` | One name |
| `walks[].name`, `walks[].bikes` | `streets.json` | The pack does not say |
| `walks[].shape` | `streets.json` | A path, steps, or a road the game leaves out |
| `landmarks` | `streets.json` | No sights drawn from far away |
| `bikeInferred` | `city.json` | No bikeway with an unknown direction is listed |
| `edges[].stone` | `streets.json` | Not stone blocks, or the map does not say |
| `edges[].slabs` | `streets.json` | The map does not say that a street is laid with paving stones |
| `edges[].fits` | `streets.json` | No other half of the road within our assumed widths. Where present, it is INFERRED from how far apart the map draws the two halves |
| `edges[].bikewayOn` | `streets.json` | The map draws no bikeway of its own beside the street |
| `underpasses` | `streets.json` | Nothing is said of tunnels that are left out |
| `onto` | `city.json` | Nothing is said of how one gets from a street onto the bikeway beside it. Where present, each entry is a way on foot or a driveway on the map with a crossing or a lowered kerb on it. It never says that a bike can be ridden up there, and no kerb named means the map names none |
| `edges[].shared` | `streets.json` | People on foot do not share the path, or the map does not say. Where a city asks (`shared` in `Records`), only the map's own word sets it; elsewhere every path but a cycleway has it until the map says no |
| `edges[].crosses` | `streets.json` | The map does not say that this piece of path crosses a road |
| `bike[].f/b.unsaid`, `.carfree` | `city.json` | Nothing special about what parts a path from the cars |
| `bike[].f/b.beside` | `city.json` | What runs beside a disputed cycleway is not known: it scores Busy |
| `edges[].roundabout` | `streets.json` | The map does not say that it is part of a roundabout |
| `edges[].walled` | `streets.json` | Outside the outline of a walled old town, or the city has none |
| `edges[].turned` | `streets.json` | No recorded drive speaks against the one-way direction |
| `edges[].bikeBoth` | `streets.json` | Bikeways of a one-way street lie one on each side |
| `grades` | `city.json` | Measured where the ground is a survey, else not known |
| `sea` (`true`, or level, source, date) | `pack.json` | No sea stops a rider, or its level is not known |
| `buildings[].how` | `tiles` | As the settings say for buildings |

A game older than these fields would open such a pack and miss them. Game and packs are published together, so we accept that. The next change that alters the meaning of an existing field takes version 9.

## Sources

Clauses and links: [CHORE-1](../chores/chore-1-licences-for-baku.md).

| Source | Role | Verdict |
|---|---|---|
| OpenStreetMap | Streets, bikeways, limits, signals, signs, names, coastline, building outlines, heights and floors, trees, places | **Use.** ODbL, as in ADR 0002 |
| Copernicus 30 m heights (GLO-30) | The ground, its band, the level of the sea, the far land | **Use, with every duty below.** That it may stand beside ODbL is our own reading |
| NASADEM | Checks. The fallback | **Use.** No restrictions; NASA asks to be cited |
| SRTM | Nothing. The same flight as NASADEM, so not a second check | Use |
| AW3D30 | Checks, in our reports only | **Check only.** Credit beside any published comparison |
| ICESat-2 | Checked the trial | **Check only** |
| The Law on Road Traffic, No. 517-IQ | The limit where none is posted, and the rules in the settings | Read at the source ([research 7](../research/07-baku-data.md#the-law-read-at-the-source)). We keep numbers, articles and dates in our own words. **Nobody looked up terms for quoting its text**, which only our research does |
| Canopy height map, Meta and WRI | Nothing | Use, in a file of its own. CC BY 4.0 may not be mixed into an ODbL file, so it is no mask for the ground either |
| Commons, Mapillary, KartaView | Looked at, never stored | **Check only.** Cite the page, author, licence, date taken, date looked at, and what was seen |
| Yandex panoramas | Nothing, looking included | **Out.** Personal, non-commercial use only |
| opendata.az | Nothing | **Out.** Does not allow changes |
| Outlines by Microsoft or Google | Nothing | **Out** by ADR 0002 point 1: made from Bing's and Google's pictures |

## The height source

**Matt chose Copernicus on 2026-12-27**, as the main session recorded it. He was told that:

- NASADEM has no restrictions;
- Copernicus is more accurate: 55% of San Francisco's blocks within 1 point of our laser survey against 45%, and a typical band of 2.7 points against 3.2;
- its terms put liability towards the EU on whoever publishes;
- fitting it beside ODbL is our own reading.

He answered that he wants the Copernicus readings. **That is all he decided.** He has not ridden these hills, and he has not reviewed the licence reading itself.

**Our reading, not a lawyer's.** The licence lets us copy, share, change and combine, for free, and shuts out no use (Articles 4 and 5). ODbL covers the database and not every right in what it holds (2.4), and asks that notices stay (4.2 c). So the files are offered under ODbL **and** say that their heights stay under the Copernicus licence. Nobody we found has said that the two fit, and the OpenStreetMap Foundation calls licences with such duties incompatible for data *added to OpenStreetMap*. We add nothing there: **no height or slope from this ground may go back to the map.**

**The way back is NASADEM**: one setting in `pipeline/baku-ground.ts`, the same name in `facts.ground` in `src/world/cities.ts`, then a download and a build. Hills get less sure and the bands wider. If we break a duty and the licence is ended, this is what we do.

### What the Copernicus licence asks

From the [licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf), read in full. State on 2026-12-27, every row read again in the code and in the built pack, after the first critique round.

| Article | Duty | Where it is met | State |
|---|---|---|---|
| 1 | Whoever uses it accepts the terms | The publisher does, by publishing | Matt chose the source. He has not reviewed the terms |
| 6 (a) | A notice with data passed on unchanged | Nowhere needed: we ship only fitted heights. `far.bin` is thinned to 60 m with a flat sea, which we also count as changed | Does not arise |
| 6 (b) | With changed data, the notice "produced using Copernicus WorldDEM-30 ©...", word for word | The pack's `LICENCE.txt` | Written in `pipeline/baku-ground.ts` |
| 6 (b) | The same, to the player | The credits on screen | Met: a link "Licence notice" in the credit opens the pack's words (`credit` and `notices` in `src/ui/facts.ts`) |
| 6 (b), (c) | The same two texts with an exported ride: its heights come from this ground | `src/route/gpx.ts` | Met: a file with heights carries both texts in its description, from the pack |
| 6 (c) | The sentence that the Copernicus organisations carry no liability, word for word or translated | `LICENCE.txt`, and the credits on screen | Met in both: it is part of the same notice |
| 6 (d) | Never look endorsed by the EU, ESA or Airbus | No logo and no such words anywhere | Met. Keep it so |
| 6 (e) | Whoever may pass the heights on is bound by the same | `LICENCE.txt`: keep the words, and ask the same of the next | Written in `pipeline/baku.ts` |
| 6 (e) | They must know which files | `LICENCE.txt` | Met: it names `ground.bin`, `far.bin`, `city.json` (bands and bridges), the tiles (shop signs) and `pack.json` (the sea). A test holds it to that |
| 7 | "As is". The user protects the EU, ESA, Airbus and the others against claims from its use | Nothing in the code can meet this. **It falls on whoever publishes the game, and on anyone who publishes a copy with Baku in it** | Matt was told; he has not confirmed that he accepts it. The README tells those who copy the game |
| 9, rights | The names may be used to say what the data is, the logos not | Names only | Met |
| 9, ending | Break a duty and all rights end | The fallback above | |

[OpenTopography](https://opentopography.org/citations), where the file comes from, adds a duty of its own: a formal citation. It stands in the same notice. The fallback's notice in `pipeline/baku-ground.ts` has it too.

### The words

> Ground heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

> European Space Agency (2024). Copernicus Global Digital Elevation Model. Distributed by OpenTopography. https://doi.org/10.5069/G9028PQB. Accessed 2026-12-27.

> © OpenStreetMap contributors

For the fallback:

> NASA JPL (2021). NASADEM Merged DEM Global 1 arc second V001. Distributed by OpenTopography. https://doi.org/10.5069/G93T9FD9. Accessed 2026-12-27.

### Which file carries what

| File | Licence | Holds from Copernicus |
|---|---|---|
| `ground.bin` | ODbL, and the Copernicus terms | Heights fitted to the streets |
| `far.bin` | ODbL, and the Copernicus terms. **Not free of ODbL as in the other cities**: the map's shore shapes it | Heights, 60 m apart |
| `city.json` | ODbL, and the Copernicus terms | The band of each street piece |
| `tiles` | ODbL, and the Copernicus terms | How high each shop sign hangs above zero, which is ground height |
| `pack.json` | ODbL, and the Copernicus terms | The level of the sea |
| `streets.json` | ODbL | Nothing |

## The ground gate

Gate G3 of [ADR 0001](0001-platform-and-architecture.md) asks for streets smooth and within 1 point of real grade on 10 blocks. San Francisco was passed at 9 of 10. **Baku does not pass G3, and no 30 m file can.** Where the truth is known, in San Francisco, the best fit puts 55% of blocks within 1 point. In Baku nobody can say, because no true grade exists. G3 is not lowered: it stands as it is, and is written down as not met here. **That is why every hill in Baku is marked as an estimate.**

What a city without a survey must show instead. It is a check that we are honest about the error, not that the error is small:

| Asked | Result of the trial ([research 7, heights](../research/07-baku-heights.md)) |
|---|---|
| At 20 blocks drawn before looking, a source kept out of ground and band lies inside the band at 18 or more | **19** by AW3D30, **18** by NASADEM. Of all 742 blocks, 87% and 86% |
| The width of the band is told beside it | Half the blocks under 2.7 points |
| What a flat city would score is told beside it | **11 of 20. The test is easy** |
| No street point below the sea | None |
| No step a wheel can feel | Grade changes by less than 0.84 points in 10 m at 99% of places. **Nobody has ridden it** |
| Every grade and climb on screen is marked as an estimate, not by colour alone | Not judged here |

**These are numbers of the trial, not of the pack.** The build joins and drops pieces of street, so they must be taken again on it.

## Consequences

- **Whoever publishes a copy of the game with Baku in it takes on Article 7.** MIT covers our code, not these heights. San Francisco and Saskatoon carry nothing of the kind.
- A city's settings are longer: eight sources instead of two names.
- The band is about grade. How sure a whole route's climb is does not follow from it, because errors along a street are not independent. If the screen must give a band for climb, that is a new number from the fit.
- Saskatoon draws one storey where no survey saw a roof, and its pack does not say which buildings. Marking them would change the pack: not done.

## Not checked

- Whether ODbL and the Copernicus licence fit together, by anyone but us. Nobody was asked.
- Which heights over Baku the makers of Copernicus and NASADEM took from other models to fill gaps. Both do so in places, and AW3D30 is among what they used. The checks may be less independent than they look.
- What a mapped shore costs a frame. The coast of the downloaded area has 972 points, before it is closed into rings and cut.
