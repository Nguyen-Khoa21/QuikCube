import { expect, it } from 'vitest'
import { COLORS } from './types'
import { STICKER_HEX, STICKER_TEXT_HEX } from './colors'
import { contrastRatio } from '../theme/contrast'

it.each(COLORS)('sticker letter on %s is at least 4.5:1', (c) => {
  expect(contrastRatio(STICKER_TEXT_HEX[c], STICKER_HEX[c])).toBeGreaterThanOrEqual(4.5)
})
