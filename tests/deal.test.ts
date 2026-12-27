import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { deal, HANDS, readDeck } from '../scripts/deal.ts'

const deck = readDeck(readFileSync('.claude/skills/creative-design/deck.md', 'utf8'))

test('the deck holds four full rounds, with no card twice', () => {
  assert.deepEqual([...deck].map(([kind, cards]) => [kind, cards.length]), [['Riders', 24], ['Limits', 24], ['Moves', 24], ['Near', 12], ['Far', 12]])
  const all = [...deck.values()].flat()
  assert.equal(new Set(all).size, all.length)
})

test('a topic always gets the same hands, and another topic gets others', () => {
  assert.deepEqual(deal(deck, 'Exploration rewards '), deal(deck, 'exploration rewards'))
  assert.notDeepEqual(deal(deck, 'exploration rewards'), deal(deck, 'waiting at red lights'))
})

test('four rounds use every card once, half the sources near and half far, then say that the deck is empty', () => {
  const rounds = [1, 2, 3, 4].map((r) => deal(deck, 'any topic', r)), used = rounds.flat().flatMap((h) => [h.rider, h.limit, h.move, h.source])
  assert.deepEqual([...used].sort(), [...deck.values()].flat().sort())
  for (const hands of rounds) assert.equal(hands.filter((h) => deck.get('Near')!.includes(h.source)).length, HANDS / 2)
  assert.throws(() => deal(deck, 'any topic', 5), /No riders cards left for round 5/)
})
