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
/** A sticker this close to the one captured earlier counts as the same sticker. */
export const SAME_FACE_DISTANCE = 10
/** Every cell must stay this close to where it started for the frame to count as steady. */
export const STEADY_DISTANCE = 8
/** How long the cube must be held steady before it's captured. */
export const STEADY_MS = 500

/** On a 4x4, a face with at least this share of matching stickers is the same face still in view. */
export const SAME_FACE_SHARE = 0.85

/**
 * Returns which already-captured face this frame shows again, or -1.
 * Every face of a 3x3 or 5x5 has its own center color, so comparing centers is enough.
 * A 4x4 has no fixed center, so there the whole face is compared.
 */
export function sameFaceIndex(cells: readonly CellSample[], capturedFaces: readonly (readonly Lab[])[]): number {
  const isSame = (face: readonly Lab[], i: number) => labDistance(face[i], cells[i].lab) < SAME_FACE_DISTANCE
  if (cells.length % 2 === 1) {
    const center = (cells.length - 1) / 2
    return capturedFaces.findIndex((face) => isSame(face, center))
  }
  return capturedFaces.findIndex(
    (face) => cells.filter((_, i) => isSame(face, i)).length >= SAME_FACE_SHARE * cells.length,
  )
}

/** Returns the first problem with a frame, or null if it looks like a new, readable face. */
export function frameIssue(
  cells: readonly CellSample[],
  capturedFaces: readonly (readonly Lab[])[],
): FrameIssue | null {
  if (cells.some((c) => c.glare > GLARE_LIMIT)) return 'glare'
  if (Math.max(...cells.map((c) => c.lab[0])) < DARK_LIGHTNESS) return 'dark'
  if (cells.some((c) => c.spread > SPREAD_LIMIT)) return 'noCube'
  if (sameFaceIndex(cells, capturedFaces) >= 0) return 'sameFace'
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
