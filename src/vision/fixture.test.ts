import { describe, expect, it } from 'vitest'
import { emptyStickers, solvedStickers } from '../cube/state'
import { fakeScan } from '../test/vision-fakes'
import { scanFixture } from './fixture'

describe('scanFixture', () => {
  it('packs a finished scan', () => {
    const samples = fakeScan(solvedStickers())
    expect(scanFixture(samples, solvedStickers(), 'user')).toEqual({
      version: 1,
      camera: 'user',
      lighting: '',
      samples,
      stickers: solvedStickers(),
    })
  })

  it('needs all six faces and no blank stickers', () => {
    const { U: _, ...fiveFaces } = fakeScan(solvedStickers())
    expect(scanFixture(fiveFaces, solvedStickers(), 'user')).toBeNull()
    expect(scanFixture(fakeScan(solvedStickers()), emptyStickers(), 'user')).toBeNull()
  })

  it('packs a 4x4, and refuses a mix of sizes', () => {
    expect(scanFixture(fakeScan(solvedStickers(4)), solvedStickers(4), 'user')?.stickers).toHaveLength(96)
    expect(scanFixture(fakeScan(solvedStickers(4)), solvedStickers(5), 'user')).toBeNull()
  })
})
