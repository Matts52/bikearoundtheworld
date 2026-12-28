# FRQ-35: Light and sky like a photograph

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirement: CITY-1. Owner: `rendering-engineer` agent. Size: A small, the rest medium. Part A's tone mapping can start now; its photographed sky is a borrowed file and waits for [CHORE-23](../chores/chore-23-asset-ledger-and-credits.md).

## Request

Light the street as a camera would see it: a real sky, soft shade, dark corners, and nothing burnt out.

## Today

- `renderer.toneMapping` is 0, none. Colours above full brightness are cut off, so a white wall in the sun and a pale one are the same white.
- One `DirectionalLight` and one `HemisphereLight` with two colours (`src/render/view.ts`). Shade has no direction.
- Nearly every material is Lambert: it cannot shine. Only riders and vehicles use a standard material, with a made-up sky around them.
- One shadow map of 2,048 dots over 150 m: 7 cm a dot, everywhere the same. Nothing darkens where a wall meets the ground except paint.
- The same numbers for every city.

## Scope

| Part | What changes | Size |
|---|---|---|
| **A. Tone mapping and a real sky** | AgX or ACES at the end; a photographed `puresky` as the backdrop and, blurred, as the light. Every colour in the game then needs a look, since they were picked without it | Small to try, medium to tune |
| **B. Materials that answer light** | Walls, road and leaves move from Lambert to the standard material at `medium` and above | Small, with [FRQ-36](frq-36-photographed-surfaces.md) |
| **C. Dark corners** | Ambient occlusion at half size, so doorways, sills, cars and kerbs sit in the picture | Small |
| **D. Shadows sharp near, soft far** | Cascades, or two maps, as [RQ-4](../research/10-performance-open-questions.md#rq-4-what-do-shadows-cost-and-what-is-cheaper) finds | Medium |
| **E. Air** | Haze that takes the sky's own colour and thickens with distance; the fog bank kept | Small |
| **F. Smooth edges and drawing smaller** | Smoothing over time, then drawing at 50 to 70% and scaling up. The reference draws a quarter of the dots | Medium; [RQ-5](../research/10-performance-open-questions.md#rq-5-how-many-dots-and-how-are-edges-smoothed), [RQ-14](../research/13-realism-resource-library.md#rq-14-what-does-each-step-after-the-picture-cost) |
| **G. A sky for each city** | Sun height and haze by latitude: noon in late December is 29° up in San Francisco and 14° in Saskatoon | Small; with [FRQ-45](frq-45-time-of-day.md) |

## Resources

- Skies by light, with sizes: [research 13](../research/13-realism-resource-library.md#skies). Start with [kloofendal 48d partly cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), CC0.
- three.js: [sky as light](https://threejs.org/examples/webgpu_pmrem_equirectangular.html), [ambient occlusion](https://threejs.org/examples/webgpu_postprocessing_ao.html), [cascaded shadows](https://threejs.org/examples/webgpu_shadowmap_csm.html), [smoothing over time](https://threejs.org/examples/webgpu_postprocessing_traa.html), [bloom](https://threejs.org/examples/webgpu_postprocessing_bloom.html).
- The why of all of it: [Filament's guide](https://google.github.io/filament/Filament.md.html).

## Watch out

- **The sun in the photograph and the sun that casts shadows must agree.** Take the direction from the picture; remove the sun's own disc from the blurred light or it counts twice.
- **Bike-lane green, stop red and signal colours must stay themselves** after tone mapping, by day and dusk. Compare before and after by number, not by eye.
- Smoothing over time smears what crosses the view. A signal, a wire, a cyclist at the side: judge in motion.
- The sky picture must not hold up the start: draw today's sky until it arrives.
- Reduced motion and fog must work as now. WebGL 2 at `low` keeps today's light.

## Done when

- The eleven tour places by day, dusk and fog, before and after, and Matt prefers the after.
- No white wall in the sun is at full white across its face; detail shows in deepest shade.
- Contrast of lane paint, signs and signals against what is behind them is no lower than today at 10, 50 and 100 m, day and dusk.
- The card's time for each part is on record, and the level budgets hold.

## Not tested

Any of it. That the change is large for little work is expected from other games, not shown here.
