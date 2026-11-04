import { describe, expect, it } from 'vitest'
import {
  applyAppTheme,
  applyThemeMode,
  logoThemeFromAppTheme,
  readStoredAppTheme,
  readStoredThemeMode,
  toggleThemeMode,
} from '../../src/theme/themeMode'
import {
  deadlineLabel,
  formatWhen,
  lifecycleTone,
} from '../../src/components/tender/ui'

describe('themeMode', () => {
  it('reads and applies stored themes', () => {
    expect(readStoredAppTheme()).toBe('light')
    localStorage.setItem('bcbp.appTheme', 'dark')
    expect(readStoredAppTheme()).toBe('dark')
    applyAppTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    applyThemeMode('dark')
    expect(readStoredThemeMode()).toBe('dark')
    expect(toggleThemeMode('dark')).toBe('light')
    expect(logoThemeFromAppTheme('dark')).toBe('dark')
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
  })
})
