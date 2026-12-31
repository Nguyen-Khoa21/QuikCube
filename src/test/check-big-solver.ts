import { puzzles } from 'cubing/puzzles'
import { beforeAll, describe, expect, it } from 'vitest'
import { applyMoves } from '../cube/geometry'
import { faceletsToStickers, solvedStickers, stickersToFacelets } from '../cube/state'
import { validateStickers } from '../cube/validate'
import { ALL_MOVES, isMove, WIDE_MOVES } from '../moves'
import { initBigSolver, solveBig, type BigSize } from '../solver/big'
import { initSolver } from '../solver/kociemba'

/** Big cubes take over a second each, so there are fewer of them than 3x3s. */
const RUNS = Math.ceil(Number(process.env.SOLVER_RUNS ?? 50) / 5)
const EVERY_MOVE = [...ALL_MOVES, ...WIDE_MOVES]

const words = (moves: string) => moves.split(' ').filter(Boolean)

/** The solver tests for one size. Each size has its own test file so that they run side by side. */
export function checkBigSolver(size: BigSize, limits: { mostMoves: number }) {
  const solved = [...stickersToFacelets(solvedStickers(size))!]
  const scrambled = (moves: readonly string[]) => applyMoves(solved, moves, size)
  const randomMoves = () => Array.from({ length: 60 }, () => EVERY_MOVE[Math.floor(Math.random() * EVERY_MOVE.length)])

  describe(`${size}x${size} solver`, () => {
    beforeAll(() => {
      initSolver()
      initBigSolver(size)
    }, 120_000)

    it('returns no moves for a solved cube', () => {
      expect(solveBig(solved.join(''), size)).toEqual({ moves: [], stages: [], rotation: '' })
    })

    it('undoes a single wide turn with a single turn', () => {
      expect(solveBig(scrambled(['Rw']).join(''), size).moves).toEqual(["Rw'"])
    })

    it('solves cubes that only need the last stages', () => {
      for (const moves of ["R U R' U'", "Uw R U R' Uw'", "Rw2 F2 U2 Rw2 F2", "R2 U F' D L B2 R' U2"]) {
        const start = scrambled(words(moves))
        const { moves: found, rotation } = solveBig(start.join(''), size)
        expect(applyMoves(start, found, size)).toEqual(scrambled(words(rotation)))
      }
    }, 60_000)

    it(`solves ${RUNS} random cubes`, () => {
      for (let i = 0; i < RUNS; i++) {
        const scramble = randomMoves()
        const start = scrambled(scramble)
        const { moves, stages, rotation } = solveBig(start.join(''), size)
        const message = `scramble: ${scramble.join(' ')}`
        expect(moves.every(isMove), message).toBe(true)
        expect(applyMoves(start, moves, size), message).toEqual(scrambled(words(rotation)))
        expect(moves.length, message).toBeLessThanOrEqual(limits.mostMoves)
        expect(stages.map((s) => s.kind), message).toEqual(['centers', 'edges', 'finish'])
        expect(stages[0].start).toBe(0)
        expect(stages[1].start).toBeGreaterThan(0)
        expect(stages[2].start).toBeGreaterThan(stages[1].start)
      }
    }, 900_000)

    it('agrees with the cube used on screen', async () => {
      const puzzle = await puzzles[size === 4 ? '4x4x4' : '5x5x5'].kpuzzle()
      const scramble = randomMoves()
      const { moves, rotation } = solveBig(scrambled(scramble).join(''), size)
      const end = puzzle.defaultPattern().applyAlg(scramble.join(' ')).applyAlg(moves.join(' '))
      const isSolved = end.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true })
      expect(isSolved).toBe(true)
      if (size === 5) expect(rotation).toBe('')
    }, 60_000)

    it('starts from cubes that pass the color check', () => {
      const stickers = faceletsToStickers(scrambled(randomMoves()).join(''))
      expect(validateStickers(stickers)).toMatchObject({ ok: true })
    })
  })
}
