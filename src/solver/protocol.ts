/** Part of a 4x4 or 5x5 solution, from move number `start` until the next stage. */
export type Stage = { kind: 'centers' | 'edges' | 'finish'; start: number }

export type Solution = {
  moves: string[]
  /** Empty for a 3x3, which is solved in one go. */
  stages: Stage[]
  /**
   * Whole-cube turns (like `x y`) from the usual white-on-top position to how the finished cube is held.
   * Only a 4x4 uses this: without fixed centers, any color can end up on top.
   */
  rotation: string
}

/** The length of `facelets` tells the solver the size of the cube. */
export type SolveRequest = { id: number; facelets: string }

export type SolveResponse =
  | { id: number; ok: true; solution: Solution }
  | { id: number; ok: false; error: string }
