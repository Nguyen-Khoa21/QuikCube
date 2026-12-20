import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'system' | 'light' | 'dark'
export type Speed = 'slow' | 'normal' | 'fast'

/** TwistyPlayer tempoScale for each speed setting. */
export const SPEED_TEMPO: Record<Speed, number> = { slow: 0.6, normal: 1, fast: 1.8 }

export const SETTINGS_STORAGE_KEY = 'qc-settings'

type SettingsState = {
  themeMode: ThemeMode
  speed: Speed
  setThemeMode: (mode: ThemeMode) => void
  setSpeed: (speed: Speed) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      speed: 'normal',
      setThemeMode: (themeMode) => set({ themeMode }),
      setSpeed: (speed) => set({ speed }),
    }),
    { name: SETTINGS_STORAGE_KEY },
  ),
)
