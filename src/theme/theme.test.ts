import { afterEach, describe, expect, it } from 'vitest'
import { applyTheme, resolveTheme } from './theme'
import { useSettings } from '../store/settings-store'

describe('resolveTheme', () => {
  it.each([
    ['system', false, 'light'],
    ['system', true, 'dark'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
  ] as const)('%s with prefersDark=%s gives %s', (mode, prefersDark, expected) => {
    expect(resolveTheme(mode, prefersDark)).toBe(expected)
  })
})

describe('applyTheme', () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme
    document.head.innerHTML = ''
  })

  it('sets data-theme and the browser theme color', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#FFF4E2">'
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#1A1612')
  })
})

describe('settings store', () => {
  it('defaults to system theme and normal speed, and persists changes', () => {
    expect(useSettings.getState().themeMode).toBe('system')
    expect(useSettings.getState().speed).toBe('normal')
    useSettings.getState().setThemeMode('dark')
    useSettings.getState().setSpeed('fast')
    const saved = JSON.parse(localStorage.getItem('qc-settings') ?? '{}')
    expect(saved.state).toMatchObject({ themeMode: 'dark', speed: 'fast' })
  })
})
