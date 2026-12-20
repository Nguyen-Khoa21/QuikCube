import { CENTER_INDEX, DEFAULT_CENTERS, FACES, type Color, type Face } from '../cube/types'
import { minCostAssignment } from './assign'
import { labDistance, median, rgbToLab, type Lab, type Rgb } from './color'

/** Nine sampled colors per face, in sticker order (row by row, as the camera saw the face). */
export type FaceSamples = Record<Face, readonly Rgb[]>

export type Classification = {
  stickers: Color[]
  /** Sticker indices the user should double-check. */
  unsure: number[]
}

/** A sticker is unsure when its best match is more than this fraction as far away as its second best. */
export const UNSURE_RATIO = 0.6
const REFINE_ROUNDS = 2

const NON_CENTERS = Array.from({ length: 54 }, (_, i) => i).filter((i) => i % 9 !== 4)
/** 8 open slots per color: 6 colors × 8 = 48 non-center stickers. */
const SLOTS = FACES.flatMap((_, k) => Array<number>(8).fill(k))

/**
 * Works out every sticker's color from a full scan.
 * 1. Each center sets the reference for its color under this user's lighting.
 * 2. Balanced assignment: every color gets exactly 9 stickers, total color distance as small as possible.
 * 3. Each reference moves to the median of its 9 stickers and the assignment runs again, so a logo
 *    on a center or one shaded face doesn't skew things.
 * Stickers are labelled by face (the color of that face's center under the standard scheme),
 * so the solution stays right even on a cube with unusual colors.
 */
export function classifyCube(samples: FaceSamples): Classification {
  const labs: Lab[] = FACES.flatMap((face) => {
    if (samples[face].length !== 9) throw new Error(`Face ${face} needs 9 samples`)
    return samples[face].map(rgbToLab)
  })

  let refs: Lab[] = FACES.map((face) => labs[CENTER_INDEX[face]])
  let labels = assignBalanced(labs, refs)
  for (let round = 0; round < REFINE_ROUNDS; round++) {
    refs = FACES.map((_, k) => medianLab(labs.filter((_, i) => labels[i] === k)))
    labels = assignBalanced(labs, refs)
  }

  const unsure = NON_CENTERS.filter((i) => {
    const ranked = refs.map((ref, k) => ({ k, d: labDistance(labs[i], ref) })).sort((a, b) => a.d - b.d)
    return ranked[0].k !== labels[i] || ranked[0].d > UNSURE_RATIO * ranked[1].d
  })

  return { stickers: labels.map((k) => DEFAULT_CENTERS[FACES[k]]), unsure }
}

function assignBalanced(labs: readonly Lab[], refs: readonly Lab[]): number[] {
  const cost = NON_CENTERS.map((i) => SLOTS.map((k) => labDistance(labs[i], refs[k])))
  const columns = minCostAssignment(cost)
  const labels = new Array<number>(54)
  FACES.forEach((face, k) => (labels[CENTER_INDEX[face]] = k))
  NON_CENTERS.forEach((i, row) => (labels[i] = SLOTS[columns[row]]))
  return labels
}

function medianLab(group: readonly Lab[]): Lab {
  return [median(group.map((l) => l[0])), median(group.map((l) => l[1])), median(group.map((l) => l[2]))]
}
