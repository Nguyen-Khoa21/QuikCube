import { beforeEach, describe, expect, it } from 'vitest'
import { useScanStore } from './scan-store'

const store = () => useScanStore.getState()
const NINE = Array.from({ length: 9 }, () => [10, 20, 30] as const)

describe('scan store', () => {
  beforeEach(() => store().reset())

  it('captures and retakes faces', () => {
    store().capture('F', NINE)
    store().capture('R', NINE)
    expect(Object.keys(store().captures)).toEqual(['F', 'R'])
    store().retake('F')
    expect(Object.keys(store().captures)).toEqual(['R'])
  })

  it('resets', () => {
    store().capture('U', NINE)
    store().reset()
    expect(store().captures).toEqual({})
  })
})
