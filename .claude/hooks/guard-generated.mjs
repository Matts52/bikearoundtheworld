// PreToolUse: refuse hand edits to downloaded data, built city packs and measured results.
import { readFileSync } from 'node:fs'
const file = (JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path ?? '').replaceAll('\\', '/')
const rules = [
  [/\/data\/raw\//, 'Downloaded source data. Fix the pipeline step that reads it, or report the error to the source.'],
  [/\/data\/packs\//, 'A built city pack. Change the pipeline and rebuild, so the fix survives the next build.'],
  [/\/docs\/research\/data\/.*\.json$/, 'Measured by a script. Run `npm run data:audit -- --write` instead.'],
]
for (const [pattern, why] of rules)
  if (pattern.test(file)) {
    console.error(`Blocked: ${file}\n${why}`)
    process.exit(2)
  }
