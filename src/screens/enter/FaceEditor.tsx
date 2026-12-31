import { useTranslation } from 'react-i18next'
import { faceBase, isCenter } from '../../cube/state'
import type { Face, Sticker } from '../../cube/types'
import { stickersSize } from '../../store/solve-store'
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
  const size = stickersSize(stickers)
  const base = faceBase(face, size)
  return (
    <div
      role="group"
      aria-label={t('enter.faceGrid', { face: t(`faces.${face}`) })}
      className={`grid w-full rounded-card border-[2.5px] border-ink bg-cube-body p-2 ${
        size === 3 ? 'max-w-[18rem] gap-2' : 'max-w-[22rem] gap-1'
      }`}
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: size * size }, (_, k) => {
        const index = base + k
        const color = stickers[index]
        const colorName = color ? t(`colors.${color}`) : t('colors.empty')
        const fixed = isCenter(k, size)
        const baseLabel = fixed
          ? t('enter.centerLabel', { color: colorName })
          : t('enter.stickerLabel', { row: Math.floor(k / size) + 1, col: (k % size) + 1, color: colorName })
        const label = unsure.has(index) && !highlighted.has(index) ? t('check.stickerUnsure', { label: baseLabel }) : baseLabel
        return (
          <StickerCell
            key={index}
            color={color}
            label={label}
            small={size > 3}
            disabled={fixed}
            flagged={highlighted.has(index)}
            unsure={unsure.has(index)}
            onClick={() => onPaint(index)}
          />
        )
      })}
    </div>
  )
}
