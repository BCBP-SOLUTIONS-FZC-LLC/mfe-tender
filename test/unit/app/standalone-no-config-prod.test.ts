// A production standalone page whose /config/runtime.json is missing. The page never starts SDK
// logging; since SDK 1.0.0-alpha.6 the logger itself writes warn and error to the console while
// logging is off, in every environment, so a bad mount still leaves a trace and src/ has no console
// call of its own. See standalone-config.test.ts for why this is beforeAll.
import { beforeAll, describe, expect, it, vi } from 'vitest'

const seen: { environment?: string; warnings: string[] } = { warnings: [] }

beforeAll(async () => {
  vi.stubEnv('DEV', false)
  vi.stubGlobal('fetch', async () => new Response('not found', { status: 404 }))
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  // Imported after stubbing: FALLBACK_ENVIRONMENT reads import.meta.env.DEV when the module loads.
  const { startStandalone } = await import('../../../src/app/bootstrap/standalone')
  const { getIdentity } = await import('@bcbp-solutions-fzc-llc/frontend-sdk/core')
  await startStandalone()
  seen.environment = getIdentity()?.environment
  seen.warnings = warn.mock.calls.map((c) => String(c[0]))
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('production standalone page without a runtime config', () => {
  it('runs as the fallback environment of a build, prod', () => {
    expect(seen.environment).toBe('prod')
  })

  it('warns on the console once, through the SDK logger (no second copy from src/)', () => {
    const lines = seen.warnings.filter((w) => w.includes('runtime config unavailable; logout returns to the page root'))
    expect(lines).toHaveLength(1)
  })
})
