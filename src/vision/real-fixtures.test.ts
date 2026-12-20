// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { CENTER_INDEX, DEFAULT_CENTERS, FACES } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { classifyCube } from './classify'
import { labDistance, rgbToLab } from './color'
import type { ScanFixture } from './fixture'

/**
 * Real scans saved with "Download scan data" on the Check colors screen (dev builds only).
 * Drop the JSON files into src/vision/fixtures/real/. With no files this suite has nothing to check.
 */
const files = import.meta.glob<ScanFixture>('./fixtures/real/*.json', { eager: true, import: 'default' })
const fixtures = Object.entries(files)

/** Share of stickers that simply match their nearest center: the baseline before balanced assignment. */
function nearestCenterAccuracy({ samples, stickers }: ScanFixture): number {
  const labs = FACES.flatMap((face) => samples[face].map(rgbToLab))
  const centers = FACES.map((face) => labs[CENTER_INDEX[face]])
  const right = labs.filter((lab, i) => {
    const best = centers.reduce((k, c, j) => (labDistance(lab, c) < labDistance(lab, centers[k]) ? j : k), 0)
    return DEFAULT_CENTERS[FACES[best]] === stickers[i]
  })
  return right.length / labs.length
}

describe('real scans', () => {
  if (fixtures.length === 0) {
    it.todo('add real-photo fixtures (see README)')
  }

  it('fixture folder loads', () => {
    expect(Array.isArray(fixtures)).toBe(true)
  })

  it.each(fixtures)('%s: nearest center gets at least 95% right', (_, fixture) => {
    expect(nearestCenterAccuracy(fixture)).toBeGreaterThanOrEqual(0.95)
  })

  it.each(fixtures)('%s: classifier gets every sticker right', (_, fixture) => {
    expect(validateStickers(fixture.stickers).ok).toBe(true)
    expect(classifyCube(fixture.samples).stickers).toEqual(fixture.stickers)
  })
})
