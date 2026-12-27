# CHORE-11: A researcher for a city's own sources

Status: open, 2026-12-27, a suggestion. Stage 0 of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owner: the main session.

## Why

Three chores of stage 0 need someone who opens a law, an agency's announcement or a park's rule in Azerbaijani or Russian, and comes back with the words and where they stand: [CHORE-2](chore-2-read-the-law.md), [CHORE-3](chore-3-letters-from-the-player.md) and part of [CHORE-6](chore-6-checking-without-official-records.md). No agent we have does that.

| Agent | Why not |
|---|---|
| `cycling-safety-expert` agent | Judges rules. Has no tools to fetch a page |
| `geospatial-engineer` agent | Data, joins and licences. Busy with the audit and the spike in the same stage |
| `fidelity-auditor` agent | Compares the game with evidence. Does not go looking for the law |

On 2026-12-27 a plain download of the law got an empty page ([research 7](../research/07-baku-data.md)). The job needs a browser.

## The suggestion

A new agent, named `city-researcher`, in `.claude/agents`. Not made yet: Matt decides.

- **Use it** before any rule, limit or permission is written into a city's settings.
- **Tools:** web search, page fetch and a browser. It writes only under `docs/research`.
- **It reports** the original words, a translation, the article or page, and the date read. It says what it did not find.
- **It never answers from memory**, and never takes an official's statement for the law.
- **It writes to nobody.** Letters are drafts for Matt.
- **Nothing about Matt or the project** goes into a request to an outside service.

## Done when

- The agent exists and `npm run check` passes, **or** this chore is dropped because a general session did CHORE-2 well enough. Either is fine; write which.
- If it exists: it has done CHORE-2 once, and the `cycling-safety-expert` agent has said whether the result could be used as it came.

## Watch out

A second city without records would use it again. One city alone may not justify it.
