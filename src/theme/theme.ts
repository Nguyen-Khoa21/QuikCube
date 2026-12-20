import type { ThemeMode } from '../store/settings-store'

export type ResolvedTheme = 'light' | 'dark'

export const THEME_COLOR: Record<ResolvedTheme, string> = { light: '#FFF4E2', dark: '#1A1612' }

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === 'system') return prefersDark ? 'dark' : 'light'
  return mode
}

export function applyTheme(theme: ResolvedTheme, doc: Document = document): void {
  doc.documentElement.dataset.theme = theme
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}
