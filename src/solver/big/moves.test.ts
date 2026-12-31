import { describe, expect, it } from 'vitest'
import { mergeMoves, sameAxisAllowed } from './moves'

const merge = (moves: string) => mergeMoves(moves.split(' ').map((move) => ({ move, stage: 0 }))).map((t) => t.move).join(' ')

describe('mergeMoves', () => {
  it('joins turns of the same layer', () => {
    expect(merge('R R')).toBe('R2')
    expect(merge('R2 R')).toBe("R'")
    expect(merge("U Rw Rw' U")).toBe('U2')
  })

  it('looks past turns around the same axis', () => {
    expect(merge('R L R')).toBe('R2 L')
    expect(merge("R L R' L' U")).toBe('U')
  })

  it('keeps one layer and two layers apart', () => {
    expect(merge('R Rw')).toBe('R Rw')
    expect(merge('R U R')).toBe('R U R')
  })

  it('gives a joined turn to the earlier stage', () => {
    const merged = mergeMoves([{ move: 'U', stage: 0 }, { move: 'R', stage: 0 }, { move: 'R', stage: 1 }, { move: 'L', stage: 1 }])
    expect(merged).toEqual([{ move: 'U', stage: 0 }, { move: 'R2', stage: 0 }, { move: 'L', stage: 1 }])
  })
})

describe('sameAxisAllowed', () => {
  it('tries turns around one axis in one order only', () => {
    expect(sameAxisAllowed('R', 'L')).not.toBe(sameAxisAllowed('L', 'R'))
    expect(sameAxisAllowed('R', "R'")).toBe(false)
    expect(sameAxisAllowed('R', 'U')).toBe(true)
  })
})
