export type Rgb = readonly [number, number, number]
export type Lab = readonly [number, number, number]

function toLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function labCurve(t: number): number {
  return t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116
}

/** sRGB (0–255) → CIELAB with a D65 white point. */
export function rgbToLab([r, g, b]: Rgb): Lab {
  const lr = toLinear(r)
  const lg = toLinear(g)
  const lb = toLinear(b)
  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883
  const fx = labCurve(x)
  const fy = labCurve(y)
  const fz = labCurve(z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

/**
 * How much lightness and chroma (colorfulness) count next to hue. Shadows, the angle of a face and
 * dim light change how bright and how colorful a sticker looks far more than they change its hue,
 * so hue differences count in full and the other two are damped. Tuned on the lighting presets in
 * `src/test/vision-fakes.ts`; see `classify.test.ts`.
 */
export const LIGHTNESS_WEIGHT = 0.25
export const CHROMA_WEIGHT = 0.35

/** Distance between two colors, split into lightness, chroma and hue parts (CIE76 with weights). */
export function labDistance(a: Lab, b: Lab): number {
  const dl = (a[0] - b[0]) * LIGHTNESS_WEIGHT
  const ca = Math.hypot(a[1], a[2])
  const cb = Math.hypot(b[1], b[2])
  const da = a[1] - b[1]
  const db = a[2] - b[2]
  const dhSquared = Math.max(0, da * da + db * db - (ca - cb) * (ca - cb))
  const dc = (ca - cb) * CHROMA_WEIGHT
  return Math.sqrt(dl * dl + dc * dc + dhSquared)
}

export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error('median of nothing')
  const sorted = [...values].sort((x, y) => x - y)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
