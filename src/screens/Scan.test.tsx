import { act, screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cameraAvailability, openCamera } from '../camera/camera'
import type { Color, Face } from '../cube/types'
import { useScanStore } from '../store/scan-store'
import { useSettings } from '../store/settings-store'
import { useSolveStore } from '../store/solve-store'
import { renderAt } from '../test/render'
import { fakeScan, randomBigCube } from '../test/vision-fakes'
import { STEADY_MS } from '../vision/auto-capture'
import { rgbToLab } from '../vision/color'
import type { CellSample } from '../vision/sample'
import Scan from './Scan'
import { SCAN_ORDER } from './scan/scan-order'

const sampler = vi.hoisted(() => ({ push: null as null | ((cells: CellSample[], now: number) => void) }))

vi.mock('./scan/useFaceSampler', () => ({
  useFaceSampler: (_video: unknown, enabled: boolean, onCells: (cells: CellSample[], now: number) => void) => {
    sampler.push = enabled ? onCells : null
  },
}))
vi.mock('../player/CubePlayer', () => ({ CubePlayer: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }))
vi.mock('../camera/camera', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../camera/camera')>()),
  cameraAvailability: vi.fn(() => 'ok'),
  openCamera: vi.fn(),
}))

const SCRAMBLED = [...'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB'] as Color[]
const FACE_NAME: Record<Face, string> = { U: 'Top', R: 'Right', F: 'Front', D: 'Bottom', L: 'Left', B: 'Back' }
const SAMPLES = fakeScan(SCRAMBLED)
const stop = vi.fn()
const fakeStream = {
  getTracks: () => [{ stop }],
  getVideoTracks: () => [{ getSettings: () => ({ facingMode: 'user' }) }],
} as unknown as MediaStream

function cellsOf(face: Face, extra: Partial<CellSample> = {}, samples = SAMPLES): CellSample[] {
  return samples[face].map((rgb) => ({ rgb, lab: rgbToLab(rgb), glare: 0, spread: 2, ...extra }))
}

let clock = 0
/** Shows a face to the "camera" and holds it steady long enough to be captured. */
function holdSteady(face: Face, samples = SAMPLES) {
  act(() => sampler.push!(cellsOf(face, {}, samples), (clock += 1000)))
  act(() => sampler.push!(cellsOf(face, {}, samples), (clock += STEADY_MS)))
}

