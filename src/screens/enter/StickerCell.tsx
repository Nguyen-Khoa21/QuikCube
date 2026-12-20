import { CircleHelp, TriangleAlert } from 'lucide-react'
import { STICKER_HEX, STICKER_TEXT_HEX } from '../../cube/colors'
import type { Sticker } from '../../cube/types'

type StickerCellProps = {
  color: Sticker
  label: string
  disabled: boolean
  flagged: boolean
  /** The scanner wasn't sure about this sticker. A validation error (flagged) wins over this. */
  unsure?: boolean
  onClick: () => void
}

export function StickerCell({ color, label, disabled, flagged, unsure = false, onClick }: StickerCellProps) {
  const showUnsure = unsure && !flagged
  return (
    <button
      type="button"
      aria-label={label}
      aria-invalid={flagged || undefined}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex aspect-square min-h-16 items-center justify-center rounded-[10px] font-mono text-xl font-bold disabled:cursor-default focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus ${
        color ? '' : 'border-2 border-dashed border-ink-muted bg-surface text-ink-muted'
      } ${flagged ? 'outline-[3px] outline-offset-2 outline-dashed outline-danger' : ''} ${
        showUnsure ? 'outline-[3px] outline-offset-2 outline-ink' : ''
      }`}
      style={color ? { backgroundColor: STICKER_HEX[color], color: STICKER_TEXT_HEX[color] } : undefined}
    >
      <span aria-hidden="true">{color ?? '?'}</span>
      {flagged && (
        <TriangleAlert
          aria-hidden="true"
          size={20}
          className="absolute -right-2 -top-2 rounded-full border-2 border-ink bg-surface p-0.5 text-danger"
        />
      )}
      {showUnsure && (
        <CircleHelp
          aria-hidden="true"
          size={20}
          data-testid="unsure-badge"
          className="absolute -right-2 -top-2 rounded-full border-2 border-ink bg-accent p-0.5 text-on-accent"
        />
      )}
    </button>
  )
}
