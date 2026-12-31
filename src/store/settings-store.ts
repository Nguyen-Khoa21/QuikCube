import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CameraFacing } from '../camera/camera'
import type { CubeSize } from '../cube/types'

export type ThemeMode = 'system' | 'light' | 'dark'
export type Speed = 'slow' | 'normal' | 'fast'

/** TwistyPlayer tempoScale for each speed setting. */
export const SPEED_TEMPO: Record<Speed, number> = { slow: 0.6, normal: 1, fast: 1.8 }

export const SETTINGS_STORAGE_KEY = 'qc-settings'

type SettingsState = {
  /** The cube picked on the home screen, used for the next scan or hand entry. */
  cubeSize: CubeSize
  themeMode: ThemeMode
  speed: Speed
  /** Which camera to scan with: the front (selfie) camera or the back camera. */
  camera: CameraFacing
  setCubeSize: (size: CubeSize) => void
  setThemeMode: (mode: ThemeMode) => void
  setSpeed: (speed: Speed) => void
  setCamera: (camera: CameraFacing) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      cubeSize: 3,
      themeMode: 'system',
      speed: 'normal',
      camera: 'user',
      setCubeSize: (cubeSize) => set({ cubeSize }),
      setThemeMode: (themeMode) => set({ themeMode }),
      setSpeed: (speed) => set({ speed }),
      setCamera: (camera) => set({ camera }),
    }),
    { name: SETTINGS_STORAGE_KEY },
  ),
)
