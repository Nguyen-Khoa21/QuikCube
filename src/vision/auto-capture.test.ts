import { describe, expect, it } from 'vitest'
import { CAMERA_RGB } from '../test/vision-fakes'
import { rgbToLab, type Rgb } from './color'
import { STEADY_MS, createSteadyTracker, frameIssue } from './auto-capture'
import type { CellSample } from './sample'

function cell(rgb: Rgb, extra: Partial<CellSample> = {}): CellSample {
  return { rgb, lab: rgbToLab(rgb), glare: 0, spread: 2, ...extra }
}

/** An earlier capture where every sticker has this color; on a 3x3 only its center matters. */
const captured = (rgb: Rgb) => Array.from({ length: 9 }, () => rgbToLab(rgb))

const FACE = (['R', 'G', 'B', 'W', 'G', 'Y', 'O', 'R', 'W'] as const).map((c) => cell(CAMERA_RGB[c]))

describe('frameIssue', () => {
  it('accepts a clear face that hasn’t been captured', () => {
    expect(frameIssue(FACE, [])).toBeNull()
    expect(frameIssue(FACE, [captured(CAMERA_RGB.W)])).toBeNull()
  })

  it('spots glare', () => {
    const cells = [...FACE]
    cells[2] = cell([255, 255, 255], { glare: 0.6 })
    expect(frameIssue(cells, [])).toBe('glare')
  })

  it('spots a dark room', () => {
    const dark = FACE.map((c) => cell(c.rgb.map((v) => v * 0.12) as unknown as Rgb))
    expect(frameIssue(dark, [])).toBe('dark')
  })

  it('spots uneven cells, which means no cube in the grid', () => {
    const cells = [...FACE]
    cells[7] = cell([120, 110, 100], { spread: 40 })
    expect(frameIssue(cells, [])).toBe('noCube')
  })

  it('spots a face whose center was already captured', () => {
    expect(frameIssue(FACE, [captured([26, 150, 80])])).toBe('sameFace')
  })

  it('tells red and orange centers apart', () => {
    const redFace = [...FACE]
    redFace[4] = cell(CAMERA_RGB.R)
    expect(frameIssue(redFace, [captured(CAMERA_RGB.O)])).toBeNull()
  })

  it('compares the whole face on a 4x4, which has no fixed center', () => {
    const face = Array.from({ length: 16 }, (_, i) => FACE[(i * 5) % 9])
    const labs = face.map((c) => c.lab)
    expect(frameIssue(face, [labs])).toBe('sameFace')
    // Same middle, different everywhere else: a new face.
    const other = face.map((c, i) => ([5, 6, 9, 10].includes(i) ? c.lab : rgbToLab(CAMERA_RGB.B)))
    expect(frameIssue(face, [other])).toBeNull()
  })
})

describe('createSteadyTracker', () => {
  const labs = FACE.map((c) => c.lab)

  it('reports steady after the cube is held still long enough', () => {
    const tracker = createSteadyTracker()
    expect(tracker.push(labs, 0)).toBe(false)
    expect(tracker.push(labs, STEADY_MS - 1)).toBe(false)
    expect(tracker.push(labs, STEADY_MS)).toBe(true)
  })

  it('ignores small noise', () => {
    const tracker = createSteadyTracker()
    tracker.push(labs, 0)
    const noisy = labs.map(([l, a, b]) => [l + 2, a - 1, b + 1] as const)
    expect(tracker.push(noisy, STEADY_MS)).toBe(true)
  })

  it('starts over when the cube moves', () => {
    const tracker = createSteadyTracker()
    tracker.push(labs, 0)
    const moved = [...labs]
    moved[0] = rgbToLab(CAMERA_RGB.B)
    expect(tracker.push(moved, 300)).toBe(false)
    expect(tracker.push(moved, 300 + STEADY_MS - 1)).toBe(false)
    expect(tracker.push(moved, 300 + STEADY_MS)).toBe(true)
  })

  it('starts over after reset', () => {
    const tracker = createSteadyTracker()
    tracker.push(labs, 0)
    tracker.reset()
    expect(tracker.push(labs, STEADY_MS)).toBe(false)
  })
})
