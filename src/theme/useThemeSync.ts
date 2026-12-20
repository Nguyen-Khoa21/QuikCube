import { useEffect } from 'react'
import { useSettings } from '../store/settings-store'
import { applyTheme, resolveTheme } from './theme'

/** Applies the chosen theme and follows the device setting while in "system" mode. */
export function useThemeSync(): void {
  const mode = useSettings((s) => s.themeMode)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => applyTheme(resolveTheme(mode, mq.matches))
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [mode])
}
