import type { Face } from './types'

/** Facelet indices of each corner position, listed clockwise starting from the U/D sticker. */
export const CORNER_FACELETS: readonly (readonly [number, number, number])[] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
]

/** The faces of each corner piece in the same order: URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB. */
export const CORNER_COLORS: readonly (readonly [Face, Face, Face])[] = [
  ['U', 'R', 'F'], ['U', 'F', 'L'], ['U', 'L', 'B'], ['U', 'B', 'R'],
  ['D', 'F', 'R'], ['D', 'L', 'F'], ['D', 'B', 'L'], ['D', 'R', 'B'],
]

/** Facelet indices of each edge position. */
export const EDGE_FACELETS: readonly (readonly [number, number])[] = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
]

/** The faces of each edge piece: UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR. */
export const EDGE_COLORS: readonly (readonly [Face, Face])[] = [
  ['U', 'R'], ['U', 'F'], ['U', 'L'], ['U', 'B'], ['D', 'R'], ['D', 'F'],
  ['D', 'L'], ['D', 'B'], ['F', 'R'], ['F', 'L'], ['B', 'L'], ['B', 'R'],
]
