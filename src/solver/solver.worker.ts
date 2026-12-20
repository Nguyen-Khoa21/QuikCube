import { initSolver, solveFacelets } from './kociemba'
import type { SolveRequest, SolveResponse } from './protocol'

const ctx = self as unknown as {
  postMessage: (message: SolveResponse) => void
  onmessage: ((event: MessageEvent<SolveRequest>) => void) | null
}

ctx.onmessage = (event) => {
  const { id, facelets } = event.data
  try {
    initSolver()
    ctx.postMessage({ id, ok: true, moves: solveFacelets(facelets) })
  } catch (err) {
    ctx.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}
