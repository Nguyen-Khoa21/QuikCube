// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { solvedStickers } from '../cube/state'
import { FACES } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { CAMERA_RGB, LIGHTING, fakeScan, randomCube, type Lighting } from '../test/vision-fakes'
import { classifyCube } from './classify'

const CUBES = Array.from({ length: 25 }, randomCube)

describe('classifyCube', () => {
  it('reads a solved cube with nothing unsure', () => {
    const result = classifyCube(fakeScan(solvedStickers()))
    expect(result.stickers).toEqual(solvedStickers())
    expect(result.unsure).toEqual([])
  })

  it.each(Object.entries(LIGHTING) as [string, Lighting][])('reads 25 random cubes in %s light', (_, lighting) => {
    CUBES.forEach((cube, n) => {
      const result = classifyCube(fakeScan(cube, { ...lighting, seed: n + 1 }))
      expect(result.stickers).toEqual(cube)
      expect(validateStickers(result.stickers).ok).toBe(true)
    })
  })

  it('fixes red/orange mix-ups that nearest-color matching gets wrong', () => {
    const cube = CUBES[0]
    const samples = fakeScan(cube)
    // Under this light, every orange sticker except the center looks reddish.
    for (const face of FACES) {
      samples[face] = samples[face].map((rgb, k) =>
        k !== 4 && rgb === CAMERA_RGB.O ? ([204, 62, 34] as const) : rgb,
      )
    }
    expect(classifyCube(samples).stickers).toEqual(cube)
  })

  it('flags a sticker halfway between two colors as unsure', () => {
    const cube = solvedStickers()
    const samples = fakeScan(cube)
    const front = [...samples.F]
    front[0] = [205, 63, 35] // halfway between red and orange
    samples.F = front
    const result = classifyCube(samples)
    expect(result.unsure).toContain(18)
    expect(result.unsure).not.toContain(19)
  })

  it('needs 9 samples per face', () => {
    const samples = fakeScan(solvedStickers())
    samples.U = samples.U.slice(0, 8)
    expect(() => classifyCube(samples)).toThrow('Face U needs 9 samples')
  })
})
