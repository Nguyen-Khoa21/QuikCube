import { describe, expect, it } from 'vitest'
import { CAMERA_RGB, faceImage } from '../test/vision-fakes'
import type { Rgb } from './color'
import { sampleFace, toDisplayOrder } from './sample'

const NINE: Rgb[] = (['W', 'Y', 'R', 'O', 'B', 'G', 'W', 'Y', 'R'] as const).map((c) => CAMERA_RGB[c])

describe('sampleFace', () => {
  it('returns the 9 sticker colors row by row, ignoring the black gaps', () => {
    const cells = sampleFace(faceImage(NINE))
    expect(cells.map((c) => c.rgb)).toEqual(NINE)
    for (const c of cells) {
      expect(c.glare).toBe(0)
      expect(c.spread).toBe(0)
    }
  })

  it.each([4, 5] as const)('reads a %ix%i face', (size) => {
    const colors = Array.from({ length: size * size }, (_, i) => NINE[(i * 5) % 9])
    expect(sampleFace(faceImage(colors, { gap: 3 }), size).map((c) => c.rgb)).toEqual(colors)
  })

  it('works on any image size', () => {
    expect(sampleFace(faceImage(NINE, { size: 99, gap: 3 })).map((c) => c.rgb)).toEqual(NINE)
  })

  it('reports glare in a blown-out cell', () => {
    const cells = sampleFace(faceImage(NINE, { glare: true }))
    expect(cells[0].glare).toBeGreaterThan(0.5)
    expect(cells[1].glare).toBe(0)
  })

  it('reports uneven cells, like a background instead of a sticker', () => {
    const image = faceImage(NINE)
    const data = image.data as Uint8ClampedArray
    for (let i = 0; i < data.length; i += 4) {
      const v = (i / 4) % 2 ? 250 : 10
      data[i] = data[i + 1] = data[i + 2] = v
    }
    expect(sampleFace(image)[4].spread).toBeGreaterThan(100)
  })
})

describe('toDisplayOrder', () => {
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8]

  it('keeps sticker order for the back camera', () => {
    expect(toDisplayOrder(cells, false)).toEqual(cells)
  })

  it('flips columns for the mirrored front-camera preview', () => {
    expect(toDisplayOrder(cells, true)).toEqual([2, 1, 0, 5, 4, 3, 8, 7, 6])
    const sixteen = Array.from({ length: 16 }, (_, i) => i)
    expect(toDisplayOrder(sixteen, true).slice(0, 8)).toEqual([3, 2, 1, 0, 7, 6, 5, 4])
  })
})
