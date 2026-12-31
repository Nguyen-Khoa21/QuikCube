import type { CubeSize } from '../cube/types'
import { median, rgbToLab, type Lab, type Rgb } from './color'

/** The pixels of the guide-grid area only, as returned by CanvasRenderingContext2D.getImageData. */
export type PixelImage = { readonly data: ArrayLike<number>; readonly width: number; readonly height: number }

export type CellSample = {
  /** Median color of the cell's middle. */
  rgb: Rgb
  lab: Lab
  /** Share of blown-out pixels (all channels ≥ GLARE_LEVEL), 0–1. */
  glare: number
  /** How uneven the cell is: median distance of pixel brightness from the cell's median brightness. */
  spread: number
}

/** Skip this share of each cell on every side: sticker edges, black plastic and misalignment. */
const INSET = 0.25
const GLARE_LEVEL = 245

/** Splits the image into a grid of size × size cells and samples the middle of each cell, row by row. */
export function sampleFace(image: PixelImage, size: CubeSize = 3): CellSample[] {
  const cellW = image.width / size
  const cellH = image.height / size
  const cells: CellSample[] = []
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x0 = Math.floor((col + INSET) * cellW)
      const x1 = Math.ceil((col + 1 - INSET) * cellW)
      const y0 = Math.floor((row + INSET) * cellH)
      const y1 = Math.ceil((row + 1 - INSET) * cellH)
      const rs: number[] = []
      const gs: number[] = []
      const bs: number[] = []
      const lumas: number[] = []
      let glare = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * image.width + x) * 4
          const r = image.data[i]
          const g = image.data[i + 1]
          const b = image.data[i + 2]
          rs.push(r)
          gs.push(g)
          bs.push(b)
          lumas.push(0.299 * r + 0.587 * g + 0.114 * b)
          if (r >= GLARE_LEVEL && g >= GLARE_LEVEL && b >= GLARE_LEVEL) glare++
        }
      }
      const rgb: Rgb = [median(rs), median(gs), median(bs)]
      const mid = median(lumas)
      cells.push({
        rgb,
        lab: rgbToLab(rgb),
        glare: glare / lumas.length,
        spread: median(lumas.map((l) => Math.abs(l - mid))),
      })
    }
  }
  return cells
}

/**
 * Cells are sampled from the raw camera frame, which is already in sticker order.
 * The front-camera preview is mirrored like a mirror, so anything drawn over it
 * (the live color dots) needs its columns flipped to line up.
 */
export function toDisplayOrder<T>(cells: readonly T[], mirrored: boolean): T[] {
  if (!mirrored) return [...cells]
  const size = Math.sqrt(cells.length)
  return cells.map((_, i) => cells[Math.floor(i / size) * size + (size - 1 - (i % size))])
}
