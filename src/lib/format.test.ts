import { expect, it } from 'vitest'
import { formatDuration } from './format'

it.each([
  [0, '0:00'],
  [4_400, '0:04'],
  [65_000, '1:05'],
  [3_599_000, '59:59'],
])('formats %i ms as %s', (ms, expected) => {
  expect(formatDuration(ms)).toBe(expected)
})
