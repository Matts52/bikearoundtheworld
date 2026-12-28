# CHORE-24: What the records say about each building

Status: records joined in [cycle 9](../cycles/cycle-9-photoreal.md); the check of 50 buildings by eye is open. Before: open. For [FRQ-34](../frq/frq-34-photoreal-city.md), wave 0. Owner: `geospatial-engineer` agent. Size: medium. Needed before [FRQ-37](../frq/frq-37-each-citys-own-buildings.md) parts B and D and [FRQ-43](../frq/frq-43-the-city-from-far-and-above.md) part A. Method: the `data-audit` skill.

## Why

The pack keeps a building's outline and height, and nothing else. The records hold more. [Research 12](../research/12-how-the-reference-does-it.md#what-records-could-tell-us) counted them citywide on 2026-12-27; **nobody has joined them to our buildings**, which is the hard part.

## Scope

1. **San Francisco.** Join the [assessor's roll](https://data.sfgov.org/d/wv5m-vpq2) to outlines by parcel. How many of our 53,202 buildings get a year, storeys, use and construction? How often do storeys and measured height disagree? What do the construction letters mean? Find the city's own key, do not guess.
2. **San Francisco, second source.** [Historic status by parcel](https://data.sfgov.org/d/3tsw-4idn): where the two years differ, which is right? One source per property ([ADR 0002](../adr/0002-data-and-licences.md)).
3. **Saskatoon.** Keep OpenStreetMap's kind of building, storeys, roof, material and colour. Count over our 6,424. Ask the city whether it publishes year built or land use, and on what terms.
4. **New York.** The pack has the city's outlines and roof heights only ([research 11](../research/11-new-york-data.md)). Which of year, storeys, use and material can be joined to our outlines? The reference game credits the city and its Landmarks Preservation Commission for exactly these.
5. **Overture.** It holds material and roof fields, and also Google's and Microsoft's outlines. Can rows be kept by source? Is there anything in our cities that OpenStreetMap lacks? If not, drop it.
6. **Aerial pictures.** Read NAIP's terms and dates for San Francisco and New York. Find out what Saskatoon and Saskatchewan publish, and whether we may ship colours taken from it.
7. **The cost.** What do these facts add to the pack, per tile?

## Done when

- A table for each city: fact, source, date, licence, share of **our** buildings that have it, share that looks wrong in a sample of 50.
- `npm run data:audit` prints the shares again.
- A plain yes or no for Overture and for each aerial source, with the words of the licence.
- What stays `unknown` is listed, so that nobody calls an invented colour a fact.

## Watch out

- Parcels are not buildings. Condominiums share one outline; one parcel may hold a house and a cottage.
- The roll has owners' and value fields in some versions. **Take only year, storeys, construction and use.**
- A year in the roll may mix old and new work, by the city's own note.
- Units may differ between years of the roll: pin one year.
