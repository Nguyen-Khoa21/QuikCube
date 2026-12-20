import { CircleCheck, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { isCenter, parseStickerParam } from '../cube/state'
import type { Color, Face } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { solve, warmUpSolver } from '../solver/client'
import { useSolveStore } from '../store/solve-store'
import { ColorPalette } from './enter/ColorPalette'
import { CubeNet } from './enter/CubeNet'
import { errorMessage, highlightedStickers } from './enter/errors'
import { FaceEditor } from './enter/FaceEditor'
import { FaceTabs } from './enter/FaceTabs'

type Status = 'idle' | 'solving' | 'alreadySolved' | 'failed'

export function EnterColors() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const stickers = useSolveStore((s) => s.stickers)
  const paint = useSolveStore((s) => s.paint)
  const loadStickers = useSolveStore((s) => s.loadStickers)
  const clearStickers = useSolveStore((s) => s.clearStickers)
  const startSolve = useSolveStore((s) => s.startSolve)

  const [brush, setBrush] = useState<Color>('W')
  const [face, setFace] = useState<Face>('F')
  const [status, setStatus] = useState<Status>('idle')
  const [confirmClear, setConfirmClear] = useState(false)

  const stateParam = params.get('state')
  useEffect(() => {
    if (!stateParam) return
    const parsed = parseStickerParam(stateParam)
    if (parsed) loadStickers(parsed)
  }, [stateParam, loadStickers])

  useEffect(() => warmUpSolver(), [])

  const result = useMemo(() => validateStickers(stickers), [stickers])
  const errors = useMemo(() => (result.ok ? [] : result.errors), [result])
  const highlighted = useMemo(() => highlightedStickers(errors), [errors])
  const anyPainted = stickers.some((s, i) => s !== null && !isCenter(i))

  async function handleSolve() {
    if (!result.ok) return
    setStatus('solving')
    try {
      const moves = await solve(result.facelets)
      if (moves.length === 0) {
        setStatus('alreadySolved')
        return
      }
      startSolve(moves)
      navigate('/solve')
    } catch {
      setStatus('failed')
    }
  }

  function handlePaint(index: number) {
    setStatus('idle')
    paint(index, brush)
  }

  return (
    <div>
      <ButtonLink to="/" variant="ghost" className="-ml-3">
        <X aria-hidden="true" size={22} />
        {t('enter.exit')}
      </ButtonLink>
      <h1 className="mt-2 text-3xl sm:text-4xl">{t('enter.title')}</h1>
      <p className="mt-2 max-w-prose text-ink-muted">{t('enter.lead')}</p>

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-4">
          <FaceTabs selected={face} stickers={stickers} onSelect={setFace} />
          <p className="max-w-sm text-center">{t(`enter.hint.${face}`)}</p>
          <FaceEditor face={face} stickers={stickers} highlighted={highlighted} onPaint={handlePaint} />
          <div className="w-full max-w-md">
            <ColorPalette value={brush} onChange={setBrush} />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl">{t('enter.overview')}</h2>
            <div className="mt-3">
              <CubeNet stickers={stickers} highlighted={highlighted} />
            </div>
          </div>

          <div aria-live="polite" className="flex flex-col gap-2">
            {result.ok && status === 'idle' && (
              <p className="flex items-start gap-2 font-bold text-success">
                <CircleCheck aria-hidden="true" size={22} className="mt-0.5 shrink-0" />
                {t('enter.ready')}
              </p>
            )}
            {errors.map((e) => (
              <p key={e.kind + ('color' in e ? e.color : '')} className={`flex items-start gap-2 ${e.kind === 'empty' ? 'text-ink-muted' : 'font-bold text-danger'}`}>
                {e.kind !== 'empty' && <TriangleAlert aria-hidden="true" size={22} className="mt-0.5 shrink-0" />}
                {errorMessage(t, e)}
              </p>
            ))}
            {status === 'alreadySolved' && <p className="font-bold">{t('enter.alreadySolved')}</p>}
            {status === 'failed' && <p className="font-bold text-danger">{t('enter.solverFailed')}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleSolve} disabled={!result.ok || status === 'solving'} className="w-full sm:w-auto">
              {status === 'solving' ? t('enter.solving') : t('enter.solve')}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmClear(true)} disabled={!anyPainted}>
              {t('enter.clear')}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title={t('enter.clearConfirmTitle')}
        body={t('enter.clearConfirmBody')}
        confirmLabel={t('enter.clearConfirmYes')}
        cancelLabel={t('enter.clearConfirmNo')}
        onConfirm={() => {
          clearStickers()
          setStatus('idle')
          setConfirmClear(false)
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  )
}
