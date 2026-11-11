import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { storage } from '@bcbp-solutions-fzc-llc/frontend-sdk/storage'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { useDraft } from '../../../src/shared/hooks/useDraft'

const saves: (() => void)[] = []
vi.mock('@bcbp-solutions-fzc-llc/frontend-sdk/react', async (original) => ({
  ...(await original<object>()),
  useBeforeAuthRedirect: (save: () => void) => {
    saves.push(save)
  },
}))

const session = () => storage('tenders', { area: 'session' })
const redirect = () => saves.at(-1)?.()

function inTender(tenderId: string) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[`/tenders/${tenderId}`]}>
      <Routes>
        <Route path="/tenders/:tenderId" element={children} />
      </Routes>
    </MemoryRouter>
  )
}

describe('useDraft', () => {
  it('saves the value before a redirect and restores it once, scoped to the tender', () => {
    const first = renderHook(() => useDraft('bid.rationale', ''), { wrapper: inTender('t-1') })
    act(() => first.result.current[1]('Strong fit'))
    redirect()
    expect(session().get('draft.t-1.bid.rationale')).toBe('Strong fit')
    first.unmount()

    const other = renderHook(() => useDraft('bid.rationale', ''), { wrapper: inTender('t-2') })
    expect(other.result.current[0]).toBe('')
    other.unmount()

    const restored = renderHook(() => useDraft('bid.rationale', ''), { wrapper: inTender('t-1') })
    expect(restored.result.current[0]).toBe('Strong fit')
    expect(session().get('draft.t-1.bid.rationale')).toBeUndefined()
  })

  it('stores nothing when the field is untouched, and keys outside a tender by name alone', () => {
    const { result } = renderHook(() => useDraft('intake.rejectReason', ''), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    })
    redirect()
    expect(session().get('draft.intake.rejectReason')).toBeUndefined()
    act(() => result.current[1]('Duplicate package'))
    redirect()
    expect(session().get('draft.intake.rejectReason')).toBe('Duplicate package')
  })
})
