# bike-game

Ride a real city before you ride it, and leave with a route you trust. San Francisco first.

**Status:** researched and planned; nothing to play yet.

- What it is: [product](docs/prd/01-product.md), [prior art](docs/research/01-product-and-prior-art.md)
- What it is built with, and why: [platform](docs/research/02-platform.md), [architecture](docs/adr/0001-platform-and-architecture.md)
- The real city: [San Francisco data](docs/research/03-san-francisco-data.md), [licences](docs/adr/0002-data-and-licences.md)
- Traffic and stress: [research](docs/research/04-traffic-and-safety.md)
- Next: [cycle 1](docs/cycles/cycle-1.md)

## Working on it

Needs Node 22.15 or later. No install step yet.

```
npm run check        # layers, harness, tests
npm run data:audit   # what public data holds for the pilot area
```

With Claude Code, ask it to "start cycle 1". The `sdlc-cycle` skill plans and builds with specialist agents; the `critique-cycle` skill has independent critics judge the result.

Free and open source under the [MIT licence](LICENSE). Data keeps its own licences: map data © OpenStreetMap contributors (ODbL). City data from DataSF; elevation from USGS.
