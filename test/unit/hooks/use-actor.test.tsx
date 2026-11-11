// useActorName: the audit name for the signed-in user (name, else email, else the catalog's "User"),
// and the theme toggle in both directions.
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SessionUser } from '@bcbp-solutions-fzc-llc/frontend-sdk/auth'
import { newId, useActorName } from '../../../src/shared/hooks/useActor'
import { toggleThemeMode } from '../../../src/shared/ui/theme/themeMode'

const fake = vi.hoisted(() => ({ user: undefined as SessionUser | undefined }))

vi.mock('@bcbp-solutions-fzc-llc/frontend-sdk/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@bcbp-solutions-fzc-llc/frontend-sdk/react')>()
  return { ...actual, useCurrentUser: () => fake.user }
})

afterEach(() => {
  fake.user = undefined
})

describe('useActorName', () => {
  it('prefers the name, then the email, then the catalog default', () => {
    fake.user = { sub: 'u1', name: 'Alex Doe', email: 'alex@example.com' }
    expect(renderHook(() => useActorName()).result.current).toBe('Alex Doe')
    fake.user = { sub: 'u1', email: 'alex@example.com' }
    expect(renderHook(() => useActorName()).result.current).toBe('alex@example.com')
    fake.user = undefined
    expect(renderHook(() => useActorName()).result.current).toBe('User')
  })

  it('makes prefixed client ids', () => {
    expect(newId('grant')).toMatch(/^grant-[0-9a-f]{8}$/)
  })
})

describe('toggleThemeMode', () => {
  it('flips light and dark', () => {
    expect(toggleThemeMode('light')).toBe('dark')
    expect(toggleThemeMode('dark')).toBe('light')
  })
})
