# ADR 0002: Data and licences

Status: proposed, 2026-12-26. This is an engineering reading of the licences, not legal advice.

## Decisions

1. **Only data we may store, change and ship.** In use: DataSF (PDDL), USGS (public domain), OpenStreetMap (ODbL). Nothing from Google, Apple or Bing, including by tracing.
2. **One source per property per city.** For example, bikeway type comes only from DataSF and lane count only from OpenStreetMap. The OpenStreetMap Foundation's [guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) treats that as a collection of independent databases, which keeps share-alike to the OpenStreetMap part. Filling gaps in one source from another may not qualify. It also makes errors traceable.
3. **OpenStreetMap-derived layers are separate files** in a pack, offered under ODbL together with how they were made. *Cycle 1:* bikeways, speeds and signs are matched to OpenStreetMap streets, and the ground is smoothed along them, so `streets.json`, `city.json` and `ground.bin` are all offered under ODbL. Only `far.bin` is free of it.
4. Disagreements between sources are **reported** by the pipeline, not blended.
5. Each feature keeps `source`, `observed` date and `measured`, `inferred` or `unknown`.
6. **Attribution** is in the game and on every shared picture or page: "© OpenStreetMap contributors", plus thanks to DataSF and USGS. Other cities add their own; Baku's heights carry a notice that must be passed on whole ([ADR 0004](0004-cities-without-official-records.md)).
7. Every new source passes the `data-audit` skill first. Mapillary or Commons photos may be looked at to check our work; storing them needs its own decision (share-alike).

8. **The game is free and open source.** Code and docs are [MIT](../../LICENSE); third-party data keeps its own licence, so OpenStreetMap-derived pack files stay ODbL.
9. **No non-commercial or no-derivatives data or art**, even though we do not sell: MIT lets others reuse the game commercially, and such terms would break that.

10. **Places** (FRQ-4) come only from OpenStreetMap, in a download of their own that also asks for the date of each record. Editors' names come with those dates; they stay in `data/raw` and never enter a pack. The city's business register is used to check places, never to fill them in.
11. **Lines on why a place matters** are our own words for facts read elsewhere, and name where the fact was read. Landmark shapes and colours were judged by eye from Commons photos, which are not stored here.
12. **Park trees** (FRQ-8) come from the USGS laser survey CA_SanFrancisco_1_B23 of April 2023 (public domain): place, height and width. Trees on streets stay the city's. No open record names the kind of each park tree, so kinds are drawn by chance from a mix written for each park, and the game says they are assumed. OpenStreetMap's single trees check ours; the few it calls broadleaved are not drawn as palms.
13. **Saskatoon** (cycle 2). OpenStreetMap, as above. Ground, bridges, trees and building heights: Natural Resources Canada, under the [Open Government Licence - Canada 2.0](https://open.canada.ca/en/open-government-licence-canada), which asks for its own line of thanks; the game shows it. Heights use two flights of the same product, 2021 and, for towers it left out, 2019: one source, three dates. **The southeast** (cycle 13) comes from its flight of 2022, `NRCAN-FHIMP_PICAI_SK_MultipleAreas_UTM13_2022-1m`, wherever that of 2021 did not look: one flight for each place, 2021 first, except that where 2021 kept a bridge as ground the lower of the two is the ground. The city's [neighbourhood profiles](https://www.saskatoon.ca/sites/default/files/documents/2025%20Neighbourhood%20Profiles.pdf) of 2025 (census of 2021) were read for the years in which each part was built; three lines in `src/world/house.ts` follow from them, and no figure is copied into the game. A building that neither flight saw standing has the height OpenStreetMap gives, where it gives one, and the pack marks it `mapped`; no measured height is ever replaced.
14. **The city's street record has no formal licence.** Its catalogue says it is "investigating options for formal open data licensing" and asks to "treat this as a broad license to use" the data; its [web page](https://www.saskatoon.ca/services-residents/connect-your-city/open-data) says free to use, re-use and redistribute; the item itself is marked CC-BY-SA. We use only the listed "Road Network - Divided", thank the city, repeat that it keeps its rights and gives no warranty, and use nothing its server holds but does not list. If the city settles on other terms, this must be looked at again.
15. Signs on OpenStreetMap are **compared** with the city's in Saskatoon. Where they disagree the game says it is not known who must stop; neither fills in for the other.
16. **New York** (cycle 3). OpenStreetMap, as above. Buildings, trees, bikeways, speed limits and stop signs: NYC Open Data. Its [FAQ](https://www.nyc.gov/opendata/get-started/FAQs) says there are "no restrictions on the use of Open Data", and the city's [open data law](https://codelibrary.amlegal.com/codes/newyorkcity/latest/NYCadmin/0-0-0-204577) is the ground for it. **Both were read as search extracts**: the site turned an automated reader away, so a person should read the full terms, and whether an agency adds its own, before a release to others. The city is thanked, no warranty is claimed, and the pack says it is not a City of New York product. Ground and bridges: USGS (public domain).
17. **Traffic lights in New York are OpenStreetMap's**, because the city publishes no list of them. That is still one source for that property in that city, and the game names it. Stop signs on the map are only compared, as in Saskatoon.
18. **San Francisco's buildings have two sources, split by place** (cycle 3, downtown). Inside the downtown box, outlines come from OpenStreetMap and heights from the USGS laser survey of 2023. Outside it, both come from DataSF, 2010. No building takes one property from both, and none is filled from the other source, so decision 2 holds on each side of the line. The tile files are offered under ODbL, as before.

## Consequences

- Being free does not relax ODbL or Google's terms. Attribution and share-alike apply all the same.

- Some gaps stay visible because we may not patch them from the other source.
- Players' rides are personal data. They stay on the device unless exported.
- Data errors found in play should go back to OpenStreetMap or the city, from observation on the ground or licensed evidence.

## Pictures from the air and from space, 2026-12-28

The city from above (`pipeline/overview.ts`) is city data, built into each pack, so its sources stand here and in the pack, not in the ledger of borrowed photographs and models.

| Source | Where | Licence | What it asks |
|---|---|---|---|
| USDA National Agriculture Imagery Program, from the USGS National Map | San Francisco, New York | Public domain | A credit, given on the map |
| Copernicus Sentinel-2, single raw pictures, not a ready-made mosaic | Saskatoon, Baku | Copernicus Sentinel data: free, full and open; may be copied, changed and shared | "Contains modified Copernicus Sentinel data", shown on the map |
| NYC Open Data, Building Footprints, beyond the riding area | New York | No restrictions on use | A credit, given on the map |

Ready-made mosaics of Sentinel pictures by other firms are often for non-commercial use only. Do not swap one in.
