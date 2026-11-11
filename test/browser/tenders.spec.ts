// Critical journeys of the standalone tenders page in a real browser (production build).
// The page is anonymous: the signed-out banner is shown. The host's contract stays in web-shell.
import { expect, test, type Page } from '@playwright/test'
import { wcagViolations } from './axe'

const APP = process.env.BROWSER_APP_URL
if (!APP) throw new Error('test/browser: BROWSER_APP_URL is unset. global-setup starts the server (test/browser/README.md).')

type Violation = { directive: string; tag: string; sample: string; source: string }

/**
 * WebKit applies an internal inline style while it creates a native <select>, and its CSP reports that
 * as the page's own `style-src-attr` violation (empty sample, the select as target; Chromium and Firefox
 * report nothing). No style attribute of ours is involved, and the control still works, so exactly this
 * report is excused in WebKit; any other violation, in any engine, fails the test.
 */
function engineQuirk(v: Violation, browserName: string): boolean {
  return browserName === 'webkit' && v.directive === 'style-src-attr' && v.tag === 'SELECT' && v.sample === ''
}

/**
 * Collects CSP violations from the page's `securitypolicyviolation` events (directive, element and
 * sample, which the console text does not give) and requests to other origins.
 */
async function watch(page: Page): Promise<{ violations: () => Promise<Violation[]>; foreign: string[] }> {
  const foreign: string[] = []
  const origin = new URL(APP!).origin
  await page.addInitScript(() => {
    const seen: unknown[] = []
    Object.defineProperty(window, '__cspViolations', { value: seen })
    document.addEventListener('securitypolicyviolation', (e) => {
      seen.push({
        directive: e.violatedDirective,
        tag: e.target instanceof Element ? e.target.tagName : String(e.target),
        sample: e.sample,
        source: `${e.sourceFile}:${e.lineNumber}:${e.columnNumber}`,
      })
    })
  })
  page.on('request', (request) => {
    const url = request.url()
    if (url.startsWith('data:')) return
    if (new URL(url).origin !== origin) foreign.push(url)
  })
  const browserName = page.context().browser()?.browserType().name() ?? ''
  const violations = async () =>
    ((await page.evaluate(() => (window as unknown as { __cspViolations: unknown[] }).__cspViolations)) as Violation[]).filter(
      (v) => !engineQuirk(v, browserName),
    )
  return { violations, foreign }
}

test('lists tenders under the document policy and says the page is signed out', async ({ page }) => {
  const seen = await watch(page)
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
  expect(await seen.violations(), 'CSP violations').toEqual([])
})

test('reloads the intake route and its scripts stay root-absolute', async ({ page }) => {
  const seen = await watch(page)
  const scripts: string[] = []
  page.on('response', (response) => {
    if (response.url().includes('.js')) scripts.push(new URL(response.url()).pathname)
  })
  await page.goto(`${APP}/tenders/intake`)
  await expect(page.getByRole('heading', { name: /Intake inbox/ })).toBeVisible()
  expect(scripts.filter((path) => path.startsWith('/tenders/'))).toEqual([])
  expect(await seen.violations(), 'CSP violations').toEqual([])
})

test('an unknown path returns to the tender list', async ({ page }) => {
  await page.goto(`${APP}/not-a-page`)
  await expect(page).toHaveURL(/\/tenders$/)
  await expect(page.getByRole('heading', { name: /All tenders/ })).toBeVisible()
})

test('opens a tender from the list and moves through its workspace tabs', async ({ page }) => {
  const seen = await watch(page)
  await page.goto(`${APP}/tenders`)
  await page.getByRole('link', { name: 'T-482' }).click()
  await expect(page).toHaveURL(/\/tenders\/tnd-1001$/)
  await expect(page.getByRole('heading', { name: 'Digital Transformation Program' })).toBeVisible()
  const tabs = page.getByRole('navigation', { name: 'Tender workspace' })
  await tabs.getByRole('link', { name: 'Documents' }).click()
  await expect(page).toHaveURL(/\/tenders\/tnd-1001\/documents$/)
  await expect(page.getByRole('heading', { name: 'Documents & Addenda' })).toBeVisible()
  // A reload of a nested workspace route serves the page again (the SPA rule) with its assets.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Documents & Addenda' })).toBeVisible()
  expect(await seen.violations(), 'CSP violations').toEqual([])
})

// WCAG 2.1 A and AA with axe-core (the constitution's accessibility standard), on each main screen,
// the open popups and the dark theme. Any violation fails, with its rule and the failing nodes.
test.describe('WCAG 2.1 AA (axe-core)', () => {
  for (const [name, path, heading] of [
    ['the tender list', '/tenders', /All tenders/],
    ['the intake inbox', '/tenders/intake', /Intake inbox/],
    ['a tender overview', '/tenders/tnd-1001', 'Digital Transformation Program'],
    ['the documents tab', '/tenders/tnd-1001/documents', 'Documents & Addenda'],
  ] as const) {
    test(`${name} has no violations`, async ({ page }) => {
      await page.goto(`${APP}${path}`)
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
      expect(await wcagViolations(page)).toEqual([])
    })
  }

  test('the open user menu and theme picker have no violations', async ({ page }) => {
    await page.goto(`${APP}/tenders`)
    await page.getByRole('button', { name: 'Choose theme' }).click()
    await expect(page.getByRole('menu', { name: 'Themes' })).toBeVisible()
    expect(await wcagViolations(page)).toEqual([])
    await page.keyboard.press('Escape')
    // The anonymous user's menu trigger (its name is the catalogue's default user label).
    await page.locator('[data-user-menu-trigger]').click()
    await expect(page.getByRole('menu')).toBeVisible()
    expect(await wcagViolations(page)).toEqual([])
  })

  test('the dark theme has no violations', async ({ page }) => {
    await page.goto(`${APP}/tenders`)
    await page.getByRole('button', { name: 'Choose theme' }).click()
    await page.getByRole('menuitemradio', { name: 'Dark mode' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    expect(await wcagViolations(page)).toEqual([])
  })
})
