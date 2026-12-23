import { stickersToFacelets } from './state'
import { FACE_BASE, FACES, type Color, type Face, type Sticker } from './types'
import { checkPieces } from './validate'

export type Straightened = {
  /** For each of the 54 positions, the position its sticker came from. */
  source: number[]
  /** The faces that had to be turned. */
  faces: Face[]
}

/** Where each sticker of a face comes from when the face is turned a quarter turn clockwise. */
const QUARTER_TURN = [6, 3, 0, 7, 4, 1, 8, 5, 2]
/** The same for 0, 1, 2 and 3 quarter turns. */
const TURNS = [0, 1, 2, 3].map((n) => {
  let order = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  for (let i = 0; i < n; i++) order = QUARTER_TURN.map((from) => order[from])
  return order
})

/**
 * For a scan whose colors are right but which isn't a possible cube: some faces were probably held
 * at the wrong angle. Finds the fewest faces to turn in place so the pieces fit together.
 * Returns null when nothing fits, or when several answers fit equally well and picking one would be a guess.
 */
export function straightenFaces(stickers: readonly Sticker[]): Straightened | null {
  if (stickers.some((s) => s === null)) return null
  const facelets = stickersToFacelets(stickers as Color[])
  if (!facelets) return null

  let best: Straightened | null = null
  let bestResult = ''
  let tied = false
  for (let combo = 1; combo < 4 ** FACES.length; combo++) {
    const turns = FACES.map((_, k) => Math.floor(combo / 4 ** k) % 4)
    const faces = FACES.filter((_, k) => turns[k] !== 0)
    if (best && faces.length > best.faces.length) continue
    const source = FACES.flatMap((face, k) => TURNS[turns[k]].map((i) => FACE_BASE[face] + i))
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
  return tied ? null : best
}
