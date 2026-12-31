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
 * `window.__qcFakeCamera.show('GGGGGGGGG')` to hold a face (9, 16 or 25 letters,
 * facelet order) inside the guide grid, or `show(null)` for an empty dark frame.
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
        const n = Math.sqrt(letters.length)
        const cell = size / n
        ctx.fillStyle = 'rgb(12, 12, 12)'
        ctx.fillRect(x0, y0, size, size)
        for (let i = 0; i < n * n; i++) {
          const [r, g, b] = colors[letters[i]]
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`
          ctx.fillRect(x0 + (i % n) * cell + 4, y0 + Math.floor(i / n) * cell + 4, cell - 8, cell - 8)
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
