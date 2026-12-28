import { test } from 'node:test'
import { sample, skip } from './load.ts'
import { randomRides } from './random-rides.ts'

test('over random rides 3 to 6 nobody drives into a rider or squeezes past, and nobody waits for ever', { skip: skip || sample<string | false>('one of many: npm run test:all', false) }, () => randomRides(3, 6))
