# Bike Around the World

Ride a bike anywhere in a real city that looks like a photograph of itself. San Francisco, Saskatoon, New York and Baku.

**Status:** first playable version, for four cities: San Francisco from the Mission to Ocean Beach, with the Wiggle and Golden Gate Park, and downtown with the Embarcadero up to Fisherman's Wharf; downtown, the river, Broadway and the southeast in Saskatoon; and in New York the Lower East Side, the East Village, Dumbo and Williamsburg, with the three bridges over the East River; and in Baku the Old City, the seafront and the streets between 28 May station and the Flame Towers. **Baku is not checked on the street**: it is what a map says, its hills are estimates, and at 20 random places 78 of 80 facts could not be verified ([how it was judged](docs/critiques/baku-round-2.md)).

## Play

Needs Node 22.18 or later and a current browser.

```
npm install
npm run data:get     # downloads public data, about 1.6 GB, once; -- --city saskatoon for Saskatoon only, about 380 MB, or new-york, 85 MB, or baku, 8 MB
npm run data:build   # builds the cities, a few minutes
npm run stock        # downloads and prepares the photographs and models, about 1.2 GB once; without it everything is plain shapes
npm run dev          # then open http://localhost:5173
```

Click a city on the world map and you are on a bike in it. There is no route to plan and nothing you must do: ride on any street, path or sidewalk. **W** pedals, **S** brakes, **A** and **D** steer; Shift stands on the pedals, Space hops. **Drag** to look round, and let go to look ahead again; **V** changes between the view over the handlebars and from behind, **P** takes photographs, **H** hides the screen's words, **Esc** pauses. **M** lifts you over the city: click a place, or anywhere, and fly down to it. Settings has the time of day, how busy the streets are, and how much picture your machine should draw. A gamepad and a touch screen should work too, though nobody has tried either.

Streets, hills, bikeways, signals and stop signs come from public records, in Baku from OpenStreetMap and a satellite's heights alone. A building's place and shape come from surveys or the map, and its height from a survey where there is one; in Baku, and where no record has it, the height is estimated; its year, use and floors come from records where a city has them, and its front is drawn to suit them, so it is of the right kind and not a copy. Traffic, people on foot, light timings, parked cars, street furniture, cracks in the road and the mural are invented. Trees in parks stand where a laser survey found them; their kinds are assumed. Shop names come from OpenStreetMap, and shops close and move. This is a game, not advice on where to ride.

## Read more

- What it is: [product](docs/prd/01-product.md), [prior art](docs/research/01-product-and-prior-art.md)
- What it is built with, and why: [platform](docs/research/02-platform.md), [architecture](docs/adr/0001-platform-and-architecture.md)
- The real city: [San Francisco data](docs/research/03-san-francisco-data.md), [Saskatoon data](docs/research/05-saskatoon-data.md), [New York data](docs/research/11-new-york-data.md), [licences](docs/adr/0002-data-and-licences.md)
- A city without official records: [Baku data](docs/research/07-baku-data.md), [its hills](docs/research/07-baku-heights.md), [what may be said and what not](docs/adr/0004-cities-without-official-records.md), [the Baku lifecycle](docs/cycles/baku-lifecycle.md)
- Traffic and stress: [research](docs/research/04-traffic-and-safety.md)
- Finding ideas: [creative design research](docs/research/06-creative-design.md), [first trial](docs/design/exploration-rewards.md)
- Design and feel: [what was read](docs/research/08-design-and-feel.md), [what a playtest found](docs/critiques/cycle-3-design-and-feel.md), [a direction for the whole experience](docs/design/experience-direction.md)
- A photoreal city, [first built in cycle 9](docs/cycles/cycle-9-photoreal.md): [the map of the work](docs/frq/frq-34-photoreal-city.md), [how another game does it](docs/research/12-how-the-reference-does-it.md), [where materials come from](docs/research/13-realism-resource-library.md)
- Progress: [cycle 1](docs/cycles/cycle-1.md), [cycle 2, places](docs/cycles/cycle-2-places.md), [cycle 2, graphics](docs/cycles/cycle-2-graphics.md), [cycle 2, menus](docs/cycles/cycle-2-menus.md), [cycle 2, riders and cars](docs/cycles/cycle-2-movers.md), [cycle 2, parks](docs/cycles/cycle-2-parks.md), [cycle 2, sidewalks](docs/cycles/cycle-2-sidewalks.md), [cycle 2, Saskatoon](docs/cycles/cycle-2-saskatoon.md), [cycle 2, larger map](docs/cycles/cycle-2-larger-map.md), [cycle 3, trees](docs/cycles/cycle-3-trees.md), [cycle 3, New York](docs/cycles/cycle-3-new-york.md), Baku in cycles [4](docs/cycles/cycle-4-baku-0.md), [5](docs/cycles/cycle-5-baku-a.md), [6](docs/cycles/cycle-6-baku-b.md), [7](docs/cycles/cycle-7-baku-c.md) and [8](docs/cycles/cycle-8-baku-d.md), [backlog](docs/backlog.md)

## Putting it online

```
npm run deploy -- --dry   # checks, builds and looks for missing files; pushes nothing
npm run deploy            # the same, then replaces the gh-pages branch, from a clean and current main only
```

It needs the packs from `data:build` and `stock` on your computer. GitHub Pages then serves it at https://matts52.github.io/bikearoundtheworld/, once the repository is public and Settings > Pages is set to the `gh-pages` branch, folder `/ (root)`. Why there, and what it costs: [ADR 0006](docs/adr/0006-served-from-github-pages.md).

## Working on it

```
npm run check        # types, layers, harness, tests
npm run test:all     # the tests with every seed and place, before a release
npm run play:shots   # rides the game and takes pictures (needs Google Chrome)
npm run perf         # time per frame (needs npm run build first)
npm run perf:load    # time to start, and download size (needs npm run build first)
npm run perf:counts  # draws, triangles and memory against the last kept numbers
npm run play:menus   # uses every menu and checks window sizes
npm run data:audit   # what public data holds for each pilot area
npm run data:changes # what changed on Baku's map since the download
```

With Claude Code, ask it to "start the next cycle". The `sdlc-cycle` skill plans and builds with specialist agents; the `critique-cycle` skill has independent critics judge the result.

Free and open source under the [MIT licence](LICENSE). Data keeps its own licences: map data © OpenStreetMap contributors (ODbL). City data from DataSF; elevation from USGS. In Saskatoon: streets data from the City of Saskatoon, which keeps its rights in it; elevation contains information licensed under the Open Government Licence – Canada. In New York: city data from NYC Open Data, elevation from USGS; this is not a City of New York product.

Photographs, models and typefaces by other people are listed with their authors and licences in `pipeline/stock/ledger` and in the game's Credits: CC0, CC BY, OFL and public domain. The earth on the first screen is by NASA.

In Baku: map data © OpenStreetMap contributors. Ground heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. European Space Agency (2024). Copernicus Global Digital Elevation Model. Distributed by OpenTopography. https://doi.org/10.5069/G9028PQB. Accessed 2026-12-27.

**If you publish a copy that includes Baku**, you must pass these notices on, and by Article 7 of the [Copernicus licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf) you protect its owners against liability claims that come from your use. That these heights may sit in a file under ODbL is [our own reading](docs/adr/0004-cities-without-official-records.md), not legal advice. To avoid both, change the height source or leave Baku out.
