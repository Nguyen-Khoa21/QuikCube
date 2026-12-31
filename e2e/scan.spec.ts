import { expect, test } from '@playwright/test'
import { randomBigCube } from '../src/test/vision-fakes'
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

for (const size of [4, 5] as const) {
  test(`a ${size}x${size} is scanned, checked and solved to the end`, async ({ page }) => {
    test.setTimeout(120_000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await installFakeCamera(page)
    const cube = randomBigCube(size, 11).join('')
    const perFace = size * size

    await page.goto('/')
    await page.getByText(`${size}x${size}`, { exact: true }).click()
    await page.getByRole('link', { name: 'Solve my cube' }).click()
    await page.getByRole('button', { name: 'Turn on camera' }).click()
    await expect(page.getByLabel(`Camera view with a ${size} by ${size} guide grid`)).toBeVisible()

    for (const [i, face] of SCAN_ORDER.entries()) {
      const base = 'URFDLB'.indexOf(face) * perFace
      await showFace(page, cube.slice(base, base + perFace))
      if (i < 5) await expect(page.getByText(`${FACE_NAME[face]}: scanned`, { exact: true })).toBeAttached()
    }

    await expect(page).toHaveURL(/\/check$/)
    await expect(page.getByText('Looks like a real cube. Ready to solve!')).toBeVisible()
    await page.getByRole('button', { name: 'Solve it' }).click()

    await expect(page).toHaveURL(/\/solve$/, { timeout: 60_000 })
    await expect(page.getByText('Part 1 of 3: Fill in the centers', { exact: true })).toBeVisible()
    const total = Number((await page.getByText(/^Move 1 of \d+$/).textContent())!.match(/of (\d+)/)![1])
    for (let i = 1; i < total; i++) await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText('Part 3 of 3: Finish it like a 3x3', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('heading', { name: 'Solved!' })).toBeVisible()
    expect(errors).toEqual([])
  })
}

test('a blocked camera falls back to entering colors by hand', async ({ page }) => {
  await installFakeCamera(page, { deny: true })
  await page.goto('/scan')
  await page.getByRole('button', { name: 'Turn on camera' }).click()
  await expect(page.getByRole('alert')).toContainText('allowed to use the camera')
  await page.getByRole('link', { name: 'Enter colors by hand' }).click()
  await expect(page).toHaveURL(/\/enter$/)
  await expect(page.getByRole('heading', { name: 'Enter your cube’s colors' })).toBeVisible()
})
