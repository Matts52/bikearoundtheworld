// PostToolUse: fast feedback on the edit just made. The full set runs in `npm run check`.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const file = (JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path ?? '').replaceAll('\\', '/')
const script = /\/(src|pipeline)\/.*\.(ts|tsx|mts|js|mjs)$/.test(file) ? 'scripts/check-layers.mjs'
  : /\/(\.claude|docs)\/.*\.md$|\/(CLAUDE|README)\.md$/.test(file) ? 'scripts/check-harness.mjs' : null
if (!script) process.exit(0)
const { status, stdout, stderr } = spawnSync('node', [script], { encoding: 'utf8' })
if (status !== 0) {
  console.error((stdout + stderr).trim().slice(0, 4000))
  process.exit(2)
}
