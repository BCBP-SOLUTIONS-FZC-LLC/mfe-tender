// Critical journeys of the standalone tenders page in a real browser (production build).
// The page is anonymous: the signed-out banner is shown. The host's contract stays in web-shell.
import { expect, test, type Page } from '@playwright/test'

const APP = process.env.BROWSER_APP_URL
if (!APP) throw new Error('test/browser: BROWSER_APP_URL is unset. global-setup starts the server (test/browser/README.md).')

function watch(page: Page): { violations: string[]; foreign: string[] } {
  const violations: string[] = []
  const foreign: string[] = []
  const origin = new URL(APP!).origin
  page.on('console', (msg) => {
    if (/content security policy/i.test(msg.text())) violations.push(msg.text())
  })
  page.on('request', (request) => {
    const url = request.url()
    if (url.startsWith('data:')) return
    if (new URL(url).origin !== origin) foreign.push(url)
  })
  return { violations, foreign }
}

test('lists tenders under the document policy and says the page is signed out', async ({ page }) => {
  const seen = watch(page)
  const fonts: string[] = []
  page.on('response', (response) => {
    if (/\.woff2?(\?|$)/.test(new URL(response.url()).pathname)) fonts.push(new URL(response.url()).pathname)
  })
  const response = await page.goto(`${APP}/tenders`)
  expect(response?.headers()['content-security-policy'] ?? '').toContain("default-src 'self'")
  expect(response?.headers()['x-frame-options'] ?? '').toBe('DENY')
  await expect(page.getByRole('heading', { name: /All tenders/ })).toBeVisible()
  await expect(page.getByText('T-482')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('signed out')
  expect(fonts.length, 'self-hosted font files').toBeGreaterThan(0)
  expect(fonts.filter((path) => !path.startsWith('/assets/'))).toEqual([])
  expect(seen.foreign, 'third-party requests').toEqual([])
  expect(seen.violations, 'CSP console reports').toEqual([])
})

test('reloads the intake route and its scripts stay root-absolute', async ({ page }) => {
  const seen = watch(page)
  const scripts: string[] = []
  page.on('response', (response) => {
    if (response.url().includes('.js')) scripts.push(new URL(response.url()).pathname)
  })
  await page.goto(`${APP}/tenders/intake`)
  await expect(page.getByRole('heading', { name: /Intake inbox/ })).toBeVisible()
  expect(scripts.filter((path) => path.startsWith('/tenders/'))).toEqual([])
  expect(seen.violations, 'CSP console reports').toEqual([])
})

test('an unknown path returns to the tender list', async ({ page }) => {
  await page.goto(`${APP}/not-a-page`)
  await expect(page).toHaveURL(/\/tenders$/)
  await expect(page.getByRole('heading', { name: /All tenders/ })).toBeVisible()
})
