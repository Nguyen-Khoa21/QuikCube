import { Check, CircleHelp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { STICKER_HEX } from '../../cube/colors'
import { countFilled } from '../../cube/state'
import { CENTER_INDEX, FACE_BASE, type Color, type Face, type Sticker } from '../../cube/types'

/** Order that matches the hold-and-turn hints. */
export const ENTRY_ORDER: readonly Face[] = ['F', 'R', 'B', 'L', 'U', 'D']

const NONE: ReadonlySet<number> = new Set()

type FaceTabsProps = {
  selected: Face
  stickers: readonly Sticker[]
  /** Stickers the scanner wasn't sure about — used to show a per-face unsure count badge. */
  unsure?: ReadonlySet<number>
  onSelect: (face: Face) => void
}

export function FaceTabs({ selected, stickers, unsure = NONE, onSelect }: FaceTabsProps) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('enter.faceTabs')} className="flex flex-wrap justify-center gap-2">
      {ENTRY_ORDER.map((face) => {
        const filled = countFilled(stickers, face)
        const base = FACE_BASE[face]
        const unsureCount = Array.from({ length: 9 }, (_, k) => base + k).filter((i) => unsure.has(i)).length
        return (
          <button
            key={face}
            type="button"
            aria-pressed={selected === face}
            onClick={() => onSelect(face)}
            className="flex min-h-11 items-center gap-2 rounded-button border-[2.5px] border-ink bg-surface px-3 font-bold aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 rounded-sm border-2 border-ink"
              style={{ backgroundColor: STICKER_HEX[stickers[CENTER_INDEX[face]] as Color] }}
            />
            {t(`faces.${face}`)}
            <span className="font-mono text-sm">{filled}/9</span>
            {filled === 9 && <Check aria-hidden="true" size={16} strokeWidth={3} />}
            {unsureCount > 0 && (
              <>
                <CircleHelp aria-hidden="true" size={16} />
                <span aria-hidden="true">{unsureCount}</span>
                <span className="sr-only">{t('check.tabUnsure', { n: unsureCount })}</span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}
