// Critical journeys of the standalone tenders page in a real browser (production build).
// Standalone there is no shell: the user is anonymous, so the signed-out banner is shown.
// The host's contract (this remote mounted inside web-shell) stays in web-shell's browser suite.
import { expect, test } from '@playwright/test'

test('lists tenders and says the page is signed out', async ({ page }) => {
  await page.goto('/tenders')
  await expect(page.getByRole('heading', { name: /All tenders/ })).toBeVisible()
  await expect(page.getByText('T-482')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('signed out')
})

test('reloads the intake route and its scripts stay root-absolute', async ({ page }) => {
  const scripts: string[] = []
  page.on('response', (response) => {
    if (response.url().includes('.js')) scripts.push(new URL(response.url()).pathname)
  })
  await page.goto('/tenders/intake')
  await expect(page.getByRole('heading', { name: /Intake inbox/ })).toBeVisible()
  expect(scripts.filter((path) => path.startsWith('/tenders/'))).toEqual([])
})

test('an unknown path returns to the tender list', async ({ page }) => {
  await page.goto('/not-a-page')
  await expect(page).toHaveURL(/\/tenders$/)
  await expect(page.getByRole('heading', { name: /All tenders/ })).toBeVisible()
})
