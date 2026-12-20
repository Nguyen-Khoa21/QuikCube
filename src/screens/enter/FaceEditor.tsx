import { useTranslation } from 'react-i18next'
import { FACE_BASE, type Face, type Sticker } from '../../cube/types'
import { StickerCell } from './StickerCell'

type FaceEditorProps = {
  face: Face
  stickers: readonly Sticker[]
  highlighted: ReadonlySet<number>
  /** Stickers the scanner wasn't sure about. */
  unsure?: ReadonlySet<number>
  onPaint: (index: number) => void
}

const NONE: ReadonlySet<number> = new Set()

export function FaceEditor({ face, stickers, highlighted, unsure = NONE, onPaint }: FaceEditorProps) {
  const { t } = useTranslation()
  const base = FACE_BASE[face]
  return (
    <div
      role="group"
      aria-label={t('enter.faceGrid', { face: t(`faces.${face}`) })}
      className="grid w-full max-w-[18rem] grid-cols-3 gap-2 rounded-card border-[2.5px] border-ink bg-cube-body p-2"
    >
      {Array.from({ length: 9 }, (_, k) => {
        const index = base + k
        const color = stickers[index]
        const colorName = color ? t(`colors.${color}`) : t('colors.empty')
        const isCenter = k === 4
        const baseLabel = isCenter
          ? t('enter.centerLabel', { color: colorName })
          : t('enter.stickerLabel', { row: Math.floor(k / 3) + 1, col: (k % 3) + 1, color: colorName })
        const label = unsure.has(index) && !highlighted.has(index) ? t('check.stickerUnsure', { label: baseLabel }) : baseLabel
        return (
          <StickerCell
            key={index}
            color={color}
            label={label}
            disabled={isCenter}
            flagged={highlighted.has(index)}
            unsure={unsure.has(index)}
            onClick={() => onPaint(index)}
          />
        )
      })}
    </div>
  )
}
