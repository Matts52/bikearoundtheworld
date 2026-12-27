---
name: sdlc-cycle
description: Run one full development cycle for the bike game (scope, design, build, verify, critique, close). Use when asked to build a feature, improve the game or start a new cycle.
---

# Development cycle

Copy `docs/cycles/TEMPLATE.md` to `docs/cycles/cycle-N.md` and keep it current.

1. **Scope** (`game-director` agent): take the top gaps from `docs/backlog.md`, the last critique and `docs/prd/fidelity-matrix.md`. Write 3-8 items with testable acceptance criteria. Name the slice: which streets, which part of the loop.
2. **Design**, only where an item needs it, in parallel:
   - `game-designer` agent: anything the player touches, sees or reads. If the item says what should be better but not how, run the `creative-design` skill first; its three rough tries count as the spike.
   - `architect` agent: pack format, modules, dependencies.
   - `performance-engineer` agent: anything that adds to the scene, the city pack, start-up or the frame loop. It sets an allowance, which goes into the item's acceptance criteria.
   - `cycling-safety-expert` agent: scoring, hazards, wording.
3. **Spike** any item whose main risk is "can this work at all?". Time-box it, measure, write the result into the cycle, and throw the code away.
4. **Build**, one owner per file, parallel only on separate files:

   | Files | Owner |
   |---|---|
   | `pipeline/`, `src/geo`, `src/world` | `geospatial-engineer` agent |
   | `src/sim` except the player's bike | `traffic-engineer` agent |
   | `src/route` | `geospatial-engineer` agent, reviewed by the `cycling-safety-expert` agent |
   | `src/render` | `rendering-engineer` agent |
   | `src/app`, `src/ui`, `src/audio`, the player's bike | `gameplay-engineer` agent |

   Land shared types in `src/world` first. Keep the game playable at the end of each item.
5. **Verify**: `npm run check`, then run the game and look at it. Tests passing is not evidence that a street looks right. If an item had an allowance, or touched `src/render`, `src/sim`, `src/app` or the city pack, run the `perf-check` skill against the build before it and fill in **Speed** in the cycle record.
6. **Critique**: run the `critique-cycle` skill.
7. **Close**: fix every blocker now. Queue the rest in `docs/backlog.md`. Update the fidelity matrix. Record what was measured, what was not tested, and what surprised you.

**Stop cycling** when there are no open blockers and every P0 item is done with evidence. Stop early and ask the user if a gate in ADR 0001 fails or the scope has to change.
