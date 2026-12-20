# QuikCube Camera Scan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build phase 2 of the spec (`docs/superpowers/specs/2026-12-20-cube-solver-design.md`): the user shows each face of their cube to the device camera, QuikCube reads the colors, and a "Check colors" screen marks the stickers it wasn't sure about before solving. If the camera can't be used, the user can always enter the colors by hand.

**Architecture:** Two new pure-TypeScript modules hold the logic. `vision/` turns pixels into sticker colors: median sampling of each guide-grid cell, CIELAB conversion, center-anchored references, a balanced (9 per color) assignment solved with the Hungarian algorithm, and an "unsure" flag for close calls. `camera/` wraps `getUserMedia`, maps its errors to plain-language kinds, and crops the guide square out of a video frame. The new Scan screen runs a frame loop (about 15 fps), auto-captures a face once it's clear and held steady, and stores the raw samples in an in-memory scan store. When all six faces are in, it classifies the cube, loads the result into the existing solve store (with an `unsure` list), and opens `/check`, which is the existing hand-entry screen in a "check" variant, so the user corrects colors with the same tools.

**Tech Stack:** Same as phase 0+1 (Vite 8, React 19, TypeScript 7, Tailwind CSS 4, React Router 8, Zustand 5, i18next 27, cubing 0.66.1 for the turn hints, Vitest 5 + Testing Library + jsdom, Playwright). One new dev dependency: `@vitejs/plugin-basic-ssl` 2.3.0 (MIT, peer `vite ^6 || ^7 || ^8`), only for testing the camera on a phone over the local network.

**Conventions for every task:**
- Commands run from the project root `C:\Users\Admin\Claude Code\QuikCube` in Git Bash.
- End every commit message with a blank line, then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Components use semantic Tailwind tokens (`bg-surface`, `text-ink`, `border-ink`, `bg-accent`, `text-on-accent`, `bg-accent-soft`, `text-danger` …), never raw hex. Icons come from `lucide-react` with `aria-hidden="true"`. Tap targets are at least 44 px. Never show meaning by color alone (see `design-system/MASTER.md`).
- Vision tests that don't touch the DOM start with `// @vitest-environment node`. They're faster and catch accidental DOM use in `vision/`.
- All code in this plan was run in a throwaway copy of the repo before the plan was written: 177 unit tests pass, `npm run typecheck` is clean, and the e2e suite passes 10 of 10 (5 tests × desktop and phone). The test counts in the "Expected" lines come from that run.

**Facts checked before writing this plan:**
- Sticker order is `U R F D L B`, 9 per face, read row by row as you look straight at the face (`src/cube/types.ts`). U is read with B at the top of the picture, D with F at the top. Default centers: U white, R red, F green, D yellow, L orange, B blue.
- With white on top and green facing the camera, the camera's raw frame of each face, scanned in the order of Task 11, is already in that facelet order. Mirroring the selfie preview is display only: we flip the preview with CSS and the live dots with `toDisplayOrder`, and always sample the raw frame.
- Plain Lab distance confuses red and orange under warm, uneven light (94 wrong stickers in 16,200 in the synthetic tests). Damping lightness (×0.25) and chroma (×0.35) while counting hue in full brought that to 0 wrong across 300 cubes per lighting preset. That's why `labDistance` in Task 1 isn't plain ΔE.
- `navigator.mediaDevices` exists only in secure contexts (`https:` or `localhost`). A phone opening `http://192.168.x.x:5173` gets no camera, which is why Task 15 adds an HTTPS dev script.

**Where this plan differs from the spec, and why:**
- *Holding the cube.* The spec says "white facing the camera and green on top". This plan uses white on top and green facing the camera, because the sticker model's default centers are U white and F green, so every scanned face lands in facelet order without re-mapping.
- *Sideways faces.* The spec says orientation is checked from the centers. A center alone can't show whether a face is rotated, so a sideways face shows up as an impossible cube on the Check colors screen (its existing validation errors), where "Scan again" is one tap away. Showing the same face twice *is* caught live, from the centers.
- *Fake camera in e2e.* The spec suggests Chromium's `--use-file-for-fake-video-capture`. This plan swaps `getUserMedia` for a canvas stream in an init script instead: the test decides which face is in front of the "camera" and when, it needs no recorded video file, and it works the same in both Playwright projects.
- *Fixtures.* The spec asks for ~60 face photos. This plan stores each real scan as the 54 sampled colors plus the corrected answer (JSON, no images). That is enough to test the classifier, keeps the repo small, and saves no pictures of anyone's room or face. Task 16 collects 12 scans (72 faces) on 2 phones and 1 laptop.

---

## File map

```
QuikCube/
├─ vite.config.ts                     + HTTPS plugin, only for `npm run dev:phone`
├─ package.json                       + dev:phone script, @vitejs/plugin-basic-ssl
├─ e2e/fake-camera.ts                 canvas stream that replaces getUserMedia in tests
├─ e2e/scan.spec.ts                   scan → check → solve, and the blocked-camera fallback
├─ e2e/solve.spec.ts                  first test no longer clicks Home (it now goes to /scan)
└─ src/
   ├─ App.tsx                         + /scan and /check routes
   ├─ vision/color.ts                 sRGB → CIELAB, hue-weighted distance, median
   ├─ vision/sample.ts                pixels → 9 cell samples (median color, glare, spread)
   ├─ vision/assign.ts                Hungarian algorithm (minimum-cost assignment)
   ├─ vision/classify.ts              54 samples → stickers + unsure list
   ├─ vision/auto-capture.ts          frame checks (glare, dark, no cube, same face) + steady tracker
   ├─ vision/fixture.ts               ScanFixture type + builder for "Download scan data"
   ├─ vision/real-fixtures.test.ts    runs the classifier on every real scan in fixtures/real/
   ├─ vision/fixtures/real/README.md  how to record a real scan
   ├─ camera/errors.ts                getUserMedia errors → plain-language kinds
   ├─ camera/camera.ts                availability, open/stop, guide square, frame grab
   ├─ store/scan-store.ts             captured faces (memory only)
   ├─ store/solve-store.ts            + unsure list, loadScan
   ├─ store/settings-store.ts         + which camera to scan with
   ├─ i18n/locales/en.ts, vi.ts       + scan and check strings, camera setting
   ├─ test/vision-fakes.ts            synthetic camera colors and lighting for vision tests
   └─ screens/
      ├─ Home.tsx                     primary action goes to /scan
      ├─ SettingsScreen.tsx           + camera choice
      ├─ EnterColors.tsx              + "check" variant (title, ? marks, Scan again, dev download)
      ├─ enter/StickerCell.tsx        + unsure mark
      ├─ enter/FaceEditor.tsx         + unsure set
      ├─ enter/CubeNet.tsx            + unsure outline
      ├─ Scan.tsx                     the scan screen
      └─ scan/
         ├─ scan-order.ts             F R B L U D and the whole-cube turn between faces
         ├─ useFaceSampler.ts         frame loop: video → cell samples
         ├─ GuideGrid.tsx             3×3 overlay with live color dots
         ├─ FaceChips.tsx             six face chips with retake buttons
         └─ TurnHint.tsx              small 3D cube showing the next turn
```

---

### Task 1: Color math in CIELAB

**Files:**
- Create: `src/vision/color.ts`
- Test: `src/vision/color.test.ts`

- [ ] **Step 1: Write the failing test `src/vision/color.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { CHROMA_WEIGHT, LIGHTNESS_WEIGHT, labDistance, median, rgbToLab } from './color'

function expectLab(actual: readonly number[], expected: readonly number[]) {
  actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 1))
}

describe('rgbToLab', () => {
  it('maps white, black and grey onto the lightness axis', () => {
    expectLab(rgbToLab([255, 255, 255]), [100, 0, 0])
    expectLab(rgbToLab([0, 0, 0]), [0, 0, 0])
    expectLab(rgbToLab([119, 119, 119]), [50.03, 0, 0])
  })

  it('matches reference values for pure red and blue', () => {
    expectLab(rgbToLab([255, 0, 0]), [53.24, 80.09, 67.2])
    expectLab(rgbToLab([0, 0, 255]), [32.3, 79.19, -107.86])
  })
})

describe('labDistance', () => {
  it('is zero for the same color and symmetric', () => {
    expect(labDistance([50, 10, 10], [50, 10, 10])).toBe(0)
    expect(labDistance([50, 10, 10], [60, -5, 20])).toBe(labDistance([60, -5, 20], [50, 10, 10]))
  })

  it('damps lightness and chroma but counts hue in full', () => {
    expect(labDistance([40, 0, 0], [60, 0, 0])).toBeCloseTo(20 * LIGHTNESS_WEIGHT)
    // Same hue, different colorfulness.
    expect(labDistance([50, 20, 0], [50, 40, 0])).toBeCloseTo(20 * CHROMA_WEIGHT)
    // Same colorfulness, hue turned by 90°.
    expect(labDistance([50, 20, 0], [50, 0, 20])).toBeCloseTo(Math.sqrt(800))
  })
})

describe('median', () => {
  it('handles odd and even lengths without changing the input', () => {
    const values = [5, 1, 3]
    expect(median(values)).toBe(3)
    expect(values).toEqual([5, 1, 3])
    expect(median([4, 1, 3, 2])).toBe(2.5)
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/vision/color.test.ts`
Expected: FAIL, `Failed to resolve import "./color"`.

- [ ] **Step 3: Create `src/vision/color.ts`**

```ts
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
```

- [ ] **Step 4: Run it to make sure it passes**

Run: `npx vitest run src/vision/color.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/vision/color.ts src/vision/color.test.ts
git commit -m "feat: add CIELAB color math for scanning"
```

---

### Task 2: Sample a face from camera pixels

