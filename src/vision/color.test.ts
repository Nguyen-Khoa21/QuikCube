import { describe, expect, it } from 'vitest'
import { CHROMA_WEIGHT, LIGHTNESS_WEIGHT, labDistance, median, rgbToLab } from './color'

function expectLab(actual: readonly number[], expected: readonly number[]) {
  actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 1))
}

describe('rgbToLab', () => {
  it('maps white, black and grey onto the lightness axis', () => {
    expectLab(rgbToLab([255, 255, 255]), [100, 0, 0])
    expectLab(rgbToLab([0, 0, 0]), [0, 0, 0])
    expectLab(rgbToLab([119, 119, 119]), [50.03, 0, 0])
  })

  it('matches reference values for pure red and blue', () => {
    expectLab(rgbToLab([255, 0, 0]), [53.24, 80.09, 67.2])
    expectLab(rgbToLab([0, 0, 255]), [32.3, 79.19, -107.86])
  })
})

describe('labDistance', () => {
  it('is zero for the same color and symmetric', () => {
    expect(labDistance([50, 10, 10], [50, 10, 10])).toBe(0)
    expect(labDistance([50, 10, 10], [60, -5, 20])).toBe(labDistance([60, -5, 20], [50, 10, 10]))
  })

  it('damps lightness and chroma but counts hue in full', () => {
    expect(labDistance([40, 0, 0], [60, 0, 0])).toBeCloseTo(20 * LIGHTNESS_WEIGHT)
    // Same hue, different colorfulness.
    expect(labDistance([50, 20, 0], [50, 40, 0])).toBeCloseTo(20 * CHROMA_WEIGHT)
    // Same colorfulness, hue turned by 90°.
    expect(labDistance([50, 20, 0], [50, 0, 20])).toBeCloseTo(Math.sqrt(800))
  })
})

describe('median', () => {
  it('handles odd and even lengths without changing the input', () => {
    const values = [5, 1, 3]
    expect(median(values)).toBe(3)
    expect(values).toEqual([5, 1, 3])
    expect(median([4, 1, 3, 2])).toBe(2.5)
  })
})
