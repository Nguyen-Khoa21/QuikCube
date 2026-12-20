import { describe, expect, it } from 'vitest'
import type { Face } from '../../cube/types'
import { SCAN_ORDER, SCAN_TURNS, nextFace } from './scan-order'

type Orientation = { front: Face; up: Face; right: Face; back: Face; down: Face; left: Face }

/** Which face points each way after a whole-cube rotation (standard notation). */
function rotate(o: Orientation, move: string): Orientation {
  switch (move) {
    case 'y': // like U: the right face comes to the front
      return { ...o, front: o.right, right: o.back, back: o.left, left: o.front }
    case 'x': // like R: the bottom face comes to the front
      return { ...o, front: o.down, down: o.back, back: o.up, up: o.front }
    case "x'":
      return rotate(rotate(rotate(o, 'x'), 'x'), 'x')
    case 'x2':
      return rotate(rotate(o, 'x'), 'x')
    default:
      throw new Error(move)
  }
}

describe('SCAN_TURNS', () => {
  it('brings each face in scan order to the camera, with the expected face on top', () => {
    let o: Orientation = { front: 'F', up: 'U', right: 'R', back: 'B', down: 'D', left: 'L' }
    const seen: [Face, Face][] = []
    SCAN_TURNS.forEach((turn) => {
      for (const move of turn.split(' ').filter(Boolean)) o = rotate(o, move)
      seen.push([o.front, o.up])
    })
    expect(seen.map(([front]) => front)).toEqual(SCAN_ORDER)
    // Side faces keep U on top; U is read with B on top, D with F on top (facelet order).
    expect(seen.map(([, up]) => up)).toEqual(['U', 'U', 'U', 'U', 'B', 'F'])
  })
})

describe('nextFace', () => {
  it('follows scan order and skips captured faces', () => {
    expect(nextFace({})).toBe('F')
    expect(nextFace({ F: 1, R: 1 })).toBe('B')
    expect(nextFace({ R: 1 })).toBe('F')
    expect(nextFace({ F: 1, R: 1, B: 1, L: 1, U: 1, D: 1 })).toBeNull()
  })
})
