# ADR 0002: Data and licences

Status: proposed, 2026-12-26. This is an engineering reading of the licences, not legal advice.

## Decisions

1. **Only data we may store, change and ship.** In use: DataSF (PDDL), USGS (public domain), OpenStreetMap (ODbL). Nothing from Google, Apple or Bing, including by tracing.
2. **One source per property per city.** For example, bikeway type comes only from DataSF and lane count only from OpenStreetMap. The OpenStreetMap Foundation's [guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) treats that as a collection of independent databases, which keeps share-alike to the OpenStreetMap part. Filling gaps in one source from another may not qualify. It also makes errors traceable.
3. **OpenStreetMap-derived layers are separate files** in a pack, offered under ODbL together with how they were made. *Cycle 1:* bikeways, speeds and signs are matched to OpenStreetMap streets, and the ground is smoothed along them, so `streets.json`, `city.json` and `ground.bin` are all offered under ODbL. Only `far.bin` is free of it.
4. Disagreements between sources are **reported** by the pipeline, not blended.
5. Each feature keeps `source`, `observed` date and `measured`, `inferred` or `unknown`.
6. **Attribution** is in the game and on every shared picture or page: "© OpenStreetMap contributors", plus thanks to DataSF and USGS.
7. Every new source passes the `data-audit` skill first. Mapillary or Commons photos may be looked at to check our work; storing them needs its own decision (share-alike).

8. **The game is free and open source.** Code and docs are [MIT](../../LICENSE); third-party data keeps its own licence, so OpenStreetMap-derived pack files stay ODbL.
9. **No non-commercial or no-derivatives data or art**, even though we do not sell: MIT lets others reuse the game commercially, and such terms would break that.

10. **Places** (FRQ-4) come only from OpenStreetMap, in a download of their own that also asks for the date of each record. Editors' names come with those dates; they stay in `data/raw` and never enter a pack. The city's business register is used to check places, never to fill them in.
11. **Lines on why a place matters** are our own words for facts read elsewhere, and name where the fact was read. Landmark shapes and colours were judged by eye from Commons photos, which are not stored here.
12. **Park trees** (FRQ-8) come from the USGS laser survey CA_SanFrancisco_1_B23 of April 2023 (public domain): place, height and width. Trees on streets stay the city's. No open record names the kind of each park tree, so kinds are drawn by chance from a mix written for each park, and the game says they are assumed. OpenStreetMap's single trees check ours; the few it calls broadleaved are not drawn as palms.
13. **Saskatoon** (cycle 2). OpenStreetMap, as above. Ground, bridges, trees and building heights: Natural Resources Canada, under the [Open Government Licence - Canada 2.0](https://open.canada.ca/en/open-government-licence-canada), which asks for its own line of thanks; the game shows it. Heights use two flights of the same product, 2021 and, for towers it left out, 2019: one source, two dates.
14. **The city's street record has no formal licence.** Its catalogue says it is "investigating options for formal open data licensing" and asks to "treat this as a broad license to use" the data; its [web page](https://www.saskatoon.ca/services-residents/connect-your-city/open-data) says free to use, re-use and redistribute; the item itself is marked CC-BY-SA. We use only the listed "Road Network - Divided", thank the city, repeat that it keeps its rights and gives no warranty, and use nothing its server holds but does not list. If the city settles on other terms, this must be looked at again.
15. Signs on OpenStreetMap are **compared** with the city's in Saskatoon. Where they disagree the game says it is not known who must stop; neither fills in for the other.
16. **San Francisco's buildings have two sources, split by place** (cycle 3, downtown). Inside the downtown box, outlines come from OpenStreetMap and heights from the USGS laser survey of 2023. Outside it, both come from DataSF, 2010. No building takes one property from both, and none is filled from the other source, so decision 2 holds on each side of the line. The tile files are offered under ODbL, as before.

## Consequences

- Being free does not relax ODbL or Google's terms. Attribution and share-alike apply all the same.

- Some gaps stay visible because we may not patch them from the other source.
- Players' rides are personal data. They stay on the device unless exported.
- Data errors found in play should go back to OpenStreetMap or the city, from observation on the ground or licensed evidence.
