const MOVE_PATTERN = /^[URFDLB]w?(2|')?$/

/** The 18 turns of one outer layer. */
export const ALL_MOVES: readonly string[] = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap((f) => [f, `${f}'`, `${f}2`])

/** The 18 turns of two layers together, for 4x4 and 5x5. */
export const WIDE_MOVES: readonly string[] = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap((f) => [`${f}w`, `${f}w'`, `${f}w2`])

export function isMove(move: string): boolean {
  return MOVE_PATTERN.test(move)
}

export function invertMove(move: string): string {
  if (move.endsWith('2')) return move
  if (move.endsWith("'")) return move.slice(0, -1)
  return `${move}'`
}

export function invertMoves(moves: readonly string[]): string[] {
  return [...moves].reverse().map(invertMove)
}

/** Display form: R' → R′ (prime sign). */
export function formatMove(move: string): string {
  return move.replace("'", '\u2032')
}

/** i18n key for a move's caption: R → moves.R, R' → moves.Ri, R2 → moves.R2. */
export function moveCaptionKey(move: string): string {
  if (!isMove(move)) throw new Error(`Unknown move: ${move}`)
  return `moves.${move.replace("'", 'i')}`
}

export function joinMoves(...parts: string[]): string {
  return parts.filter(Boolean).join(' ')
}
