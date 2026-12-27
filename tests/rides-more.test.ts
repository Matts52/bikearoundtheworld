import { test } from 'node:test'
import { skip } from './load.ts'
import { randomRides } from './random-rides.ts'

test('over random rides 4 to 5 nobody drives into a rider or squeezes past, and nobody waits for ever', { skip }, () => randomRides(4, 5))