`sampleFace` gets the guide square as an RGBA pixel buffer (what `getImageData` returns) and returns 9 cells in raw camera order. Each cell keeps the median color of its inner 50% (skipping the black plastic and edges), the share of blown-out pixels (glare), and how much the color varies (spread, high when there's no sticker there).

**Files:**
- Create: `src/vision/sample.ts`
- Test: `src/vision/sample.test.ts`

- [ ] **Step 1: Write the failing test `src/vision/sample.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { CAMERA_RGB, faceImage } from '../test/vision-fakes'
import type { Rgb } from './color'
import { sampleFace, toDisplayOrder } from './sample'

const NINE: Rgb[] = (['W', 'Y', 'R', 'O', 'B', 'G', 'W', 'Y', 'R'] as const).map((c) => CAMERA_RGB[c])

describe('sampleFace', () => {
  it('returns the 9 sticker colors row by row, ignoring the black gaps', () => {
    const cells = sampleFace(faceImage(NINE))
    expect(cells.map((c) => c.rgb)).toEqual(NINE)
    for (const c of cells) {
      expect(c.glare).toBe(0)
      expect(c.spread).toBe(0)
    }
  })

  it('works on any image size', () => {
    expect(sampleFace(faceImage(NINE, { size: 99, gap: 3 })).map((c) => c.rgb)).toEqual(NINE)
  })

  it('reports glare in a blown-out cell', () => {
    const cells = sampleFace(faceImage(NINE, { glare: true }))
    expect(cells[0].glare).toBeGreaterThan(0.5)
    expect(cells[1].glare).toBe(0)
  })

  it('reports uneven cells, like a background instead of a sticker', () => {
    const image = faceImage(NINE)
    const data = image.data as Uint8ClampedArray
    for (let i = 0; i < data.length; i += 4) {
      const v = (i / 4) % 2 ? 250 : 10
      data[i] = data[i + 1] = data[i + 2] = v
    }
    expect(sampleFace(image)[4].spread).toBeGreaterThan(100)
  })
})

describe('toDisplayOrder', () => {
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8]

  it('keeps sticker order for the back camera', () => {
    expect(toDisplayOrder(cells, false)).toEqual(cells)
  })

  it('flips columns for the mirrored front-camera preview', () => {
    expect(toDisplayOrder(cells, true)).toEqual([2, 1, 0, 5, 4, 3, 8, 7, 6])
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/vision/sample.test.ts`
Expected: FAIL, `Failed to resolve import "./sample"`.

- [ ] **Step 3: Create `src/vision/sample.ts`**

```ts
import { median, rgbToLab, type Lab, type Rgb } from './color'

/** The pixels of the guide-grid area only, as returned by CanvasRenderingContext2D.getImageData. */
export type PixelImage = { readonly data: ArrayLike<number>; readonly width: number; readonly height: number }

export type CellSample = {
  /** Median color of the cell's middle. */
  rgb: Rgb
  lab: Lab
  /** Share of blown-out pixels (all channels ≥ GLARE_LEVEL), 0–1. */
  glare: number
  /** How uneven the cell is: median distance of pixel brightness from the cell's median brightness. */
  spread: number
}

/** Skip this share of each cell on every side: sticker edges, black plastic and misalignment. */
const INSET = 0.25
const GLARE_LEVEL = 245

/** Splits the image into a 3×3 grid and samples the middle of each cell, row by row. */
export function sampleFace(image: PixelImage): CellSample[] {
  const cellW = image.width / 3
  const cellH = image.height / 3
  const cells: CellSample[] = []
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x0 = Math.floor((col + INSET) * cellW)
      const x1 = Math.ceil((col + 1 - INSET) * cellW)
      const y0 = Math.floor((row + INSET) * cellH)
      const y1 = Math.ceil((row + 1 - INSET) * cellH)
      const rs: number[] = []
      const gs: number[] = []
      const bs: number[] = []
      const lumas: number[] = []
      let glare = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * image.width + x) * 4
          const r = image.data[i]
          const g = image.data[i + 1]
          const b = image.data[i + 2]
          rs.push(r)
          gs.push(g)
          bs.push(b)
          lumas.push(0.299 * r + 0.587 * g + 0.114 * b)
          if (r >= GLARE_LEVEL && g >= GLARE_LEVEL && b >= GLARE_LEVEL) glare++
        }
      }
      const rgb: Rgb = [median(rs), median(gs), median(bs)]
      const mid = median(lumas)
      cells.push({
        rgb,
        lab: rgbToLab(rgb),
        glare: glare / lumas.length,
        spread: median(lumas.map((l) => Math.abs(l - mid))),
      })
    }
  }
  return cells
}

/**
 * Cells are sampled from the raw camera frame, which is already in sticker order.
 * The front-camera preview is mirrored like a mirror, so anything drawn over it
 * (the live color dots) needs its columns flipped to line up.
 */
export function toDisplayOrder<T>(cells: readonly T[], mirrored: boolean): T[] {
  if (!mirrored) return [...cells]
  return cells.map((_, i) => cells[Math.floor(i / 3) * 3 + (2 - (i % 3))])
}
```

- [ ] **Step 4: Run it to make sure it passes**

Run: `npx vitest run src/vision/sample.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/vision/sample.ts src/vision/sample.test.ts
git commit -m "feat: sample guide-grid cells from camera pixels"
```

---

### Task 3: Balanced assignment (Hungarian algorithm)

Each color appears exactly 9 times. To give every color 9 stickers at the lowest total color distance, we expand the 6 colors into 48 slots (8 per color, since centers are fixed) and solve a 48×48 minimum-cost assignment. The Hungarian algorithm does that exactly in O(n³), about 110k steps here, well under a millisecond.

**Files:**
- Create: `src/vision/assign.ts`
- Test: `src/vision/assign.test.ts`

- [ ] **Step 1: Write the failing test `src/vision/assign.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { rng } from '../test/vision-fakes'
import { minCostAssignment } from './assign'

function total(cost: number[][], assignment: number[]): number {
  return assignment.reduce((sum, col, row) => sum + cost[row][col], 0)
}

function bruteForceMin(cost: number[][]): number {
  const n = cost.length
  let best = Infinity
  const permute = (row: number, used: boolean[], sum: number) => {
    if (row === n) {
      best = Math.min(best, sum)
      return
    }
    for (let col = 0; col < n; col++) {
      if (used[col]) continue
      used[col] = true
      permute(row + 1, used, sum + cost[row][col])
      used[col] = false
    }
  }
  permute(0, Array(n).fill(false), 0)
  return best
}

describe('minCostAssignment', () => {
  it('solves a small known case', () => {
    const cost = [
      [4, 1, 3],
      [2, 0, 5],
      [3, 2, 2],
    ]
    expect(minCostAssignment(cost)).toEqual([1, 0, 2])
  })

  it('uses every column exactly once', () => {
    const random = rng(7)
    const cost = Array.from({ length: 48 }, () => Array.from({ length: 48 }, () => random() * 100))
    const result = minCostAssignment(cost)
    expect(new Set(result).size).toBe(48)
    expect(result.every((c) => c >= 0 && c < 48)).toBe(true)
  })

  it('matches brute force on 200 random 6×6 matrices', () => {
    const random = rng(42)
    for (let k = 0; k < 200; k++) {
      const cost = Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => Math.round(random() * 50)))
      expect(total(cost, minCostAssignment(cost))).toBe(bruteForceMin(cost))
    }
  })

  it('rejects a non-square matrix', () => {
    expect(() => minCostAssignment([[1, 2]])).toThrow('square')
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/vision/assign.test.ts`
Expected: FAIL, `Failed to resolve import "./assign"`.

- [ ] **Step 3: Create `src/vision/assign.ts`**

```ts
/**
 * Hungarian algorithm: for a square cost matrix, picks one column per row so that
 * every column is used once and the total cost is as small as possible.
 * Returns `result[row] = column`. O(n³); n is 48 for a cube scan.
 */
export function minCostAssignment(cost: readonly (readonly number[])[]): number[] {
  const n = cost.length
  if (cost.some((row) => row.length !== n)) throw new Error('Cost matrix must be square')
  const u = new Array<number>(n + 1).fill(0)
  const v = new Array<number>(n + 1).fill(0)
  const match = new Array<number>(n + 1).fill(0)
  const way = new Array<number>(n + 1).fill(0)

  for (let row = 1; row <= n; row++) {
    match[0] = row
    let col0 = 0
    const minv = new Array<number>(n + 1).fill(Infinity)
    const used = new Array<boolean>(n + 1).fill(false)
    do {
      used[col0] = true
      const row0 = match[col0]
      let delta = Infinity
      let col1 = 0
      for (let col = 1; col <= n; col++) {
        if (used[col]) continue
        const reduced = cost[row0 - 1][col - 1] - u[row0] - v[col]
        if (reduced < minv[col]) {
          minv[col] = reduced
          way[col] = col0
        }
        if (minv[col] < delta) {
          delta = minv[col]
          col1 = col
        }
      }
      for (let col = 0; col <= n; col++) {
        if (used[col]) {
          u[match[col]] += delta
          v[col] -= delta
        } else {
          minv[col] -= delta
        }
      }
      col0 = col1
    } while (match[col0] !== 0)
    do {
      const col1 = way[col0]
      match[col0] = match[col1]
      col0 = col1
    } while (col0 !== 0)
  }

  const result = new Array<number>(n).fill(-1)
  for (let col = 1; col <= n; col++) result[match[col] - 1] = col - 1
  return result
}
```

- [ ] **Step 4: Run it to make sure it passes**

Run: `npx vitest run src/vision/assign.test.ts`
Expected: PASS, 4 tests (one compares 200 random 6×6 cases with brute force).

- [ ] **Step 5: Commit**

```bash
git add src/vision/assign.ts src/vision/assign.test.ts
git commit -m "feat: add Hungarian algorithm for balanced color assignment"
```

---

### Task 4: Classify a scanned cube

`classifyCube` turns 6 × 9 sampled colors into 54 stickers:

1. Convert to Lab. The 6 centers become the reference colors *under this user's light*.
2. Balanced assignment of the 48 non-center stickers, 8 per color.
3. Twice: move each reference to the median Lab of the stickers now assigned to it, then assign again. This handles centers that are a bit off (a center logo, a shadow).
4. Mark a sticker unsure if its nearest reference isn't the one it was assigned, or if the nearest is more than 0.6 × as far as the second nearest (a close call).

Labels come from the face a center sits on (`DEFAULT_CENTERS`), not from what the color looks like, so cubes with other color schemes still solve correctly.

The tests use synthetic scans: typical camera colors for each sticker, then lighting presets (warm bulb, cool LED, dim, uneven light across the face, warm and uneven) plus seeded noise.

**Files:**
- Create: `src/test/vision-fakes.ts`, `src/vision/classify.ts`
- Test: `src/vision/classify.test.ts`

- [ ] **Step 1: Create the test helpers `src/test/vision-fakes.ts`**

```ts
import Cube from 'cubejs'
import { faceletsToStickers } from '../cube/state'
import { FACE_BASE, FACES, type Color, type Face } from '../cube/types'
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

/** What the scanner would record for a cube (54 color letters) under some lighting. */
export function fakeScan(stickers: readonly Color[], lighting: Lighting = {}): FaceSamples {
  const random = rng(lighting.seed ?? 1)
  const out = {} as Record<Face, Rgb[]>
  for (const face of FACES) {
    out[face] = stickers.slice(FACE_BASE[face], FACE_BASE[face] + 9).map((c) => lit(CAMERA_RGB[c], lighting, face, random))
  }
  return out
}

export function randomCube(): Color[] {
  return faceletsToStickers(Cube.random().asString())
}

type FaceImageOptions = { size?: number; gap?: number; glare?: boolean }

/** A square image of one face: 9 colored stickers on black plastic, like the guide-grid crop. */
export function faceImage(colors: readonly Rgb[], { size = 150, gap = 6, glare = false }: FaceImageOptions = {}): PixelImage {
  const data = new Uint8ClampedArray(size * size * 4)
  const cell = size / 3
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = Math.min(2, Math.floor(x / cell))
      const row = Math.min(2, Math.floor(y / cell))
      const inX = x - col * cell
      const inY = y - row * cell
      const onSticker = inX >= gap && inX < cell - gap && inY >= gap && inY < cell - gap
      let px: Rgb = onSticker ? colors[row * 3 + col] : [24, 22, 20]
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
```

- [ ] **Step 2: Write the failing test `src/vision/classify.test.ts`**

```ts
// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { solvedStickers } from '../cube/state'
import { FACES } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { CAMERA_RGB, LIGHTING, fakeScan, randomCube, type Lighting } from '../test/vision-fakes'
import { classifyCube } from './classify'

const CUBES = Array.from({ length: 25 }, randomCube)

describe('classifyCube', () => {
  it('reads a solved cube with nothing unsure', () => {
    const result = classifyCube(fakeScan(solvedStickers()))
    expect(result.stickers).toEqual(solvedStickers())
    expect(result.unsure).toEqual([])
  })

  it.each(Object.entries(LIGHTING) as [string, Lighting][])('reads 25 random cubes in %s light', (_, lighting) => {
    CUBES.forEach((cube, n) => {
      const result = classifyCube(fakeScan(cube, { ...lighting, seed: n + 1 }))
      expect(result.stickers).toEqual(cube)
      expect(validateStickers(result.stickers).ok).toBe(true)
    })
  })

  it('fixes red/orange mix-ups that nearest-color matching gets wrong', () => {
    const cube = CUBES[0]
    const samples = fakeScan(cube)
    // Under this light, every orange sticker except the center looks reddish.
    for (const face of FACES) {
      samples[face] = samples[face].map((rgb, k) =>
        k !== 4 && rgb === CAMERA_RGB.O ? ([204, 62, 34] as const) : rgb,
      )
    }
    expect(classifyCube(samples).stickers).toEqual(cube)
  })

  it('flags a sticker halfway between two colors as unsure', () => {
    const cube = solvedStickers()
    const samples = fakeScan(cube)
    const front = [...samples.F]
    front[0] = [205, 63, 35] // halfway between red and orange
    samples.F = front
    const result = classifyCube(samples)
    expect(result.unsure).toContain(18)
    expect(result.unsure).not.toContain(19)
  })

  it('needs 9 samples per face', () => {
    const samples = fakeScan(solvedStickers())
    samples.U = samples.U.slice(0, 8)
    expect(() => classifyCube(samples)).toThrow('Face U needs 9 samples')
  })
})
```

- [ ] **Step 3: Run it to make sure it fails**

Run: `npx vitest run src/vision/classify.test.ts`
Expected: FAIL, `Failed to resolve import "./classify"`.

- [ ] **Step 4: Create `src/vision/classify.ts`**

```ts
import { CENTER_INDEX, DEFAULT_CENTERS, FACES, type Color, type Face } from '../cube/types'
import { minCostAssignment } from './assign'
import { labDistance, median, rgbToLab, type Lab, type Rgb } from './color'

/** Nine sampled colors per face, in sticker order (row by row, as the camera saw the face). */
export type FaceSamples = Record<Face, readonly Rgb[]>

export type Classification = {
  stickers: Color[]
  /** Sticker indices the user should double-check. */
  unsure: number[]
}

/** A sticker is unsure when its best color is at least this close, relatively, to its second best. */
export const UNSURE_RATIO = 0.6
const REFINE_ROUNDS = 2

const NON_CENTERS = Array.from({ length: 54 }, (_, i) => i).filter((i) => i % 9 !== 4)
/** 8 open slots per color: 6 colors × 8 = 48 non-center stickers. */
const SLOTS = FACES.flatMap((_, k) => Array<number>(8).fill(k))

/**
 * Works out every sticker's color from a full scan.
 * 1. Each center sets the reference for its color under this user's lighting.
 * 2. Balanced assignment: every color gets exactly 9 stickers, total color distance as small as possible.
 * 3. Each reference moves to the median of its 9 stickers and the assignment runs again, so a logo
 *    on a center or one shaded face doesn't skew things.
 * Stickers are labelled by face (the color of that face's center under the standard scheme),
 * so the solution stays right even on a cube with unusual colors.
 */
export function classifyCube(samples: FaceSamples): Classification {
  const labs: Lab[] = FACES.flatMap((face) => {
    if (samples[face].length !== 9) throw new Error(`Face ${face} needs 9 samples`)
    return samples[face].map(rgbToLab)
  })

  let refs: Lab[] = FACES.map((face) => labs[CENTER_INDEX[face]])
  let labels = assignBalanced(labs, refs)
  for (let round = 0; round < REFINE_ROUNDS; round++) {
    refs = FACES.map((_, k) => medianLab(labs.filter((_, i) => labels[i] === k)))
    labels = assignBalanced(labs, refs)
  }

  const unsure = NON_CENTERS.filter((i) => {
    const ranked = refs.map((ref, k) => ({ k, d: labDistance(labs[i], ref) })).sort((a, b) => a.d - b.d)
    return ranked[0].k !== labels[i] || ranked[0].d > UNSURE_RATIO * ranked[1].d
  })

  return { stickers: labels.map((k) => DEFAULT_CENTERS[FACES[k]]), unsure }
}

function assignBalanced(labs: readonly Lab[], refs: readonly Lab[]): number[] {
  const cost = NON_CENTERS.map((i) => SLOTS.map((k) => labDistance(labs[i], refs[k])))
  const columns = minCostAssignment(cost)
  const labels = new Array<number>(54)
  FACES.forEach((face, k) => (labels[CENTER_INDEX[face]] = k))
  NON_CENTERS.forEach((i, row) => (labels[i] = SLOTS[columns[row]]))
  return labels
}

function medianLab(group: readonly Lab[]): Lab {
  return [median(group.map((l) => l[0])), median(group.map((l) => l[1])), median(group.map((l) => l[2]))]
}
```

- [ ] **Step 5: Run it to make sure it passes**

Run: `npx vitest run src/vision/classify.test.ts`
Expected: PASS, 10 tests (each lighting preset runs 25 random cubes).

- [ ] **Step 6: Commit**

```bash
git add src/test/vision-fakes.ts src/vision/classify.ts src/vision/classify.test.ts
git commit -m "feat: classify scanned stickers with center anchors and balanced assignment"
```

---

### Task 5: Frame checks and the steady tracker

Every frame gets one check. If something's wrong it returns why (shown to the user as a hint), otherwise `null`:
- `glare`: more than 35% of any cell's inner pixels are blown out.
- `dark`: even the brightest cell is very dark (L < 20).
- `noCube`: a cell's color varies a lot (spread > 18), so it isn't one sticker.
- `sameFace`: the center matches a face already captured (within ΔE 10).

The steady tracker says "go" once every cell has stayed within 8 of where it was for 500 ms.

**Files:**
- Create: `src/vision/auto-capture.ts`
- Test: `src/vision/auto-capture.test.ts`

- [ ] **Step 1: Write the failing test `src/vision/auto-capture.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { CAMERA_RGB } from '../test/vision-fakes'
import { rgbToLab, type Rgb } from './color'
import { STEADY_MS, createSteadyTracker, frameIssue } from './auto-capture'
import type { CellSample } from './sample'

function cell(rgb: Rgb, extra: Partial<CellSample> = {}): CellSample {
  return { rgb, lab: rgbToLab(rgb), glare: 0, spread: 2, ...extra }
}

const FACE = (['R', 'G', 'B', 'W', 'G', 'Y', 'O', 'R', 'W'] as const).map((c) => cell(CAMERA_RGB[c]))

describe('frameIssue', () => {
  it('accepts a clear face that hasn’t been captured', () => {
    expect(frameIssue(FACE, [])).toBeNull()
    expect(frameIssue(FACE, [rgbToLab(CAMERA_RGB.W)])).toBeNull()
  })

  it('spots glare', () => {
    const cells = [...FACE]
    cells[2] = cell([255, 255, 255], { glare: 0.6 })
    expect(frameIssue(cells, [])).toBe('glare')
  })

  it('spots a dark room', () => {
    const dark = FACE.map((c) => cell(c.rgb.map((v) => v * 0.12) as unknown as Rgb))
    expect(frameIssue(dark, [])).toBe('dark')
  })

  it('spots uneven cells, which means no cube in the grid', () => {
    const cells = [...FACE]
    cells[7] = cell([120, 110, 100], { spread: 40 })
    expect(frameIssue(cells, [])).toBe('noCube')
  })

  it('spots a face whose center was already captured', () => {
    expect(frameIssue(FACE, [rgbToLab([26, 150, 80])])).toBe('sameFace')
  })

  it('tells red and orange centers apart', () => {
    const redFace = [...FACE]
    redFace[4] = cell(CAMERA_RGB.R)
    expect(frameIssue(redFace, [rgbToLab(CAMERA_RGB.O)])).toBeNull()
  })
})

describe('createSteadyTracker', () => {
  const labs = FACE.map((c) => c.lab)

  it('reports steady after the cube is held still long enough', () => {
    const tracker = createSteadyTracker()
    expect(tracker.push(labs, 0)).toBe(false)
    expect(tracker.push(labs, STEADY_MS - 1)).toBe(false)
    expect(tracker.push(labs, STEADY_MS)).toBe(true)
  })

  it('ignores small noise', () => {
    const tracker = createSteadyTracker()
    tracker.push(labs, 0)
    const noisy = labs.map(([l, a, b]) => [l + 2, a - 1, b + 1] as const)
    expect(tracker.push(noisy, STEADY_MS)).toBe(true)
  })

  it('starts over when the cube moves', () => {
    const tracker = createSteadyTracker()
    tracker.push(labs, 0)
    const moved = [...labs]
    moved[0] = rgbToLab(CAMERA_RGB.B)
    expect(tracker.push(moved, 300)).toBe(false)
    expect(tracker.push(moved, 300 + STEADY_MS - 1)).toBe(false)
    expect(tracker.push(moved, 300 + STEADY_MS)).toBe(true)
  })

  it('starts over after reset', () => {
    const tracker = createSteadyTracker()
    tracker.push(labs, 0)
    tracker.reset()
    expect(tracker.push(labs, STEADY_MS)).toBe(false)
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/vision/auto-capture.test.ts`
Expected: FAIL, `Failed to resolve import "./auto-capture"`.

- [ ] **Step 3: Create `src/vision/auto-capture.ts`**

```ts
import { labDistance, type Lab } from './color'
import type { CellSample } from './sample'

/** Why a frame can't be captured yet. Each one has a hint for the user. */
export type FrameIssue = 'glare' | 'dark' | 'noCube' | 'sameFace'

/** A cell with more blown-out pixels than this is glare, not a sticker. */
export const GLARE_LIMIT = 0.35
/** If even the brightest cell is darker than this (CIELAB lightness), the room is too dark. */
export const DARK_LIGHTNESS = 20
/** A sticker is one flat color; a cell more uneven than this is background or a sticker edge. */
export const SPREAD_LIMIT = 18
/** A center this close to an already-captured center means the same face is still in view. */
export const SAME_FACE_DISTANCE = 10
/** Every cell must stay this close to where it started for the frame to count as steady. */
export const STEADY_DISTANCE = 8
/** How long the cube must be held steady before it's captured. */
export const STEADY_MS = 500

/** Returns the first problem with a frame, or null if it looks like a new, readable face. */
export function frameIssue(cells: readonly CellSample[], capturedCenters: readonly Lab[]): FrameIssue | null {
  if (cells.some((c) => c.glare > GLARE_LIMIT)) return 'glare'
  if (Math.max(...cells.map((c) => c.lab[0])) < DARK_LIGHTNESS) return 'dark'
  if (cells.some((c) => c.spread > SPREAD_LIMIT)) return 'noCube'
  const center = cells[4].lab
  if (capturedCenters.some((c) => labDistance(c, center) < SAME_FACE_DISTANCE)) return 'sameFace'
  return null
}

export type SteadyTracker = {
  /** Feed one frame; true once the frame has been steady for long enough. */
  push: (labs: readonly Lab[], now: number) => boolean
  reset: () => void
}

/** Tracks whether the cube is being held still: no cell moves far from where it first settled. */
export function createSteadyTracker(steadyMs = STEADY_MS): SteadyTracker {
  let anchor: readonly Lab[] | null = null
  let since = 0
  return {
    push(labs, now) {
      if (!anchor || labs.some((lab, i) => labDistance(lab, anchor![i]) > STEADY_DISTANCE)) {
        anchor = labs
        since = now
        return false
      }
      return now - since >= steadyMs
    },
    reset() {
      anchor = null
    },
  }
}
```

- [ ] **Step 4: Run it to make sure it passes**

Run: `npx vitest run src/vision/auto-capture.test.ts`
Expected: PASS, 10 tests.

- [ ] **Step 5: Commit**

```bash
git add src/vision/auto-capture.ts src/vision/auto-capture.test.ts
git commit -m "feat: add frame checks and steady tracker for auto-capture"
```

---

### Task 6: Camera access

`camera/errors.ts` maps what `getUserMedia` throws to a small set of kinds, each with its own message. `camera/camera.ts` says whether the camera can be used at all, opens and stops it, finds the guide square in the video frame, and grabs that square as 150×150 pixels.

The guide square is 60% of the frame's short side, centered. The video sits in a square box with `object-cover`, so the square box and the guide drawn on it line up with the same square in the raw frame.

**Files:**
- Create: `src/camera/errors.ts`, `src/camera/camera.ts`
- Test: `src/camera/errors.test.ts`, `src/camera/camera.test.ts`

- [ ] **Step 1: Write the failing tests**

`src/camera/errors.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { cameraErrorKind } from './errors'

describe('cameraErrorKind', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'notFound'],
    ['OverconstrainedError', 'notFound'],
    ['NotReadableError', 'inUse'],
    ['AbortError', 'inUse'],
    ['TypeError', 'unknown'],
  ])('maps %s to %s', (name, kind) => {
    expect(cameraErrorKind(new DOMException('x', name))).toBe(kind)
  })

  it('copes with things that aren’t errors', () => {
    expect(cameraErrorKind(undefined)).toBe('unknown')
    expect(cameraErrorKind('nope')).toBe('unknown')
  })
})
```

`src/camera/camera.test.ts`:

```ts
import { afterEach, describe, expect, it } from 'vitest'
import { cameraAvailability, gridRect } from './camera'

describe('gridRect', () => {
  it('centers a square 60% of the shorter side', () => {
    expect(gridRect(640, 480)).toEqual({ x: 176, y: 96, size: 288 })
    expect(gridRect(720, 1280)).toEqual({ x: 144, y: 424, size: 432 })
  })
})

describe('cameraAvailability', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')

  function setUp(secure: boolean, getUserMedia: unknown) {
    Object.defineProperty(window, 'isSecureContext', { value: secure, configurable: true })
    Object.defineProperty(navigator, 'mediaDevices', { value: getUserMedia ? { getUserMedia } : undefined, configurable: true })
  }

  afterEach(() => {
    if (original) Object.defineProperty(navigator, 'mediaDevices', original)
    else delete (navigator as { mediaDevices?: unknown }).mediaDevices
  })

  it('needs a secure page', () => {
    setUp(false, () => {})
    expect(cameraAvailability()).toBe('insecure')
  })

  it('needs getUserMedia', () => {
    setUp(true, undefined)
    expect(cameraAvailability()).toBe('unsupported')
  })

  it('is ok on a secure page with getUserMedia', () => {
    setUp(true, () => {})
    expect(cameraAvailability()).toBe('ok')
  })
})
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run src/camera`
Expected: FAIL, `Failed to resolve import "./errors"` and `Failed to resolve import "./camera"`.

- [ ] **Step 3: Create `src/camera/errors.ts`**

```ts
/** Why the camera can't be used. Each kind has its own message and always offers hand entry. */
export type CameraErrorKind = 'denied' | 'notFound' | 'inUse' | 'insecure' | 'unsupported' | 'unknown'

/** Maps a getUserMedia rejection onto something we can explain to the user. */
export function cameraErrorKind(err: unknown): CameraErrorKind {
  const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'notFound'
    case 'NotReadableError':
    case 'AbortError':
      return 'inUse'
    default:
      return 'unknown'
  }
}
```

- [ ] **Step 4: Create `src/camera/camera.ts`**

```ts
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
  canvas.width = SAMPLE_SIZE
  canvas.height = SAMPLE_SIZE
  ctx.drawImage(video, x, y, size, size, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
  return ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
}
```

- [ ] **Step 5: Run them to make sure they pass**

Run: `npx vitest run src/camera`
Expected: PASS, 12 tests in 2 files.

- [ ] **Step 6: Commit**

```bash
git add src/camera
git commit -m "feat: add camera access with plain-language errors"
```

---

### Task 7: Scan and Check strings (English and Vietnamese)

The existing `src/i18n/i18n.test.ts` already fails if any English key has no Vietnamese text, and `vi.ts` is typed as `Messages`, so the typecheck fails too. That's this task's failing test.

**Files:**
- Modify: `src/i18n/locales/en.ts`, `src/i18n/locales/vi.ts`
- Test: `src/i18n/i18n.test.ts` (unchanged)

- [ ] **Step 1: Add the English strings to `src/i18n/locales/en.ts`**

In `home`, replace `startHint`:

```ts
    startHint: 'You’ll show each side of your cube to the camera. You can also enter the colors by hand.',
```

At the end of `settings`, after `speedFast: 'Fast',`, add:

```ts
    camera: 'Camera for scanning',
    cameraUser: 'Front (selfie)',
    cameraEnvironment: 'Back',
```

Between the `enter` block and the `errors` block, add:

```ts
  scan: {
    title: 'Scan your cube',
    exit: 'Exit',
    lead: 'Show each side of your cube to the camera and QuikCube reads the colors. The video stays on this device. It is never saved or sent anywhere.',
    hold: 'Hold your cube with the white center on top and the green center facing the camera.',
    start: 'Turn on camera',
    byHand: 'Enter colors by hand',
    starting: 'Starting the camera…',
    tryAgain: 'Try again',
    error: {
      denied: 'QuikCube isn’t allowed to use the camera. You can allow it in your browser’s site settings, or enter the colors by hand.',
      notFound: 'No camera was found on this device. You can enter the colors by hand instead.',
      inUse: 'The camera is busy in another app. Close that app and try again, or enter the colors by hand.',
      insecure: 'The camera only works on a secure (https) page. You can enter the colors by hand instead.',
      unsupported: 'This browser can’t use the camera. You can enter the colors by hand instead.',
      unknown: 'The camera didn’t start. Try again, or enter the colors by hand.',
    },
    videoLabel: 'Camera view with a 3 by 3 guide grid',
    progress: 'Face {{current}} of 6',
    hint: {
      F: 'Green center facing the camera, white center on top.',
      R: 'Turn the whole cube so the red center faces the camera. White stays on top.',
      B: 'Turn it again so the blue center faces the camera. White stays on top.',
      L: 'Turn it again so the orange center faces the camera. White stays on top.',
      U: 'Turn back to green, then tip the top toward the camera so white faces it. Green is now at the bottom.',
      D: 'Turn back to green, then tip the bottom up toward the camera so yellow faces it. Green is now at the top.',
    },
    issue: {
      glare: 'Too much shine. Tilt the cube a little or move away from the light.',
      dark: 'It’s too dark. Turn on a light or move closer to a window.',
      noCube: 'Fit the face inside the grid, one sticker in each square.',
      sameFace: 'Got that face. Turn the cube to the next one.',
      hold: 'Hold still…',
    },
    capture: 'Capture now',
    captured: '{{face}} face captured.',
    faces: 'Faces',
    chipDone: '{{face}}: scanned',
    chipTodo: '{{face}}: not yet',
    retake: 'Retake the {{face}} face',
    flip: 'Switch camera',
    turnLabel: '3D cube showing how to turn your cube',
    exitConfirmTitle: 'Stop scanning?',
    exitConfirmBody: 'The faces you’ve scanned so far will be lost.',
    exitConfirmYes: 'Stop',
    exitConfirmNo: 'Keep scanning',
  },
  check: {
    title: 'Check the colors',
    lead: 'Compare each face with your cube, holding it the same way. To fix a sticker, pick the right color, then tap it.',
    unsureOne: '1 sticker was hard to read. It has a ? mark.',
    unsureMany: '{{n}} stickers were hard to read. They have a ? mark.',
    stickerUnsure: '{{label}}, not sure',
    scanAgain: 'Scan again',
    download: 'Download scan data',
  },
```

- [ ] **Step 2: Run the i18n test and the typecheck to make sure they fail**

Run: `npx vitest run src/i18n && npm run typecheck`
Expected: FAIL. The i18n test lists the missing Vietnamese keys (`scan.title`, `check.title` …).

- [ ] **Step 3: Add the Vietnamese strings to `src/i18n/locales/vi.ts`**

In `home`, replace `startHint`:

```ts
    startHint: 'Bạn sẽ đưa từng mặt của khối trước camera. Bạn cũng có thể nhập màu bằng tay.',
```

At the end of `settings`, after `speedFast: 'Nhanh',`, add:

```ts
    camera: 'Camera dùng để quét',
    cameraUser: 'Trước (selfie)',
    cameraEnvironment: 'Sau',
```

Between the `enter` block and the `errors` block, add:

```ts
  scan: {
    title: 'Quét khối Rubik',
    exit: 'Thoát',
    lead: 'Đưa từng mặt của khối trước camera, QuikCube sẽ đọc màu. Video chỉ ở trên thiết bị này, không bao giờ được lưu hay gửi đi đâu.',
    hold: 'Cầm khối với tâm trắng ở trên và tâm xanh lá hướng về camera.',
    start: 'Bật camera',
    byHand: 'Nhập màu bằng tay',
    starting: 'Đang bật camera…',
    tryAgain: 'Thử lại',
    error: {
      denied: 'QuikCube chưa được phép dùng camera. Bạn có thể cho phép trong cài đặt trang web của trình duyệt, hoặc nhập màu bằng tay.',
      notFound: 'Không tìm thấy camera trên thiết bị này. Bạn có thể nhập màu bằng tay.',
      inUse: 'Camera đang được ứng dụng khác dùng. Hãy đóng ứng dụng đó rồi thử lại, hoặc nhập màu bằng tay.',
      insecure: 'Camera chỉ hoạt động trên trang bảo mật (https). Bạn có thể nhập màu bằng tay.',
      unsupported: 'Trình duyệt này không dùng được camera. Bạn có thể nhập màu bằng tay.',
      unknown: 'Không bật được camera. Hãy thử lại, hoặc nhập màu bằng tay.',
    },
    videoLabel: 'Hình từ camera với lưới hướng dẫn 3 x 3',
    progress: 'Mặt {{current}} / 6',
    hint: {
      F: 'Tâm xanh lá hướng về camera, tâm trắng ở trên.',
      R: 'Xoay cả khối để tâm đỏ hướng về camera. Trắng vẫn ở trên.',
      B: 'Xoay tiếp để tâm xanh dương hướng về camera. Trắng vẫn ở trên.',
      L: 'Xoay tiếp để tâm cam hướng về camera. Trắng vẫn ở trên.',
      U: 'Xoay lại về mặt xanh lá, rồi nghiêng mặt trên về phía camera để mặt trắng hướng về camera. Xanh lá giờ ở dưới.',
      D: 'Xoay lại về mặt xanh lá, rồi lật mặt dưới lên về phía camera để mặt vàng hướng về camera. Xanh lá giờ ở trên.',
    },
    issue: {
      glare: 'Bị lóa sáng. Nghiêng khối một chút hoặc tránh xa nguồn sáng.',
      dark: 'Tối quá. Hãy bật đèn hoặc đến gần cửa sổ.',
      noCube: 'Đặt mặt khối vừa trong lưới, mỗi ô một nhãn màu.',
      sameFace: 'Đã quét mặt này. Xoay khối sang mặt tiếp theo.',
      hold: 'Giữ yên…',
    },
    capture: 'Chụp ngay',
    captured: 'Đã quét mặt {{face}}.',
    faces: 'Các mặt',
    chipDone: '{{face}}: đã quét',
    chipTodo: '{{face}}: chưa quét',
    retake: 'Quét lại mặt {{face}}',
    flip: 'Đổi camera',
    turnLabel: 'Khối 3D chỉ cách xoay khối của bạn',
    exitConfirmTitle: 'Dừng quét?',
    exitConfirmBody: 'Các mặt bạn đã quét sẽ bị mất.',
    exitConfirmYes: 'Dừng',
    exitConfirmNo: 'Quét tiếp',
  },
  check: {
    title: 'Kiểm tra màu',
    lead: 'So từng mặt với khối của bạn, cầm khối theo cùng hướng. Để sửa một nhãn màu, chọn màu đúng rồi chạm vào nhãn đó.',
    unsureOne: 'Có 1 nhãn màu khó đọc. Nhãn đó có dấu ?.',
    unsureMany: 'Có {{n}} nhãn màu khó đọc. Các nhãn đó có dấu ?.',
    stickerUnsure: '{{label}}, chưa chắc',
    scanAgain: 'Quét lại',
    download: 'Tải dữ liệu quét',
  },
```

- [ ] **Step 4: Run them to make sure they pass**

Run: `npx vitest run src/i18n && npm run typecheck`
Expected: PASS, 3 tests; the typecheck prints nothing.

- [ ] **Step 5: Commit**

```bash
git add src/i18n/locales/en.ts src/i18n/locales/vi.ts
git commit -m "feat: add scan and check strings in English and Vietnamese"
```

---

### Task 8: Stores: scan captures, unsure stickers, camera choice

Three small store changes:
- A new in-memory **scan store** holds the raw colors of each captured face. It isn't persisted: a reload during a scan starts over, and no camera data is written to storage.
- The **solve store** gets `unsure: number[]` (sticker indices to double-check) and `loadScan(stickers, unsure)`. Painting a sticker takes it off the list, and loading or clearing stickers empties it. It's persisted with the stickers, so a reload on the Check colors screen keeps the marks.
- The **settings store** remembers which camera to scan with: `'user'` (front, the default, since the user faces the screen) or `'environment'` (back). The Settings screen gets a choice for it.

**Files:**
- Create: `src/store/scan-store.ts`
- Modify: `src/store/solve-store.ts`, `src/store/settings-store.ts`, `src/screens/SettingsScreen.tsx`
- Test: `src/store/scan-store.test.ts`, `src/store/solve-store.test.ts`, `src/screens/SettingsScreen.test.tsx`

- [ ] **Step 1: Write the failing tests**

Create `src/store/scan-store.test.ts`:

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { useScanStore } from './scan-store'

const store = () => useScanStore.getState()
const NINE = Array.from({ length: 9 }, () => [10, 20, 30] as const)

describe('scan store', () => {
  beforeEach(() => store().reset())

  it('captures and retakes faces', () => {
    store().capture('F', NINE)
    store().capture('R', NINE)
    expect(Object.keys(store().captures)).toEqual(['F', 'R'])
    store().retake('F')
    expect(Object.keys(store().captures)).toEqual(['R'])
  })

  it('resets', () => {
    store().capture('U', NINE)
    store().reset()
    expect(store().captures).toEqual({})
  })
})
```

Replace `src/store/solve-store.test.ts` with (the first five tests are unchanged; the last three are new):

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyStickers, solvedStickers } from '../cube/state'
import { useSolveStore } from './solve-store'

const store = () => useSolveStore.getState()

describe('solve store', () => {
  beforeEach(() => store().reset())

  it('starts with blank stickers and no solve', () => {
    expect(store().stickers).toEqual(emptyStickers())
    expect(store().moves).toEqual([])
  })

  it('paints stickers but never centers', () => {
    store().paint(0, 'R')
    store().paint(4, 'Y')
    expect(store().stickers[0]).toBe('R')
    expect(store().stickers[4]).toBe('W')
  })

  it('clears painted stickers back to blank', () => {
    store().paint(0, 'R')
    store().clearStickers()
    expect(store().stickers).toEqual(emptyStickers())
  })

  it('steps through moves within bounds and records timing', () => {
    store().startSolve(['R', 'U', "F'"], 1000)
    expect(store()).toMatchObject({ step: 0, startedAt: 1000, finishedAt: null })
    store().back()
    expect(store().step).toBe(0)
    store().next()
    store().next()
    store().next()
    expect(store().step).toBe(2)
    store().finish(6000)
    expect(store().finishedAt).toBe(6000)
  })

  it('clearSolve drops the moves but keeps the stickers', () => {
    store().paint(0, 'R')
    store().startSolve(['R'], 0)
    store().clearSolve()
    expect(store().moves).toEqual([])
    expect(store().stickers[0]).toBe('R')
  })

  it('loads a scan with the stickers to double-check', () => {
    store().startSolve(['R'], 0)
    store().loadScan(solvedStickers(), [0, 9])
    expect(store().stickers).toEqual(solvedStickers())
    expect(store().unsure).toEqual([0, 9])
    expect(store().moves).toEqual([])
  })

  it('painting a sticker takes it off the unsure list', () => {
    store().loadScan(solvedStickers(), [0, 9])
    store().paint(0, 'W')
    expect(store().unsure).toEqual([9])
  })

  it('clearing or loading stickers forgets the unsure list', () => {
    store().loadScan(solvedStickers(), [0])
    store().clearStickers()
    expect(store().unsure).toEqual([])
    store().loadScan(solvedStickers(), [0])
    store().loadStickers(solvedStickers())
    expect(store().unsure).toEqual([])
  })
})
```

In `src/screens/SettingsScreen.test.tsx`, add this test after `'changes theme and speed'`:

```tsx
  it('picks the camera used for scanning', async () => {
    const { user } = renderAt('/settings', <Route path="/settings" element={<SettingsScreen />} />)
    expect(screen.getByLabelText('Front (selfie)')).toBeChecked()
    await user.click(screen.getByLabelText('Back'))
    expect(useSettings.getState().camera).toBe('environment')
  })
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run src/store src/screens/SettingsScreen.test.tsx`
Expected: FAIL. `Failed to resolve import "./scan-store"`, `store().loadScan is not a function`, and `Unable to find a label with the text of: Front (selfie)`.

- [ ] **Step 3: Create `src/store/scan-store.ts`**

```ts
import { create } from 'zustand'
import type { Face } from '../cube/types'
import type { Rgb } from '../vision/color'

type ScanState = {
  /** The 9 sampled colors of each face captured so far, in sticker order. Kept in memory only. */
  captures: Partial<Record<Face, readonly Rgb[]>>
  capture: (face: Face, colors: readonly Rgb[]) => void
  retake: (face: Face) => void
  reset: () => void
}

export const useScanStore = create<ScanState>()((set) => ({
  captures: {},
  capture: (face, colors) => set((s) => ({ captures: { ...s.captures, [face]: [...colors] } })),
  retake: (face) =>
    set((s) => {
      const captures = { ...s.captures }
      delete captures[face]
      return { captures }
    }),
  reset: () => set({ captures: {} }),
}))
```

- [ ] **Step 4: Replace `src/store/solve-store.ts`**

```ts
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyStickers, isCenter } from '../cube/state'
import type { Color, Sticker } from '../cube/types'

type SolveData = {
  stickers: Sticker[]
  /** Scanned stickers the user should double-check. Painting a sticker takes it off the list. */
  unsure: number[]
  /** The solution, in cubing notation. */
  moves: string[]
  /** Index of the move currently being shown. */
  step: number
  startedAt: number | null
  finishedAt: number | null
}

type SolveActions = {
  paint: (index: number, color: Color) => void
  loadStickers: (stickers: Sticker[]) => void
  loadScan: (stickers: Sticker[], unsure: number[]) => void
  clearStickers: () => void
  startSolve: (moves: string[], now?: number) => void
  next: () => void
  back: () => void
  finish: (now?: number) => void
  clearSolve: () => void
  reset: () => void
}

const noSolve = { moves: [], step: 0, startedAt: null, finishedAt: null }

export const useSolveStore = create<SolveData & SolveActions>()(
  persist(
    (set) => ({
      stickers: emptyStickers(),
      unsure: [],
      ...noSolve,
      paint: (index, color) =>
        set((s) => {
          if (isCenter(index)) return s
          const stickers = [...s.stickers]
          stickers[index] = color
          return { stickers, unsure: s.unsure.filter((i) => i !== index) }
        }),
      loadStickers: (stickers) => set({ stickers: [...stickers], unsure: [], ...noSolve }),
      loadScan: (stickers, unsure) => set({ stickers: [...stickers], unsure: [...unsure], ...noSolve }),
      clearStickers: () => set({ stickers: emptyStickers(), unsure: [] }),
      startSolve: (moves, now = Date.now()) => set({ moves, step: 0, startedAt: now, finishedAt: null }),
      next: () => set((s) => ({ step: Math.min(s.step + 1, Math.max(s.moves.length - 1, 0)) })),
      back: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
      finish: (now = Date.now()) => set({ finishedAt: now }),
      clearSolve: () => set(noSolve),
      reset: () => set({ stickers: emptyStickers(), unsure: [], ...noSolve }),
    }),
    {
      name: 'qc-solve',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ stickers, unsure, moves, step, startedAt, finishedAt }) => ({
        stickers,
        unsure,
        moves,
        step,
        startedAt,
        finishedAt,
      }),
    },
  ),
)
```

- [ ] **Step 5: Replace `src/store/settings-store.ts`**

```ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CameraFacing } from '../camera/camera'

export type ThemeMode = 'system' | 'light' | 'dark'
export type Speed = 'slow' | 'normal' | 'fast'

/** TwistyPlayer tempoScale for each speed setting. */
export const SPEED_TEMPO: Record<Speed, number> = { slow: 0.6, normal: 1, fast: 1.8 }

export const SETTINGS_STORAGE_KEY = 'qc-settings'

type SettingsState = {
  themeMode: ThemeMode
  speed: Speed
  /** Which camera to scan with: the front (selfie) camera or the back camera. */
  camera: CameraFacing
  setThemeMode: (mode: ThemeMode) => void
  setSpeed: (speed: Speed) => void
  setCamera: (camera: CameraFacing) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      speed: 'normal',
      camera: 'user',
      setThemeMode: (themeMode) => set({ themeMode }),
      setSpeed: (speed) => set({ speed }),
      setCamera: (camera) => set({ camera }),
    }),
    { name: SETTINGS_STORAGE_KEY },
  ),
)
```

- [ ] **Step 6: Replace `src/screens/SettingsScreen.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { ChoiceGroup } from '../components/ChoiceGroup'
import { SUPPORTED_LANGUAGES, type Language } from '../i18n'
import type { CameraFacing } from '../camera/camera'
import { useSettings, type Speed, type ThemeMode } from '../store/settings-store'

export function SettingsScreen() {
  const { t, i18n } = useTranslation()
  const themeMode = useSettings((s) => s.themeMode)
  const setThemeMode = useSettings((s) => s.setThemeMode)
  const speed = useSettings((s) => s.speed)
  const setSpeed = useSettings((s) => s.setSpeed)
  const camera = useSettings((s) => s.camera)
  const setCamera = useSettings((s) => s.setCamera)
  const language = (i18n.resolvedLanguage ?? 'en') as Language

  return (
    <section className="max-w-xl">
      <h1 className="text-4xl">{t('settings.title')}</h1>
      <ChoiceGroup<Language>
        legend={t('settings.language')}
        name="language"
        value={language}
        options={SUPPORTED_LANGUAGES.map((l) => ({ value: l, label: t(`languages.${l}`) }))}
        onChange={(l) => void i18n.changeLanguage(l)}
      />
      <ChoiceGroup<ThemeMode>
        legend={t('settings.theme')}
        name="theme"
        value={themeMode}
        options={[
          { value: 'system', label: t('settings.themeSystem') },
          { value: 'light', label: t('settings.themeLight') },
          { value: 'dark', label: t('settings.themeDark') },
        ]}
        onChange={setThemeMode}
      />
      <ChoiceGroup<Speed>
        legend={t('settings.speed')}
        name="speed"
        value={speed}
        options={[
          { value: 'slow', label: t('settings.speedSlow') },
          { value: 'normal', label: t('settings.speedNormal') },
          { value: 'fast', label: t('settings.speedFast') },
        ]}
        onChange={setSpeed}
      />
      <ChoiceGroup<CameraFacing>
        legend={t('settings.camera')}
        name="camera"
        value={camera}
        options={[
          { value: 'user', label: t('settings.cameraUser') },
          { value: 'environment', label: t('settings.cameraEnvironment') },
        ]}
        onChange={setCamera}
      />
    </section>
  )
}
```

- [ ] **Step 7: Run them to make sure they pass**

Run: `npx vitest run src/store src/screens/SettingsScreen.test.tsx && npm run typecheck`
Expected: PASS, 13 tests in 3 files (scan store 2, solve store 8, settings screen 3); the typecheck prints nothing.

- [ ] **Step 8: Commit**

```bash
git add src/store src/screens/SettingsScreen.tsx src/screens/SettingsScreen.test.tsx
git commit -m "feat: store scan captures, unsure stickers and the scanning camera"
```

---

### Task 9: Real-scan fixtures

A fixture is one real scan saved from the Check colors screen in dev builds: the 54 sampled colors plus the colors the user confirmed are right. `real-fixtures.test.ts` runs every fixture in `src/vision/fixtures/real/` against the spec's targets: at least 95% right by nearest center alone, and 100% right after balanced assignment. The folder starts empty; Task 16 fills it.

**Files:**
- Create: `src/vision/fixture.ts`, `src/vision/real-fixtures.test.ts`, `src/vision/fixtures/real/README.md`
- Test: `src/vision/fixture.test.ts`

- [ ] **Step 1: Write the failing test `src/vision/fixture.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { emptyStickers, solvedStickers } from '../cube/state'
import { fakeScan } from '../test/vision-fakes'
import { scanFixture } from './fixture'

describe('scanFixture', () => {
  it('packs a finished scan', () => {
    const samples = fakeScan(solvedStickers())
    expect(scanFixture(samples, solvedStickers(), 'user')).toEqual({
      version: 1,
      camera: 'user',
      lighting: '',
      samples,
      stickers: solvedStickers(),
    })
  })

  it('needs all six faces and no blank stickers', () => {
    const { U: _, ...fiveFaces } = fakeScan(solvedStickers())
    expect(scanFixture(fiveFaces, solvedStickers(), 'user')).toBeNull()
    expect(scanFixture(fakeScan(solvedStickers()), emptyStickers(), 'user')).toBeNull()
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/vision/fixture.test.ts`
Expected: FAIL, `Failed to resolve import "./fixture"`.

- [ ] **Step 3: Create `src/vision/fixture.ts`**

```ts
import type { CameraFacing } from '../camera/camera'
import { FACES, type Color, type Face } from '../cube/types'
import type { Rgb } from './color'
import type { FaceSamples } from './classify'

/** One real scan, saved from the Check colors screen in dev builds, used as a classifier test case. */
export type ScanFixture = {
  version: 1
  camera: CameraFacing
  /** Free text written by whoever recorded it, e.g. "phone A, warm ceiling bulb, evening". */
  lighting: string
  samples: FaceSamples
  /** The right colors, after the user corrected them on the Check colors screen. */
  stickers: Color[]
}

/** Builds a fixture from a finished scan, or returns null if a face or a sticker is missing. */
export function scanFixture(
  captures: Partial<Record<Face, readonly Rgb[]>>,
  stickers: readonly (Color | null)[],
  camera: CameraFacing,
): ScanFixture | null {
  if (FACES.some((face) => captures[face]?.length !== 9)) return null
  if (stickers.length !== 54 || stickers.some((s) => s === null)) return null
  return {
    version: 1,
    camera,
    lighting: '',
    samples: captures as FaceSamples,
    stickers: [...(stickers as Color[])],
  }
}
```

- [ ] **Step 4: Create `src/vision/real-fixtures.test.ts`**

```ts
// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { CENTER_INDEX, DEFAULT_CENTERS, FACES } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { classifyCube } from './classify'
import { labDistance, rgbToLab } from './color'
import type { ScanFixture } from './fixture'

/**
 * Real scans saved with "Download scan data" on the Check colors screen (dev builds only).
 * Drop the JSON files into src/vision/fixtures/real/. With no files this suite has nothing to check.
 */
const files = import.meta.glob<ScanFixture>('./fixtures/real/*.json', { eager: true, import: 'default' })
const fixtures = Object.entries(files)

/** Share of stickers that simply match their nearest center: the baseline before balanced assignment. */
function nearestCenterAccuracy({ samples, stickers }: ScanFixture): number {
  const labs = FACES.flatMap((face) => samples[face].map(rgbToLab))
  const centers = FACES.map((face) => labs[CENTER_INDEX[face]])
  const right = labs.filter((lab, i) => {
    const best = centers.reduce((k, c, j) => (labDistance(lab, c) < labDistance(lab, centers[k]) ? j : k), 0)
    return DEFAULT_CENTERS[FACES[best]] === stickers[i]
  })
  return right.length / labs.length
}

describe('real scans', () => {
  it('fixture folder loads', () => {
    expect(Array.isArray(fixtures)).toBe(true)
  })

  it.each(fixtures)('%s: nearest center gets at least 95% right', (_, fixture) => {
    expect(nearestCenterAccuracy(fixture)).toBeGreaterThanOrEqual(0.95)
  })

  it.each(fixtures)('%s: classifier gets every sticker right', (_, fixture) => {
    expect(validateStickers(fixture.stickers).ok).toBe(true)
    expect(classifyCube(fixture.samples).stickers).toEqual(fixture.stickers)
  })
})
```

- [ ] **Step 5: Create `src/vision/fixtures/real/README.md`**

````markdown
# Real scan fixtures

Each `.json` file here is one real scan: the 54 colors the camera sampled and the
colors the cube really has. `src/vision/real-fixtures.test.ts` checks every file:

- at least 95% of stickers right by nearest center alone (before balanced assignment)
- every sticker right after balanced assignment

Files hold sampled colors only, never images.

## Recording one

1. Run `npm run dev:phone` and open the `https://` Network address on the device
   (accept the self-signed certificate warning once). On a laptop, `npm run dev`
   and `http://localhost:5173` is enough.
2. Scan a cube. On **Check the colors**, fix every wrong sticker until the screen
   matches the real cube and says it looks like a real cube.
3. Press **Download scan data** (dev builds only).
4. Open the file and fill in `lighting`, for example `"phone A, back camera, warm ceiling bulb"`.
5. Rename it `<device>-<camera>-<light>-<n>.json`, for example `pixel7-back-warm-1.json`,
   and move it into this folder.
6. Run `npx vitest run src/vision/real-fixtures.test.ts`.
````

- [ ] **Step 6: Run them to make sure they pass**

Run: `npx vitest run src/vision/fixture.test.ts src/vision/real-fixtures.test.ts`
Expected: PASS, 3 tests in 2 files (with no fixtures yet, the real-scan suite only checks that the folder loads).

- [ ] **Step 7: Commit**

```bash
git add src/vision/fixture.ts src/vision/fixture.test.ts src/vision/real-fixtures.test.ts src/vision/fixtures/real/README.md
git commit -m "test: run the classifier on recorded real scans"
```

---

### Task 10: Check colors screen

`/check` reuses the hand-entry screen with `variant="check"`:
- Title "Check the colors" and a lead that says to compare each face with the cube.
- Stickers the scanner wasn't sure about get an accent outline and a `?` badge on the face grid and the net, and "…, not sure" in their accessible name. A count above the grid says how many are left. Painting a sticker clears its mark. A validation error outline wins over the unsure mark.
- It opens on the first face with an unsure sticker (in the same order as the face tabs).
- "Scan again" (back to `/scan`) replaces "Clear all".
- In dev builds only, "Download scan data" saves a fixture for Task 16.

**Files:**
- Modify: `src/screens/enter/StickerCell.tsx`, `src/screens/enter/FaceEditor.tsx`, `src/screens/enter/CubeNet.tsx`, `src/screens/EnterColors.tsx`, `src/App.tsx`
- Test: `src/screens/CheckColors.test.tsx` (new), `src/screens/EnterColors.test.tsx` (unchanged, must still pass)

- [ ] **Step 1: Write the failing test `src/screens/CheckColors.test.tsx`**

```tsx
import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseStickerParam } from '../cube/state'
import { useSolveStore } from '../store/solve-store'
import { renderAt } from '../test/render'
import { EnterColors } from './EnterColors'

vi.mock('../solver/client', () => ({
  solve: vi.fn(async () => ['R', "U'"]),
  warmUpSolver: vi.fn(),
}))

const SCRAMBLED = parseStickerParam('WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB')!

const routes = (
  <>
    <Route path="/check" element={<EnterColors variant="check" />} />
    <Route path="/scan" element={<p>scan page</p>} />
    <Route path="/solve" element={<p>solve page</p>} />
  </>
)

describe('Check colors', () => {
  beforeEach(() => useSolveStore.getState().reset())

  it('opens on the first face with an unsure sticker and marks it', () => {
    // Stickers 9 and 10 are row 1, columns 1 and 2 of the Right face (both blue in this scramble).
    useSolveStore.getState().loadScan(SCRAMBLED, [9, 10])
    renderAt('/check', routes)
    expect(screen.getByRole('heading', { level: 1, name: 'Check the colors' })).toBeInTheDocument()
    expect(screen.getByText('2 stickers were hard to read. They have a ? mark.')).toBeInTheDocument()
    const right = screen.getByRole('group', { name: 'Right face' })
    expect(within(right).getByRole('button', { name: 'Row 1, column 1: blue, not sure' })).toBeInTheDocument()
    expect(within(right).getAllByTestId('unsure-badge')).toHaveLength(2)
  })

  it('fixing a sticker clears its mark', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [9])
    const { user } = renderAt('/check', routes)
    expect(screen.getByText('1 sticker was hard to read. It has a ? mark.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'blue' }))
    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: blue, not sure' }))
    expect(screen.getByRole('button', { name: 'Row 1, column 1: blue' })).toBeInTheDocument()
    expect(screen.queryByText(/hard to read/)).not.toBeInTheDocument()
  })

  it('offers to scan again instead of clearing', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [])
    const { user } = renderAt('/check', routes)
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Scan again' }))
    expect(screen.getByText('scan page')).toBeInTheDocument()
  })

  it('solves a cube that reads correctly', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [])
    const { user } = renderAt('/check', routes)
    expect(screen.getByText('Looks like a real cube. Ready to solve!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText('solve page')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/screens/CheckColors.test.tsx`
Expected: FAIL, 4 tests. The screen still shows the hand-entry title, has no `?` marks and has no "Scan again" link.

- [ ] **Step 3: Replace `src/screens/enter/StickerCell.tsx`**

```tsx
import { CircleHelp, TriangleAlert } from 'lucide-react'
import { STICKER_HEX, STICKER_TEXT_HEX } from '../../cube/colors'
import type { Sticker } from '../../cube/types'

type StickerCellProps = {
  color: Sticker
  label: string
  disabled: boolean
  flagged: boolean
  /** The scanner wasn't sure about this sticker. A validation error (flagged) wins over this. */
  unsure?: boolean
  onClick: () => void
}

export function StickerCell({ color, label, disabled, flagged, unsure = false, onClick }: StickerCellProps) {
  const showUnsure = unsure && !flagged
  return (
    <button
      type="button"
      aria-label={label}
      aria-invalid={flagged || undefined}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex aspect-square min-h-16 items-center justify-center rounded-[10px] font-mono text-xl font-bold disabled:cursor-default ${
        color ? '' : 'border-2 border-dashed border-ink-muted bg-surface text-ink-muted'
      } ${flagged ? 'outline-[3px] outline-offset-2 outline-dashed outline-danger' : ''} ${
        showUnsure ? 'outline-[3px] outline-offset-2 outline-accent' : ''
      }`}
      style={color ? { backgroundColor: STICKER_HEX[color], color: STICKER_TEXT_HEX[color] } : undefined}
    >
      <span aria-hidden="true">{color ?? '?'}</span>
      {flagged && (
        <TriangleAlert
          aria-hidden="true"
          size={20}
          className="absolute -right-2 -top-2 rounded-full border-2 border-ink bg-surface p-0.5 text-danger"
        />
      )}
      {showUnsure && (
        <CircleHelp
          aria-hidden="true"
          size={20}
          data-testid="unsure-badge"
          className="absolute -right-2 -top-2 rounded-full border-2 border-ink bg-accent p-0.5 text-on-accent"
        />
      )}
    </button>
  )
}
```

- [ ] **Step 4: Replace `src/screens/enter/FaceEditor.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { FACE_BASE, type Face, type Sticker } from '../../cube/types'
import { StickerCell } from './StickerCell'

