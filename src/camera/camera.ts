import type { PixelImage } from '../vision/sample'

export type CameraFacing = 'user' | 'environment'

/** Side of the square the guide grid is scaled to before sampling. Small is enough and fast. */
export const SAMPLE_SIZE = 150
/** The guide grid is a centered square this share of the video's shorter side. */
export const GRID_SHARE = 0.6

/** Whether this page can ask for the camera at all. getUserMedia only exists on secure pages (https or localhost). */
export function cameraAvailability(): 'ok' | 'insecure' | 'unsupported' {
  if (!window.isSecureContext) return 'insecure'
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported'
  return 'ok'
}

export function openCamera(facing: CameraFacing): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false,
  })
}

export function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop())
}

/** Where the guide grid sits in a video frame, in video pixels. */
export function gridRect(videoWidth: number, videoHeight: number) {
  const size = Math.round(Math.min(videoWidth, videoHeight) * GRID_SHARE)
  return { x: Math.round((videoWidth - size) / 2), y: Math.round((videoHeight - size) / 2), size }
}

/** Copies just the guide-grid area of the current frame into a small canvas and returns its pixels. */
export function grabGrid(video: HTMLVideoElement, canvas: HTMLCanvasElement): PixelImage | null {
  if (video.readyState < 2 || !video.videoWidth) return null
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const { x, y, size } = gridRect(video.videoWidth, video.videoHeight)
  if (canvas.width !== SAMPLE_SIZE) canvas.width = SAMPLE_SIZE
  if (canvas.height !== SAMPLE_SIZE) canvas.height = SAMPLE_SIZE
  ctx.drawImage(video, x, y, size, size, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
  return ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
}
