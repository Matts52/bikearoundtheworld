---
name: run-game
description: Build the city, start the game, ride a route and take screenshots with one command. Use whenever a change must be seen in the running game, or to play it.
---

# Run the game

First time in a checkout (about 1.6 GB to download, most of it the laser survey of San Francisco's parks and downtown roofs, of which about 40 MB is kept; or 65 MB with `-- --city saskatoon`, 85 MB with `new-york`, 8 MB with `baku`; then a minute or two):

```
npm install
npm run data:get      # pinned public data into data/raw
npm run data:build    # the city packs into data/packs
npm run dev           # play at http://localhost:5173
```

Look at it without playing. This needs Google Chrome; pictures and `log.json` go to `artifacts/`:

- `npm run play:shots -- --tour` takes every screen and the known hard places. Look at them all after a drawing or UI change.
- Add `--only castro,title` for a few places or screens, `--light fog` (day, golden, fog, dusk) or `--quality low` (medium, high) to see those.
- `npm run play:shots -- --places` finds a cafe by name, routes to it, arrives, and pictures the landmarks and some shop fronts.
- `npm run play:shots -- --parks` takes every large park without words on the screen, for a blind test, in about half a minute.
- `npm run play:shots -- --for 540 --every 30` lets the pilot ride the Wiggle, about 8 minutes, and logs street, stress, speed, grade and signals.
- `npm run play:shots -- --closeup` takes the rider, other cyclists and every vehicle from close by. Use it after a change to a model.
- `npm run play:shots -- --trees` takes every kind of tree side by side, in colour and in grey, then Dolores and Duboce. Use it after a change to a tree.
- `--free` lifts the 60 Hz limit, to compare what a frame costs before and after a change on one machine.
- `--keys` rides with real key presses instead. `--ride shortest` takes the direct hill; `--ride embarcadero` takes the second suggested ride; `--ride -122.4218,37.7646` starts at a place.
- `--city saskatoon`, `new-york` or `baku` works with the tour and the rides; the rides of Saskatoon and New York go over a river, Baku's starts at the harbour. `--places`, `--parks`, `--trees` and `--closeup` know San Francisco only.
- `--window` shows the browser. Only then are `frameMs` a player's frame times. `--webgl` forces the fallback.

`npm run play:menus` goes through every menu, by keys alone and by a simulated gamepad alone, then photographs each screen in six window sizes and fails if something is cut off or covers the route. `-- --only keys` runs one part; the parts are listed at the top of `scripts/menus.ts`.

In the address bar: `?city=saskatoon`, `new-york` or `baku`, `?ride=wiggle` (or `river`: the city's own ride), `?ride=lon,lat&look=degrees` (0 east, 90 north), `&auto`, `?webgl`, `?seed=2`. In the console, `game` and `scout` are the running game and map.

A picture taken is not a picture checked: open it.
