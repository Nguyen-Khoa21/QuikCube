import type { Face } from '../../cube/types'

/** Faces in the order the user shows them to the camera. Matches the hand-entry tabs. */
export const SCAN_ORDER: readonly Face[] = ['F', 'R', 'B', 'L', 'U', 'D']

/**
 * The whole-cube turn that brings each face in SCAN_ORDER to the camera, starting from white on
 * top and green facing the camera. Shown on the 3D hint cube. With these turns every face, read
 * row by row in the raw camera frame, is already in sticker order (U with its B edge at the top
 * of the picture, D with its F edge at the top), so captures need no rotating.
 */
export const SCAN_TURNS: readonly string[] = ['', 'y', 'y', 'y', "y x'", 'x2']

/** The face whose center is on top while each face points at the camera, following SCAN_TURNS. */
export const SCAN_TOP: Record<Face, Face> = { F: 'U', R: 'U', B: 'U', L: 'U', U: 'B', D: 'F' }

/** The next face still to scan, in scan order, or null when all six are done. */
export function nextFace(captured: Partial<Record<Face, unknown>>): Face | null {
  return SCAN_ORDER.find((face) => !captured[face]) ?? null
}
