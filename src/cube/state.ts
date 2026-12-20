import {
  CENTER_INDEX,
  COLORS,
  DEFAULT_CENTERS,
  FACE_BASE,
  FACES,
  type Color,
  type Face,
  type Sticker,
} from './types'

export function isCenter(index: number): boolean {
  return index % 9 === 4
}

export function emptyStickers(): Sticker[] {
  const stickers: Sticker[] = Array(54).fill(null)
  for (const face of FACES) stickers[CENTER_INDEX[face]] = DEFAULT_CENTERS[face]
  return stickers
}

export function solvedStickers(): Color[] {
  return FACES.flatMap((face) => Array<Color>(9).fill(DEFAULT_CENTERS[face]))
}

/** Turns 54 colors into a facelet string by matching each color to the face whose center has it. */
export function stickersToFacelets(stickers: readonly Color[]): string | null {
  const faceOfColor = new Map<Color, Face>()
  for (const face of FACES) faceOfColor.set(stickers[CENTER_INDEX[face]], face)
  if (faceOfColor.size !== 6) return null
  return stickers.map((c) => faceOfColor.get(c)!).join('')
}

export function faceletsToStickers(facelets: string, centers: Record<Face, Color> = DEFAULT_CENTERS): Color[] {
  return [...facelets].map((f) => centers[f as Face])
}

const PARAM_PATTERN = new RegExp(`^[${COLORS.join('')}-]{54}$`)

/** Parses `?state=` (54 chars of W Y R O B G or "-" for blank). Centers must match the default scheme. */
export function parseStickerParam(value: string): Sticker[] | null {
  if (!PARAM_PATTERN.test(value)) return null
  const stickers = [...value].map((ch) => (ch === '-' ? null : (ch as Color)))
  for (const face of FACES) {
    if (stickers[CENTER_INDEX[face]] !== DEFAULT_CENTERS[face]) return null
  }
  return stickers
}

export function stickersToParam(stickers: readonly Sticker[]): string {
  return stickers.map((s) => s ?? '-').join('')
}

export function countFilled(stickers: readonly Sticker[], face: Face): number {
  const base = FACE_BASE[face]
  return stickers.slice(base, base + 9).filter((s) => s !== null).length
}
