import { Camera, SwitchCamera, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { cameraAvailability, openCamera, stopStream, type CameraFacing } from '../camera/camera'
import { cameraErrorKind, type CameraErrorKind } from '../camera/errors'
import { sizeOf } from '../cube/state'
import { swapSides } from '../cube/straighten'
import type { Face } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { useScanStore } from '../store/scan-store'
import { useSettings } from '../store/settings-store'
import { useSolveStore } from '../store/solve-store'
import { createSteadyTracker, frameIssue, sameFaceIndex, type FrameIssue } from '../vision/auto-capture'
import { classifyCube, type FaceSamples } from '../vision/classify'
import { rgbToLab } from '../vision/color'
import { toDisplayOrder, type CellSample } from '../vision/sample'
import { FaceChips } from './scan/FaceChips'
import { GuideGrid } from './scan/GuideGrid'
import { SCAN_ORDER, nextFace } from './scan/scan-order'
import { TurnHint } from './scan/TurnHint'
import { useFaceSampler } from './scan/useFaceSampler'

type Phase = 'intro' | 'starting' | 'live' | 'error'

export default function Scan() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const captures = useScanStore((s) => s.captures)
  const capture = useScanStore((s) => s.capture)
  const retake = useScanStore((s) => s.retake)
  const resetScan = useScanStore((s) => s.reset)
  const loadScan = useSolveStore((s) => s.loadScan)
  const facing = useSettings((s) => s.camera)
  const setFacing = useSettings((s) => s.setCamera)
  const size = useSettings((s) => s.cubeSize)
  /** A 4x4 has no fixed centers, so its sides are told apart by how the cube is turned, not by color. */
  const noCenters = size % 2 === 0

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mountedRef = useRef(true)
  const startCountRef = useRef(0)
  const trackerRef = useRef(createSteadyTracker())
  const holdUntilRef = useRef(0)
  const lastNowRef = useRef(0)
  const hintRef = useRef<HTMLParagraphElement>(null)
  const [phase, setPhase] = useState<Phase>('intro')
  const [error, setError] = useState<CameraErrorKind>('unknown')
  const [mirrored, setMirrored] = useState(true)
  const [cells, setCells] = useState<CellSample[] | null>(null)
  const [issue, setIssue] = useState<FrameIssue | 'hold' | null>(null)
  const [sameFaceMatch, setSameFaceMatch] = useState<Face | null>(null)
  const [issueSrOnly, setIssueSrOnly] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const [captureKey, setCaptureKey] = useState(0)
  const [exitOpen, setExitOpen] = useState(false)

  const face = nextFace(captures)
  const capturedFaces = useMemo(() => SCAN_ORDER.filter((f) => !!captures[f]), [captures])
  const capturedLabs = useMemo(() => capturedFaces.map((f) => captures[f]!.map(rgbToLab)), [captures, capturedFaces])
  const anyCaptured = capturedFaces.length > 0

  // Every visit starts a fresh scan. The camera is always switched off when leaving.
  useEffect(() => {
    mountedRef.current = true
    resetScan()
    return () => {
      mountedRef.current = false
      stopStream(streamRef.current)
    }
  }, [resetScan])

  const start = useCallback(async (want: CameraFacing) => {
    const availability = cameraAvailability()
    if (availability !== 'ok') {
      setError(availability)
      setPhase('error')
      return
    }
    setPhase('starting')
    setCells(null)
    stopStream(streamRef.current)
    streamRef.current = null
    const startId = ++startCountRef.current
    try {
      const stream = await openCamera(want)
      if (!mountedRef.current || startCountRef.current !== startId) {
        stopStream(stream)
        return
      }
      streamRef.current = stream
      // Laptop webcams often don't report a facing mode; they face the user.
      const reported = stream.getVideoTracks()[0]?.getSettings().facingMode
      setMirrored(reported ? reported === 'user' : want === 'user')
      setPhase('live')
    } catch (err) {
      if (!mountedRef.current || startCountRef.current !== startId) return
      setError(cameraErrorKind(err))
      setPhase('error')
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (phase !== 'live' || !video) return
    video.srcObject = streamRef.current
    const playing = video.play()
    if (playing) playing.catch(() => {})
  }, [phase])

  const takeFace = useCallback(
    (target: Face, frame: readonly CellSample[]) => {
      capture(target, frame.map((c) => c.rgb))
      trackerRef.current.reset()
      setIssue(null)
      setCells(null)
      setCaptureKey((k) => k + 1)
      setAnnouncement(t('scan.captured', { face: t(`faces.${target}`) }))
    },
    [capture, t],
  )

  const handleCells = useCallback(
    (frame: CellSample[], now: number) => {
      setCells(frame)
      lastNowRef.current = now
      if (!face) return
      const problem = frameIssue(frame, capturedLabs)
      if (problem) {
        trackerRef.current.reset()
        if (problem === 'sameFace') {
          setSameFaceMatch(capturedFaces[sameFaceIndex(frame, capturedLabs)] ?? null)
        }
        setIssue(problem)
        return
      }
      setIssue('hold')
      // During the post-retake hold period, don't advance auto-capture
      if (now < holdUntilRef.current) return
      if (trackerRef.current.push(frame.map((c) => c.lab), now)) takeFace(face, frame)
    },
    [face, capturedLabs, capturedFaces, takeFace],
  )

  useFaceSampler(videoRef, phase === 'live' && face !== null && !exitOpen, handleCells, size)

  // Debounce the sr-only issue hint so screen readers aren't flooded every frame.
  useEffect(() => {
    if (!issue) {
      setIssueSrOnly('')
      return
    }
    const id = setTimeout(() => {
      if (issue === 'sameFace') {
        setIssueSrOnly(t('scan.issue.sameFace', { face: t(`faces.${sameFaceMatch ?? 'U'}`) }))
      } else {
        setIssueSrOnly(t(`scan.issue.${issue}`))
      }
    }, 1000)
    return () => clearTimeout(id)
  }, [issue, sameFaceMatch, t])

  // Move focus to the progress heading when the camera becomes live.
  useEffect(() => {
    if (phase === 'live') hintRef.current?.focus()
  }, [phase])

  const handleRetake = useCallback(
    (f: Face) => {
      retake(f)
      trackerRef.current.reset()
      // Block auto-capture for ~1 second of sampler time so the face still in view
      // isn't instantly re-captured. Manual capture still works during this pause.
      holdUntilRef.current = lastNowRef.current + 999
      hintRef.current?.focus()
    },
    [retake],
  )

  // All six faces in: read the colors and move on to checking them.
  useEffect(() => {
    if (phase !== 'live' || SCAN_ORDER.some((f) => !captures[f])) return
    stopStream(streamRef.current)
    streamRef.current = null
    const { stickers, unsure } = classifyCube(captures as FaceSamples)
    if (sizeOf(stickers.length) === 4 && !validateStickers(stickers).ok) {
      const source = swapSides(4)
      const swapped = source.map((i) => stickers[i])
      if (validateStickers(swapped).ok) {
        // The cube was turned the other way around, so the right and left sides were scanned in the opposite order.
        capture('R', captures.L!)
        capture('L', captures.R!)
        loadScan(swapped, unsure.map((i) => source.indexOf(i)))
        navigate('/check')
        return
      }
    }
    loadScan(stickers, unsure)
    navigate('/check')
  }, [phase, captures, capture, loadScan, navigate])

  function flipCamera() {
    const other: CameraFacing = facing === 'user' ? 'environment' : 'user'
    setFacing(other)
    void start(other)
  }

  function exit() {
    if (anyCaptured) setExitOpen(true)
    else navigate('/')
  }

  const byHand = (
    <ButtonLink to="/enter" variant={phase === 'error' ? 'primary' : 'secondary'} className="w-full sm:w-auto">
      {t('scan.byHand')}
    </ButtonLink>
  )

  return (
    <div>
      <Button variant="ghost" className="-ml-3" onClick={exit}>
        <X aria-hidden="true" size={22} />
        {t('scan.exit')}
      </Button>
      <h1 className="mt-2 text-3xl sm:text-4xl">{t('scan.title')}</h1>

      {phase === 'intro' && (
        <div className="mt-4 max-w-prose">
          <p className="text-lg">{t('scan.lead')}</p>
          <p className="mt-3 text-ink-muted">{t(noCenters ? 'scan.holdAny' : 'scan.hold')}</p>
          {noCenters && <p className="mt-3 text-ink-muted">{t('scan.usualColors')}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => void start(facing)} className="w-full sm:w-auto">
              <Camera aria-hidden="true" size={22} />
              {t('scan.start')}
            </Button>
            {byHand}
          </div>
        </div>
      )}

      {phase === 'error' && (
        <div className="mt-4 max-w-prose">
          <p role="alert" className="font-bold text-danger">
            {t(`scan.error.${error}`)}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {byHand}
            {error !== 'insecure' && error !== 'unsupported' && (
              <Button variant="secondary" onClick={() => void start(facing)}>
                {t('scan.tryAgain')}
              </Button>
            )}
          </div>
        </div>
      )}

      {(phase === 'starting' || phase === 'live') && (
        <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <div className="relative mx-auto aspect-square w-full max-w-[26rem] overflow-hidden rounded-card border-[2.5px] border-ink bg-cube-body">
              <video
                ref={videoRef}
                muted
                playsInline
                aria-label={t('scan.videoLabel', { n: size })}
                className={`h-full w-full object-cover ${mirrored ? '-scale-x-100' : ''}`}
              />
              {phase === 'live' && <GuideGrid size={size} cells={cells && toDisplayOrder(cells, mirrored)} steady={issue === 'hold'} face={face} />}
              {phase === 'starting' && (
                <p role="status" className="absolute inset-0 flex items-center justify-center font-bold text-on-video [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">{t('scan.starting')}</p>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => face && cells && takeFace(face, cells)}
                disabled={!face || !cells}
              >
                <Camera aria-hidden="true" size={20} />
                {t('scan.capture')}
              </Button>
              <Button variant="secondary" onClick={flipCamera}>
                <SwitchCamera aria-hidden="true" size={20} />
                {t('scan.flip')}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {face && (
              <>
                <p ref={hintRef} tabIndex={-1} className="font-mono font-bold">{t('scan.progress', { current: SCAN_ORDER.indexOf(face) + 1 })}</p>
                <p className="font-heading text-2xl font-bold">{t(noCenters ? `scan.hintAny.${face}` : `scan.hint.${face}`)}</p>
                <TurnHint face={face} size={size} />
                {noCenters && <p className="text-center text-ink-muted">{t('scan.turnNote')}</p>}
              </>
            )}
            {/* Visible issue hint — no aria-live; the debounced sr-only region below announces it. */}
            <p className="min-h-[1lh] font-bold">
              {issue === 'sameFace'
                ? t('scan.issue.sameFace', { face: t(`faces.${sameFaceMatch ?? 'U'}`) })
                : issue ? t(`scan.issue.${issue}`) : ''}
            </p>
            {/* Debounced live region: announced to AT only after the issue is stable for 1 s. */}
            <p data-testid="issue-sr" aria-live="polite" className="sr-only">
              {issueSrOnly}
            </p>
            {/* Capture announcement: the region stays mounted; the keyed span is replaced so the same text re-announces after a retake. */}
            <p aria-live="polite" className="sr-only">
              <span key={captureKey}>{announcement}</span>
            </p>
            <FaceChips showColors={!noCenters} captured={captures} current={face} onRetake={handleRetake} />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={exitOpen}
        title={t('scan.exitConfirmTitle')}
        body={t('scan.exitConfirmBody')}
        confirmLabel={t('scan.exitConfirmYes')}
        cancelLabel={t('scan.exitConfirmNo')}
        onConfirm={() => navigate('/')}
        onCancel={() => setExitOpen(false)}
      />
    </div>
  )
}
