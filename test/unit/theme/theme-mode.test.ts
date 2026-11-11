import { storage } from '@bcbp-solutions-fzc-llc/frontend-sdk/storage'
import { describe, expect, it } from 'vitest'
import {
  applyAppTheme,
  applyThemeMode,
  logoThemeFromAppTheme,
  readStoredAppTheme,
  readStoredThemeMode,
  showAppTheme,
  toggleThemeMode,
} from '../../../src/shared/ui/theme/themeMode'
import {
  daysRemaining,
  deadlineLabel,
  formatWhen,
  lifecycleTone,
} from '../../../src/presentation/components/ui'

describe('themeMode', () => {
  it('reads and applies stored themes', () => {
    const store = storage('tenders')
    expect(readStoredAppTheme()).toBe('light')
    expect(readStoredThemeMode()).toBe('light')
    store.set('themeMode', 'dark')
    expect(readStoredThemeMode()).toBe('dark')
    store.set('themeMode', 'nope')
    expect(readStoredThemeMode()).toBe('light')
    store.set('appTheme', 'dark')
    expect(readStoredAppTheme()).toBe('dark')
    showAppTheme('cupcake')
    expect(document.documentElement.dataset.theme).toBe('cupcake')
    expect(store.get('appTheme')).toBe('dark')
    applyAppTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(store.get('appTheme')).toBe('light')
    expect(store.get('themeMode')).toBe('light')
    applyThemeMode('dark')
    expect(readStoredThemeMode()).toBe('dark')
    applyAppTheme('cupcake')
    expect(store.get('appTheme')).toBe('cupcake')
    expect(store.get('themeMode')).toBe('dark')
    expect(toggleThemeMode('dark')).toBe('light')
    expect(logoThemeFromAppTheme('dark')).toBe('dark')
    expect(logoThemeFromAppTheme('cupcake')).toBe('light')
  })
})

describe('tender ui helpers', () => {
  it('formats deadlines and lifecycle tones', () => {
    expect(formatWhen('not-a-date')).toBe('not-a-date')
    expect(lifecycleTone('Awarded')).toBe('green')
    expect(lifecycleTone('Withdrawn')).toBe('red')
    expect(lifecycleTone('Bid preparation')).toBe('blue')
    expect(lifecycleTone('Intake')).toBe('amber')
    expect(lifecycleTone('Other')).toBe('neutral')

    const future = new Date(Date.now() + 3 * 86_400_000).toISOString()
    expect(deadlineLabel(future)).toMatch(/d .+ remaining|Due today/)
    const past = new Date(Date.now() - 2 * 86_400_000).toISOString()
    expect(deadlineLabel(past)).toMatch(/overdue/)
    expect(deadlineLabel('bad')).toBe('bad')

    const now = new Date(2026, 9, 20).getTime()
    expect(daysRemaining('2026-10-25', now)).toBe('5 Days Remaining')
    expect(daysRemaining('2026-10-01', now)).toBe('0 Days Remaining')
    expect(daysRemaining('bad', now)).toBe('bad')
  })
})
