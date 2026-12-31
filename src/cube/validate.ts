import { CORNER_COLORS, cornerFacelets, EDGE_COLORS, edgeFacelets, wingFacelets } from './facelets'
import { sizeOf, stickersToFacelets } from './state'
import { COLORS, FACES, type Color, type Face, type Sticker } from './types'

export type ValidationError =
  | { kind: 'empty'; n: number }
  | { kind: 'count'; color: Color; n: number }
  | { kind: 'centers' }
  | { kind: 'badPiece'; stickers: number[] }
  | { kind: 'duplicatePiece'; stickers: number[] }
  | { kind: 'twist' }
  | { kind: 'flip' }
  | { kind: 'parity' }

export type ValidationResult = { ok: true; facelets: string } | { ok: false; errors: ValidationError[] }

export function validateStickers(stickers: readonly Sticker[]): ValidationResult {
  const size = sizeOf(stickers.length)
  if (!size) throw new Error('A cube has 54, 96 or 150 stickers')
  const perColor = size * size

  const counts = new Map<Color, number>(COLORS.map((c) => [c, 0]))
  let empty = 0
  for (const s of stickers) {
    if (s === null) empty++
    else counts.set(s, counts.get(s)! + 1)
  }
  const countError = (color: Color): ValidationError => ({ kind: 'count', color, n: counts.get(color)! })

  if (empty > 0) {
    const tooMany = COLORS.filter((c) => counts.get(c)! > perColor).map(countError)
    return { ok: false, errors: [{ kind: 'empty', n: empty }, ...tooMany] }
  }

  const wrongCounts = COLORS.filter((c) => counts.get(c) !== perColor).map(countError)
  if (wrongCounts.length > 0) return { ok: false, errors: wrongCounts }

  const facelets = stickersToFacelets(stickers as Color[])
  if (!facelets) return { ok: false, errors: [{ kind: 'centers' }] }

  const pieceErrors = checkPieces(facelets)
  return pieceErrors.length > 0 ? { ok: false, errors: pieceErrors } : { ok: true, facelets }
}

const OPPOSITE: Record<string, string> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' }

/** Checks a facelet string (right number of each face letter, distinct centers) against cube physics. */
export function checkPieces(f: string): ValidationError[] {
  const size = sizeOf(f.length)!
  const corners = cornerFacelets(size)
  const edges = edgeFacelets(size)
  const wings = wingFacelets(size)
  const bad: number[] = []

  const cp: number[] = []
  const co: number[] = []
  corners.forEach((pos, i) => {
    let ori = 0
    while (ori < 3 && f[pos[ori]] !== 'U' && f[pos[ori]] !== 'D') ori++
    const piece =
      ori === 3
        ? -1
        : CORNER_COLORS.findIndex(
            (c) => c[0] === f[pos[ori]] && c[1] === f[pos[(ori + 1) % 3]] && c[2] === f[pos[(ori + 2) % 3]],
          )
    if (piece === -1) bad.push(...pos)
    cp[i] = piece
    co[i] = ori
  })

  const ep: number[] = []
  const eo: number[] = []
  edges.forEach((pos, i) => {
    const a = f[pos[0]]
    const b = f[pos[1]]
    let piece = EDGE_COLORS.findIndex((c) => c[0] === a && c[1] === b)
    let flip = 0
    if (piece === -1) {
      piece = EDGE_COLORS.findIndex((c) => c[0] === b && c[1] === a)
      flip = 1
    }
    if (piece === -1) bad.push(...pos)
    ep[i] = piece
    eo[i] = flip
  })

  // Any two different wings can be told apart by their colors in order, and none can be flipped in place.
  const wp = wings.map((pos) => {
    const [a, b] = [f[pos[0]], f[pos[1]]]
    if (a === b || OPPOSITE[a] === b) bad.push(...pos)
    return FACES.indexOf(a as Face) * 6 + FACES.indexOf(b as Face)
  })

  if (bad.length > 0) return [{ kind: 'badPiece', stickers: bad }]

  const duplicates = [
    ...duplicateStickers(cp, corners),
    ...duplicateStickers(ep, edges),
    ...duplicateStickers(wp, wings),
  ]
  if (duplicates.length > 0) return [{ kind: 'duplicatePiece', stickers: duplicates }]

  const errors: ValidationError[] = []
  if (sum(co) % 3 !== 0) errors.push({ kind: 'twist' })
  // A 4x4 has no middle edges or fixed centers to compare with, so the checks below don't apply to it.
  if (size === 4) return errors
  if (sum(eo) % 2 !== 0) errors.push({ kind: 'flip' })
  if (parity(cp) !== parity(ep)) errors.push({ kind: 'parity' })
  return errors
}

function duplicateStickers(perm: readonly number[], positions: readonly (readonly number[])[]): number[] {
  const out: number[] = []
  perm.forEach((piece, i) => {
    if (perm.indexOf(piece) !== perm.lastIndexOf(piece)) out.push(...positions[i])
  })
  return out
}

function sum(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0)
}

function parity(perm: readonly number[]): number {
  let inversions = 0
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) inversions++
  }
  return inversions % 2
}
