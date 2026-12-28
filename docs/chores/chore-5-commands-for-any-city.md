# CHORE-5: Every checking command takes any city

Status: **done in [cycle 5](../cycles/cycle-5-baku-a.md)** for `perf`, `perf:load` and `traffic:report`; the others say they cover San Francisco only. Stage A of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owners: the `performance-engineer` agent for the speed commands, the `qa-engineer` agent for the rest.

## Why

[FRQ-10](../frq/frq-10-baku.md) is done when "start-up and frame budgets hold in all three cities". Today most of the commands that would show it know one city.

| Command | Today |
|---|---|
| `npm run perf` | Four fixed scenes in San Francisco |
| `npm run perf:load` | San Francisco, the city the game opens in |
| `npm run perf:tiles` | One fast ride across San Francisco |
| `npm run traffic:report` | Six hard places in San Francisco |
| `npm run check:places` | San Francisco only, beside the city's own records. Baku has no such records |
| `npm run play:menus` | San Francisco and Saskatoon by name |
| `npm run play:shots`, `npm run data:audit` | Take `--city` already |

## Scope

1. `--city` on the four commands that lack it.
2. Each city's scenes and hard places in one list, beside its other settings, so a new city adds lines, not code.
3. `npm run play:menus` goes through every city on the title screen, and one that is hidden ([the lifecycle](../cycles/baku-lifecycle.md#hidden-until-shipped)).
4. `npm run check:places` says plainly when a city has no second record to compare with. It does not fail and does not pass.

## Done when

- Each command runs for each city, or says in one line why it cannot.
- Saskatoon has its first numbers from `npm run perf` and `npm run perf:load`, in the cycle record.
- `CLAUDE.md` and the `perf-check` skill describe the commands as they are.

## Watch out

Numbers from a busy machine or a hidden window are not a player's frame rate. The `perf-check` skill says how to measure.
