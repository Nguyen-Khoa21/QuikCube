import { SOLVED_FACELETS } from '../cube/types'
import type { SolveRequest, SolveResponse } from './protocol'

type Pending = { resolve: (moves: string[]) => void; reject: (error: Error) => void }

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent<SolveResponse>) => {
    const p = pending.get(event.data.id)
    if (!p) return
    pending.delete(event.data.id)
    if (event.data.ok) p.resolve(event.data.moves)
    else p.reject(new Error(event.data.error))
  }
  worker.onerror = (event) => {
    for (const p of pending.values()) p.reject(new Error(event.message || 'Solver worker failed'))
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

/** Solves a validated facelet string off the main thread. */
export function solve(facelets: string): Promise<string[]> {
  const id = nextId++
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    const request: SolveRequest = { id, facelets }
    getWorker().postMessage(request)
  })
}

/** Builds the solver tables in the background so the first real solve is fast. */
export function warmUpSolver(): void {
  solve(SOLVED_FACELETS).catch(() => {})
}
