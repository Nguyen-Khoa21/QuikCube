// @vitest-environment node
import Cube from 'cubejs'
import { describe, expect, it } from 'vitest'
import { emptyStickers, faceletsToStickers, solvedStickers } from './state'
import { SOLVED_FACELETS, type Color } from './types'
import { checkPieces, validateStickers } from './validate'

/** Solved facelets with some positions overwritten. */
function solvedWith(changes: Record<number, string>): string {
  const f = [...SOLVED_FACELETS]
  for (const [i, v] of Object.entries(changes)) f[Number(i)] = v
  return f.join('')
}

describe('validateStickers', () => {
  it('accepts a solved cube', () => {
    expect(validateStickers(solvedStickers())).toEqual({ ok: true, facelets: SOLVED_FACELETS })
  })

  it('accepts real scrambles', () => {
    const facelets = new Cube().move("R U F' L2 D B'").asString()
    expect(validateStickers(faceletsToStickers(facelets))).toEqual({ ok: true, facelets })
  })

  it('accepts 200 random states', () => {
    for (let i = 0; i < 200; i++) {
      const facelets = Cube.random().asString()
      expect(validateStickers(faceletsToStickers(facelets)).ok).toBe(true)
    }
  })

  it('works with a non-standard color scheme (centers decide)', () => {
    const facelets = new Cube().move("R U F'").asString()
    const swapped = faceletsToStickers(facelets).map((c): Color => (c === 'W' ? 'Y' : c === 'Y' ? 'W' : c))
    expect(validateStickers(swapped)).toEqual({ ok: true, facelets })
  })

  it('reports blank stickers', () => {
    expect(validateStickers(emptyStickers())).toEqual({ ok: false, errors: [{ kind: 'empty', n: 48 }] })
  })

  it('reports wrong color counts', () => {
    const s = solvedStickers()
    s[9] = 'O'
    expect(validateStickers(s)).toEqual({
      ok: false,
      errors: [
        { kind: 'count', color: 'R', n: 8 },
        { kind: 'count', color: 'O', n: 10 },
      ],
    })
  })

  it('reports duplicate centers', () => {
    const s = solvedStickers()
    s[4] = 'Y'
    s[27] = 'W'
    expect(validateStickers(s)).toEqual({ ok: false, errors: [{ kind: 'centers' }] })
  })
})

describe('checkPieces', () => {
  it('finds a twisted corner', () => {
    expect(checkPieces(solvedWith({ 8: 'F', 9: 'U', 20: 'R' }))).toEqual([{ kind: 'twist' }])
  })

  it('finds a flipped edge', () => {
    expect(checkPieces(solvedWith({ 5: 'R', 10: 'U' }))).toEqual([{ kind: 'flip' }])
  })

  it('finds two swapped edges (parity)', () => {
    expect(checkPieces(solvedWith({ 10: 'F', 19: 'R' }))).toEqual([{ kind: 'parity' }])
  })

  it('finds pieces that cannot exist, with their stickers', () => {
    expect(checkPieces(solvedWith({ 8: 'D', 27: 'U' }))).toEqual([
      { kind: 'badPiece', stickers: [8, 9, 20, 27, 44, 24] },
    ])
  })

  it('finds duplicated pieces, with their stickers', () => {
    expect(checkPieces(solvedWith({ 36: 'R', 47: 'F', 23: 'B', 12: 'L' }))).toEqual([
      { kind: 'duplicatePiece', stickers: [8, 9, 20, 0, 36, 47, 23, 12, 50, 39] },
    ])
  })
})
