import { labDistance, type Lab } from './color'
import type { CellSample } from './sample'

/** Why a frame can't be captured yet. Each one has a hint for the user. */
export type FrameIssue = 'glare' | 'dark' | 'noCube' | 'sameFace'

/** A cell with more blown-out pixels than this is glare, not a sticker. */
export const GLARE_LIMIT = 0.35
/** If even the brightest cell is darker than this (CIELAB lightness), the room is too dark. */
export const DARK_LIGHTNESS = 20
/** A sticker is one flat color; a cell more uneven than this is background or a sticker edge. */
export const SPREAD_LIMIT = 18
/** A center this close to an already-captured center means the same face is still in view. */
export const SAME_FACE_DISTANCE = 10
/** Every cell must stay this close to where it started for the frame to count as steady. */
export const STEADY_DISTANCE = 8
/** How long the cube must be held steady before it's captured. */
export const STEADY_MS = 500

/** Returns the index of the first captured center too close to this frame's center, or -1. */
export function sameFaceIndex(cells: readonly CellSample[], capturedCenters: readonly Lab[]): number {
  const center = cells[4].lab
  return capturedCenters.findIndex((c) => labDistance(c, center) < SAME_FACE_DISTANCE)
}

/** Returns the first problem with a frame, or null if it looks like a new, readable face. */
export function frameIssue(cells: readonly CellSample[], capturedCenters: readonly Lab[]): FrameIssue | null {
  if (cells.some((c) => c.glare > GLARE_LIMIT)) return 'glare'
  if (Math.max(...cells.map((c) => c.lab[0])) < DARK_LIGHTNESS) return 'dark'
  if (cells.some((c) => c.spread > SPREAD_LIMIT)) return 'noCube'
  const center = cells[4].lab
  if (capturedCenters.some((c) => labDistance(c, center) < SAME_FACE_DISTANCE)) return 'sameFace'
  return null
}

export type SteadyTracker = {
  /** Feed one frame; true once the frame has been steady for long enough. */
  push: (labs: readonly Lab[], now: number) => boolean
  reset: () => void
}

/** Tracks whether the cube is being held still: no cell moves far from where it first settled. */
export function createSteadyTracker(steadyMs = STEADY_MS): SteadyTracker {
  let anchor: readonly Lab[] | null = null
  let since = 0
  return {
    push(labs, now) {
      if (!anchor || labs.some((lab, i) => labDistance(lab, anchor![i]) > STEADY_DISTANCE)) {
        anchor = labs
        since = now
        return false
      }
      return now - since >= steadyMs
    },
    reset() {
      anchor = null
    },
  }
}
