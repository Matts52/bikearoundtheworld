import { test } from 'node:test'
import { skip } from './load.ts'
import { rideMany } from './many-rides.ts'

test('over random rides nobody drives into a rider or squeezes past, and nobody waits for ever: the first ones', { skip }, () => rideMany(1, 4))
