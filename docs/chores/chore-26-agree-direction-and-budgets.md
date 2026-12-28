# CHORE-26: Agree the direction and the budgets, and say so in the documents

Status: done 2026-12-28. Matt asked for a photorealistic game built in one go, without the trial street and its gate: the product PRD, ADR 0005 and the agents' rules say so now. He named no budgets; those in the quality PRD are proposals that the build is held to. For [FRQ-34](../frq/frq-34-photoreal-city.md), wave 0. Owners: `game-director` agent, with Matt; the main session writes. Size: small.

## Why

Photorealism is written down as **out of scope**, and three documents tell the agents to build the opposite. Until they change, a builder who follows the rules will refuse this work, and a critic will mark it down.

| Where | It says |
|---|---|
| [Product PRD](../prd/01-product.md) | Not in scope: "photoreal facades" |
| [FRQ-5](../frq/frq-5-better-graphics.md) | "Clear and handsome, not photoreal" |
| `.claude/agents/rendering-engineer.md` | A clean and slightly stylised look; invented fronts must look generic |
| [FRQ-7](../frq/frq-7-realistic-riders-and-vehicles.md) | Made in code, no model files |
| [Research 2](../research/02-platform.md) | If photoreal looks matter more than sharing, consider Unreal |
| [FRQ-24](../frq/frq-24-world-class-speed.md) | 300 MB on the graphics card, 3 MB before the first pedal: proposed, not agreed |
| [Quality PRD](../prd/02-quality.md) | 30 MB for the first download: agreed |

## Scope

1. **Three questions to Matt**, with one recommended answer each:
   - Photoreal at `high` and `film`, today's weight at `low`? *Recommended: yes.*
   - 1 GB of graphics memory at `high`, 2 GB at `film`, 300 MB at `low`? *Recommended: yes, checked at gate G1.*
   - Stay in the browser? *Recommended: yes. The reference shows that three.js in a browser can do it.*
2. **Then change the documents** above in one commit, and set [ADR 0005](../adr/0005-photographed-materials-and-models.md) to accepted, or refuse it.
3. **Settle the order** against the speed work: which waves of FRQ-24 come before wave 4 here.

## Done when

- Matt's answers are written in the [backlog](../backlog.md), with the date.
- No two documents disagree about the look or a budget.
- Every number in the budget table is marked agreed or proposed.

## Watch out

- "Clear" was right and stays: lanes, signals and people come before looks at every level.
- Wave 1 of FRQ-34 does not wait for this.
