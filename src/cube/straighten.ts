import { faceBase, sizeOf, stickersToFacelets } from './state'
import { FACES, type Color, type CubeSize, type Face, type Sticker } from './types'
import { checkPieces } from './validate'

export type Straightened = {
  /** For each position, the position its sticker came from. */
  source: number[]
  /** The faces that had to be turned. */
  faces: Face[]
  /** The right and left sides changed places (4x4 only). */
  swapped: boolean
}

/** Where each sticker of a face comes from when the face is turned 0, 1, 2 and 3 quarter turns clockwise. */
function faceTurns(size: CubeSize): number[][] {
  const quarter = Array.from({ length: size * size }, (_, i) => (size - 1 - (i % size)) * size + Math.floor(i / size))
  const turns = [quarter.map((_, i) => i)]
  for (let n = 1; n < 4; n++) turns.push(quarter.map((from) => turns[n - 1][from]))
  return turns
}

/**
 * Swaps the right and left sides. A 4x4 has no center colors to follow, so it's easy to turn it the
 * other way around while scanning. Then these two sides are read in the opposite order and all else is right.
 */
export function swapSides(size: CubeSize): number[] {
  const from: Record<Face, Face> = { U: 'U', R: 'L', F: 'F', D: 'D', L: 'R', B: 'B' }
  return FACES.flatMap((face) => Array.from({ length: size * size }, (_, i) => faceBase(from[face], size) + i))
}

/**
 * For a scan whose colors are right but which isn't a possible cube: some faces were probably held
 * at the wrong angle. Finds the fewest faces to turn in place so the pieces fit together.
 * On a 4x4 it also tries swapping the right and left sides, if turning faces alone isn't enough.
 * Returns null when nothing fits, or when several answers fit equally well and picking one would be a guess.
 */
export function straightenFaces(stickers: readonly Sticker[]): Straightened | null {
  if (stickers.some((s) => s === null)) return null
  const facelets = stickersToFacelets(stickers as Color[])
  const size = sizeOf(stickers.length)
  if (!facelets || !size) return null

  const turned = fewestTurns(facelets, size)
  if (turned === 'tied') return null
  if (turned) return { ...turned, swapped: false }
  if (size !== 4) return null

  const swap = swapSides(size)
  const both = fewestTurns(swap.map((i) => facelets[i]).join(''), size)
  if (!both || both === 'tied') return null
  return { source: both.source.map((i) => swap[i]), faces: both.faces, swapped: true }
}

/** The fewest faces to turn (possibly none) to get a possible cube. */
function fewestTurns(facelets: string, size: CubeSize): { source: number[]; faces: Face[] } | 'tied' | null {
  const faceTurn = faceTurns(size)
  let best: { source: number[]; faces: Face[] } | null = null
  let bestResult = ''
  let tied = false
  for (let combo = 0; combo < 4 ** FACES.length; combo++) {
    const turns = FACES.map((_, k) => Math.floor(combo / 4 ** k) % 4)
    const faces = FACES.filter((_, k) => turns[k] !== 0)
    if (best && faces.length > best.faces.length) continue
    const source = FACES.flatMap((face, k) => faceTurn[turns[k]].map((i) => faceBase(face, size) + i))
    const result = source.map((i) => facelets[i]).join('')
    if (checkPieces(result).length > 0) continue
    if (!best || faces.length < best.faces.length) {
      best = { source, faces }
      bestResult = result
      tied = false
    } else if (result !== bestResult) {
      tied = true
    }
  }
  return tied ? 'tied' : best
}
