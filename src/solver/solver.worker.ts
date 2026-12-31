import { sizeOf } from '../cube/state'
import { initBigSolver, solveBig } from './big'
import { initSolver, solveFacelets } from './kociemba'
import type { Solution, SolveRequest, SolveResponse } from './protocol'

const ctx = self as unknown as {
  postMessage: (message: SolveResponse) => void
  onmessage: ((event: MessageEvent<SolveRequest>) => void) | null
}

function solve(facelets: string): Solution {
  const size = sizeOf(facelets.length)
  if (!size) throw new Error(`No cube has ${facelets.length} stickers`)
  // Every size ends as a 3x3.
  initSolver()
  if (size === 3) return { moves: solveFacelets(facelets), stages: [], rotation: '' }
  initBigSolver(size)
  return solveBig(facelets, size)
}

ctx.onmessage = (event) => {
  const { id, facelets } = event.data
  try {
    ctx.postMessage({ id, ok: true, solution: solve(facelets) })
  } catch (err) {
    ctx.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}
