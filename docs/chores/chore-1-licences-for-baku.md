# CHORE-1: Read the licences of Baku's sources, and write ADR 0004

Status: **reading done, 2026-12-27; one judgement is left to ADR 0004** (below). Stage 0 of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owners: the `geospatial-engineer` agent reads, the `architect` agent writes the ADR.

## Why

[ADR 0002](../adr/0002-data-and-licences.md) lets in only data we may store, change and ship. The `data-audit` skill says: licence first, and read the licence itself, not a summary. For Baku only summaries had been read ([research 7](../research/07-baku-data.md)).

## Verdicts

All read on 2026-12-27. The clauses are quoted under the table. **Use** means it may go in a pack. **Check only** means we may compare with it and publish what we find, but no value in a pack may come from it.

| Source | Verdict | Why |
|---|---|---|
| Copernicus 30 m heights (GLO-30) | **Use**, with two notices | We may copy, change, combine and share it, free of charge. That the result may *also* carry ODbL is our reading; no text says so |
| NASADEM, SRTM 30 m | **Use** | No restrictions. The fallback, and a check: Matt chose Copernicus on 2026-12-27 (ADR 0004) |
| AW3D30 | **Check only** | Comparing and publishing are fine with a credit. Commercial users must tell JAXA first, which MIT cannot pass on |
| ICESat-2, GEDI | **Check only** | Free to use. NASA's own files need an account, and we make none. ICESat-2 points came from OpenAltimetry's public service without one |
| Canopy height map, Meta and WRI, versions 1 and 2 | **Use, in a file of its own**; checking is free | CC BY 4.0, both versions. Do not mix it into an ODbL file |
| Wikimedia Commons | **Check only** | Each photo has its own licence. Look and cite |
| Mapillary, KartaView | **Check only** | Photos are CC BY-SA 4.0. Mapillary bans scraping |
| Panoramas by Yandex | **Out**, looking included | Personal, non-commercial use only |
| Google Street View | **Out**, as before | Its rules ban making data from it |
| opendata.az | **Out** | Lets you use, copy and share, never change. Claims all rights. Unless [CHORE-3](chore-3-letters-from-the-player.md) brings written permission |
| Building outlines by Microsoft or Google | **Out, by our own rule** | Their licences are open. The pictures behind them are Bing's and Google's, which ADR 0002 point 1 bars |

## Copernicus: may a ground fitted to OpenStreetMap streets be shipped?

**Stored, changed, combined, shipped: yes, in so many words.** [Licence for COP-DEM-GLO-30-F](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf), a PDF of 3 pages, read in full:

> Article 4: "The Licensor grants to the User the following non-exclusive rights of use regarding the Copernicus WorldDEM-30: (a) reproduction; (b) distribution; (c) communication to the General Public; (d) adaptation, modification and combination with other data and information."

> Article 3: "The rights granted under this Licence are worldwide and without limitation in time."

> Article 5: "The use rights granted under this licence are free of charge to the User."

No kind of use is excluded. The word "commercial" does not appear, so commercial reuse is allowed by silence, not by name.

**What it asks in return**, Article 6:

> (b) "Where the Copernicus WorldDEM-30 data have been adapted or modified, the User shall provide the following notice: "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved”."

> (c) "The following sentence or its translation in any language shall be added by such Users in a licence or any legal warning or notice covering their distribution or communication to the General Public of the Copernicus WorldDEM-30: "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30"."

> (e) "Where the user grants to any Subsequent User the rights to distribute or communicate to the General Public the Copernicus WorldDEM-30, modified or not, he shall ensure that its Subsequent Users are bound by the above obligations."

Also: do not suggest that they endorse us (6d), and "The User will protect the Licensor and these legal entities and the Provider against any liability claim resulting from its use" (Article 7). Whoever publishes the game takes that on.

**Offered under ODbL: our reading is yes, if the file says both things.** From the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/):

> 2.4: "The individual items of the Contents contained in this Database may be covered by other rights [...] and this License does not cover any rights (other than Database Rights or in contract) in individual Contents contained in the Database."

