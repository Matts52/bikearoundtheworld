# CHORE-29: Measure cycle 9 on a quiet machine

Status: open, 2026-12-28. Owner: `performance-engineer` agent. Size: small, about ten minutes.

Every time in [cycle 9](../cycles/cycle-9-photoreal.md) was taken while the laptop was busy with a dozen builders. Counts can be trusted, times cannot.

Run with nothing else open, plugged in: `npm run build`, then `perf`, `perf:load`, `perf:tiles`, `perf:sim`, `perf:memory` and `perf:counts -- --write`, for New York and San Francisco, and each once with `--webgl`. Write the numbers into the cycle record, and agree the memory budgets in `docs/prd/02-quality.md`, which are proposals.
