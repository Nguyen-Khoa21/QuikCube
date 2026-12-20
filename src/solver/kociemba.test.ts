// @vitest-environment node
import Cube from 'cubejs'
import { beforeAll, describe, expect, it } from 'vitest'
import { checkPieces } from '../cube/validate'
import { SOLVED_FACELETS } from '../cube/types'
import { isMove } from '../moves'
import { initSolver, solveFacelets } from './kociemba'

const RUNS = Number(process.env.SOLVER_RUNS ?? 50)

describe('solveFacelets', () => {
  beforeAll(() => initSolver(), 60_000)

  it('returns no moves for a solved cube', () => {
    expect(solveFacelets(SOLVED_FACELETS)).toEqual([])
  })

  it('solves a known scramble', () => {
    const facelets = new Cube().move("R U F'").asString()
    const moves = solveFacelets(facelets)
    expect(moves.every(isMove)).toBe(true)
    expect(Cube.fromString(facelets).move(moves.join(' ')).isSolved()).toBe(true)
  })

  it(`solves ${RUNS} random cubes in 22 moves or fewer`, () => {
    for (let i = 0; i < RUNS; i++) {
      const facelets = Cube.random().asString()
      expect(checkPieces(facelets)).toEqual([])
      const moves = solveFacelets(facelets)
      expect(moves.length).toBeLessThanOrEqual(22)
      expect(Cube.fromString(facelets).move(moves.join(' ')).isSolved()).toBe(true)
    }
  }, 600_000)
})