> 4.4 d: "You must not add Contents to Derivative Databases under Section 4.4 a that are incompatible with the rights granted under this License."

- Heights solved along OpenStreetMap streets are a changed OpenStreetMap database, so ODbL applies to the file whatever the heights came from.
- ODbL covers the database, not every right in what it holds. Copernicus grants the same freedoms ODbL does: copy, change, share, no field shut out. It adds notices, and ODbL 4.2 c already says to keep notices intact.
- So `ground.bin` is offered under ODbL **and** says that its heights stay under the Copernicus licence, whose notices must travel with it. "ODbL" alone would be wrong.

**The judgement left to ADR 0004.** Nobody we found has said the two fit together, and one text leans the other way. The OpenStreetMap Foundation's [page on compatibility](https://osmfoundation.org/wiki/Licence/Licence_Compatibility) says of data to be *added to OpenStreetMap*: "Licences and terms of use that require attribution of the third party data source directly on derived works are incompatible", and "We cannot indemnify data sources". Copernicus asks for both. That page is about giving data to OpenStreetMap, which we do not do. But it shows that 4.4 d could be read more strictly than we read it. The ADR either accepts that risk and says so, or fits NASADEM instead, where the question does not arise.

It also means: **no height or slope from this ground may go back into OpenStreetMap.**

