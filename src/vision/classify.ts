import { centerIndex, sizeOf } from '../cube/state'
import { DEFAULT_CENTERS, FACES, type Color, type Face } from '../cube/types'
import { minCostAssignment } from './assign'
import { labDistance, median, rgbToLab, type Lab, type Rgb } from './color'

/** The sampled colors of each face (9, 16 or 25), in sticker order (row by row, as the camera saw the face). */
export type FaceSamples = Record<Face, readonly Rgb[]>

export type Classification = {
  stickers: Color[]
  /** Sticker indices the user should double-check. */
  unsure: number[]
}

/** A sticker is unsure when its best match is more than this fraction as far away as its second best. */
export const UNSURE_RATIO = 0.6
const REFINE_ROUNDS = 2
/** Without centers to start from, the first guess is rougher and needs a few more rounds to settle. */
const REFINE_ROUNDS_NO_CENTERS = 5

/**
 * What a camera roughly sees for each color in white light. Only used on a 4x4, as a starting guess
 * that is first adjusted to the light in the room.
 */
const TYPICAL_RGB: Record<Color, Rgb> = {
  W: [215, 217, 215],
  Y: [218, 205, 50],
  R: [180, 30, 40],
  O: [235, 105, 35],
  B: [25, 75, 165],
  G: [30, 150, 80],
}

/**
 * Works out every sticker's color from a full scan.
 * 1. Each center sets the reference for its color under this user's lighting. A 4x4 has no fixed
 *    centers, so typical colors, adjusted to the light, are the starting point there.
 * 2. Balanced assignment: every color gets exactly its share of stickers (9, 16 or 25), with the
 *    total color distance as small as possible.
 * 3. Each reference moves to the median of its stickers and the assignment runs again, so a logo
 *    on a center or one shaded face doesn't skew things.
 * Stickers are labelled by face (the color of that face's center under the standard scheme),
 * so on a 3x3 or 5x5 the solution stays right even with unusual colors.
 */
export function classifyCube(samples: FaceSamples): Classification {
  const perFace = samples.F.length
  const size = sizeOf(6 * perFace)
  if (!size) throw new Error(`A face can't have ${perFace} samples`)
  const rgbs = FACES.flatMap((face) => {
    if (samples[face].length !== perFace) throw new Error(`Face ${face} needs ${perFace} samples`)
    return samples[face]
  })
  const labs = rgbs.map(rgbToLab)
  const centers = FACES.flatMap((face) => centerIndex(face, size) ?? [])
  const open = labs.map((_, i) => i).filter((i) => !centers.includes(i))

  let refs = centers.length > 0 ? centers.map((i) => labs[i]) : typicalRefs(rgbs)
  let labels = assignBalanced(labs, refs, centers, open)
  for (let round = 0; round < (centers.length > 0 ? REFINE_ROUNDS : REFINE_ROUNDS_NO_CENTERS); round++) {
    refs = FACES.map((_, k) => medianLab(labs.filter((_, i) => labels[i] === k)))
    labels = assignBalanced(labs, refs, centers, open)
  }

  const unsure = open.filter((i) => {
    const ranked = refs.map((ref, k) => ({ k, d: labDistance(labs[i], ref) })).sort((a, b) => a.d - b.d)
    return ranked[0].k !== labels[i] || ranked[0].d > UNSURE_RATIO * ranked[1].d
  })

  return { stickers: labels.map((k) => DEFAULT_CENTERS[FACES[k]]), unsure }
}

/**
 * Typical colors under this room's light. A cube always has the same number of stickers of each
 * color, so the average of the whole scan shows how the light tints and dims everything.
 */
function typicalRefs(rgbs: readonly Rgb[]): Lab[] {
  const typical = FACES.map((face) => TYPICAL_RGB[DEFAULT_CENTERS[face]])
  const mean = (colors: readonly Rgb[], channel: number) =>
    colors.reduce((total, c) => total + c[channel], 0) / colors.length
  const gain = [0, 1, 2].map((channel) => mean(rgbs, channel) / mean(typical, channel))
  return typical.map(([r, g, b]) => rgbToLab([r * gain[0], g * gain[1], b * gain[2]]))
}

/** Gives every color the same number of stickers. The centers keep the color of their own face. */
function assignBalanced(
  labs: readonly Lab[],
  refs: readonly Lab[],
  centers: readonly number[],
  open: readonly number[],
): number[] {
  const slots = FACES.flatMap((_, k) => Array<number>(open.length / FACES.length).fill(k))
  const cost = open.map((i) => slots.map((k) => labDistance(labs[i], refs[k])))
  const columns = minCostAssignment(cost)
  const labels = new Array<number>(labs.length)
  centers.forEach((i, k) => (labels[i] = k))
  open.forEach((i, row) => (labels[i] = slots[columns[row]]))
  return labels
}

function medianLab(group: readonly Lab[]): Lab {
  return [median(group.map((l) => l[0])), median(group.map((l) => l[1])), median(group.map((l) => l[2]))]
}
