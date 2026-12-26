// Keeps the Claude harness and docs honest: valid agents and skills, no commands that do not exist, no dead links.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const markdown = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? markdown(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : [])

export function checkHarness(root) {
  const problems = []
  const read = (file) => readFileSync(file, 'utf8')
  const commands = Object.keys(JSON.parse(read(join(root, 'package.json'))).scripts ?? {})
  const agentsDir = join(root, '.claude/agents'), skillsDir = join(root, '.claude/skills')
  const agents = existsSync(agentsDir) ? readdirSync(agentsDir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)) : []
  const skills = existsSync(skillsDir) ? readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []
  const definitions = [...agents.map((n) => [n, join(agentsDir, `${n}.md`)]), ...skills.map((n) => [n, join(skillsDir, n, 'SKILL.md')])]
  for (const [name, file] of definitions) {
    const where = relative(root, file)
    if (!existsSync(file)) { problems.push(`${where}: missing`); continue }
    const front = read(file).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
    if (!front) { problems.push(`${where}: no frontmatter`); continue }
    const field = (key) => front[1].match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]
    if (field('name') !== name) problems.push(`${where}: name must be "${name}"`)
    if (!field('description')) problems.push(`${where}: no description`)
    if (!front[2].trim()) problems.push(`${where}: empty body`)
  }
  const top = ['CLAUDE.md', 'README.md'].map((f) => join(root, f)).filter(existsSync)
  for (const file of [...top, ...markdown(join(root, '.claude')), ...markdown(join(root, 'docs'))]) {
    const where = relative(root, file), text = read(file)
    for (const [, command] of text.matchAll(/npm run ([\w:-]+)/g))
      if (!commands.includes(command)) problems.push(`${where}: "npm run ${command}" does not exist`)
    for (const [, link] of text.matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)[^)]*\)/g))
      if (!existsSync(resolve(dirname(file), link))) problems.push(`${where}: dead link ${link}`)
    for (const [, kind, name] of text.matchAll(/`([\w-]+)` (agent|skill)\b/g).map(([m, n, k]) => [m, k, n]))
      if (!(kind === 'agent' ? agents : skills).includes(name)) problems.push(`${where}: no ${kind} called ${name}`)
  }
  return problems
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = checkHarness(process.cwd())
  if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
  console.log('Harness: ok')
}
