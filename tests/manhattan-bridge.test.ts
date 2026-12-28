// Over the East River in traffic, by the ride New York starts with. A file of its own: it is the longest ride in the tests.
import { test } from 'node:test'
import { SEA } from '../src/world/ground.ts'
import { crossing } from './crossing.ts'
import { newYork } from './load.ts'

test('CITY-3: over the Manhattan Bridge from Chrystie Street to Dumbo, planned and ridden end to end in traffic', { skip: newYork.skip }, () => crossing(newYork, newYork.load().settings.ride.stops, 'calm', false, SEA))
