import { test } from 'node:test'
import { skip, sample } from './load.ts'
import { randomRides } from './random-rides.ts'

test('over random rides 1 to 2 nobody drives into a rider or squeezes past, and nobody waits for ever', { skip }, () => randomRides(1, sample(1, 2)))
