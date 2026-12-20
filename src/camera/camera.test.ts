import { afterEach, describe, expect, it } from 'vitest'
import { cameraAvailability, gridRect } from './camera'

describe('gridRect', () => {
  it('centers a square 60% of the shorter side', () => {
    expect(gridRect(640, 480)).toEqual({ x: 176, y: 96, size: 288 })
    expect(gridRect(720, 1280)).toEqual({ x: 144, y: 424, size: 432 })
  })
})

describe('cameraAvailability', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')

  function setUp(secure: boolean, getUserMedia: unknown) {
    Object.defineProperty(window, 'isSecureContext', { value: secure, configurable: true })
    Object.defineProperty(navigator, 'mediaDevices', { value: getUserMedia ? { getUserMedia } : undefined, configurable: true })
  }

  afterEach(() => {
    if (original) Object.defineProperty(navigator, 'mediaDevices', original)
    else delete (navigator as { mediaDevices?: unknown }).mediaDevices
  })

  it('needs a secure page', () => {
    setUp(false, () => {})
    expect(cameraAvailability()).toBe('insecure')
  })

  it('needs getUserMedia', () => {
    setUp(true, undefined)
    expect(cameraAvailability()).toBe('unsupported')
  })

  it('is ok on a secure page with getUserMedia', () => {
    setUp(true, () => {})
    expect(cameraAvailability()).toBe('ok')
  })
})
