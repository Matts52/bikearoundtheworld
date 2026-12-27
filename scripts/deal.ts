// Deals the hands for step 4 of the creative-design skill: a rider, a limit, a move and a source each.
// The same topic and round always give the same hands, and the rounds of one topic never repeat a card.
// Usage: npm run design:deal -- "exploration rewards" [--round 2]
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { hash, rng } from '../src/geo/random.ts'

export const HANDS = 6
export interface Hand { rider: string; limit: string; move: string; source: string }

export function readDeck(text: string): Map<string, string[]> {
  const deck = new Map<string, string[]>()
  for (const part of text.split(/^## /m).slice(1)) deck.set(part.slice(0, part.indexOf('\n')).trim(), [...part.matchAll(/^- (.+)$/gm)].map((m) => m[1].trim()))
  return deck
}

export function deal(deck: Map<string, string[]>, topic: string, round = 1): Hand[] {
  /** This round's share of one kind of card, from a pile shuffled once for the whole topic. */
  const take = (kind: string, count: number) => {
    const pile = [...(deck.get(kind) ?? [])], chance = rng(hash(`${topic.trim().toLowerCase()}/${kind}`))
    for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(chance() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]] }
    const cards = pile.slice((round - 1) * count, round * count)
    if (cards.length < count) throw new Error(`No ${kind.toLowerCase()} cards left for round ${round}. Change the question, or add cards to the deck.`)
    return cards
  }
  const riders = take('Riders', HANDS), limits = take('Limits', HANDS), moves = take('Moves', HANDS), near = take('Near', HANDS / 2), far = take('Far', HANDS / 2)
  return riders.map((rider, i) => ({ rider, limit: limits[i], move: moves[i], source: i % 2 ? far[(i - 1) / 2] : near[i / 2] }))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), at = args.indexOf('--round'), round = at < 0 ? 1 : Number(args.splice(at, 2)[1]), topic = args.join(' ')
  if (!topic || !Number.isInteger(round) || round < 1) { console.error('Usage: npm run design:deal -- "topic" [--round 2]'); process.exit(1) }
  const hands = deal(readDeck(readFileSync(new URL('../.claude/skills/creative-design/deck.md', import.meta.url), 'utf8')), topic, round)
  console.log(`Topic "${topic}", round ${round}. One session for each hand.\n\n| Hand | Rider | Limit | Move | Source |\n|---|---|---|---|---|`)
  hands.forEach((h, i) => console.log(`| ${i + 1} | ${h.rider} | ${h.limit} | ${h.move} | ${h.source} |`))
}
