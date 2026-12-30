# FRQ-30: Ground without big pictures

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md): one material on small squares. Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirement: CITY-1. Evidence: [research 9, findings 3 and 6](../research/09-performance-investigation.md#3-the-frames-that-stall). Owner: `rendering-engineer` agent. **Waits for [RQ-3](../research/10-performance-open-questions.md#rq-3-what-should-the-ground-be-made-of), which chooses the way.**

**2026-12-29, [cycle 12](../cycles/cycle-12-smooth-fast-riding.md):** the painter is a third cheaper and its pictures are the same, but it still takes about 15% of a core at 11.4 m/s and 168 of 620 objects a frame. Rings that follow the rider (way C of RQ-3) are recommended as the next step, in a cycle of their own.

## Request

Roads, lane lines and crossings that are sharp at any distance, cost little memory, and never hold up a frame.

## Today

The near ground is a tree of square pictures, each painted with the browser's 2D canvas on the page's thread and sent to the graphics card.

| | Measured |
|---|--:|
| Pictures held | 182 |
| Memory on the graphics card | 477 to 660 MB, of 650 to 880 in all |
| Detail under the rider | 3 cm a dot |
| Pictures painted on a 75 second ride | 714 |
| One paint | 10 to 21 ms, on the thread that draws |
| Draws for ground | 66 to 152 |
| Share of start-up | 0.65 s of painting, 0.56 s of colouring far ground |

It is the largest holder of memory, the cause of the worst frames and a third of the start. [BUG-18](../bugs/bug-18-ground-painting-stalls-frames.md) and [BUG-21](../bugs/bug-21-graphics-memory.md) soften it. This replaces it.

Sidewalks have the same shape of problem: `Slabs` in `src/render/pavement.ts` builds each 64 m piece by marching over a half-metre grid on the page's thread, 0.63 s at the start and up to 2.8 ms in a frame.

## Scope

| Part | What changes | Size |
|---|---|---|
| **A. The road near the rider** | The way RQ-3 chooses: pictures painted elsewhere, a few rings of texture that follow the rider, paint as flat shapes, or edges drawn by the shader | Large |
| **B. The far ground** | The same information at a size that suits its distance, with no step where the two meet | Medium |
| **C. Sidewalks** | Built by the pipeline or in a worker ([RQ-2](../research/10-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it)), not on the page's thread | Medium |
| **D. The old painter** | Removed, or kept only as the fallback if the new way cannot run on WebGL 2 | Small |

## Watch out

- **Road paint is information.** A bike lane and its buffer, a green box, a sharrow, a crossing, a stop line, tracks, a kerb. Each must be as readable as today at every distance at which it is readable today, by day, at dusk and in fog. The `fidelity-auditor` agent compares pictures; the `cycling-safety-expert` agent looks at lanes and crossings.
- **No shimmer.** Thin lines far away must not crawl as the rider moves.
- **True widths.** A lane line is the width the data says, not what looks good.
- **Unknown ground is not asphalt.** Where the pack says `unknown`, the ground must say so too.
- **Bridges and steep blocks.** Paint must sit on the deck and on the slope, not through them.
- **The small map and the planner** draw their own roads; they must not come to disagree with the view.

## Done when

- Ground holds at most 60 MB on the graphics card, wherever the rider has been.
- No frame spends over 2 ms of the page's thread on ground or sidewalks, on the 75 second ride and on a crossing at 45 m/s.
- At most 20 draws for ground.
- Ground and sidewalks cost under 0.2 s of the start.
- Pictures at 2 m, 50 m and 200 m, at day, dusk and fog, at ten hard places: judged the same or better by two critics who did not build it.
- `--webgl` still shows correct ground.

## Not tested

Nothing is built or chosen. The memory figures are the renderer's own count, not the card's.
