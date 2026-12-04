// Critical journeys of the standalone tenders page in a real browser (production build).
// The page is anonymous and draws no frame (web-shell does). The host's contract stays in web-shell.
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

test('lists tenders under the document policy, with no frame of its own', async ({ page }) => {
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
  // No sidebar, header search, user menu, theme picker or sign-out: the shell's frame owns them.
  await expect(page.getByRole('button', { name: 'Choose theme' })).toHaveCount(0)
  await expect(page.getByRole('searchbox', { name: 'Search tenders' })).toHaveCount(0)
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

// The read-only BPMN progress graph (bpmn-js, a lazy chunk) under the document policy `style-src 'self'`: it must
// draw, mark the steps, keep the bpmn.io watermark visible, and raise no CSP violation in any engine (LLD §15 item 24).
test('draws the run progress graph under the document policy with the watermark visible', async ({ page }) => {
  const seen = await watch(page)
  await page.goto(`${APP}/tenders/tnd-1001/stages`)
  const graph = page.getByRole('img', { name: /Progress of Government Tender Review/ })
  await expect(graph).toBeVisible()
  await expect(graph.locator('svg .djs-element').first()).toBeVisible()
  await expect(graph.locator('.run-step-badge', { hasText: 'Current' })).toHaveCount(1)
  await expect(graph.locator('.run-step-badge', { hasText: 'Done' })).toHaveCount(2)
  await expect(graph.locator('.run-step-badge', { hasText: 'Waiting' })).toHaveCount(1)
  const watermark = graph.locator('a.bjs-powered-by')
  await expect(watermark).toBeVisible()
  await expect(watermark).toHaveAttribute('href', 'http://bpmn.io')
  // The same steps as a keyboard-usable list.
  await expect(page.getByRole('button', { name: 'Open task' })).toHaveCount(1)
  expect(await seen.violations(), 'CSP violations').toEqual([])
  expect(seen.foreign, 'requests to other origins').toEqual([])
})

// C7 and C7a: the Stage run page and its activity page are routes of their own, reachable from the Stages tab and by a
// reload of the nested route.
test('opens a Stage run from the Stages tab, then its activity, and survives a reload', async ({ page }) => {
  const seen = await watch(page)
  await page.goto(`${APP}/tenders/tnd-1001/stages`)
  await page.getByRole('link', { name: 'View run' }).first().click()
  await expect(page).toHaveURL(/\/tenders\/tnd-1001\/stages\/st-1$/)
  await expect(page.getByRole('heading', { name: /Qualification/ })).toBeVisible()
  await page.getByRole('link', { name: 'View activity' }).click()
  await expect(page).toHaveURL(/\/stages\/st-1\/activity$/)
  await expect(page.getByText('No activity has been recorded for this run yet.')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: /Qualification/ })).toBeVisible()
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
    ['the stages tab with its progress graph', '/tenders/tnd-1001/stages', 'Stages & Workflows'],
    ['a Stage run page', '/tenders/tnd-1001/stages/st-3', 'Drafting'],
    ['a run activity page', '/tenders/tnd-1001/stages/st-3/activity', 'Drafting'],
  ] as const) {
    test(`${name} has no violations`, async ({ page }) => {
      await page.goto(`${APP}${path}`)
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
      expect(await wcagViolations(page)).toEqual([])
    })
  }

  test('the start preview with a workflow chosen has no violations', async ({ page }) => {
    await page.goto(`${APP}/tenders/tnd-1001/stages`)
    await page.locator('select').filter({ has: page.locator('option', { hasText: 'Choose a workflow' }) }).selectOption({ label: 'Government Tender Review, version 5' })
    // The page is anonymous: it may read the preview, but Change and Start (start:workflows) are not offered.
    await expect(page.getByText('Steps', { exact: true })).toBeVisible()
    await expect(page.getByText(/Tender Management, /).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Change' })).toHaveCount(0)
    expect(await wcagViolations(page)).toEqual([])
  })

  test('the dark theme has no violations', async ({ page }) => {
    await page.goto(`${APP}/tenders`)
    // The shell sets the page theme; the remote's own styles must still pass in dark.
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    expect(await wcagViolations(page)).toEqual([])
  })
})
