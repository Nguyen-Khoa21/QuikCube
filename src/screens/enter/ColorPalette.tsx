import { useTranslation } from 'react-i18next'
import { STICKER_HEX } from '../../cube/colors'
import { COLORS, type Color } from '../../cube/types'

export function ColorPalette({ value, onChange }: { value: Color; onChange: (color: Color) => void }) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('enter.palette')} className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-3">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className="flex min-h-12 items-center gap-2 rounded-button border-[2.5px] border-ink bg-surface px-3 font-bold aria-pressed:bg-accent-soft aria-pressed:ring-[3px] aria-pressed:ring-ink"
        >
          <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-md border-2 border-ink" style={{ backgroundColor: STICKER_HEX[c] }} />
          <span className="inline-block first-letter:uppercase">{t(`colors.${c}`)}</span>
        </button>
      ))}
    </div>
  )
}
