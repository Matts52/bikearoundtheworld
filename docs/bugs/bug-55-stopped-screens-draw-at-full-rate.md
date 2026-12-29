# BUG-55: Stopped screens are drawn at full rate, as if they were new each frame

Status: fixed in [cycle 10](../cycles/cycle-10-quiet-when-stopped.md): paused 2.4%, the 2D map 2.0% of the page's thread. The first picture after a pause takes 22 to 27 ms, about one frame late. Found by measurement on 2026-12-28 ([research 15](../research/15-what-the-machine-does-when-the-player-stops.md)). Severity: medium on its own — no frame is late and nothing drawn is wrong — and the sharpest piece of [FRQ-58](../frq/frq-58-no-work-the-player-cannot-see.md), the player's ask about system load. Owner: `gameplay-engineer` agent for the loop and the 2D map, `rendering-engineer` agent for skipping the 3D draw.

## What happens

On the pause screen, nothing on screen changes, yet the whole city is rendered 60 times a second: 38 to 43% of a core on an M1 Pro. With the 2D city map open over a ride, it is worse than riding: the full street map is repainted from scratch every frame, and beneath it the 3D city — fully covered — is rendered too. The page's thread is 99.9% busy and frames fall to 50 to 56 a second (the probe `still.ts`, commit `70fb678`, three runs).

**Expected:** a screen on which nothing moves costs almost nothing after its first frame. A laptop on the pause screen cools down; it does not run as if ridden through.

## To reproduce

At `65476fe` or before: `npm run build`, then `npm run perf:still -- --dist <that build>` and read the paused and 2D-map rows. Or by hand: `npm run dev`, start a ride, press Escape, and watch the page's process in a task monitor; then open the city map and watch it climb.

## Why

- `src/ui/play.ts` runs one `requestAnimationFrame` loop that calls `game.frame` in every state, and `plain.draw()` on top whenever the 2D map is up.
- `src/app/game.ts` `frame()` calls `this.view.draw(...)` unconditionally, so the full 3D render runs while paused and under screens that cover it. (Under the fly-over map and the arrival flight it also runs; some of that is deliberate — it warms pipelines and tiles during the flight, [BUG-42](bug-42-freezes-just-after-the-start.md) — so treat that case with care.)
- `src/ui/mini.ts` `drawStreets` repaints every visible street, area and shore on each call; `plainMap` in `src/ui/play.ts` calls it every frame even when the camera and the bike are still.
- Nothing marks a picture as unchanged: there is no dirty flag, no cached layer, no lowered rate.

What is *not* broken: a hidden tab stops (the browser halts `requestAnimationFrame`, and `visibilitychange` pauses the ride), and leaving a city is a full page reload, so nothing lingers.

## Fixed when

On this machine, or the reference machine once [CHORE-19](../chores/chore-19-name-the-machines.md) names one, measured by `npm run perf:still` (first by a probe, which [CHORE-31](../chores/chore-31-a-command-that-measures-the-game-at-rest.md) replaced):

- Paused, one second after the traffic has faded: page thread busy at most 5%.
- The 2D city map, camera and bike still: at most 5%; while dragging or zooming it may spend what it needs, and never less smoothly than today.
- Riding is untouched: `npm run perf` no worse, and the step from paused back to riding shows no visible hitch (the first resumed frame must not pay for a cold start — keep what warming needs).
- `npm run play:shots -- --tour` shows the same pictures: this bug is about how often screens are drawn, not what is on them.

## Where to start

1. **Skip the 3D draw when it cannot be seen or cannot change** (`src/app/game.ts`, `src/render/view.ts`): while paused, draw until the traffic fade ends, then stop until state, settings, size or quality change. Under the opaque 2D map, do not draw at all. Resize, quality change and photo mode must each force a frame.
2. **The 2D map draws on change only** (`src/ui/play.ts`, `src/ui/mini.ts`): repaint when the camera or the bike has moved; or keep the street layer on an offscreen canvas and redraw only the rider mark. The map is static while the ride is paused.
3. **The fly-over and arrival cases** belong to [FRQ-58](../frq/frq-58-no-work-the-player-cannot-see.md): what the flight needs for warming and the handover must be kept.

## Not tested

The graphics card's own time and power (the busy shares above are the page thread only; the card draws every one of those frames too); a visible window; battery; WebGL 2; the other cities (the code is city-independent); whether the pause screen's faded traffic ever truly settles or keeps fading forever (`traffic.fade` runs every frame while paused — whoever takes slice 1 should check when it reaches rest).
