import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { CubeBadge } from '../components/CubeBadge'
import { formatDuration } from '../lib/format'
import { stickersSize, useSolveStore } from '../store/solve-store'

export function Solved() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const moves = useSolveStore((s) => s.moves)
  const size = useSolveStore((s) => stickersSize(s.stickers))
  const startedAt = useSolveStore((s) => s.startedAt)
  const finishedAt = useSolveStore((s) => s.finishedAt)
  const reset = useSolveStore((s) => s.reset)
  // Set while leaving on purpose, so resetting doesn't trigger the "no solve" redirect below.
  const leavingRef = useRef(false)

  if (moves.length === 0 || startedAt === null) return leavingRef.current ? null : <Navigate to="/" replace />
  const elapsed = (finishedAt ?? Date.now()) - startedAt

  return (
    <section className="flex flex-col items-center gap-6 py-10 text-center">
      <CubeBadge size={size} solved className="w-32 motion-safe:animate-pop" />
      <h1 className="text-5xl">{t('solved.title')}</h1>
      <dl className="grid grid-cols-2 gap-4">
        <div className="rounded-card border-[2.5px] border-ink bg-surface px-6 py-4">
          <dt className="text-ink-muted">{t('solved.moves')}</dt>
          <dd className="font-mono text-3xl font-bold">{moves.length}</dd>
        </div>
        <div className="rounded-card border-[2.5px] border-ink bg-surface px-6 py-4">
          <dt className="text-ink-muted">{t('solved.time')}</dt>
          <dd className="font-mono text-3xl font-bold">{formatDuration(elapsed)}</dd>
        </div>
      </dl>
      <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
        <Button
          className="w-full sm:w-auto"
          onClick={() => {
            leavingRef.current = true
            navigate('/enter')
            reset()
          }}
        >
          {t('solved.again')}
        </Button>
        <ButtonLink to="/" variant="ghost" onClick={reset}>
          {t('solved.home')}
        </ButtonLink>
      </div>
    </section>
  )
}
