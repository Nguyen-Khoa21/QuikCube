import { useEffect, useRef, type RefObject } from 'react'
import { grabGrid } from '../../camera/camera'
import type { CubeSize } from '../../cube/types'
import { sampleFace, type CellSample } from '../../vision/sample'

/** About 15 frames a second is plenty for spotting a steady cube and keeps phones cool. */
const FRAME_MS = 66

/** While enabled, samples the guide-grid area of the video every frame and reports its cells. */
export function useFaceSampler(
  videoRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  onCells: (cells: CellSample[], now: number) => void,
  size: CubeSize = 3,
) {
  const callback = useRef(onCells)
  useEffect(() => {
    callback.current = onCells
  }, [onCells])

  useEffect(() => {
    if (!enabled) return
    const canvas = document.createElement('canvas')
    let frame = 0
    let last = -Infinity
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < FRAME_MS) return
      last = now
      const video = videoRef.current
      const image = video ? grabGrid(video, canvas) : null
      if (image) callback.current(sampleFace(image, size), now)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [enabled, videoRef, size])
}
