import { loadManifest } from '@bcbp-solutions-fzc-llc/frontend-sdk/mfe'
import { createTestPlatform, mockApi } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { APP_ID } from '../../src/shared/constants/app'
import { registerMessages } from '../../src/infrastructure/configuration/messages'

// Permission sets as this remote checks them. Which roles get which permission is web-shell's
// role map (src/platform/permissions.ts); these tests do not copy it, so they cannot drift from it.
type Grant = `${string}:${string}`

/** May view and change tenders, start a Stage's workflow and intervene in a run (a tenant_admin's grants here). */
export const TENDER_ADMIN: readonly Grant[] = [
  'read:tender',
  'update:tender',
  'delete:tender',
  'start:workflows',
  'manage:workflow-runs',
  'use:ai-drafting',
  'read:collection-grants',
]
/** May view tenders, with no writes. */
export const VIEWER: readonly Grant[] = ['read:tender']

/** A fresh SDK runtime (as createTestPlatform) with this remote's messages registered again. */
export function startPlatform(o: Parameters<typeof createTestPlatform>[0] = {}) {
  const platform = createTestPlatform({ permissions: TENDER_ADMIN, ...o, flags: { 'tenders.ai-preview': true, ...o.flags } })
  registerMessages()
  return platform
}

/**
 * Loads web-shell's remote manifest with this remote in it, as the shell does before mounting a
 * remote: the SDK takes the remote's owning domain for its metrics from here.
 */
export async function loadShellManifest(ownerDomain = 'tender_management'): Promise<void> {
  const manifest = { [APP_ID]: { entry: '/remotes/tenders/1.0.0/remoteEntry.js', version: '1.0.0', ownerDomain } }
  mockApi({
    'GET /remotes/manifest.json': new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/json' } }),
  })
  await loadManifest()
}
