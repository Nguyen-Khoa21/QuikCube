import { movePermutation } from './geometry'
import type { CubeSize, Face } from './types'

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

/** Moves a 3x3 sticker number to the same corner, edge middle or center of a bigger cube. */
function scaled(index: number, n: CubeSize): number {
  const line = [0, (n - 1) / 2, n - 1]
  const inFace = index % 9
  return Math.floor(index / 9) * n * n + line[Math.floor(inFace / 3)] * n + line[inFace % 3]
}

export function cornerFacelets(n: CubeSize): readonly (readonly number[])[] {
  return n === 3 ? CORNER_FACELETS : CORNER_FACELETS.map((pos) => pos.map((i) => scaled(i, n)))
}

/** The middle edges. A 4x4 has none: all its edges are pairs of wings. */
export function edgeFacelets(n: CubeSize): readonly (readonly number[])[] {
  if (n === 4) return []
  return n === 3 ? EDGE_FACELETS : EDGE_FACELETS.map((pos) => pos.map((i) => scaled(i, n)))
}

const wingCache = new Map<CubeSize, readonly (readonly [number, number])[]>()

/**
 * The 24 "wings": the edge pieces beside the middle of an edge on 4x4 and 5x5. Each place is listed as its
 * two stickers in a fixed order. A wing can't be flipped in place, so its first sticker always lands on a
 * place's first sticker. That means the ordered pair of colors names one wing out of the 24.
 */
export function wingFacelets(n: CubeSize): readonly (readonly [number, number])[] {
  if (n === 3) return []
  const known = wingCache.get(n)
  if (known) return known
  // Start from one wing between Top and Front, and carry it everywhere by turning the whole cube.
  const wings: [number, number][] = [[(n - 1) * n + 1, 2 * n * n + 1]]
  const seen = new Set([wings[0][0]])
  const turns = ['x', 'y'].map((turn) => {
    const to: number[] = []
    movePermutation(turn, n).forEach((from, i) => (to[from] = i))
    return to
  })
  for (const [a, b] of wings) {
    for (const to of turns) {
      if (seen.has(to[a])) continue
      seen.add(to[a])
      wings.push([to[a], to[b]])
    }
  }
  wingCache.set(n, wings)
  return wings
}