type FaceEditorProps = {
  face: Face
  stickers: readonly Sticker[]
  highlighted: ReadonlySet<number>
  /** Stickers the scanner wasn't sure about. */
  unsure?: ReadonlySet<number>
  onPaint: (index: number) => void
}

const NONE: ReadonlySet<number> = new Set()

export function FaceEditor({ face, stickers, highlighted, unsure = NONE, onPaint }: FaceEditorProps) {
  const { t } = useTranslation()
  const base = FACE_BASE[face]
  return (
    <div
      role="group"
      aria-label={t('enter.faceGrid', { face: t(`faces.${face}`) })}
      className="grid w-full max-w-[18rem] grid-cols-3 gap-2 rounded-card border-[2.5px] border-ink bg-cube-body p-2"
    >
      {Array.from({ length: 9 }, (_, k) => {
        const index = base + k
        const color = stickers[index]
        const colorName = color ? t(`colors.${color}`) : t('colors.empty')
        const isCenter = k === 4
        const baseLabel = isCenter
          ? t('enter.centerLabel', { color: colorName })
          : t('enter.stickerLabel', { row: Math.floor(k / 3) + 1, col: (k % 3) + 1, color: colorName })
        const label = unsure.has(index) ? t('check.stickerUnsure', { label: baseLabel }) : baseLabel
        return (
          <StickerCell
            key={index}
            color={color}
            label={label}
            disabled={isCenter}
            flagged={highlighted.has(index)}
            unsure={unsure.has(index)}
            onClick={() => onPaint(index)}
          />
        )
      })}
    </div>
  )
}
```

- [ ] **Step 5: Replace `src/screens/enter/CubeNet.tsx`**

```tsx
import { STICKER_HEX } from '../../cube/colors'
import { FACE_BASE, FACES, type Face, type Sticker } from '../../cube/types'

