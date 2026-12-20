import type { Color } from './types'

export const STICKER_HEX: Record<Color, string> = {
  W: '#F4F2EC',
  Y: '#FFD500',
  R: '#C8102E',
  O: '#FF5800',
  B: '#0051BA',
  G: '#009E60',
}

/** Letter color on each sticker, chosen for ≥4.5:1 contrast. */
export const STICKER_TEXT_HEX: Record<Color, string> = {
  W: '#1F1A14',
  Y: '#1F1A14',
  R: '#FFFFFF',
  O: '#1F1A14',
  B: '#FFFFFF',
  G: '#1F1A14',
}
