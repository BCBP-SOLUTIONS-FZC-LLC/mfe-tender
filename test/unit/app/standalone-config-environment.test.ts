// SDK 1.0.0-alpha.6: a deployed /config/runtime.json may name its own `environment`, and the standalone
// page then runs as that environment, not the build's fallback (one build for every environment).
// src/standalone.ts loads the file before setting the identity, because the SDK refuses a config whose
// environment differs from an identity already set. See standalone-config.test.ts for beforeAll.
import { getIdentity } from '@bcbp-solutions-fzc-llc/frontend-sdk/core'
import { tryGetConfig } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

const shipped = JSON.parse(readFileSync(join(__dirname, '../../../public/config/runtime.json'), 'utf8')) as Record<string, unknown>
const seen: { environment?: string; config?: string } = {}

beforeAll(async () => {
  vi.stubEnv('DEV', false)
  vi.stubGlobal('fetch', async () =>
    new Response(JSON.stringify({ ...shipped, environment: 'staging' }), { headers: { 'content-type': 'application/json' } }),
  )
  // Imported after stubbing: FALLBACK_ENVIRONMENT (prod in a build) reads import.meta.env.DEV at load.
  const { startStandalone } = await import('../../../src/app/bootstrap/standalone')
  await startStandalone()
  seen.environment = getIdentity()?.environment
  seen.config = tryGetConfig()?.environment
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('standalone page whose runtime.json names its environment', () => {
  it('runs as the file\'s environment, not the build fallback, and keeps the config', () => {
    expect(seen.environment).toBe('staging')
    expect(seen.config).toBe('staging')
  })
})
