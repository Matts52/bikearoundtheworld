// Runs every fast check at once. Add new checks here so `npm run check` stays the one command to run.
import { spawn } from 'node:child_process'
const checks = ['types', 'layers', 'harness', 'test']
const run = (name) => new Promise((done) => {
  const child = spawn('npm', ['run', '--silent', name], { shell: process.platform === 'win32' })
  let output = ''
  child.stdout.on('data', (d) => (output += d))
  child.stderr.on('data', (d) => (output += d))
  child.on('error', (error) => done({ name, code: 1, output: error.message }))
  child.on('close', (code) => done({ name, code, output }))
})
const results = await Promise.all(checks.map(run))
for (const { name, code, output } of results) console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${name}${code === 0 ? '' : `\n${output}`}`)
process.exitCode = results.some((r) => r.code !== 0) ? 1 : 0
