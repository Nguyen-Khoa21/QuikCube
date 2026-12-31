import type { CameraFacing } from '../camera/camera'
import { sizeOf } from '../cube/state'
import { FACES, type Color, type Face } from '../cube/types'
import type { Rgb } from './color'
import type { FaceSamples } from './classify'

/** One real scan, saved from the Check colors screen in dev builds, used as a classifier test case. */
export type ScanFixture = {
  version: 1
  camera: CameraFacing
  /** Free text written by whoever recorded it, e.g. "phone A, warm ceiling bulb, evening". */
  lighting: string
  samples: FaceSamples
  /** The right colors, after the user corrected them on the Check colors screen. */
  stickers: Color[]
}

/** Builds a fixture from a finished scan, or returns null if a face or a sticker is missing. */
export function scanFixture(
  captures: Partial<Record<Face, readonly Rgb[]>>,
  stickers: readonly (Color | null)[],
  camera: CameraFacing,
): ScanFixture | null {
  const size = sizeOf(stickers.length)
  if (!size || FACES.some((face) => captures[face]?.length !== size * size)) return null
  if (stickers.some((s) => s === null)) return null
  return {
    version: 1,
    camera,
    lighting: '',
    samples: captures as FaceSamples,
    stickers: [...(stickers as Color[])],
  }
}
