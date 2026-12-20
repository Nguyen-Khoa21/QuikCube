import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyStickers, isCenter } from '../cube/state'
import type { Color, Sticker } from '../cube/types'

type SolveData = {
  stickers: Sticker[]
  /** The solution, in cubing notation. */
  moves: string[]
  /** Index of the move currently being shown. */
  step: number
  startedAt: number | null
  finishedAt: number | null
}

type SolveActions = {
  paint: (index: number, color: Color) => void
  loadStickers: (stickers: Sticker[]) => void
  clearStickers: () => void
  startSolve: (moves: string[], now?: number) => void
  next: () => void
  back: () => void
  finish: (now?: number) => void
  clearSolve: () => void
  reset: () => void
}

const noSolve = { moves: [], step: 0, startedAt: null, finishedAt: null }

export const useSolveStore = create<SolveData & SolveActions>()(
  persist(
    (set) => ({
      stickers: emptyStickers(),
      ...noSolve,
      paint: (index, color) =>
        set((s) => {
          if (isCenter(index)) return s
          const stickers = [...s.stickers]
          stickers[index] = color
          return { stickers }
        }),
      loadStickers: (stickers) => set({ stickers: [...stickers], ...noSolve }),
      clearStickers: () => set({ stickers: emptyStickers() }),
      startSolve: (moves, now = Date.now()) => set({ moves, step: 0, startedAt: now, finishedAt: null }),
      next: () => set((s) => ({ step: Math.min(s.step + 1, Math.max(s.moves.length - 1, 0)) })),
      back: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
      finish: (now = Date.now()) => set({ finishedAt: now }),
      clearSolve: () => set(noSolve),
      reset: () => set({ stickers: emptyStickers(), ...noSolve }),
    }),
    {
      name: 'qc-solve',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ stickers, moves, step, startedAt, finishedAt }) => ({ stickers, moves, step, startedAt, finishedAt }),
    },
  ),
)
