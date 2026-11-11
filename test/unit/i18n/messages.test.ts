import { initializeI18n, setLocale, t } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { createTestPlatform } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { describe, expect, it } from 'vitest'
import { APP_ID } from '../../../src/shared/constants/app'
import { registerMessages } from '../../../src/infrastructure/configuration/messages'

describe('tender messages', () => {
  it('returns the catalog string', () => {
    expect(t(APP_ID, 'user.default')).toBe('User')
  })

  it('falls back to English in a locale without a catalog', async () => {
    createTestPlatform()
    registerMessages()
    await initializeI18n({ defaultLocale: 'en', supported: ['en', 'ar'] })
    await setLocale('ar')
    expect(t(APP_ID, 'user.default')).toBe('User')
  })
})