/** Where each face sits on the unfolded net, in face-sized units (column, row). */
const NET_POSITION: Record<Face, [number, number]> = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] }

const NONE: ReadonlySet<number> = new Set()

type CubeNetProps = {
  stickers: readonly Sticker[]
  highlighted: ReadonlySet<number>
  /** Stickers the scanner wasn't sure about. */
  unsure?: ReadonlySet<number>
}

export function CubeNet({ stickers, highlighted, unsure = NONE }: CubeNetProps) {
  return (
    <div aria-hidden="true" className="grid w-full max-w-[16rem] grid-cols-12 gap-[2px]">
      {FACES.flatMap((face) =>
        Array.from({ length: 9 }, (_, k) => {
          const [col, row] = NET_POSITION[face]
          const index = FACE_BASE[face] + k
          const color = stickers[index]
          return (
            <span
              key={index}
              className={`aspect-square rounded-[3px] ${color ? '' : 'border border-dashed border-ink-muted'} ${
                highlighted.has(index)
                  ? 'outline-2 outline-offset-1 outline-danger'
                  : unsure.has(index)
                    ? 'outline-2 outline-offset-1 outline-accent'
                    : ''
              }`}
              style={{
                gridColumn: col * 3 + (k % 3) + 1,
                gridRow: row * 3 + Math.floor(k / 3) + 1,
                backgroundColor: color ? STICKER_HEX[color] : undefined,
              }}
            />
          )
        }),
      )}
    </div>
  )
}
```

- [ ] **Step 6: Replace `src/screens/EnterColors.tsx`**

```tsx
import { CircleCheck, CircleHelp, Download, RotateCcw, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { isCenter, parseStickerParam } from '../cube/state'
import { FACE_BASE, type Color, type Face } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { solve, warmUpSolver } from '../solver/client'
import { useScanStore } from '../store/scan-store'
import { useSettings } from '../store/settings-store'
import { useSolveStore } from '../store/solve-store'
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
function firstUnsureFace(unsure: readonly number[]): Face {
  return ENTRY_ORDER.find((face) => unsure.some((i) => i >= FACE_BASE[face] && i < FACE_BASE[face] + 9)) ?? 'F'
}

export function EnterColors({ variant = 'enter' }: EnterColorsProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const stickers = useSolveStore((s) => s.stickers)
  const unsureList = useSolveStore((s) => s.unsure)
  const paint = useSolveStore((s) => s.paint)
  const loadStickers = useSolveStore((s) => s.loadStickers)
  const clearStickers = useSolveStore((s) => s.clearStickers)
  const startSolve = useSolveStore((s) => s.startSolve)
  const isCheck = variant === 'check'

  const [brush, setBrush] = useState<Color>('W')
  const [face, setFace] = useState<Face>(() => (isCheck ? firstUnsureFace(unsureList) : 'F'))
  const [status, setStatus] = useState<Status>('idle')
  const [confirmClear, setConfirmClear] = useState(false)

  const stateParam = params.get('state')
  useEffect(() => {
    if (!stateParam || isCheck) return
    const parsed = parseStickerParam(stateParam)
    if (parsed) loadStickers(parsed)
  }, [stateParam, isCheck, loadStickers])

  useEffect(() => warmUpSolver(), [])

  const result = useMemo(() => validateStickers(stickers), [stickers])
  const errors = useMemo(() => (result.ok ? [] : result.errors), [result])
  const highlighted = useMemo(() => highlightedStickers(errors), [errors])
  const unsure = useMemo(() => new Set(isCheck ? unsureList : []), [isCheck, unsureList])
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
      <h1 className="mt-2 text-3xl sm:text-4xl">{t(isCheck ? 'check.title' : 'enter.title')}</h1>
      <p className="mt-2 max-w-prose text-ink-muted">{t(isCheck ? 'check.lead' : 'enter.lead')}</p>
      {unsure.size > 0 && (
        <p className="mt-3 flex items-start gap-2 font-bold">
          <CircleHelp aria-hidden="true" size={22} className="mt-0.5 shrink-0" />
          {unsure.size === 1 ? t('check.unsureOne') : t('check.unsureMany', { n: unsure.size })}
        </p>
      )}

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-4">
          <FaceTabs selected={face} stickers={stickers} onSelect={setFace} />
          <p className="max-w-sm text-center">{t(`enter.hint.${face}`)}</p>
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
            {isCheck && import.meta.env.DEV && <DownloadScanData />}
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
    URL.revokeObjectURL(url)
  }

  return (
    <Button variant="ghost" onClick={download}>
      <Download aria-hidden="true" size={20} />
      {t('check.download')}
    </Button>
  )
}
```

- [ ] **Step 7: Add the `/check` route in `src/App.tsx`**

Inside `<Route element={<FocusLayout />}>`, above the `enter` route, add:

```tsx
      <Route path="check" element={<EnterColors variant="check" />} />
