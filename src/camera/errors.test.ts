import { describe, expect, it } from 'vitest'
import { cameraErrorKind } from './errors'

describe('cameraErrorKind', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'notFound'],
    ['OverconstrainedError', 'notFound'],
    ['NotReadableError', 'inUse'],
    ['AbortError', 'inUse'],
    ['TypeError', 'unknown'],
  ])('maps %s to %s', (name, kind) => {
    expect(cameraErrorKind(new DOMException('x', name))).toBe(kind)
  })

  it('copes with things that aren’t errors', () => {
    expect(cameraErrorKind(undefined)).toBe('unknown')
    expect(cameraErrorKind('nope')).toBe('unknown')
  })
})
