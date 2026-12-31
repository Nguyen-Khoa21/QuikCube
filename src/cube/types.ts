export const COLORS = ['W', 'Y', 'R', 'O', 'B', 'G'] as const
export type Color = (typeof COLORS)[number]

/** A sticker in the editor: a color, or null while still blank. */
export type Sticker = Color | null

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const
export type Face = (typeof FACES)[number]

/** Stickers along one side of the cube. */
export const CUBE_SIZES = [3, 4, 5] as const
export type CubeSize = (typeof CUBE_SIZES)[number]

/** 3x3 only: where each face starts, and where its center is. For other sizes use the helpers in state.ts. */
export const FACE_BASE: Record<Face, number> = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 }
export const CENTER_INDEX: Record<Face, number> = { U: 4, R: 13, F: 22, D: 31, L: 40, B: 49 }

/** Hand-entry scheme: white on top, green in front. Matches TwistyPlayer's default orientation. */
export const DEFAULT_CENTERS: Record<Face, Color> = { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' }

export const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'