```

- [ ] **Step 8: Run the tests to make sure they pass**

Run: `npx vitest run src/screens/CheckColors.test.tsx src/screens/EnterColors.test.tsx && npm run typecheck`
Expected: PASS, 11 tests in 2 files; the typecheck prints nothing.

- [ ] **Step 9: Commit**

```bash
git add src/screens/enter src/screens/EnterColors.tsx src/screens/CheckColors.test.tsx src/App.tsx
git commit -m "feat: add Check colors screen with unsure sticker marks"
```

---

### Task 11: Scan order

The user holds the cube white on top, green facing the camera, and scans F, R, B, L, then U and D. Between faces they turn the *whole* cube; the turn hint (Task 12) animates it with cubing.js rotation moves. The test models the cube's orientation and checks that each turn really brings the next face to the front, and that U and D come out the right way up (U with B at the top of the picture, D with F at the top), which is what makes the raw frame match facelet order.

**Files:**
- Create: `src/screens/scan/scan-order.ts`
- Test: `src/screens/scan/scan-order.test.ts`

- [ ] **Step 1: Write the failing test `src/screens/scan/scan-order.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import type { Face } from '../../cube/types'
import { SCAN_ORDER, SCAN_TURNS, nextFace } from './scan-order'

type Orientation = { front: Face; up: Face; right: Face; back: Face; down: Face; left: Face }

