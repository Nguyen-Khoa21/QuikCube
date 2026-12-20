import { describe, expect, it } from 'vitest'
import { en } from './i18n/locales/en'
import { vi } from './i18n/locales/vi'
import { ALL_MOVES, formatMove, invertMove, invertMoves, isMove, joinMoves, moveCaptionKey } from './moves'

describe('moves', () => {
  it('lists the 18 face moves', () => {
    expect(ALL_MOVES).toHaveLength(18)
    expect(ALL_MOVES.every(isMove)).toBe(true)
    expect(isMove('M')).toBe(false)
    expect(isMove("R2'")).toBe(false)
  })

  it('inverts single moves and sequences', () => {
    expect(invertMove('R')).toBe("R'")
    expect(invertMove("R'")).toBe('R')
    expect(invertMove('R2')).toBe('R2')
    expect(invertMoves(['R', "U2", "F'"])).toEqual(['F', 'U2', "R'"])
  })

  it('formats primes with the typographic prime sign', () => {
    expect(formatMove("R'")).toBe('R\u2032')
    expect(formatMove('U2')).toBe('U2')
  })

  it('joins moves, skipping empty parts', () => {
    expect(joinMoves('', 'R U', "F'")).toBe("R U F'")
    expect(joinMoves()).toBe('')
  })

  it('has a caption for every move in both languages', () => {
    for (const m of ALL_MOVES) {
      const key = moveCaptionKey(m).replace('moves.', '') as keyof typeof en.moves
      expect(en.moves[key], m).toBeTruthy()
      expect(vi.moves[key], m).toBeTruthy()
    }
    expect(() => moveCaptionKey('X')).toThrow('Unknown move: X')
  })
})
