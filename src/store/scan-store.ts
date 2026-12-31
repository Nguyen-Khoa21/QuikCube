import { create } from 'zustand'
import type { Face } from '../cube/types'
import type { Rgb } from '../vision/color'

type ScanState = {
  /** The sampled colors of each face (9, 16 or 25) captured so far, in sticker order. Kept in memory only. */
  captures: Partial<Record<Face, readonly Rgb[]>>
  capture: (face: Face, colors: readonly Rgb[]) => void
  retake: (face: Face) => void
  reset: () => void
}

export const useScanStore = create<ScanState>()((set) => ({
  captures: {},
  capture: (face, colors) => set((s) => ({ captures: { ...s.captures, [face]: [...colors] } })),
  retake: (face) =>
    set((s) => {
      const captures = { ...s.captures }
      delete captures[face]
      return { captures }
    }),
  reset: () => set({ captures: {} }),
}))