/** Which face points each way after a whole-cube rotation (standard notation). */
function rotate(o: Orientation, move: string): Orientation {
  switch (move) {
    case 'y': // like U: the right face comes to the front
      return { ...o, front: o.right, right: o.back, back: o.left, left: o.front }
    case 'x': // like R: the bottom face comes to the front
      return { ...o, front: o.down, down: o.back, back: o.up, up: o.front }
    case "x'":
      return rotate(rotate(rotate(o, 'x'), 'x'), 'x')
    case 'x2':
      return rotate(rotate(o, 'x'), 'x')
    default:
      throw new Error(move)
  }
}

describe('SCAN_TURNS', () => {
  it('brings each face in scan order to the camera, with the expected face on top', () => {
    let o: Orientation = { front: 'F', up: 'U', right: 'R', back: 'B', down: 'D', left: 'L' }
    const seen: [Face, Face][] = []
    SCAN_TURNS.forEach((turn) => {
      for (const move of turn.split(' ').filter(Boolean)) o = rotate(o, move)
      seen.push([o.front, o.up])
    })
    expect(seen.map(([front]) => front)).toEqual(SCAN_ORDER)
    // Side faces keep U on top; U is read with B on top, D with F on top (facelet order).
    expect(seen.map(([, up]) => up)).toEqual(['U', 'U', 'U', 'U', 'B', 'F'])
  })
})

