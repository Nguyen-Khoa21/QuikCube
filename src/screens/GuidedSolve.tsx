import { ArrowLeft, ArrowRight, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { formatMove, invertMoves, joinMoves, moveCaptionKey } from '../moves'
import { CubePlayer } from '../player/CubePlayer'
import { SPEED_TEMPO, useSettings } from '../store/settings-store'
import { stickersSize, useSolveStore } from '../store/solve-store'

const AUTOPLAY_BASE_MS = 1600

export default function GuidedSolve() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const moves = useSolveStore((s) => s.moves)
  const stages = useSolveStore((s) => s.stages)
  const rotation = useSolveStore((s) => s.rotation)
  const size = useSolveStore((s) => stickersSize(s.stickers))
  const step = useSolveStore((s) => s.step)
  const next = useSolveStore((s) => s.next)
  const back = useSolveStore((s) => s.back)
  const finish = useSolveStore((s) => s.finish)
  const clearSolve = useSolveStore((s) => s.clearSolve)
  // Set while leaving on purpose, so clearing the solve doesn't trigger the "no solve" redirect below.
  const leavingRef = useRef(false)
  const tempo = SPEED_TEMPO[useSettings((s) => s.speed)]

  const [replayToken, setReplayToken] = useState(0)
  const [autoplay, setAutoplay] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)

  const setupAlg = useMemo(() => joinMoves(rotation, ...invertMoves(moves)), [rotation, moves])
  const total = moves.length
  const isLast = step >= total - 1
  const move = moves[step]

  const goNext = useCallback(() => {
    if (isLast) {
      finish()
      navigate('/solved')
    } else {
      next()
    }
  }, [isLast, finish, navigate, next])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (exitOpen || e.altKey || e.ctrlKey || e.metaKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === 'ArrowRight' || (e.key === ' ' && !target?.closest('button, a'))) {
        e.preventDefault()
        goNext()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        back()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext, back, exitOpen])

  useEffect(() => {
    if (!autoplay || isLast) return
    const id = window.setTimeout(next, AUTOPLAY_BASE_MS / tempo)
    return () => window.clearTimeout(id)
  }, [autoplay, step, isLast, tempo, next])

  if (total === 0 || !move) return leavingRef.current ? null : <Navigate to="/enter" replace />

  const progress = t('solve.progress', { current: step + 1, total })
  const caption = t(moveCaptionKey(move))
  const stageIndex = stages.filter((s) => s.start <= step).length - 1
  const stage = stages[stageIndex]
  const stageLabel =
    stage && t('solve.stage', { current: stageIndex + 1, total: stages.length, name: t(`solve.stages.${stage.kind}`) })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" className="-ml-3" onClick={() => setExitOpen(true)}>
          <X aria-hidden="true" size={22} />
          {t('solve.exit')}
        </Button>
        <p className="font-mono font-bold">{progress}</p>
      </div>

      <div
        role="progressbar"
        aria-label={t('solve.progressLabel')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={step}
        className="h-3 w-full overflow-hidden rounded-full border-2 border-ink bg-surface"
      >
        <div
          className="h-full origin-left bg-accent transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${step / total})` }}
        />
      </div>

      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="mx-auto w-full max-w-[22rem]">
          <CubePlayer
            size={size}
            setupAlg={setupAlg}
            moves={moves}
            step={step}
            replayToken={replayToken}
            tempo={tempo}
            label={t('solve.cubeLabel')}
          />
        </div>

        <div>
          {step === 0 && size % 2 === 0 && <p className="mb-4 max-w-prose">{t('solve.holdAny')}</p>}
          {stageLabel && <p className="mb-3 font-bold text-ink-muted">{stageLabel}</p>}
          <p aria-hidden="true" className="font-mono text-7xl font-bold leading-none">
            {formatMove(move)}
          </p>
          <p aria-hidden="true" className="mt-3 min-h-[2lh] font-heading text-2xl font-bold">
            {caption}
          </p>
          <p data-testid="move-announcer" aria-live="polite" aria-atomic="true" className="sr-only">
            {`${stage?.start === step ? `${stageLabel}. ` : ''}${progress}. ${caption}`}
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <Button variant="secondary" onClick={back} disabled={step === 0} className="px-2">
              <ArrowLeft aria-hidden="true" size={20} />
              {t('solve.back')}
            </Button>
            <Button variant="secondary" onClick={() => setReplayToken((n) => n + 1)} className="px-2">
              <RotateCcw aria-hidden="true" size={20} />
              {t('solve.replay')}
            </Button>
            <Button onClick={goNext} className="px-2">
              {isLast ? t('solve.done') : t('solve.next')}
              <ArrowRight aria-hidden="true" size={20} />
            </Button>
          </div>

          <label className="mt-5 inline-flex min-h-11 items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={autoplay}
              onChange={(e) => setAutoplay(e.target.checked)}
              className="h-5 w-5 accent-[var(--qc-accent)]"
            />
            {t('solve.autoplay')}
          </label>
          <p className="mt-2 hidden text-ink-muted lg:block">{t('solve.keyboardHint')}</p>
        </div>
      </div>

      <ConfirmDialog
        open={exitOpen}
        title={t('solve.exitConfirmTitle')}
        body={t('solve.exitConfirmBody')}
        confirmLabel={t('solve.exitConfirmYes')}
        cancelLabel={t('solve.exitConfirmNo')}
        onConfirm={() => {
          leavingRef.current = true
          navigate('/')
          clearSolve()
        }}
        onCancel={() => setExitOpen(false)}
      />
    </div>
  )
}
