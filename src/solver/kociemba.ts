import Cube from 'cubejs'
import { isMove } from '../moves'

let initialized = false

/** Builds the solver's lookup tables (~1.5 s, once). */
export function initSolver(): void {
  if (initialized) return
  Cube.initSolver()
  initialized = true
}

/** Solves a validated facelet string. Returns [] for a solved cube. */
export function solveFacelets(facelets: string): string[] {
  initSolver()
  const cube = Cube.fromString(facelets)
  // cubejs returns a non-empty do-nothing sequence for a solved cube, so check first.
  if (cube.isSolved()) return []
  const moves = cube.solve().trim().split(/\s+/).filter(Boolean)
  const unknown = moves.find((m) => !isMove(m))
  if (unknown) throw new Error(`Solver returned an unknown move: ${unknown}`)
  return moves
}