**The copy we downloaded carries the same terms.** [OpenTopography's page](https://portal.opentopography.org/raster?opentopoID=OTSDEM.032021.4326.3) calls it the 2023_1 version "as downloaded directly from ESA", "available on a free basis for the general public under the terms and conditions of the Copernicus license found here". The link goes to the same PDF, byte for byte, as the one on the Copernicus site. The [current ESA set of licences](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf) holds the same Articles 4 and 6. OpenTopography adds one condition of its own: "[As a condition of use, you must cite the use of OpenTopography data in your work with a formal citation](https://opentopography.org/citations)".

## Credit lines

**On the game's credits screen, and in the pack's `LICENCE.txt`, naming every file that holds heights:**

> Ground heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
> The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

> European Space Agency (2024). Copernicus Global Digital Elevation Model. Distributed by OpenTopography. https://doi.org/10.5069/G9028PQB. Accessed 2026-12-27.

The first two sentences must be word for word; the second may be translated. The words before "produced using" are ours. `LICENCE.txt` also says that anyone who passes the heights on must keep both.

**OpenStreetMap**, as in the other cities: "© OpenStreetMap contributors", with its link and the ODbL's.

**Only if used:**

| Source | Line |
|---|---|
| NASADEM | NASA JPL. (2020). NASADEM Merged DEM Global 1 arc second V001 [Data set]. NASA Land Processes Distributed Active Archive Center. https://doi.org/10.5067/MEASURES/NASADEM/NASADEM_HGT.001 |
| SRTM, the file we hold | NASA Shuttle Radar Topography Mission (SRTM) (2013). Shuttle Radar Topography Mission (SRTM) Global. Distributed by OpenTopography. https://doi.org/10.5069/G9445JDF. Accessed 2026-12-27. |
| AW3D30, beside any published comparison | Credit: AW3D30 (JAXA). Japan Aerospace Exploration Agency (2021). ALOS World 3D 30 meter DEM. V3.2, Jan 2021. Distributed by OpenTopography. https://doi.org/10.5069/G94M92HB. Accessed 2026-12-27. |
| Canopy, version 1 | Meta and World Resources Institute (WRI) - 2024. High Resolution Canopy Height Maps (CHM). Source imagery for CHM © 2016 Maxar. Accessed (date). CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed by us: (how) |
| Canopy, version 2 | Meta and World Resources Institute (WRI) - 2026. Version 2 High Resolution Canopy Height Maps (CHMv2). Source imagery for CHM © 2016 Vantor. Accessed (date). CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed by us: (how) |

## The other clauses

**NASADEM and SRTM.**

> "Unless the content is marked with a use restriction or license, data provided from a NASA-led mission are licensed as Creative Commons Zero (CC0). While there are no restrictions on the use of these data, data users are very strongly urged to cite the data used in their work products." ([NASA's data use guidance](https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance), [copy of 2026-11-24](http://web.archive.org/web/20261124085536/https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance))

> "This dataset is openly shared, without restriction, in accordance with the EOSDIS Data Use and Citation Guidance." ([NASADEM's page](https://www.earthdata.nasa.gov/data/catalog/lpcloud-nasadem-hgt-001), [copy of 2026-12-04](http://web.archive.org/web/20261204021800/https://www.earthdata.nasa.gov/data/catalog/lpcloud-nasadem-hgt-001))

NASA's site refused us, so both were read in the Internet Archive's copies. A [NASA page that did open](https://science.data.nasa.gov/about/license) says the same about CC0. For SRTM's own page neither the site nor the archive opened; its [catalogue record](https://cmr.earthdata.nasa.gov/search/collections.umm_json?short_name=SRTMGL1&version=003) opened, marks no restriction and points to the same policy. **The file in hand is SRTM, not the reworked NASADEM.** If a fallback ships, download NASADEM: its own page is the clearer one.

**AW3D30.** [JAXA's terms](https://earth.jaxa.jp/en/data/policy/):

> 2: "the user can use, modify or distribute to the third party the Research Data at his/her disposal without a fee."

> 2.1: "The user also needs to credit JAXA as the original distributor when distributing any derivatives of the Research Data to any third party or making such derivatives public."

> 2.3: "The user can use the Research Data for commercial purposes without a fee; however, the user needs to notify JAXA thereof in advance."

- **Publishing the comparison is allowed**, with the credit. 2.2 says a note to JAXA "would be appreciated". None was sent.
- **A band is a value.** If the error band in a pack were computed from AW3D30, the pack would hold something made from it, and 2.3 would follow the game to everyone who reuses it. Set the band from SRTM or NASADEM. Keep AW3D30 to figures in our reports.
- The dataset's own page is down. That these terms are the ones it uses was read in a [copy of 2025-06-10](http://web.archive.org/web/20250610013346/https://www.eorc.jaxa.jp/ALOS/en/dataset/aw3d30/aw3d30_e.htm).

**ICESat-2 and GEDI.**

> "These data are freely, openly, and fully available to use without restrictions, provided that you cite the data" and "fully accessible, provided that you are logged into your NASA Earthdata profile" ([ICESat-2 ATL08's record](https://cmr.earthdata.nasa.gov/search/collections.umm_json?short_name=ATL08))

GEDI's page has the same sentence as NASADEM's ([copy of 2026-12-03](http://web.archive.org/web/20261203022316/https://www.earthdata.nasa.gov/data/catalog/lpcloud-gedi02-a-002)). One file of each over Baku was asked for without an account. Both sent us to NASA's sign-in. Other ways to the same points were not looked for.

**Canopy height map.** Amazon's registry, in entries managed by Meta, gives [version 1](https://registry.opendata.aws/dataforgood-fb-forests/) and [version 2](https://registry.opendata.aws/dataforgood-fb-forestsv2/) the same licence, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en). We may "produce, reproduce, and Share Adapted Material" (2 a 1), and must keep the creators' names, "indicate if You modified the Licensed Material" and link the licence (3 a 1).

- **Do not mix it with OpenStreetMap in one shipped database.** The OpenStreetMap Foundation "[identified at least one point of incompatibility](https://blog.openstreetmap.org/2017/03/17/use-of-cc-by-data/)" between CC BY 4.0 and ODbL, about copy protection. Trees taken from it need a file of their own under CC BY.
- Sorting those trees by OpenStreetMap streets or buildings before they are stored would mix them. So would using the map as a mask in the ground fit, an idea in research 7. Do the first when drawing, and leave the second out.
- The licence is stated in the registry. The [read-me beside version 1's files](https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/readme.txt) says nothing about it.

**Photos: Commons, Mapillary, KartaView.**

> Commons: "Files are available under licenses specified on their description page." ([foot of every page](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia))

> Mapillary, 3: "Your use of any User Content provided by other users is subject to the Creative Commons Share Alike (CC BY-SA) license, unless we indicate otherwise." It forbids "any data mining, robots or similar data gathering or extraction methods not approved by Mapillary". ([Terms](https://www.mapillary.com/terms) of 2024-02-15)

> KartaView, 4: "You are free to copy, distribute, transmit and adapt data on KartaView, as long as you comply with the applicable open source license and credit Grab and the KartaView contributors. We require that you use the credit "© Grab and KartaView Contributors"." ([Terms](https://kartaview.org/terms), changed 2025-06-17)

**How to cite a photo as evidence:** link to its page, author, licence, date taken, date we looked, and what we saw in our own words. No copy, crop or tracing in the repository. A photo confirms or contradicts a value; it never fills one in.

**Yandex.** [Terms of Yandex Maps](https://yandex.com/legal/maps_termsofuse/en/):

> 5.7: "Any information used in the Service is intended for personal non-commercial use only. In this respect, it is prohibited to copy, reproduce, process, distribute, make available to the public on the Internet, use the data in any way in the media or for commercial purposes without the right holder’s prior written permission"

5.9 adds that it is not meant "to establish or confirm any facts". The terms do not name panoramas; "any information" covers them. So it is out for checking too.

**Google.** [Its guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/) list as prohibited: "Creating data from Street View images, such as digitizing or tracing information from the imagery".

**opendata.az.** [Terms of use](https://opendata.az/en/page/term-of-use), read in English, and 2.1 and 5 in Azerbaijani too:

> 2.1: "You have the right to view the data available on the Portal, and to use, copy and share it in accordance with the law."

> 5.1: "The Agency owns all rights to the Portal, including the related software and any content provided or obtained through the Portal, including intellectual property rights protected by law."

Changing data is not among the rights given, and a pack is changed data.

**Building outlines.** Microsoft: "We have detected 1.4B buildings from Bing Maps imagery", under [CDLA Permissive 2.0](https://github.com/microsoft/GlobalMLBuildingFootprints). Google: CC BY 4.0 or ODbL, as you choose, from "high-resolution satellite imagery", for "Africa, South and South-East Asia, Latin America and the Caribbean" ([Open Buildings](https://sites.research.google/gr/open-buildings/)). Azerbaijan is not in that list. If anyone wants Microsoft's, the thing to change is ADR 0002, not the licence.

## What ADR 0004 must decide

"Cities without official records", proposed by the `architect` agent:

1. Each source's role: gives a value, or only checks one.
2. Ground from one coarse model, with an error band, and the others used only to set the band ([FRQ-11](../frq/frq-11-hills-from-rough-heights.md)). **By the reading above, AW3D30 may not set a band that ships.**
3. A source for each kind of fact, and what silence means ([FRQ-12](../frq/frq-12-a-source-for-each-fact.md)).
4. Which pack files are under which licence, and the credit lines. **Accept or refuse Copernicus heights inside an ODbL file.** Every file that holds a height, grade or band needs the notices. `far.bin` stays free of ODbL only if no OpenStreetMap shore or street shaped it.
5. The changed ground gate: what replaces "within 1 point of real grade" where no real grade exists.

## Done when

- [x] Every row says use, check only, or out, with the clause quoted and its link.
- [ ] ADR 0004 exists, names what was rejected, and answers point 4.
- [ ] No pack is built from a source whose row is open. No row is open; no pack exists yet.

## Not checked

- Nobody was asked: not ESA, Airbus, JAXA, Meta or the OpenStreetMap Foundation.
- Which cells over Baku Copernicus or NASADEM filled from other models, AW3D30 among them. Both say they do so in places.
- What the canopy map's second version shows of Baku. Its files for the area are listed in Meta's store; none was opened.
- Yandex's general user agreement, which its map terms build on. The map terms alone settle it.

## Watch out

This is an engineering reading, not legal advice, as ADR 0002 says of itself. Terms change: read them again before a release that comes long after 2026-12-27.
