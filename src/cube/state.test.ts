import { describe, expect, it } from 'vitest'
import { SOLVED_FACELETS } from './types'
import {
  countFilled,
  emptyStickers,
  faceletsToStickers,
  isCenter,
  parseStickerParam,
  solvedStickers,
  stickersToFacelets,
  stickersToParam,
} from './state'

const SCRAMBLED_PARAM = 'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB' // R U F' from solved

describe('cube state', () => {
  it('empty stickers have only the six default centers', () => {
    const s = emptyStickers()
    expect(s).toHaveLength(54)
    expect(s.filter((c) => c !== null)).toEqual(['W', 'R', 'G', 'Y', 'O', 'B'])
    expect(isCenter(4)).toBe(true)
    expect(isCenter(5)).toBe(false)
  })

  it('maps solved stickers to the solved facelet string and back', () => {
    expect(stickersToFacelets(solvedStickers())).toBe(SOLVED_FACELETS)
    expect(faceletsToStickers(SOLVED_FACELETS)).toEqual(solvedStickers())
  })

  it('maps colors through the centers, so any color scheme works', () => {
    const swapped = solvedStickers().map((c) => (c === 'W' ? 'Y' : c === 'Y' ? 'W' : c))
    expect(stickersToFacelets(swapped)).toBe(SOLVED_FACELETS)
  })

  it('returns null when two centers share a color', () => {
    const s = solvedStickers()
    s[4] = 'Y'
    expect(stickersToFacelets(s)).toBeNull()
  })

  it('round-trips the URL parameter, including blanks', () => {
    const parsed = parseStickerParam(SCRAMBLED_PARAM)
    expect(parsed).not.toBeNull()
    expect(stickersToParam(parsed!)).toBe(SCRAMBLED_PARAM)
    expect(stickersToParam(emptyStickers())).toBe(
      '----W--------R--------G--------Y--------O--------B----',
    )
  })

  it('rejects bad URL parameters', () => {
    expect(parseStickerParam('WWW')).toBeNull()
    expect(parseStickerParam(SCRAMBLED_PARAM.replace(/^W/, 'X'))).toBeNull()
    const wrongCenter = SCRAMBLED_PARAM.slice(0, 4) + 'Y' + SCRAMBLED_PARAM.slice(5)
    expect(parseStickerParam(wrongCenter)).toBeNull()
  })

  it('counts filled stickers on a face', () => {
    const s = emptyStickers()
    expect(countFilled(s, 'F')).toBe(1)
    s[18] = 'R'
    expect(countFilled(s, 'F')).toBe(2)
  })
})
