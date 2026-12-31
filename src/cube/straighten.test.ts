// @vitest-environment node
import Cube from 'cubejs'
import { describe, expect, it } from 'vitest'
import { emptyStickers, faceletsToStickers, solvedStickers } from './state'
import { randomBigCube } from '../test/vision-fakes'
import { straightenFaces, swapSides } from './straighten'
import { validateStickers } from './validate'
import { FACE_BASE, type Color, type Face } from './types'

const CUBE = faceletsToStickers(new Cube().move("R U F' L2 D B' R2 U' L F2 D' B").asString())

/** The same cube with one face held a quarter turn off, `times` times. */
function turned(stickers: readonly Color[], face: Face, times: number): Color[] {
  const out = [...stickers]
  const base = FACE_BASE[face]
  for (let n = 0; n < times; n++) {
    const old = out.slice(base, base + 9)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[base + c * 3 + (2 - r)] = old[r * 3 + c]
  }
  return out
}

describe('straightenFaces', () => {
  it.each([1, 2, 3])('fixes a top face held %i quarter turns off', (times) => {
    const scanned = turned(CUBE, 'U', times)
    const fix = straightenFaces(scanned)
    expect(fix?.faces).toEqual(['U'])
    expect(fix?.source.map((i) => scanned[i])).toEqual(CUBE)
  })

  it('fixes top and bottom together', () => {
    const scanned = turned(turned(CUBE, 'U', 2), 'D', 1)
    const fix = straightenFaces(scanned)
    expect(fix?.faces).toEqual(['U', 'D'])
    expect(fix?.source.map((i) => scanned[i])).toEqual(CUBE)
  })

  it('gives up when a color is wrong', () => {
    const scanned = [...CUBE]
    const other = scanned.findIndex((c, i) => i % 9 !== 4 && c !== scanned[0])
    ;[scanned[0], scanned[other]] = [scanned[other], scanned[0]]
    expect(straightenFaces(scanned)).toBeNull()
  })

  it('gives up on blank stickers and repeated centers', () => {
    expect(straightenFaces(emptyStickers())).toBeNull()
    const repeated = solvedStickers()
    repeated[4] = 'Y'
    expect(straightenFaces(repeated)).toBeNull()
  })

  it('fixes a 4x4 whose right and left sides were scanned in the opposite order', () => {
    const cube = randomBigCube(4, 3)
    const scanned = swapSides(4).map((i) => cube[i])
    expect(validateStickers(scanned).ok).toBe(false)
    const fix = straightenFaces(scanned)
    expect(fix).toMatchObject({ faces: [], swapped: true })
    expect(fix?.source.map((i) => scanned[i])).toEqual(cube)
  })

  it('turns a face of a 5x5 but never swaps its sides', () => {
    const cube = randomBigCube(5, 3)
    const scanned = [...cube]
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) scanned[c * 5 + (4 - r)] = cube[r * 5 + c]
    const fix = straightenFaces(scanned)
    expect(fix).toMatchObject({ faces: ['U'], swapped: false })
    expect(fix?.source.map((i) => scanned[i])).toEqual(cube)
  })
})
