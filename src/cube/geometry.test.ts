// @vitest-environment node
import Cube from 'cubejs'
import { puzzles } from 'cubing/puzzles'
import { describe, expect, it } from 'vitest'
import { ALL_MOVES, WIDE_MOVES, invertMoves } from '../moves'
import { cornerFacelets, edgeFacelets, wingFacelets } from './facelets'
import { applyMoves, movePermutation } from './geometry'
import { faceletsToStickers, solvedStickers } from './state'
import { FACES, SOLVED_FACELETS } from './types'

const EVERY_MOVE = [...ALL_MOVES, ...WIDE_MOVES]

function randomMoves(count: number, from: readonly string[]): string[] {
  return Array.from({ length: count }, () => from[Math.floor(Math.random() * from.length)])
}

describe('movePermutation', () => {
  it('turns a 3x3 exactly like the 3x3 solver does', () => {
    for (const move of ALL_MOVES) {
      const expected = new Cube().move(move).asString()
      expect(applyMoves([...SOLVED_FACELETS], [move], 3).join(''), move).toBe(expected)
    }
    for (let i = 0; i < 50; i++) {
      const moves = randomMoves(25, ALL_MOVES)
      expect(applyMoves([...SOLVED_FACELETS], moves, 3).join('')).toBe(new Cube().move(moves.join(' ')).asString())
    }
  })

  it.each([4, 5] as const)('undoes itself on a %ix%i', (n) => {
    const start = Array.from({ length: 6 * n * n }, (_, i) => i)
    for (const move of EVERY_MOVE) {
      const turned = applyMoves(start, [move], n)
      expect(new Set(turned).size).toBe(start.length)
      expect(turned).not.toEqual(start)
      expect(applyMoves(turned, invertMoves([move]), n)).toEqual(start)
    }
    // Two wide turns from opposite sides turn a whole 4x4, and leave the middle slice of a 5x5 behind.
    const both = applyMoves(solvedStickers(n), ['Rw', "Lw'"], n)
    const whole = applyMoves(solvedStickers(n), ['x'], n)
    if (n === 4) expect(both).toEqual(whole)
    else expect(both).not.toEqual(whole)
  })

  it('rejects unknown moves', () => {
    expect(() => movePermutation('M', 4)).toThrow('Unknown move: M')
  })

  // The player uses the cubing library, so our idea of each turn has to match theirs. Both models track every
  // sticker, so making the same moves over and over must take equally long to get back to the start.
  it.each([4, 5] as const)('matches the cubing library on a %ix%i', async (n) => {
    const puzzle = await puzzles[`${n}x${n}x${n}`].kpuzzle()
    for (const a of EVERY_MOVE) {
      for (const b of EVERY_MOVE) {
        for (const moves of [[a, b], [a, b, 'R', 'Uw']]) {
          const start = Array.from({ length: 6 * n * n }, (_, i) => i)
          // Their 5x5 also tracks which way each fixed center is spun, which nobody can see on a real cube.
          const ours = repeatsToStart(applyMoves(start, moves, n), n === 5 ? centerSpins(moves) : [])
          expect(puzzle.algToTransformation(moves.join(' ')).repetitionOrder(), moves.join(' ')).toBe(ours)
        }
      }
    }
  }, 60_000)
})

/** Quarter turns made by each face's fixed center. */
function centerSpins(moves: readonly string[]): number[] {
  return FACES.map((face) =>
    moves.reduce((sum, m) => sum + (m[0] !== face ? 0 : m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1), 0),
  )
}

/** How many times a rearrangement has to be repeated before everything is back in place. */
function repeatsToStart(source: readonly number[], spins: readonly number[]): number {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
  const seen = new Set<number>()
  let repeats = spins.some((s) => s % 2 !== 0) ? 4 : spins.some((s) => s % 4 !== 0) ? 2 : 1
  source.forEach((_, start) => {
    let length = 0
    for (let i = start; !seen.has(i); i = source[i]) {
      seen.add(i)
      length++
    }
    if (length > 0) repeats = (repeats * length) / gcd(repeats, length)
  })
  return repeats
}

describe('piece positions', () => {
  it.each([
    [3, 8, 12, 0],
    [4, 8, 0, 24],
    [5, 8, 12, 24],
  ] as const)('%ix cube has %i corners, %i middle edges and %i wings', (n, corners, edges, wings) => {
    expect(cornerFacelets(n)).toHaveLength(corners)
    expect(edgeFacelets(n)).toHaveLength(edges)
    expect(wingFacelets(n)).toHaveLength(wings)
    const all = [...cornerFacelets(n), ...edgeFacelets(n), ...wingFacelets(n)].flat()
    expect(new Set(all).size).toBe(all.length)
    expect(all).toHaveLength(6 * (4 * n - 4))
  })

  it.each([4, 5] as const)('gives every wing of a %ix%i its own ordered pair of faces', (n) => {
    const pairs = wingFacelets(n).map(([a, b]) => `${FACES[Math.floor(a / n / n)]}${FACES[Math.floor(b / n / n)]}`)
    expect(new Set(pairs).size).toBe(24)
  })

  it.each([3, 4, 5] as const)('keeps pieces whole on a %ix%i when it turns', (n) => {
    const wings = new Set(wingFacelets(n).map((w) => w.join()))
    const start = Array.from({ length: 6 * n * n }, (_, i) => i)
    const turned = applyMoves(start, randomMoves(40, n === 3 ? ALL_MOVES : EVERY_MOVE), n)
    for (const [a, b] of wingFacelets(n)) expect(wings.has([turned[a], turned[b]].join())).toBe(true)
    const corners = new Set(cornerFacelets(n).map((c) => [...c].sort((x, y) => x - y).join()))
    for (const c of cornerFacelets(n)) expect(corners.has(c.map((i) => turned[i]).sort((x, y) => x - y).join())).toBe(true)
  })

  it('turns solved stickers into the usual colors', () => {
    expect(faceletsToStickers('U'.repeat(16))).toEqual(Array(16).fill('W'))
  })
})
