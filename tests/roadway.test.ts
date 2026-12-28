// Saskatoon: over the river on the roadway of the Traffic Bridge, among the cars.
import { test } from 'node:test'
import { crossing } from './crossing.ts'
import { saskatoon } from './load.ts'

test('CITY-3: the Traffic Bridge can be ridden in traffic', { skip: saskatoon.skip }, () => crossing(saskatoon, [[-106.6605, 52.1262], [-106.6618, 52.118]], 'shortest', true, 473.6))
