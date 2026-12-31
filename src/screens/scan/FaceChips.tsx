import { Check, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { STICKER_HEX } from '../../cube/colors'
import { DEFAULT_CENTERS, type Face } from '../../cube/types'
import { SCAN_ORDER } from './scan-order'

type FaceChipsProps = {
  /** Show each side's center color. Off for a 4x4, whose sides don't have one. */
  showColors: boolean
  captured: Partial<Record<Face, unknown>>
  current: Face | null
  onRetake: (face: Face) => void
}

/** Six chips showing which faces are done, each with a retake button once scanned. */
export function FaceChips({ showColors, captured, current, onRetake }: FaceChipsProps) {
  const { t } = useTranslation()
  return (
    <ul aria-label={t('scan.faces')} className="flex flex-wrap justify-center gap-2">
      {SCAN_ORDER.map((face) => {
        const name = t(`faces.${face}`)
        const done = !!captured[face]
        return (
          <li
            key={face}
            className={`flex min-h-11 items-center gap-2 rounded-button border-[2.5px] border-ink px-3 font-bold ${
              face === current ? 'bg-accent-soft' : 'bg-surface'
            }`}
          >
            {showColors && (
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-sm border-2 border-ink"
                style={{ backgroundColor: STICKER_HEX[DEFAULT_CENTERS[face]] }}
              />
            )}
            <span className="sr-only">{t(done ? 'scan.chipDone' : 'scan.chipTodo', { face: name })}</span>
            <span aria-hidden="true">{name}</span>
            {done && (
              <>
                <Check aria-hidden="true" size={16} strokeWidth={3} />
                <button
                  type="button"
                  aria-label={t('scan.retake', { face: name })}
                  onClick={() => onRetake(face)}
                  className="-mr-2 flex h-11 w-11 items-center justify-center rounded-button"
                >
                  <RotateCcw aria-hidden="true" size={18} />
                </button>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