const routes = (
  <>
    <Route path="/scan" element={<Scan />} />
    <Route path="/check" element={<p>check page</p>} />
    <Route path="/enter" element={<p>enter page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

async function startCamera(size = 3) {
  const view = renderAt('/scan', routes)
  await view.user.click(screen.getByRole('button', { name: 'Turn on camera' }))
  await screen.findByLabelText(`Camera view with a ${size} by ${size} guide grid`)
  return view
}

describe('Scan', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.mocked(openCamera).mockResolvedValue(fakeStream)
    vi.mocked(cameraAvailability).mockReturnValue('ok')
    useSettings.getState().setCubeSize(3)
    useScanStore.getState().reset()
    useSolveStore.getState().reset()
    stop.mockClear()
  })
  afterEach(() => vi.restoreAllMocks())

  it('explains the camera before asking for it, with a way to enter colors by hand', () => {
    renderAt('/scan', routes)
    expect(screen.getByText(/The video stays on this device/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Enter colors by hand' })).toHaveAttribute('href', '/enter')
    expect(openCamera).not.toHaveBeenCalled()
  })

  it('scans six faces, then checks the colors it read', async () => {
    await startCamera()
    expect(openCamera).toHaveBeenCalledWith('user')
    expect(screen.getByText('Face 1 of 6')).toBeInTheDocument()
    for (const face of SCAN_ORDER.slice(0, 5)) {
      holdSteady(face)
      expect(screen.getByText(`${FACE_NAME[face]}: scanned`)).toBeInTheDocument()
    }
    holdSteady('D')
    expect(await screen.findByText('check page')).toBeInTheDocument()
    expect(useSolveStore.getState().stickers).toEqual(SCRAMBLED)
    expect(useSolveStore.getState().unsure).toEqual([])
    expect(stop).toHaveBeenCalled()
  })

  it('shows over the video which center to aim at and which goes on top', async () => {
    await startCamera()
    const expected = [
      ['green', 'white'],
      ['red', 'white'],
      ['blue', 'white'],
      ['orange', 'white'],
      ['white', 'blue'],
      ['yellow', 'green'],
    ]
    for (const [i, [center, top]] of expected.entries()) {
      expect(screen.getByText(`Point the ${center} center here`)).toBeInTheDocument()
      expect(screen.getByText(`With ${top} on top`)).toBeInTheDocument()
      expect(screen.getByTestId('target-center')).toBeInTheDocument()
      if (i < 5) holdSteady(SCAN_ORDER[i])
    }
  })

  it('waits for the cube to be held still', async () => {
    await startCamera()
    act(() => sampler.push!(cellsOf('F'), 0))
    act(() => sampler.push!(cellsOf('F'), STEADY_MS - 1))
    expect(screen.getByText('Hold still…')).toBeInTheDocument()
    expect(screen.getByText('Front: not yet')).toBeInTheDocument()
  })

  it('says what’s wrong instead of capturing a bad frame', async () => {
    await startCamera()
    act(() => sampler.push!(cellsOf('F', { glare: 0.8 }), 0))
    act(() => sampler.push!(cellsOf('F', { glare: 0.8 }), 5000))
    expect(screen.getByText(/Too much shine/)).toBeInTheDocument()
    expect(screen.getByText('Front: not yet')).toBeInTheDocument()
  })

  it('won’t capture the same face twice by auto-capture', async () => {
    await startCamera()
    holdSteady('F')
    holdSteady('F')
    expect(screen.getByText(/Front face again/)).toBeInTheDocument()
    expect(screen.getByText('Right: not yet')).toBeInTheDocument()
  })

  it('can capture by hand and retake a face', async () => {
    const { user } = await startCamera()
    act(() => sampler.push!(cellsOf('F'), 0))
    await user.click(screen.getByRole('button', { name: 'Capture now' }))
    expect(screen.getByText('Front: scanned')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retake the Front face' }))
    expect(screen.getByText('Front: not yet')).toBeInTheDocument()
    expect(screen.getByText('Face 1 of 6')).toBeInTheDocument()
  })

  it('names the matching face in the same-face hint', async () => {
    await startCamera()
    holdSteady('F')
    act(() => sampler.push!(cellsOf('F'), clock + 1000))
    expect(screen.getByText(/Front face again/)).toBeInTheDocument()
  })

  it('manual capture works even when the same-face hint is shown', async () => {
    const { user } = await startCamera()
    holdSteady('F')
    act(() => sampler.push!(cellsOf('F'), clock + 1000))
    expect(screen.getByText(/Front face again/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Capture now' })).not.toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Capture now' }))
    // Clicking capture forces a scan of the current face (Right) with the cells in view
    expect(screen.getByText('Right: scanned')).toBeInTheDocument()
  })

  it('pauses auto-capture briefly after a retake, manual capture still works', async () => {
    const { user } = await startCamera()
    holdSteady('F')
    // After holdSteady('F'), lastNow = clock. holdUntilRef will be clock + 999 after retake.
    const baseNow = clock
    await user.click(screen.getByRole('button', { name: 'Retake the Front face' }))

    // Push frames within the hold window (now < baseNow + 999): auto-capture stays blocked.
    act(() => sampler.push!(cellsOf('F'), baseNow + 100))
    act(() => sampler.push!(cellsOf('F'), baseNow + 600))
    expect(screen.getByText('Front: not yet')).toBeInTheDocument()

    // Manual capture still works during the hold.
    act(() => sampler.push!(cellsOf('F'), baseNow + 700))
    await user.click(screen.getByRole('button', { name: 'Capture now' }))
    expect(screen.getByText('Front: scanned')).toBeInTheDocument()
  })

  it('falls back to hand entry when the camera is blocked', async () => {
    vi.mocked(openCamera).mockRejectedValue(new DOMException('no', 'NotAllowedError'))
    const { user } = renderAt('/scan', routes)
    await user.click(screen.getByRole('button', { name: 'Turn on camera' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/isn’t allowed to use the camera/)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Enter colors by hand' }))
    expect(screen.getByText('enter page')).toBeInTheDocument()
  })

  it('explains that the camera needs a secure page', async () => {
    vi.mocked(cameraAvailability).mockReturnValue('insecure')
    const { user } = renderAt('/scan', routes)
    await user.click(screen.getByRole('button', { name: 'Turn on camera' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/secure \(https\) page/)
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('switches between the front and back cameras', async () => {
    const { user } = await startCamera()
    await user.click(screen.getByRole('button', { name: 'Switch camera' }))
    expect(openCamera).toHaveBeenLastCalledWith('environment')
    expect(stop).toHaveBeenCalled()
  })

  it('asks before leaving once a face is scanned', async () => {
    const { user } = await startCamera()
    holdSteady('F')
    await user.click(screen.getByRole('button', { name: 'Exit' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Stop scanning?' })
    await user.click(within(dialog).getByRole('button', { name: 'Stop' }))
    expect(screen.getByText('home page')).toBeInTheDocument()
    expect(stop).toHaveBeenCalled()
  })

  it('stops a camera stream that arrives after the screen unmounts', async () => {
    let resolve!: (stream: MediaStream) => void
    const pending = new Promise<MediaStream>((res) => { resolve = res })
    vi.mocked(openCamera).mockReturnValue(pending)

    const lateStop = vi.fn()
    const lateStream = {
      getTracks: () => [{ stop: lateStop }],
      getVideoTracks: () => [{ getSettings: () => ({ facingMode: 'user' }) }],
    } as unknown as MediaStream

    const { user, unmount } = renderAt('/scan', routes)
    await user.click(screen.getByRole('button', { name: 'Turn on camera' }))
    unmount()
    await act(async () => { resolve(lateStream) })
    expect(lateStop).toHaveBeenCalled()
  })

  it('disables the sampler while the exit dialog is open', async () => {
    const { user } = await startCamera()
    holdSteady('F')
    await user.click(screen.getByRole('button', { name: 'Exit' }))
    expect(screen.getByRole('alertdialog', { name: 'Stop scanning?' })).toBeInTheDocument()
    // useFaceSampler mock sets push=null when enabled=false
    expect(sampler.push).toBeNull()
  })

  it('shows the issue hint visually without announcing it via aria-live', async () => {
    await startCamera()
    act(() => sampler.push!(cellsOf('F', { glare: 0.8 }), 0))
    const visiblePara = screen.getByText(/Too much shine/)
    expect(visiblePara).not.toHaveAttribute('aria-live')
  })

  it('debounces the sr-only issue hint', async () => {
    await startCamera()
    vi.useFakeTimers()
    try {
      act(() => sampler.push!(cellsOf('F', { glare: 0.8 }), 0))
      // Visible text shows immediately
      expect(screen.getByText(/Too much shine/)).toBeInTheDocument()
      // sr-only live region is still empty
      expect(screen.getByTestId('issue-sr')).toHaveTextContent('')
      // Advance past the debounce
      act(() => { vi.advanceTimersByTime(1000) })
      expect(screen.getByTestId('issue-sr')).toHaveTextContent(/Too much shine/)
    } finally {
      vi.useRealTimers()
    }
  })

  it('disables "Capture now" after a capture until a fresh frame arrives', async () => {
    const { user } = await startCamera()
    act(() => sampler.push!(cellsOf('F'), 0))
    expect(screen.getByRole('button', { name: 'Capture now' })).not.toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Capture now' }))
    expect(screen.getByRole('button', { name: 'Capture now' })).toBeDisabled()
    act(() => sampler.push!(cellsOf('R'), 1000))
    expect(screen.getByRole('button', { name: 'Capture now' })).not.toBeDisabled()
  })

  it('disables "Capture now" while the camera is starting', async () => {
    let resolveCamera!: (s: MediaStream) => void
    vi.mocked(openCamera).mockReturnValueOnce(
      new Promise<MediaStream>((res) => { resolveCamera = res }),
    )
    const { user } = renderAt('/scan', routes)
    await user.click(screen.getByRole('button', { name: 'Turn on camera' }))
    expect(screen.getByRole('button', { name: 'Capture now' })).toBeDisabled()
    await act(async () => { resolveCamera(fakeStream) })
  })

  it('focuses the progress heading when the camera starts', async () => {
    await startCamera()
    expect(document.activeElement).toHaveTextContent('Face 1 of 6')
  })

  it('focuses the progress heading after retaking a face', async () => {
    const { user } = await startCamera()
    holdSteady('F')
    await user.click(screen.getByRole('button', { name: 'Retake the Front face' }))
    expect(document.activeElement).toHaveTextContent('Face 1 of 6')
  })

  it('ignores a stale camera error after switching to a newer request', async () => {
    let reject1!: (err: unknown) => void
    vi.mocked(openCamera)
      .mockReturnValueOnce(new Promise<MediaStream>((_, rej) => { reject1 = rej }))
      .mockReturnValueOnce(Promise.resolve(fakeStream))

    const { user } = renderAt('/scan', routes)
    await user.click(screen.getByRole('button', { name: 'Turn on camera' }))
    // Phase is 'starting' — flip button is visible
    await user.click(screen.getByRole('button', { name: 'Switch camera' }))
    // Reject the first request after the second has taken over
    await act(async () => { reject1(new DOMException('blocked', 'NotAllowedError')) })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await screen.findByLabelText('Camera view with a 3 by 3 guide grid')
  })

  it('after retaking F and re-capturing it, advances to B', async () => {
    const { user } = await startCamera()
    holdSteady('F')
    expect(screen.getByText('Face 2 of 6')).toBeInTheDocument()
    holdSteady('R')
    expect(screen.getByText('Face 3 of 6')).toBeInTheDocument()
    // Retake F — the first uncaptured face becomes F again (index 1 in scan order)
    await user.click(screen.getByRole('button', { name: 'Retake the Front face' }))
    expect(screen.getByText('Face 1 of 6')).toBeInTheDocument()
    // Capture F again
    holdSteady('F')
    // After re-capturing F with R already captured, next uncaptured is B (3rd in scan order)
    expect(screen.getByText('Face 3 of 6')).toBeInTheDocument()
  })

  it('scans a 5x5 with the same steps as a 3x3', async () => {
    useSettings.getState().setCubeSize(5)
    const cube = randomBigCube(5, 4)
    const samples = fakeScan(cube)
    await startCamera(5)
    expect(screen.getByText('Point the green center here')).toBeInTheDocument()
    for (const face of SCAN_ORDER) holdSteady(face, samples)
    expect(await screen.findByText('check page')).toBeInTheDocument()
    expect(useSolveStore.getState().stickers).toEqual(cube)
  })

  it('scans a 4x4 from any side, without asking for center colors', async () => {
    useSettings.getState().setCubeSize(4)
    const cube = randomBigCube(4, 4)
    const samples = fakeScan(cube)
    await startCamera(4)
    expect(screen.getByText(/Point any side at the camera/)).toBeInTheDocument()
    expect(screen.queryByTestId('target-center')).not.toBeInTheDocument()
    for (const face of SCAN_ORDER) holdSteady(face, samples)
    expect(await screen.findByText('check page')).toBeInTheDocument()
    expect(useSolveStore.getState().stickers).toEqual(cube)
  })

  it('sorts out a 4x4 that was turned the other way around', async () => {
    useSettings.getState().setCubeSize(4)
    const cube = randomBigCube(4, 4)
    const samples = fakeScan(cube)
    await startCamera(4)
    for (const face of ['F', 'L', 'B', 'R', 'U', 'D'] as const) holdSteady(face, samples)
    expect(await screen.findByText('check page')).toBeInTheDocument()
    expect(useSolveStore.getState().stickers).toEqual(cube)
    expect(useScanStore.getState().captures.R).toEqual(samples.R)
  })
})
