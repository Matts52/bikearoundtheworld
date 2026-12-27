# FRQ-49: The graphics card chooses what to draw

Status: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md); serves [FRQ-24](frq-24-world-class-speed.md) as much. Requirement: CITY-1. Owner: `rendering-engineer` agent, design by the `architect` agent. Size: large. **Waits for [RQ-10](../research/13-realism-resource-library.md#rq-10-can-our-threejs-let-the-card-choose-what-to-draw) and [RQ-1](../research/10-performance-open-questions.md#rq-1-which-of-the-renderers-fast-paths-pay).**

## Request

A street with ten times the things in it, for less of the processor's time than today.

## Today

Our page looks at 3,200 objects every frame and asks for 490 to 830 draws; that is 94% of a frame's script time ([research 9](../research/09-performance-investigation.md)). The reference asks for 70 to 130, of which 11 to 48 are indirect: the page says "draw the trees" and the card works out which, at what detail ([research 12](../research/12-how-the-reference-does-it.md#measured-side-by-side)).

[FRQ-26](frq-26-a-lighter-scene.md) takes us to 250 draws with pools and merging. That is enough for today's street. It is not enough for leaves, railings, bins, steps and window frames.

## Scope

| Part | What changes |
|---|---|
| **A. One list of things** | Everything that stands and repeats, trees, cars far off, furniture, garden things, has its place in one buffer on the card, filled as tiles open and emptied as they close |
| **B. A pass that chooses** | A compute pass drops what is out of view or too small, and picks the detail for the rest, for the camera and again for the sun's shadow |
| **C. A handful of draws** | One indirect draw for each shape and level of detail |
| **D. Hidden behind houses** | Drop what last frame's depth says cannot be seen. In a street of houses that is most of the city. Only if B leaves room to gain |
| **E. The fallback** | WebGL 2 keeps FRQ-26's pools, with fewer things |

## Resources

- [Indirect draws](https://toji.dev/webgpu-best-practices/indirect-draws.html) and [render bundles](https://toji.dev/webgpu-best-practices/render-bundles.html), best practices. The [WebGPU specification](https://www.w3.org/TR/webgpu/).
- In the installed three.js 0.188: `IndirectStorageBufferAttribute`, compute nodes, `BatchedMesh` ([example](https://threejs.org/examples/webgpu_mesh_batch.html)).
- Simpler shapes for the far levels: `meshopt_simplifier`, in the same package.

## Watch out

- **Moving traffic, people and signals stay on the page's side**: there are few, and what a rider must react to may never be dropped by a mistake in a shader.
- Every count we have, draws, triangles, comes from the renderer on the page. **The card's choices are invisible to it.** [CHORE-18](../chores/chore-18-a-gate-on-counts.md) must read the buffer back, or the gate is blind.
- A thing culled one frame late pops at the edge of the view: leave a margin, wider in fast turns.
- Fading what hides the rider must keep working.
- Do not start before FRQ-26 parts A and H: they give most of the gain for a tenth of the work.

## Done when

- With ten times today's repeated things on Valencia Street, script time in a middle frame is no higher than FRQ-26 left it.
- The card's time is inside its budget ([CHORE-14](../chores/chore-14-time-the-graphics-card.md)).
- A tile opens and closes without a frame over 16.7 ms.
- A recording of a fast ride with quick turns shows nothing popping.
- `npm run perf -- --webgl` is no worse.

## Not tested

Whether three.js 0.188 lets us do this without going round it. That is RQ-10.
