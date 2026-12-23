import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyStickers, isCenter } from '../cube/state'
import type { Color, Sticker } from '../cube/types'

type SolveData = {
  stickers: Sticker[]
  /** Scanned stickers the user should double-check. Painting a sticker takes it off the list. */
  unsure: number[]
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
  loadScan: (stickers: Sticker[], unsure: number[]) => void
  /** Moves stickers around: position i gets the sticker from position source[i]. ? marks move along. */
  rearrange: (source: readonly number[]) => void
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
      unsure: [],
      ...noSolve,
      paint: (index, color) =>
        set((s) => {
          if (isCenter(index)) return s
          const stickers = [...s.stickers]
          stickers[index] = color
          return { stickers, unsure: s.unsure.filter((i) => i !== index) }
        }),
      loadStickers: (stickers) => set({ stickers: [...stickers], unsure: [], ...noSolve }),
      loadScan: (stickers, unsure) => set({ stickers: [...stickers], unsure: [...unsure], ...noSolve }),
      rearrange: (source) =>
        set((s) => ({
          stickers: source.map((from) => s.stickers[from]),
          unsure: source.flatMap((from, i) => (s.unsure.includes(from) ? [i] : [])),
        })),
      clearStickers: () => set({ stickers: emptyStickers(), unsure: [] }),
      startSolve: (moves, now = Date.now()) => set({ moves, step: 0, startedAt: now, finishedAt: null, unsure: [] }),
      next: () => set((s) => ({ step: Math.min(s.step + 1, Math.max(s.moves.length - 1, 0)) })),
      back: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
      finish: (now = Date.now()) => set({ finishedAt: now }),
      clearSolve: () => set(noSolve),
      reset: () => set({ stickers: emptyStickers(), unsure: [], ...noSolve }),
    }),
    {
      name: 'qc-solve',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ stickers, unsure, moves, step, startedAt, finishedAt }) => ({
        stickers,
        unsure,
        moves,
        step,
        startedAt,
        finishedAt,
      }),
    },
  ),
)
