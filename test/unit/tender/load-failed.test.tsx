import { fireEvent, render, screen } from '@testing-library/react'
import { problemMessage } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { serviceUnavailable } from '../../fixtures/problem'
import { describe, expect, it, vi } from 'vitest'
import { LoadFailed } from '../../../src/presentation/components/ui'

describe('LoadFailed', () => {
  it('shows the message and retries', () => {
    const onRetry = vi.fn()
    render(<LoadFailed message="Tenders could not be loaded." onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Tenders could not be loaded.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('adds the SDK problem text for a problem error', () => {
    const error = serviceUnavailable()
    render(<LoadFailed message="Tender could not be loaded." error={error} onRetry={() => {}} />)
    const text = problemMessage(error)
    expect(text).not.toBe('')
    expect(screen.getByRole('alert')).toHaveTextContent(text)
  })
})
