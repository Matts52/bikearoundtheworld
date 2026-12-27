import { test } from 'node:test'
import { skip } from './load.ts'
import { randomRides } from './random-rides.ts'

test('over random rides 1 to 3 nobody drives into a rider or squeezes past, and nobody waits for ever', { skip }, () => randomRides(1, 3))
