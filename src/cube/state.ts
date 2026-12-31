import { COLORS, CUBE_SIZES, DEFAULT_CENTERS, FACES, type Color, type CubeSize, type Face, type Sticker } from './types'

/** The cube size that has this many stickers: 54, 96 or 150. Null for any other number. */
export function sizeOf(stickerCount: number): CubeSize | null {
  return CUBE_SIZES.find((n) => 6 * n * n === stickerCount) ?? null
}

/** The number of a face's first sticker. */
export function faceBase(face: Face, size: CubeSize): number {
  return FACES.indexOf(face) * size * size
}

/** The sticker that never moves and gives the face its color. A 4x4 has none. */
export function centerIndex(face: Face, size: CubeSize): number | null {
  return size % 2 === 0 ? null : faceBase(face, size) + (size * size - 1) / 2
}

export function isCenter(index: number, size: CubeSize = 3): boolean {
  return size % 2 === 1 && index % (size * size) === (size * size - 1) / 2
}

export function emptyStickers(size: CubeSize = 3): Sticker[] {
  return Array.from({ length: 6 * size * size }, (_, i) =>
    isCenter(i, size) ? DEFAULT_CENTERS[FACES[Math.floor(i / (size * size))]] : null,
  )
}

export function solvedStickers(size: CubeSize = 3): Color[] {
  return FACES.flatMap((face) => Array<Color>(size * size).fill(DEFAULT_CENTERS[face]))
}

/**
 * Turns colors into a facelet string by matching each color to the face whose center has it.
 * A 4x4 has no fixed centers, so it uses the usual color layout instead.
 */
export function stickersToFacelets(stickers: readonly Color[]): string | null {
  const size = sizeOf(stickers.length)
  if (!size) return null
  const faceOfColor = new Map<Color, Face>()
  for (const face of FACES) {
    const center = centerIndex(face, size)
    faceOfColor.set(center === null ? DEFAULT_CENTERS[face] : stickers[center], face)
  }
  if (faceOfColor.size !== 6) return null
  return stickers.map((c) => faceOfColor.get(c)!).join('')
}

export function faceletsToStickers(facelets: string, centers: Record<Face, Color> = DEFAULT_CENTERS): Color[] {
  return [...facelets].map((f) => centers[f as Face])
}

const PARAM_PATTERN = new RegExp(`^[${COLORS.join('')}-]+$`)

/**
 * Parses `?state=` (54, 96 or 150 of W Y R O B G, or "-" for blank).
 * Fixed centers must match the default scheme.
 */
export function parseStickerParam(value: string): Sticker[] | null {
  const size = sizeOf(value.length)
  if (!size || !PARAM_PATTERN.test(value)) return null
  const stickers = [...value].map((ch) => (ch === '-' ? null : (ch as Color)))
  for (const face of FACES) {
    const center = centerIndex(face, size)
    if (center !== null && stickers[center] !== DEFAULT_CENTERS[face]) return null
  }
  return stickers
}

export function stickersToParam(stickers: readonly Sticker[]): string {
  return stickers.map((s) => s ?? '-').join('')
}

export function countFilled(stickers: readonly Sticker[], face: Face): number {
  const size = sizeOf(stickers.length)!
  const base = faceBase(face, size)
  return stickers.slice(base, base + size * size).filter((s) => s !== null).length
}
