import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyStickers, isCenter, sizeOf } from '../cube/state'
import type { Color, CubeSize, Sticker } from '../cube/types'
import type { Solution, Stage } from '../solver/protocol'

type SolveData = {
  /** 54, 96 or 150 stickers: the length says how big the cube is. */
  stickers: Sticker[]
  /** Scanned stickers the user should double-check. Painting a sticker takes it off the list. */
  unsure: number[]
  /** The solution, in cubing notation. */
  moves: string[]
  /** The parts of a 4x4 or 5x5 solution. Empty for a 3x3. */
  stages: Stage[]
  /** How the finished cube is held compared with white on top and green in front. */
  rotation: string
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
  /** Back to a blank cube, of the same size unless another one is given. */
  clearStickers: (size?: CubeSize) => void
  startSolve: (solution: Solution, now?: number) => void
  next: () => void
  back: () => void
  finish: (now?: number) => void
  clearSolve: () => void
  /** Forgets everything but the size of the cube. */
  reset: () => void
}

const noSolve = { moves: [], stages: [], rotation: '', step: 0, startedAt: null, finishedAt: null }

/** The size of the cube these stickers belong to. */
export function stickersSize(stickers: readonly Sticker[]): CubeSize {
  return sizeOf(stickers.length) ?? 3
}

export const useSolveStore = create<SolveData & SolveActions>()(
  persist(
    (set) => ({
      stickers: emptyStickers(),
      unsure: [],
      ...noSolve,
      paint: (index, color) =>
        set((s) => {
          if (isCenter(index, stickersSize(s.stickers))) return s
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
      clearStickers: (size) =>
        set((s) => ({ stickers: emptyStickers(size ?? stickersSize(s.stickers)), unsure: [] })),
      startSolve: ({ moves, stages, rotation }, now = Date.now()) =>
        set({ moves, stages, rotation, step: 0, startedAt: now, finishedAt: null, unsure: [] }),
      next: () => set((s) => ({ step: Math.min(s.step + 1, Math.max(s.moves.length - 1, 0)) })),
      back: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
      finish: (now = Date.now()) => set({ finishedAt: now }),
      clearSolve: () => set(noSolve),
      reset: () => set((s) => ({ stickers: emptyStickers(stickersSize(s.stickers)), unsure: [], ...noSolve })),
    }),
    {
      name: 'qc-solve',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ stickers, unsure, moves, stages, rotation, step, startedAt, finishedAt }) => ({
        stickers,
        unsure,
        moves,
        stages,
        rotation,
        step,
        startedAt,
        finishedAt,
      }),
    },
  ),
)
