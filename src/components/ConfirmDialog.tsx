import { useEffect, useId, useRef } from 'react'
import { buttonClass } from './Button'

type ConfirmDialogProps = {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/** Small modal for "are you sure?" moments. The safe choice is primary and focused first. */
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const id = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Keep the latest onCancel so the Escape listener always calls the current one.
  const onCancelRef = useRef(onCancel)
  const previousFocusRef = useRef<Element | null>(null)

  useEffect(() => {
    onCancelRef.current = onCancel
  }, [onCancel])

  // Focus the cancel button only when open transitions to true; return focus on close.
  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancelRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      const prev = previousFocusRef.current
      if (prev instanceof HTMLElement && document.contains(prev) && !prev.matches(':disabled')) {
        prev.focus()
      }
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        className="w-full max-w-sm rounded-card border-[2.5px] border-ink bg-surface p-5"
      >
        <h2 id={`${id}-title`} className="text-2xl">
          {title}
        </h2>
        <p id={`${id}-body`} className="mt-2 text-ink-muted">
          {body}
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row-reverse">
          <button ref={cancelRef} type="button" className={buttonClass('primary')} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={buttonClass('secondary')} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
