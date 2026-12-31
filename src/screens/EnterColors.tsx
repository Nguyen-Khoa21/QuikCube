import { CircleCheck, CircleHelp, Download, RotateCcw, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { faceBase, isCenter, parseStickerParam, sizeOf } from '../cube/state'
import { straightenFaces } from '../cube/straighten'
import type { Color, CubeSize, Face } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { solve, warmUpSolver } from '../solver/client'
import { useScanStore } from '../store/scan-store'
import { useSettings } from '../store/settings-store'
import { stickersSize, useSolveStore } from '../store/solve-store'
import { scanFixture } from '../vision/fixture'
import { ColorPalette } from './enter/ColorPalette'
import { CubeNet } from './enter/CubeNet'
import { errorMessage, highlightedStickers } from './enter/errors'
import { FaceEditor } from './enter/FaceEditor'
import { ENTRY_ORDER, FaceTabs } from './enter/FaceTabs'

type Status = 'idle' | 'solving' | 'alreadySolved' | 'failed'

type EnterColorsProps = {
  /** 'enter': colors by hand. 'check': review and fix the colors the camera read. */
  variant?: 'enter' | 'check'
}

/** The first face, in entry order, with a sticker the scanner wasn't sure about. */
function firstUnsureFace(unsure: readonly number[], size: CubeSize): Face {
  const hasUnsure = (face: Face) => unsure.some((i) => i >= faceBase(face, size) && i < faceBase(face, size) + size * size)
  return ENTRY_ORDER.find(hasUnsure) ?? 'F'
}

export function EnterColors({ variant = 'enter' }: EnterColorsProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const stickers = useSolveStore((s) => s.stickers)
  const unsureList = useSolveStore((s) => s.unsure)
  const paint = useSolveStore((s) => s.paint)
  const loadStickers = useSolveStore((s) => s.loadStickers)
  const rearrange = useSolveStore((s) => s.rearrange)
  const clearStickers = useSolveStore((s) => s.clearStickers)
  const startSolve = useSolveStore((s) => s.startSolve)
  const cubeSize = useSettings((s) => s.cubeSize)
  const setCubeSize = useSettings((s) => s.setCubeSize)
  const isCheck = variant === 'check'
  const size = stickersSize(stickers)
  /** A 4x4 has no fixed centers, so its sides are named by how the cube is held, not by color. */
  const noCenters = size % 2 === 0

  const [brush, setBrush] = useState<Color>('W')
  const [face, setFace] = useState<Face>(() => (isCheck ? firstUnsureFace(unsureList, size) : 'F'))
  const [status, setStatus] = useState<Status>('idle')
  const [confirmClear, setConfirmClear] = useState(false)
  /** The user says the scanned colors match their cube, so the ? marks go away. */
  const [confirmed, setConfirmed] = useState(false)
  /** Faces that were scanned at the wrong angle and have been turned to fit. */
  const [turnedFaces, setTurnedFaces] = useState<Face[]>([])
  /** The right and left sides of a 4x4 were scanned in the opposite order and have been swapped. */
  const [swapped, setSwapped] = useState(false)

  const stateParam = params.get('state')
  const given = useMemo(() => (stateParam && !isCheck ? parseStickerParam(stateParam) : null), [stateParam, isCheck])
  const givenSize = given && sizeOf(given.length)
  useEffect(() => {
    if (!given || !givenSize) return
    setCubeSize(givenSize)
    loadStickers(given)
  }, [given, givenSize, setCubeSize, loadStickers])

  // Hand entry is for the size picked on the home screen. A scan already has its own size.
  const wantedSize = isCheck ? size : (givenSize ?? cubeSize)
  useEffect(() => {
    if (!given && size !== wantedSize) clearStickers(wantedSize)
  }, [given, size, wantedSize, clearStickers])

  useEffect(() => warmUpSolver(wantedSize), [wantedSize])

  const result = useMemo(() => validateStickers(stickers), [stickers])
  const errors = useMemo(() => (result.ok ? [] : result.errors), [result])
  const highlighted = useMemo(() => highlightedStickers(errors), [errors])
  const unsure = useMemo(() => new Set(isCheck && !confirmed ? unsureList : []), [isCheck, confirmed, unsureList])
  const anyPainted = stickers.some((s, i) => s !== null && !isCenter(i, size))

  async function handleSolve() {
    if (!result.ok) return
    setStatus('solving')
    try {
      const solution = await solve(result.facelets)
      if (solution.moves.length === 0) {
        setStatus('alreadySolved')
        return
      }
      startSolve(solution)
      navigate('/solve')
    } catch {
      setStatus('failed')
    }
  }

  function handlePaint(index: number) {
    setStatus('idle')
    paint(index, brush)
    if (confirmed) straighten()
  }

  function handleConfirm(checked: boolean) {
    setStatus('idle')
    setConfirmed(checked)
    if (checked) straighten()
  }

  /** The colors are right but no real cube looks like this: a face was probably held at the wrong angle. */
  function straighten() {
    const current = useSolveStore.getState().stickers
    if (validateStickers(current).ok) return
    const fix = straightenFaces(current)
    if (!fix) return
    rearrange(fix.source)
    setTurnedFaces(fix.faces)
    setSwapped(fix.swapped)
  }

  function faceHint(): string {
    if (!noCenters) return t(`enter.hint.${face}`)
    return t(isCheck && face === 'F' ? 'check.hintAnyFront' : `enter.hintAny.${face}`)
  }

  const cannotFit = confirmed && errors.length > 0 && errors.every((e) => e.kind !== 'empty' && e.kind !== 'count')

  return (
    <div>
      <ButtonLink to="/" variant="ghost" className="-ml-3">
        <X aria-hidden="true" size={22} />
        {t('enter.exit')}
      </ButtonLink>
      <h1 className="mt-2 text-3xl sm:text-4xl">{t(isCheck ? 'check.title' : 'enter.title')}</h1>
      <p className="mt-2 max-w-prose text-ink-muted">{t(isCheck ? 'check.lead' : noCenters ? 'enter.leadAny' : 'enter.lead')}</p>
      {unsure.size > 0 && (
        <p className="mt-3 flex items-start gap-2 font-bold">
          <CircleHelp aria-hidden="true" size={22} className="mt-0.5 shrink-0" />
          {unsure.size === 1 ? t('check.unsureOne') : t('check.unsureMany', { n: unsure.size })}
        </p>
      )}

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-4">
          <FaceTabs selected={face} stickers={stickers} unsure={unsure} onSelect={setFace} />
          <p className="max-w-sm text-center">{faceHint()}</p>
          <FaceEditor face={face} stickers={stickers} highlighted={highlighted} unsure={unsure} onPaint={handlePaint} />
          <div className="w-full max-w-md">
            <ColorPalette value={brush} onChange={setBrush} />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl">{t('enter.overview')}</h2>
            <div className="mt-3">
              <CubeNet stickers={stickers} highlighted={highlighted} unsure={unsure} />
            </div>
          </div>

          {isCheck && (
            <label className="flex min-h-11 items-center gap-3 rounded-button border-[2.5px] border-ink bg-surface px-4 py-3 font-bold">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => handleConfirm(e.target.checked)}
                className="h-6 w-6 shrink-0 accent-[var(--qc-accent)]"
              />
              {t('check.confirm')}
            </label>
          )}

          <div aria-live="polite" className="flex flex-col gap-2">
            {swapped && <p>{t('check.swapped')}</p>}
            {turnedFaces.length > 0 && (
              <p>{t('check.turned', { faces: turnedFaces.map((f) => t(`faces.${f}`)).join(', ') })}</p>
            )}
            {result.ok && status === 'idle' && (
              <p className="flex items-start gap-2 font-bold text-success">
                <CircleCheck aria-hidden="true" size={22} className="mt-0.5 shrink-0" />
                {t('enter.ready')}
              </p>
            )}
            {errors.map((e) => (
              <p key={e.kind + ('color' in e ? e.color : '')} className={`flex items-start gap-2 ${e.kind === 'empty' ? 'text-ink-muted' : 'font-bold text-danger'}`}>
                {e.kind !== 'empty' && <TriangleAlert aria-hidden="true" size={22} className="mt-0.5 shrink-0" />}
                {errorMessage(t, e, size)}
              </p>
            ))}
            {cannotFit && <p>{t('check.cannotFit')}</p>}
            {status === 'solving' && size > 3 && <p className="text-ink-muted">{t('enter.solvingBig')}</p>}
            {status === 'alreadySolved' && <p className="font-bold">{t('enter.alreadySolved')}</p>}
            {status === 'failed' && <p className="font-bold text-danger">{t('enter.solverFailed')}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleSolve} disabled={!result.ok || status === 'solving'} className="w-full sm:w-auto">
              {status === 'solving' ? t('enter.solving') : t('enter.solve')}
            </Button>
            {isCheck ? (
              <ButtonLink to="/scan" variant="ghost">
                <RotateCcw aria-hidden="true" size={20} />
                {t('check.scanAgain')}
              </ButtonLink>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmClear(true)} disabled={!anyPainted}>
                {t('enter.clear')}
              </Button>
            )}
            {/* Once a face is turned, the raw captures no longer line up with the stickers. */}
            {isCheck && import.meta.env.DEV && turnedFaces.length === 0 && !swapped && <DownloadScanData />}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title={t('enter.clearConfirmTitle')}
        body={t(noCenters ? 'enter.clearConfirmBodyAny' : 'enter.clearConfirmBody')}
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

/** Dev builds only: saves this scan, with the corrected colors, as a classifier test fixture. */
function DownloadScanData() {
  const { t } = useTranslation()
  const captures = useScanStore((s) => s.captures)
  const stickers = useSolveStore((s) => s.stickers)
  const camera = useSettings((s) => s.camera)
  const fixture = scanFixture(captures, stickers, camera)
  if (!fixture) return null

  function download() {
    const blob = new Blob([JSON.stringify(fixture, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `scan-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return (
    <Button variant="ghost" onClick={download}>
      <Download aria-hidden="true" size={20} />
      {t('check.download')}
    </Button>
  )
}
