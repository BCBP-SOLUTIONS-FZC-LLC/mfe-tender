// SDK 1.0.0-alpha.6 refuses to run a page as one environment with a config written for another. If
// the page already has an identity (another host script set it) and /config/runtime.json names a
// different environment, startStandalone must still resolve, keep the existing identity, set no
// config and warn, so the page renders and logout reloads the page root. See
// standalone-config.test.ts for why this runs in beforeAll.
import { getIdentity, initializeCore } from '@bcbp-solutions-fzc-llc/frontend-sdk/core'
import { tryGetConfig } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { startStandalone } from '../../../src/app/bootstrap/standalone'

const shipped = JSON.parse(readFileSync(join(__dirname, '../../../public/config/runtime.json'), 'utf8')) as Record<string, unknown>
const seen: { settled?: boolean; environment?: string; config?: unknown; warnings: string[] } = { warnings: [] }

beforeAll(async () => {
  initializeCore({ serviceName: 'mfe-tender', domain: 'portal', environment: 'dev' })
  vi.stubGlobal('fetch', async () =>
    new Response(JSON.stringify({ ...shipped, environment: 'staging' }), { headers: { 'content-type': 'application/json' } }),
  )
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  seen.settled = await startStandalone().then(() => true, () => false)
  seen.environment = getIdentity()?.environment
  seen.config = tryGetConfig()
  seen.warnings = warn.mock.calls.map((c) => c.map(String).join(' '))
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('standalone page whose runtime.json names another environment than the page', () => {
  it('still starts, keeps the page identity and sets no config', () => {
    expect(seen.settled).toBe(true)
    expect(seen.environment).toBe('dev')
    expect(seen.config).toBeUndefined()
  })

  it('warns once that logout returns to the page root', () => {
    expect(seen.warnings.filter((w) => w.includes('runtime config unavailable'))).toHaveLength(1)
  })
})
