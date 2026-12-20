import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

if (typeof window !== 'undefined') {
  // jsdom has no matchMedia. Default: light scheme, motion allowed.
  if (!window.matchMedia) {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList
  }

  afterEach(async () => {
    const { cleanup } = await import('@testing-library/react')
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
  })
}