describe('nextFace', () => {
  it('follows scan order and skips captured faces', () => {
    expect(nextFace({})).toBe('F')
    expect(nextFace({ F: 1, R: 1 })).toBe('B')
    expect(nextFace({ R: 1 })).toBe('F')
    expect(nextFace({ F: 1, R: 1, B: 1, L: 1, U: 1, D: 1 })).toBeNull()
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/screens/scan/scan-order.test.ts`
Expected: FAIL, `Failed to resolve import "./scan-order"`.

- [ ] **Step 3: Create `src/screens/scan/scan-order.ts`**

```ts
import type { Face } from '../../cube/types'

/** Faces in the order the user shows them to the camera. Matches the hand-entry tabs. */
export const SCAN_ORDER: readonly Face[] = ['F', 'R', 'B', 'L', 'U', 'D']

/**
 * The whole-cube turn that brings each face in SCAN_ORDER to the camera, starting from white on
 * top and green facing the camera. Shown on the 3D hint cube. With these turns every face, read
 * row by row in the raw camera frame, is already in sticker order (U with its B edge at the top
 * of the picture, D with its F edge at the top), so captures need no rotating.
 */
export const SCAN_TURNS: readonly string[] = ['', 'y', 'y', 'y', "y x'", 'x2']

/** The next face still to scan, in scan order, or null when all six are done. */
export function nextFace(captured: Partial<Record<Face, unknown>>): Face | null {
  return SCAN_ORDER.find((face) => !captured[face]) ?? null
}
```

- [ ] **Step 4: Run it to make sure it passes**

Run: `npx vitest run src/screens/scan/scan-order.test.ts`
Expected: PASS, 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/screens/scan/scan-order.ts src/screens/scan/scan-order.test.ts
git commit -m "feat: add scan order and whole-cube turns between faces"
```

---

### Task 12: Scan building blocks

Four small pieces for the Scan screen. They have no tests of their own: the frame loop needs a real video, and the three components are covered by the Scan screen tests in Task 13 (which mock the frame loop) and the e2e test in Task 14 (which runs it for real). This task checks them with the typecheck only.

- `useFaceSampler` runs a `requestAnimationFrame` loop, limited to one sample every 66 ms (about 15 fps, plenty for "hold still"), grabs the guide square and hands the 9 samples to a callback.
- `GuideGrid` draws the 3×3 guide over the video with a live dot of each cell's color. The border turns accent-colored while the face is steady.
- `FaceChips` shows the six faces in scan order with a check mark and a retake button for each captured face. The status is text for screen readers, not color alone.
- `TurnHint` shows a small 3D cube doing the whole-cube turn that brings up the next face.

**Files:**
- Create: `src/screens/scan/useFaceSampler.ts`, `src/screens/scan/GuideGrid.tsx`, `src/screens/scan/FaceChips.tsx`, `src/screens/scan/TurnHint.tsx`

- [ ] **Step 1: Create `src/screens/scan/useFaceSampler.ts`**

```ts
import { useEffect, useRef, type RefObject } from 'react'
import { grabGrid } from '../../camera/camera'
import { sampleFace, type CellSample } from '../../vision/sample'

/** About 15 frames a second is plenty for spotting a steady cube and keeps phones cool. */
const FRAME_MS = 66

/** While enabled, samples the guide-grid area of the video every frame and reports the 9 cells. */
export function useFaceSampler(
  videoRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  onCells: (cells: CellSample[], now: number) => void,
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
      if (image) callback.current(sampleFace(image), now)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [enabled, videoRef])
}
```

- [ ] **Step 2: Create `src/screens/scan/GuideGrid.tsx`**

```tsx
import type { CellSample } from '../../vision/sample'

type GuideGridProps = {
  /** Live colors in display order (already flipped for a mirrored preview), or null before the first frame. */
  cells: readonly CellSample[] | null
  /** The cube is steady and about to be captured. */
  steady: boolean
}

/** A 3×3 grid over the camera view, the same 60% square that gets sampled, with a live dot per cell. */
export function GuideGrid({ cells, steady }: GuideGridProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div
        className={`grid aspect-square w-[60%] grid-cols-3 grid-rows-3 rounded-[10px] border-[3px] transition-colors duration-200 ${
          steady ? 'border-accent' : 'border-surface'
        }`}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex items-center justify-center border border-surface/70">
            {cells && (
              <span
                className="h-4 w-4 rounded-full border-2 border-surface"
                style={{ backgroundColor: `rgb(${cells[i].rgb.join(' ')})` }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Create `src/screens/scan/FaceChips.tsx`**

```tsx
import { Check, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { STICKER_HEX } from '../../cube/colors'
import { DEFAULT_CENTERS, type Face } from '../../cube/types'
import { SCAN_ORDER } from './scan-order'

type FaceChipsProps = {
  captured: Partial<Record<Face, unknown>>
  current: Face | null
  onRetake: (face: Face) => void
}

/** Six chips showing which faces are done, each with a retake button once scanned. */
export function FaceChips({ captured, current, onRetake }: FaceChipsProps) {
  const { t } = useTranslation()
  return (
    <ul aria-label={t('scan.faces')} className="flex flex-wrap justify-center gap-2">
      {SCAN_ORDER.map((face) => {
        const name = t(`faces.${face}`)
        const done = !!captured[face]
        return (
          <li
            key={face}
            className={`flex min-h-11 items-center gap-2 rounded-button border-[2.5px] border-ink px-3 font-bold ${
              face === current ? 'bg-accent-soft' : 'bg-surface'
            }`}
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 rounded-sm border-2 border-ink"
              style={{ backgroundColor: STICKER_HEX[DEFAULT_CENTERS[face]] }}
            />
            <span className="sr-only">{t(done ? 'scan.chipDone' : 'scan.chipTodo', { face: name })}</span>
            <span aria-hidden="true">{name}</span>
            {done && (
              <>
                <Check aria-hidden="true" size={16} strokeWidth={3} />
                <button
                  type="button"
                  aria-label={t('scan.retake', { face: name })}
                  onClick={() => onRetake(face)}
                  className="-mr-2 flex h-11 w-11 items-center justify-center rounded-button"
                >
                  <RotateCcw aria-hidden="true" size={18} />
                </button>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
```

- [ ] **Step 4: Create `src/screens/scan/TurnHint.tsx`**

```tsx
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Face } from '../../cube/types'
import { CubePlayer } from '../../player/CubePlayer'
import { SPEED_TEMPO, useSettings } from '../../store/settings-store'
import { SCAN_ORDER, SCAN_TURNS } from './scan-order'

/** A 3D cube that shows how to turn the whole cube so `face` points at the camera. */
export function TurnHint({ face }: { face: Face }) {
  const { t } = useTranslation()
  const tempo = SPEED_TEMPO[useSettings((s) => s.speed)]
  const index = SCAN_ORDER.indexOf(face)
  const setupAlg = useMemo(() => SCAN_TURNS.slice(0, index).filter(Boolean).join(' '), [index])
  const moves = useMemo(() => [SCAN_TURNS[index]].filter(Boolean), [index])
  return (
    <div className="mx-auto w-full max-w-[10rem]">
      <CubePlayer setupAlg={setupAlg} moves={moves} step={0} replayToken={index} tempo={tempo} label={t('scan.turnLabel')} />
    </div>
  )
}
```

- [ ] **Step 5: Typecheck**

Run: `npm run typecheck`
Expected: prints nothing.

- [ ] **Step 6: Commit**

```bash
git add src/screens/scan/useFaceSampler.ts src/screens/scan/GuideGrid.tsx src/screens/scan/FaceChips.tsx src/screens/scan/TurnHint.tsx
git commit -m "feat: add guide grid, face chips, turn hint and frame sampler for scanning"
```

---

### Task 13: Scan screen

The screen has four phases:
- **intro:** says what will happen and that the video never leaves the device, how to hold the cube, "Turn on camera", and "Enter colors by hand". The camera is only requested after the user presses the button.
- **starting:** the camera is opening ("Starting the camera…").
- **live:** the video (mirrored for the front camera) with the guide grid, "Face N of 6", the hint for this face and the 3D turn hint, a live issue message (`aria-live`), "Capture now", "Switch camera", and the face chips. A face is captured on its own once the frame is clear and steady for 500 ms; each capture is announced to screen readers.
- **error:** a plain-language message (`role="alert"`) for denied, no camera, camera busy, insecure page, unsupported browser or unknown; "Try again" where that could help; and "Enter colors by hand" as the primary button.

When all six faces are in, it classifies them, loads the result into the solve store and opens `/check`. "Exit" asks first if any face was captured. The camera stops when the screen closes.

This task also points Home's main button at `/scan`.

**Files:**
- Create: `src/screens/Scan.tsx`
- Modify: `src/App.tsx`, `src/screens/Home.tsx`, `src/App.test.tsx`
- Test: `src/screens/Scan.test.tsx`

- [ ] **Step 1: Write the failing test `src/screens/Scan.test.tsx`**

The test mocks the frame loop, so it can push samples straight into the screen, and the camera, so `openCamera` resolves to a fake stream.

```tsx
import { act, screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cameraAvailability, openCamera } from '../camera/camera'
import type { Color, Face } from '../cube/types'
import { useScanStore } from '../store/scan-store'
import { useSolveStore } from '../store/solve-store'
import { renderAt } from '../test/render'
import { fakeScan } from '../test/vision-fakes'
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

function cellsOf(face: Face, extra: Partial<CellSample> = {}): CellSample[] {
  return SAMPLES[face].map((rgb) => ({ rgb, lab: rgbToLab(rgb), glare: 0, spread: 2, ...extra }))
}

let clock = 0
/** Shows a face to the "camera" and holds it steady long enough to be captured. */
function holdSteady(face: Face) {
  act(() => sampler.push!(cellsOf(face), (clock += 1000)))
  act(() => sampler.push!(cellsOf(face), (clock += STEADY_MS)))
}

const routes = (
  <>
    <Route path="/scan" element={<Scan />} />
    <Route path="/check" element={<p>check page</p>} />
    <Route path="/enter" element={<p>enter page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

async function startCamera() {
  const view = renderAt('/scan', routes)
  await view.user.click(screen.getByRole('button', { name: 'Turn on camera' }))
  await screen.findByLabelText('Camera view with a 3 by 3 guide grid')
  return view
}

describe('Scan', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.mocked(openCamera).mockResolvedValue(fakeStream)
    vi.mocked(cameraAvailability).mockReturnValue('ok')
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

  it('won’t capture the same face twice', async () => {
    await startCamera()
    holdSteady('F')
    holdSteady('F')
    expect(screen.getByText(/Got that face/)).toBeInTheDocument()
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
})
```

- [ ] **Step 2: Update the Home test in `src/App.test.tsx`**

Replace the `'home has one primary action that leads to color entry'` test with:

```tsx
  it('home has one primary action that leads to scanning', () => {
    renderAt('/', appRoutes)
    expect(screen.getByRole('heading', { level: 1, name: 'Solve your cube, one move at a time' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Solve my cube' })).toHaveAttribute('href', '/scan')
  })
```

- [ ] **Step 3: Run them to make sure they fail**

Run: `npx vitest run src/screens/Scan.test.tsx src/App.test.tsx`
Expected: FAIL. `Failed to resolve import "./Scan"`, and the Home link still points at `/enter`.

- [ ] **Step 4: Create `src/screens/Scan.tsx`**

```tsx
import { Camera, SwitchCamera, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { cameraAvailability, openCamera, stopStream, type CameraFacing } from '../camera/camera'
import { cameraErrorKind, type CameraErrorKind } from '../camera/errors'
import type { Face } from '../cube/types'
import { useScanStore } from '../store/scan-store'
import { useSettings } from '../store/settings-store'
import { useSolveStore } from '../store/solve-store'
import { createSteadyTracker, frameIssue, type FrameIssue } from '../vision/auto-capture'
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

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const trackerRef = useRef(createSteadyTracker())
  const [phase, setPhase] = useState<Phase>('intro')
  const [error, setError] = useState<CameraErrorKind>('unknown')
  const [mirrored, setMirrored] = useState(true)
  const [cells, setCells] = useState<CellSample[] | null>(null)
  const [issue, setIssue] = useState<FrameIssue | 'hold' | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [exitOpen, setExitOpen] = useState(false)

  const face = nextFace(captures)
  const capturedCenters = useMemo(() => Object.values(captures).map((colors) => rgbToLab(colors[4])), [captures])
  const anyCaptured = capturedCenters.length > 0

  // Every visit starts a fresh scan. The camera is always switched off when leaving.
  useEffect(() => {
    resetScan()
    return () => stopStream(streamRef.current)
  }, [resetScan])

  const start = useCallback(async (want: CameraFacing) => {
    const availability = cameraAvailability()
    if (availability !== 'ok') {
      setError(availability)
      setPhase('error')
      return
    }
    setPhase('starting')
    stopStream(streamRef.current)
    streamRef.current = null
    try {
      const stream = await openCamera(want)
      streamRef.current = stream
      // Laptop webcams often don't report a facing mode; they face the user.
      const reported = stream.getVideoTracks()[0]?.getSettings().facingMode
      setMirrored(reported ? reported === 'user' : want === 'user')
      setPhase('live')
    } catch (err) {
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
      setAnnouncement(t('scan.captured', { face: t(`faces.${target}`) }))
    },
    [capture, t],
  )

  const handleCells = useCallback(
    (frame: CellSample[], now: number) => {
      setCells(frame)
      if (!face) return
      const problem = frameIssue(frame, capturedCenters)
      if (problem) {
        trackerRef.current.reset()
        setIssue(problem)
        return
      }
      setIssue('hold')
      if (trackerRef.current.push(frame.map((c) => c.lab), now)) takeFace(face, frame)
    },
    [face, capturedCenters, takeFace],
  )

  useFaceSampler(videoRef, phase === 'live' && face !== null, handleCells)

  // All six faces in: read the colors and move on to checking them.
  useEffect(() => {
    if (phase !== 'live' || SCAN_ORDER.some((f) => !captures[f])) return
    stopStream(streamRef.current)
    streamRef.current = null
    const { stickers, unsure } = classifyCube(captures as FaceSamples)
    loadScan(stickers, unsure)
    navigate('/check')
  }, [phase, captures, loadScan, navigate])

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
          <p className="mt-3 text-ink-muted">{t('scan.hold')}</p>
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
                aria-label={t('scan.videoLabel')}
                className={`h-full w-full object-cover ${mirrored ? '-scale-x-100' : ''}`}
              />
              {phase === 'live' && <GuideGrid cells={cells && toDisplayOrder(cells, mirrored)} steady={issue === 'hold'} />}
              {phase === 'starting' && (
                <p className="absolute inset-0 flex items-center justify-center font-bold text-surface">{t('scan.starting')}</p>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => face && cells && takeFace(face, cells)} disabled={!face || !cells}>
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
                <p className="font-mono font-bold">{t('scan.progress', { current: SCAN_ORDER.indexOf(face) + 1 })}</p>
                <p className="font-heading text-2xl font-bold">{t(`scan.hint.${face}`)}</p>
                <TurnHint face={face} />
              </>
            )}
            <p aria-live="polite" className="min-h-[1lh] font-bold">
              {issue ? t(`scan.issue.${issue}`) : ''}
            </p>
            <p aria-live="polite" className="sr-only">
              {announcement}
            </p>
            <FaceChips captured={captures} current={face} onRetake={retake} />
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
```

- [ ] **Step 5: Add the `/scan` route in `src/App.tsx`**

Below `const GuidedSolve = lazy(() => import('./screens/GuidedSolve'))`, add:

```tsx
const Scan = lazy(() => import('./screens/Scan'))
```

Inside `<Route element={<FocusLayout />}>`, above the `check` route, add:

```tsx
      <Route path="scan" element={<Scan />} />
```

The focus routes now read:

```tsx
    <Route element={<FocusLayout />}>
      <Route path="scan" element={<Scan />} />
      <Route path="check" element={<EnterColors variant="check" />} />
      <Route path="enter" element={<EnterColors />} />
      <Route path="solve" element={<GuidedSolve />} />
      <Route path="solved" element={<Solved />} />
    </Route>
```

- [ ] **Step 6: Point Home at the scanner in `src/screens/Home.tsx`**

Change the primary button's target from `/enter` to `/scan`:

```tsx
        <ButtonLink to="/scan" className="mt-8 w-full sm:w-auto">
```

- [ ] **Step 7: Run them to make sure they pass**

Run: `npx vitest run src/screens/Scan.test.tsx src/App.test.tsx && npm run typecheck`
Expected: PASS, 14 tests in 2 files (Scan 10, App 4); the typecheck prints nothing.

- [ ] **Step 8: Run the whole unit suite**

Run: `npm test`
Expected: PASS, 28 test files, 167 tests.

- [ ] **Step 9: Commit**

```bash
git add src/screens/Scan.tsx src/screens/Scan.test.tsx src/App.tsx src/App.test.tsx src/screens/Home.tsx
git commit -m "feat: add camera scan screen with auto-capture and hand-entry fallback"
```

---

### Task 14: End-to-end test with a fake camera

`e2e/fake-camera.ts` replaces `navigator.mediaDevices.getUserMedia` before the page loads with a 640×480 canvas stream. The test calls `showFace(page, 'GGGGGGGGG')` to hold a face inside the guide square, drawn with slightly warm camera colors and dark gaps between stickers. Nothing about the app changes for the test: it samples, checks, waits for steady and classifies exactly as it does with a real camera.

The first test in `e2e/solve.spec.ts` used to click Home's main button and expect `/enter`. That button now goes to `/scan`, which the new scan test covers, so the hand-entry test starts at `/enter` directly.

**Files:**
- Create: `e2e/fake-camera.ts`, `e2e/scan.spec.ts`
- Modify: `e2e/solve.spec.ts`

- [ ] **Step 1: Run the existing e2e suite to see the break**

Run: `npm run e2e`
Expected: FAIL. "hand-entered scramble is solved step by step" times out expecting `/enter` (on desktop and phone), because Home now links to `/scan`.

- [ ] **Step 2: Update `e2e/solve.spec.ts`**

In `'hand-entered scramble is solved step by step'`, delete these three lines and the blank line after them, so the test goes straight to ``await page.goto(`/enter?state=${SCRAMBLED}`)``:

```ts
  await page.goto('/')
  await page.getByRole('link', { name: 'Solve my cube' }).click()
  await expect(page).toHaveURL(/\/enter$/)
```

- [ ] **Step 3: Create `e2e/fake-camera.ts`**

```ts
import type { Page } from '@playwright/test'

/** Sticker colors as a phone camera sees them under a slightly warm bulb. */
const CAMERA_RGB: Record<string, [number, number, number]> = {
  W: [226, 214, 190],
  Y: [232, 196, 40],
  R: [188, 30, 36],
  O: [240, 100, 30],
  B: [26, 70, 150],
  G: [28, 150, 76],
}

/**
 * Replaces getUserMedia with a 640×480 canvas stream. The test calls
 * `window.__qcFakeCamera.show('GGGGGGGGG')` to hold a face (9 letters, facelet
 * order) inside the guide grid, or `show(null)` for an empty dark frame.
 * With `deny: true` the camera request fails as if the person said no.
 */
export async function installFakeCamera(page: Page, { deny = false } = {}) {
  await page.addInitScript(
    ({ deny, colors }) => {
      const W = 640
      const H = 480
      let letters: string | null = null
      let canvas: HTMLCanvasElement | null = null

      function draw() {
        const ctx = canvas!.getContext('2d')!
        ctx.fillStyle = 'rgb(28, 26, 24)'
        ctx.fillRect(0, 0, W, H)
        if (!letters) return
        // Same square the app samples: 60% of the short side, centered.
        const size = Math.round(Math.min(W, H) * 0.6)
        const x0 = Math.round((W - size) / 2)
        const y0 = Math.round((H - size) / 2)
        const cell = size / 3
        ctx.fillStyle = 'rgb(12, 12, 12)'
        ctx.fillRect(x0, y0, size, size)
        for (let i = 0; i < 9; i++) {
          const [r, g, b] = colors[letters[i]]
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`
          ctx.fillRect(x0 + (i % 3) * cell + 4, y0 + Math.floor(i / 3) * cell + 4, cell - 8, cell - 8)
        }
      }

      Object.defineProperty(window, '__qcFakeCamera', {
        value: {
          show(next: string | null) {
            letters = next
          },
        },
      })

      navigator.mediaDevices.getUserMedia = async () => {
        if (deny) throw new DOMException('Permission denied', 'NotAllowedError')
        canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        draw()
        setInterval(draw, 50)
        return canvas.captureStream(20)
      }
    },
    { deny, colors: CAMERA_RGB },
  )
}

export async function showFace(page: Page, letters: string | null) {
  await page.evaluate((next) => {
    ;(window as unknown as { __qcFakeCamera: { show(l: string | null): void } }).__qcFakeCamera.show(next)
  }, letters)
}
```

- [ ] **Step 4: Create `e2e/scan.spec.ts`**

```ts
import { expect, test } from '@playwright/test'
import { installFakeCamera, showFace } from './fake-camera'

const SCRAMBLED = 'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB'
const FACE_BASE = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 } as const
const SCAN_ORDER = ['F', 'R', 'B', 'L', 'U', 'D'] as const
const FACE_NAME = { U: 'Top', R: 'Right', F: 'Front', D: 'Bottom', L: 'Left', B: 'Back' } as const

test('a cube scanned with the camera is checked, then solved', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await installFakeCamera(page)

  await page.goto('/')
  await page.getByRole('link', { name: 'Solve my cube' }).click()
  await expect(page).toHaveURL(/\/scan$/)
  await page.getByRole('button', { name: 'Turn on camera' }).click()
  await expect(page.getByLabel('Camera view with a 3 by 3 guide grid')).toBeVisible()

  for (const [i, face] of SCAN_ORDER.entries()) {
    if (i < 5) await expect(page.getByText(`Face ${i + 1} of 6`, { exact: true })).toBeVisible()
    await showFace(page, SCRAMBLED.slice(FACE_BASE[face], FACE_BASE[face] + 9))
    if (i < 5) await expect(page.getByText(`${FACE_NAME[face]}: scanned`, { exact: true })).toBeAttached()
  }

  await expect(page).toHaveURL(/\/check$/)
  await expect(page.getByRole('heading', { name: 'Check the colors' })).toBeVisible()
  await expect(page.getByText('Looks like a real cube. Ready to solve!')).toBeVisible()
  await expect(page.getByTestId('unsure-badge')).toHaveCount(0)
  await page.getByRole('button', { name: 'Solve it' }).click()

  await expect(page).toHaveURL(/\/solve$/, { timeout: 20_000 })
  await expect(page.getByText(/^Move 1 of \d+$/)).toBeVisible()
  expect(errors).toEqual([])
})

test('a blocked camera falls back to entering colors by hand', async ({ page }) => {
  await installFakeCamera(page, { deny: true })
  await page.goto('/scan')
  await page.getByRole('button', { name: 'Turn on camera' }).click()
  await expect(page.getByRole('alert')).toContainText('allowed to use the camera')
  await page.getByRole('link', { name: 'Enter colors by hand' }).click()
  await expect(page).toHaveURL(/\/enter$/)
  await expect(page.getByRole('heading', { name: 'Enter your cube’s colors' })).toBeVisible()
})
```

- [ ] **Step 5: Run the e2e suite**

Run: `npm run e2e`
Expected: PASS, 10 tests (5 tests × desktop and phone), in about 20 s.

- [ ] **Step 6: Typecheck (it covers `e2e/` too)**

Run: `npm run typecheck`
Expected: prints nothing.

- [ ] **Step 7: Commit**

```bash
git add e2e/fake-camera.ts e2e/scan.spec.ts e2e/solve.spec.ts
git commit -m "test: add end-to-end scan test with a fake camera stream"
```

---

### Task 15: Scanning on a phone over HTTPS

Phones on the local network open the dev server at `http://192.168.x.x:5173`. That isn't a secure context, so the browser gives it no camera, and the Scan screen correctly shows the "secure (https) page" message. `npm run dev:phone` serves the same app over HTTPS with a self-signed certificate. It's only on for that script, so `npm run dev`, the unit tests and Playwright are unchanged.

**Files:**
- Modify: `package.json`, `vite.config.ts`

- [ ] **Step 1: Install the plugin**

Run: `npm install -D @vitejs/plugin-basic-ssl@2.3.0`
Expected: npm reports the package added; `package.json` gains `"@vitejs/plugin-basic-ssl": "^2.3.0"` in `devDependencies`.

- [ ] **Step 2: Add the script to `package.json`**

In `"scripts"`, after `"dev": "vite",`, add:

```json
    "dev:phone": "vite --host",
```

- [ ] **Step 3: Replace `vite.config.ts`**

Keep the object form: `vitest.full.config.ts` passes this config to `mergeConfig`.

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

/** `npm run dev:phone` serves over HTTPS so phones on the local network may use the camera. */
const phone = process.env.npm_lifecycle_event === 'dev:phone'

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(phone ? [basicSsl()] : [])],
  worker: { format: 'es' },
  optimizeDeps: { include: ['cubejs'] },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
```

- [ ] **Step 4: Check that nothing else changed**

Run: `npm run typecheck && npm test`
Expected: the typecheck prints nothing; PASS, 28 test files, 167 tests.

Run: `npm run dev`, open `http://localhost:5173/scan`, then stop the server.
Expected: plain HTTP, the scan intro shows.

- [ ] **Step 5: Check it on a phone**

Run: `npm run dev:phone`
Expected: the `Network:` line starts with `https://`. Open it on a phone on the same Wi-Fi, accept the certificate warning, open "Solve my cube", press "Turn on camera" and allow it. The preview appears with the guide grid and live color dots. Stop the server.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vite.config.ts
git commit -m "chore: add HTTPS dev server for camera testing on phones"
```

---

### Task 16: Real cubes: fixtures, accuracy and timing

This is the spec's phase 2 "done when": fixture accuracy targets met, and scanning a real cube takes under 60 s on 2 phones and 1 laptop. It's hands-on, so do it with real cubes and real devices.

**Files:**
- Create: `src/vision/fixtures/real/*.json` (12 files)
- Modify, only if a target is missed: `src/vision/color.ts` (`LIGHTNESS_WEIGHT`, `CHROMA_WEIGHT`), `src/vision/classify.ts` (`UNSURE_RATIO`), `src/vision/auto-capture.ts` (thresholds)

- [ ] **Step 1: Record 12 scans (72 faces)**

Follow `src/vision/fixtures/real/README.md`. Cover:

| Device | Camera | Light | Scans |
|---|---|---|---|
| Android phone (Chrome) | back | daylight, warm bulb | 2 |
| Android phone (Chrome) | front | cool LED, dim | 2 |
| iPhone (Safari) | back | daylight, warm bulb | 2 |
| iPhone (Safari) | front | cool LED, dim | 2 |
| Laptop (Chrome or Safari) | built-in | daylight, warm bulb, cool LED, dim | 4 |

Use at least 3 different cubes across the 12 scans (stickered and stickerless if you have both). Time each scan with a stopwatch from pressing "Turn on camera" to the Check colors screen, and write the times down.

- [ ] **Step 2: Run the real-scan tests**

Run: `npx vitest run src/vision/real-fixtures.test.ts`
Expected: PASS, 25 tests (1 + 12 nearest-center + 12 classifier).

- [ ] **Step 3: If a classifier test fails, tune, then re-check everything**

Look at which stickers are wrong:

Run: `npx vitest run src/vision/real-fixtures.test.ts --reporter=verbose`

- Red/orange or white/yellow mix-ups in warm light: lower `CHROMA_WEIGHT` in `src/vision/color.ts` in steps of 0.05, then `LIGHTNESS_WEIGHT`.
- Wrong stickers that weren't marked unsure: raise `UNSURE_RATIO` in `src/vision/classify.ts` in steps of 0.05 (the user then sees more `?` marks, which is better than a wrong cube).

After each change, run: `npx vitest run src/vision`
Expected: PASS for every file, both the synthetic lighting presets and the real scans. A change that fixes a real scan but breaks a synthetic preset isn't done.

- [ ] **Step 4: If scans take 60 s or more, find out where the time goes**

Retry the slow device while watching the hint under the video. If it keeps saying "Hold still…", raise `STEADY_DISTANCE` in `src/vision/auto-capture.ts` from 8 to 10. If it keeps saying the face doesn't fit, raise `SPREAD_LIMIT` from 18 to 22. If it keeps saying "Too much shine", the light is the problem, not the code; note it. Re-run `npx vitest run src/vision` after any change.
Expected: every scan in your notes finishes in under 60 s.

- [ ] **Step 5: Commit**

```bash
git add src/vision
git commit -m "test: add real scan fixtures from 2 phones and 1 laptop"
```

Put the scan times (device, camera, light, seconds) in the commit message body.

---

### Task 17: Full checks

- [ ] **Step 1: Unit tests, typecheck and e2e**

Run: `npm test && npm run typecheck && npm run e2e`
Expected: PASS, 28 test files and 191 tests (167 + the 24 real-scan cases from Task 16); the typecheck prints nothing; e2e 10 passed.

- [ ] **Step 2: Full solver property test**

Run: `npm run test:solver-full`
Expected: PASS, including "solves 1000 random cubes in 22 moves or fewer" (about 1–2 minutes).

- [ ] **Step 3: Production build**

Run: `npm run build && npm run preview -- --port 4173`, open `http://localhost:4173/scan`, scan a real cube with the laptop camera, and solve it.
Expected: the Scan screen loads as its own chunk, the camera works on `localhost`, and the guided solve opens from Check colors. Confirm the "Download scan data" button is *not* shown (production build). Stop the preview server.

- [ ] **Step 4: Accessibility pass on the Scan and Check screens**

Check on a phone (portrait and landscape, 375 px wide) and with a screen reader (VoiceOver or TalkBack):
- Every button is at least 44 px and reachable by keyboard; focus is visible.
- Each capture is announced ("Front face captured."), and so are the live issue hints.
- The face chips read "Front: scanned" / "Right: not yet", not just a color.
- On Check colors, an unsure sticker reads "Row 1, column 1: blue, not sure".
- With "Reduce motion" turned on, the turn hint jumps straight to the end instead of animating (`CubePlayer` already does this).

Note any problem as a bug for this branch before finishing.

---

## Done when

- `npm test`, `npm run typecheck`, `npm run e2e` and `npm run test:solver-full` all pass.
- The 12 real scans in `src/vision/fixtures/real/` meet the spec targets: at least 95% of stickers right by nearest center, and 100% right after balanced assignment.
- Scanning a real cube, from "Turn on camera" to Check colors, takes under 60 s on 2 phones and 1 laptop (spec phase 2 "done when").
- With the camera blocked, missing or on a non-secure page, the user gets a plain message and can enter the colors by hand in one tap.

## Later plans (not in this one)

- "Something's off" during a guided solve: rescan from the current state (spec section 13).
- Detecting the cube without the guide grid, using an Apache-licensed detector (spec section 5, optional scan upgrade).
- Phase 3: Teach me (LBL solver with stages), mode picker, history, Supabase accounts.
- Phase 4: timer spike, then the camera timer or tap timer.
- Phase 5: PWA, offline, SEO, analytics, launch.

## Self-review

**Spec coverage (sections 3, 5, 11, 12 and the brief):**
- Camera permission, and falling back to hand entry: Tasks 6 and 13 (intro before asking; six error kinds; "Enter colors by hand" in the intro and as the primary button on errors), Task 14 e2e "a blocked camera falls back to entering colors by hand".
- Face capture guide overlay: Tasks 6 (`gridRect`, `grabGrid`) and 12 (`GuideGrid`, live dots, steady border), Task 13 (hints, turn hint, progress).
- Color classification that copes with lighting: Tasks 1–5. Median of the inner 50% (step 1 of the spec), CIELAB (2), center anchors (3), balanced assignment (4), unsure (5), glare check (6), with six synthetic lighting presets.
- Front-camera mirroring, with tests for both cameras: Task 2 (`toDisplayOrder` tests), Task 13 (mirrored preview from `facingMode`, raw frame sampled), Task 13 test "switches between the front and back cameras".
- Other color schemes: Task 4 (labels from centers' faces).
- Review screen: Task 10 (Check colors with `?` marks, fix by tapping, Scan again).
- Classifier unit tests: Tasks 1–5 and 9; real fixtures and spec targets: Tasks 9 and 16.
- E2E with a fake camera stream: Task 14.
- Phase 2 "done when" (targets, <60 s on 2 phones and 1 laptop): Task 16.
- Deviations from the spec are listed at the top, each with a reason.

**Placeholders:** none. Every step that changes code shows the code, and every run step has a command and the expected result. Task 16's fixture files are recorded data, not code, and the README says exactly how to make them.

**Type consistency:** `Rgb`/`Lab` (Task 1) are used by `CellSample` (Task 2), `FaceSamples`/`Classification` (Task 4), the scan store's `captures` (Task 8) and `ScanFixture` (Task 9). `CameraFacing` (Task 6) is used by the settings store (Task 8), `ScanFixture` (Task 9) and the Scan screen (Task 13). `FrameIssue` (Task 5) matches the `scan.issue.*` keys (Task 7) plus `hold`. `SCAN_ORDER`/`SCAN_TURNS` (Task 11) drive `FaceChips`, `TurnHint` (Task 12) and the Scan screen (Task 13). `loadScan(stickers, unsure)` and `unsure` (Task 8) are what the Scan screen writes and the Check colors screen reads (Tasks 10, 13).
