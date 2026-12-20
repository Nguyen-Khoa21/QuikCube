import { expect, test } from '@playwright/test'

const SCRAMBLED = 'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB'

test('hand-entered scramble is solved step by step', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('/')
  await page.getByRole('link', { name: 'Solve my cube' }).click()
  await expect(page).toHaveURL(/\/enter$/)

  await page.goto(`/enter?state=${SCRAMBLED}`)
  await expect(page.getByText('Looks like a real cube. Ready to solve!')).toBeVisible()
  await page.getByRole('button', { name: 'Solve it' }).click()

  await expect(page).toHaveURL(/\/solve$/, { timeout: 20_000 })
  const progress = page.getByText(/^Move 1 of \d+$/)
  await expect(progress).toBeVisible()
  const total = Number((await progress.textContent())!.match(/of (\d+)/)![1])
  expect(total).toBeLessThanOrEqual(22)

  for (let i = 1; i < total; i++) {
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText(`Move ${i + 1} of ${total}`, { exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Done' }).click()

  await expect(page).toHaveURL(/\/solved$/)
  await expect(page.getByRole('heading', { name: 'Solved!' })).toBeVisible()
  await expect(page.getByText(String(total), { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('a sticker can be painted by hand', async ({ page }) => {
  await page.goto('/enter')
  await page.getByRole('button', { name: 'red' }).click()
  const front = page.getByRole('group', { name: 'Front face' })
  await front.getByRole('button', { name: 'Row 1, column 1: blank' }).click()
  await expect(front.getByRole('button', { name: 'Row 1, column 1: red' })).toBeVisible()
  await expect(page.getByText('47 stickers are still blank', { exact: false })).toBeVisible()
})

test('language and theme can be switched', async ({ page }) => {
  await page.goto('/settings')
  await page.getByText('Tiếng Việt', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cài đặt' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await page.getByText('Tối', { exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: 'Cài đặt' })).toBeVisible()
})
