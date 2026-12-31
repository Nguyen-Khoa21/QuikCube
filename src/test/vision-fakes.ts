import Cube from 'cubejs'
import { applyMoves } from '../cube/geometry'
import { faceletsToStickers, sizeOf, solvedStickers } from '../cube/state'
import { FACES, type Color, type CubeSize, type Face } from '../cube/types'
import type { Rgb } from '../vision/color'
import type { FaceSamples } from '../vision/classify'
import type { PixelImage } from '../vision/sample'

/** Roughly what a webcam sees for each sticker in neutral indoor light. */
export const CAMERA_RGB: Record<Color, Rgb> = {
  W: [214, 216, 210],
  Y: [222, 200, 38],
  R: [178, 28, 40],
  O: [232, 98, 30],
  B: [22, 72, 168],
  G: [24, 148, 82],
}

export type Lighting = {
  /** Multiplies every channel, e.g. warm bulbs dim blue. */
  tint?: Rgb
  /** Multiplies brightness per face, e.g. the top face catches the ceiling light. */
  faceGain?: Partial<Record<Face, number>>
  /** Random ± noise per channel. */
  noise?: number
  seed?: number
}

export const LIGHTING = {
  neutral: {},
  warm: { tint: [1, 0.86, 0.62] },
  cool: { tint: [0.86, 0.96, 1.12] },
  dim: { tint: [0.5, 0.5, 0.5], noise: 6 },
  uneven: { faceGain: { U: 1.2, D: 0.65, B: 0.85 } },
  warmUneven: { tint: [1, 0.84, 0.6], faceGain: { U: 1.15, D: 0.7 }, noise: 5 },
} satisfies Record<string, Lighting>

/** Small seeded random generator so tests are repeatable. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))

export function lit(color: Rgb, lighting: Lighting, face: Face, random: () => number): Rgb {
  const tint = lighting.tint ?? [1, 1, 1]
  const gain = lighting.faceGain?.[face] ?? 1
  const noise = lighting.noise ?? 0
  return color.map((c, i) => clamp(c * tint[i] * gain + (random() * 2 - 1) * noise)) as unknown as Rgb
}

/** What the scanner would record for a cube (54, 96 or 150 color letters) under some lighting. */
export function fakeScan(stickers: readonly Color[], lighting: Lighting = {}): FaceSamples {
  const random = rng(lighting.seed ?? 1)
  const out = {} as Record<Face, Rgb[]>
  const perFace = sizeOf(stickers.length)! ** 2
  FACES.forEach((face, k) => {
    out[face] = stickers.slice(k * perFace, (k + 1) * perFace).map((c) => lit(CAMERA_RGB[c], lighting, face, random))
  })
  return out
}

const FACE_MOVES = (['U', 'R', 'F', 'D', 'L', 'B'] as const).flatMap((f) => [f, `${f}'`, `${f}2`] as const)

export function randomCube(seed: number): Color[] {
  const random = rng(seed)
  const cube = new Cube()
  let lastFace = ''
  for (let i = 0; i < 25; i++) {
    const available = FACE_MOVES.filter((m) => m[0] !== lastFace)
    const move = available[Math.floor(random() * available.length)]
    lastFace = move[0]
    cube.move(move)
  }
  return faceletsToStickers(cube.asString())
}

/** A 4x4 or 5x5 mixed up with outer and two-layer turns. */
export function randomBigCube(size: Exclude<CubeSize, 3>, seed: number): Color[] {
  const random = rng(seed)
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]
  const moves = Array.from({ length: 60 }, () => pick(FACES) + pick(['', 'w']) + pick(['', "'", '2']))
  return applyMoves(solvedStickers(size), moves, size)
}

type FaceImageOptions = { size?: number; gap?: number; glare?: boolean }

/** A square image of one face: colored stickers on black plastic, like the guide-grid crop. */
export function faceImage(colors: readonly Rgb[], { size = 150, gap = 6, glare = false }: FaceImageOptions = {}): PixelImage {
  const data = new Uint8ClampedArray(size * size * 4)
  const n = Math.sqrt(colors.length)
  const cell = size / n
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = Math.min(n - 1, Math.floor(x / cell))
      const row = Math.min(n - 1, Math.floor(y / cell))
      const inX = x - col * cell
      const inY = y - row * cell
      const onSticker = inX >= gap && inX < cell - gap && inY >= gap && inY < cell - gap
      let px: Rgb = onSticker ? colors[row * n + col] : [24, 22, 20]
      if (glare && row === 0 && col === 0 && inX < cell * 0.8 && inY < cell * 0.8) px = [255, 255, 255]
      const i = (y * size + x) * 4
      data[i] = px[0]
      data[i + 1] = px[1]
      data[i + 2] = px[2]
      data[i + 3] = 255
    }
  }
  return { data, width: size, height: size }
}
