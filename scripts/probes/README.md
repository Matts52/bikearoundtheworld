# Probes

Throwaway measurements from the [performance investigation](../../docs/research/09-performance-investigation.md), kept so that its numbers can be taken again before and after a fix. They are not commands, not type-checked and not tested. The [chores](../../docs/chores/README.md) replace them with real commands; delete a probe when its chore is done.

Build first: `npm run data:build`, then `npm run build`. Three probes read function names, so they need a second build that keeps them:

```
npx vite build --minify false --outDir artifacts/dist-profile
```

| Probe | Question | Needs | About |
|---|---|---|---|
| `node --expose-gc scripts/probes/start.ts [city]` | Which part of start-up is large, outside the browser? | the pack | 5 s |
| `node scripts/probes/profile.ts --dist artifacts/dist-profile` | Which functions take the time and make the garbage, loading and riding? What does the scene hold? | the second build | 1 min |
| `node scripts/probes/callers.mjs <file.cpuprofile> <function>...` | Who calls a function that the profile names? | a profile from the probe above | 1 s |
| `node scripts/probes/frames.ts --dist artifacts/dist-profile` | What is each frame of a ride made of, and what were the slowest frames made of? | the second build | 2 min |
| `node scripts/probes/calls.ts --dist artifacts/dist-profile` | Which kind of thing costs how many draw calls and triangles? How large are the shapes? | the second build | 1 min |
| `node scripts/probes/dpr.ts` | Does the time between frames change with four times the dots? | `dist/` | 3 min |
| `node scripts/probes/pack.mjs [city]` | What does the pack weigh, and what would other encodings weigh? | the pack | 1 min |
| `node scripts/probes/reference.ts [url] [--shots dir]` | What does another web game ask of the browser: downloads, draw calls, passes, memory? Used for [research 12](../../docs/research/12-how-the-reference-does-it.md) | a network | 45 s |
| `node scripts/probes/near-and-fast.ts --what fast` or `--what near` | How much harder does the game work when the rider goes fast, and near a landmark? What are the slow frames made of, and what costs around a landmark (`--kinds`)? For [BUG-58](../../docs/bugs/bug-58-riding-fast-works-the-machine-hard.md) and [BUG-59](../../docs/bugs/bug-59-hard-work-near-landmarks.md) | `dist/` | 1 min |
| `node scripts/probes/threads.ts --dist artifacts/dist-profile [--plain] [--to coit]` | Which thread does the work that the frame does not see: the page, our workers, the browser's compiler and collector, the graphics process? Which functions? `--to` rides up to a sight. For [research 17](../../docs/research/17-smooth-fast-riding.md) | the second build | 1 to 2 min |
| `node scripts/probes/deopts.ts --dist artifacts/dist-profile` | Which of our functions does the browser keep compiling again, and why? Runs Chrome without its sandbox, on the local build only | the second build | 1 min |
| `node scripts/probes/arrivals.ts` | What is made around the rider in a second: tiles, ground pictures, pool refills? Whose shapes reach the card, and what were the frames that took in the most made of? | `dist/` | 1 min |
| `node scripts/probes/refresh.ts --dist artifacts/dist-profile [--skip]` | How many objects does three.js go through whole in a frame, whose, and why? | the second build | 1 min |
| `node scripts/probes/held.ts [--city new-york] [--carry 25]` | What holds memory, on the card and in script, by owner? Which pictures does script still hold after sending? What are the shapes made of? For [BUG-46](../../docs/bugs/bug-46-memory-over-budget.md) | `dist/` | 1 min |
| `node scripts/probes/slowest.ts [--over 14]` | What are the slowest frames of a fast ride made of: programs written, records, shapes, pictures, a single pool? For [cycle 12](../../docs/cycles/cycle-12-smooth-fast-riding.md) | `dist/` | 1 min |
| `node scripts/probes/ground-same.ts --old artifacts/base [--city new-york]` | Does the ground's worker paint the same pictures as an older build's, to the byte? | `dist/` and an older build | 1 min |
| `node scripts/probes/look-round.ts [--dist artifacts/base]` | How much does the card hold before and after the rider looks once all the way round? | `dist/` | 40 s |
| `node scripts/probes/weak.ts [--slow 3] [--levels low,high]` | How does each level ride with the page's thread slowed? Script only: it says nothing of a weak graphics chip | `dist/` | 1 min |
| `node scripts/probes/rings.ts` | What does each ring of sun shadows cost in script and draws? | `dist/` | 40 s |

Read them with care:

- **Counts hold on any machine:** draw calls, triangles, objects, megabytes. **Times do not:** every time in the investigation was taken on a busy machine in a hidden window.
- **None of them sees the graphics card.** See finding 9 of the investigation.
- `frames.ts` carries the bike along a line, as `npm run perf:tiles` does. The pilot is not steering, so nothing here judges the ride itself.
- `refresh.ts`, `arrivals.ts` and `held.ts` reach into three.js's renderer by names it does not promise to keep. After an update of three.js, check that they still count something.
- `threads.ts` without `--plain` takes samples of script on every thread, which itself costs a tenth to a quarter of a core: use `--plain` for how busy each thread is, and the samples for which functions.
- `game.frames` holds every frame twice (`src/app/game.ts` and `src/ui/play.ts`). The probes of research 17 take every second entry.
- `frames.ts` wraps the game's own functions to time them. Reading the clock that often costs a little: trust the shares and the slowest frames more than the middle one.
