const AXIS: Record<string, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 }
const FACES_IN_ORDER = 'URFDLB'

/** Position of a move's layer among the turns that share an axis: X, Xw, then the opposite face's. */
function layerRank(move: string): number {
  return FACES_IN_ORDER.indexOf(move[0]) * 2 + (move[1] === 'w' ? 1 : 0)
}

/** Sorts moves so that turns of the same layer are next to each other. */
export function orderedMoves(moves: readonly string[]): string[] {
  return [...moves].sort((a, b) => layerRank(a) - layerRank(b))
}

/**
 * Whether `next` may follow `last` in a search. Turns around the same axis can be made in any order, so
 * only one order is tried, and the same layer is never turned twice in a row.
 */
export function sameAxisAllowed(last: string, next: string): boolean {
  return AXIS[last[0]] !== AXIS[next[0]] || layerRank(next) > layerRank(last)
}

export function quarterTurns(move: string): number {
  return move.endsWith('2') ? 2 : move.endsWith("'") ? 3 : 1
}

export type Tagged = { move: string; stage: number }

/**
 * Joins turns that can be done in one go, such as `R R'` (nothing) or `R L R` (`R2 L`).
 * A joined turn belongs to the stage of its first part.
 */
export function mergeMoves(moves: readonly Tagged[]): Tagged[] {
  type Layer = { layer: string; turns: number; stage: number }
  const runs: { axis: number; layers: Layer[] }[] = []
  for (const { move, stage } of moves) {
    const axis = AXIS[move[0]]
    const layer = move.replace(/['2]$/, '')
    let run = runs.at(-1)
    if (run?.axis !== axis) {
      run = { axis, layers: [] }
      runs.push(run)
    }
    const same = run.layers.find((l) => l.layer === layer)
    if (same) {
      same.turns = (same.turns + quarterTurns(move)) % 4
      if (same.turns === 0) run.layers.splice(run.layers.indexOf(same), 1)
    } else {
      run.layers.push({ layer, turns: quarterTurns(move), stage })
    }
    // When a run cancels out completely, the runs around it may now join up.
    if (run.layers.length === 0) runs.pop()
  }
  return runs.flatMap((run) =>
    run.layers
      .sort((a, b) => a.stage - b.stage)
      .map(({ layer, turns, stage }) => ({ move: layer + ['', '', '2', "'"][turns], stage })),
  )
}
