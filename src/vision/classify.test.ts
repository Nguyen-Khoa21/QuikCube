// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { solvedStickers } from '../cube/state'
import { FACE_BASE, FACES } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { CAMERA_RGB, LIGHTING, fakeScan, randomCube, type Lighting } from '../test/vision-fakes'
import { classifyCube } from './classify'
import { labDistance, rgbToLab, type Rgb } from './color'

const CUBES = Array.from({ length: 25 }, (_, n) => randomCube(n + 1))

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
      samples[face] = samples[face].map((_rgb, k) =>
        k !== 4 && cube[FACE_BASE[face] + k] === 'O' ? ([204, 50, 34] as const) : _rgb,
      )
    }
    // Prove the balanced step is what fixes it: at least one replaced sticker
    // is nearer to the red center's Lab than to the orange center's Lab.
    const rCenter = rgbToLab(CAMERA_RGB.R)
    const oCenter = rgbToLab(CAMERA_RGB.O)
    const reddishOrangeRgbs: Rgb[] = FACES.flatMap((face) =>
      samples[face].filter((_rgb, k) => k !== 4 && cube[FACE_BASE[face] + k] === 'O') as Rgb[],
    )
    const nearerToRed = reddishOrangeRgbs.filter((rgb) => {
      const lab = rgbToLab(rgb as Rgb)
      return labDistance(lab, rCenter) < labDistance(lab, oCenter)
    })
    expect(nearerToRed.length).toBeGreaterThanOrEqual(1)
    expect(classifyCube(samples).stickers).toEqual(cube)
  })

  it('flags a sticker halfway between two colors as unsure', () => {
    const cube = solvedStickers()
    const samples = fakeScan(cube)
    // R face: center at k=4 (global 13). Use k=0 (global FACE_BASE.R=9) and k=1 (global 10).
    const halfway: Rgb = [
      Math.round((CAMERA_RGB.R[0] + CAMERA_RGB.O[0]) / 2),
      Math.round((CAMERA_RGB.R[1] + CAMERA_RGB.O[1]) / 2),
      Math.round((CAMERA_RGB.R[2] + CAMERA_RGB.O[2]) / 2),
    ]
    const noisyRed: Rgb = [CAMERA_RGB.R[0] + 6, CAMERA_RGB.R[1] + 6, CAMERA_RGB.R[2] + 6]
    const rFace = [...samples.R]
    rFace[0] = halfway // global index FACE_BASE.R + 0 = 9
    rFace[1] = noisyRed // global index FACE_BASE.R + 1 = 10
    samples.R = rFace
    const result = classifyCube(samples)
    expect(result.unsure).toContain(FACE_BASE.R) // halfway sticker is flagged
    expect(result.stickers[FACE_BASE.R]).toBe('R') // but still labelled R
    expect(result.unsure).not.toContain(FACE_BASE.R + 1) // noisy red is not flagged
  })

  it('needs 9 samples per face', () => {
    const samples = fakeScan(solvedStickers())
    samples.U = samples.U.slice(0, 8)
    expect(() => classifyCube(samples)).toThrow('Face U needs 9 samples')
  })
})
