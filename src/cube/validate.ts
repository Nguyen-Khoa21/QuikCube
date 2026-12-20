import { CORNER_COLORS, CORNER_FACELETS, EDGE_COLORS, EDGE_FACELETS } from './facelets'
import { stickersToFacelets } from './state'
import { COLORS, type Color, type Sticker } from './types'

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
  if (stickers.length !== 54) throw new Error('A cube has 54 stickers')

  const counts = new Map<Color, number>(COLORS.map((c) => [c, 0]))
  let empty = 0
  for (const s of stickers) {
    if (s === null) empty++
    else counts.set(s, counts.get(s)! + 1)
  }
  const countError = (color: Color): ValidationError => ({ kind: 'count', color, n: counts.get(color)! })

  if (empty > 0) {
    const tooMany = COLORS.filter((c) => counts.get(c)! > 9).map(countError)
    return { ok: false, errors: [{ kind: 'empty', n: empty }, ...tooMany] }
  }

  const wrongCounts = COLORS.filter((c) => counts.get(c) !== 9).map(countError)
  if (wrongCounts.length > 0) return { ok: false, errors: wrongCounts }

  const facelets = stickersToFacelets(stickers as Color[])
  if (!facelets) return { ok: false, errors: [{ kind: 'centers' }] }

  const pieceErrors = checkPieces(facelets)
  return pieceErrors.length > 0 ? { ok: false, errors: pieceErrors } : { ok: true, facelets }
}

/** Checks a facelet string (9 of each face letter, distinct centers) against cube physics. */
export function checkPieces(f: string): ValidationError[] {
  const bad: number[] = []

  const cp: number[] = []
  const co: number[] = []
  CORNER_FACELETS.forEach((pos, i) => {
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
  EDGE_FACELETS.forEach((pos, i) => {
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

  if (bad.length > 0) return [{ kind: 'badPiece', stickers: bad }]

  const duplicates = [...duplicateStickers(cp, CORNER_FACELETS), ...duplicateStickers(ep, EDGE_FACELETS)]
  if (duplicates.length > 0) return [{ kind: 'duplicatePiece', stickers: duplicates }]

  const errors: ValidationError[] = []
  if (sum(co) % 3 !== 0) errors.push({ kind: 'twist' })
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
