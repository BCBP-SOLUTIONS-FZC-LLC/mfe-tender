// The tender workspace header (app/layouts/TenderWorkspaceLayout.tsx) for a tender that failed to
// load, one the user may not see, and an unrestricted one. The repository is a fake handed in through
// TenderServicesProvider, as app/routes.tsx hands in the real one.
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import TenderWorkspaceLayout from '../../../src/app/layouts/TenderWorkspaceLayout'
import type { TenderRepository } from '../../../src/domain/repositories/tender-repository'
import { fixtureTenderRepository } from '../../../src/infrastructure/api/fixture-tender-repository'
import { fixtureLlm } from '../../../src/infrastructure/api/fixture-llm'
import { TenderServicesProvider } from '../../../src/presentation/features/tender/services'
import { serviceUnavailable } from '../../fixtures/problem'

function renderWorkspace(repository: TenderRepository, tenderId: string) {
  const telemetry = { recordAction: vi.fn(), recordStepUpRequired: vi.fn(), loadStarted: vi.fn(() => vi.fn()), llmCallStarted: vi.fn(() => vi.fn()) }
  return render(
    <TenderServicesProvider services={{ repository, telemetry, llm: fixtureLlm }}>
      <MemoryRouter initialEntries={[`/tenders/${tenderId}`]}>
        <Routes>
          <Route path="/tenders/:tenderId" element={<TenderWorkspaceLayout />}>
            <Route index element={<p>overview page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </TenderServicesProvider>,
  )
}

describe('tender workspace layout', () => {
  it('says the tender failed to load and retries', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let calls = 0
    const repository: TenderRepository = {
      ...fixtureTenderRepository,
      getTender: (id) => {
        calls += 1
        if (calls === 1) throw serviceUnavailable()
        return fixtureTenderRepository.getTender(id)
      },
    }
    renderWorkspace(repository, 'tnd-1001')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Digital Transformation Program' })).toBeInTheDocument()
    vi.restoreAllMocks()
  })

  it('shows the permission state for a tender the user may not see', async () => {
    const repository: TenderRepository = {
      ...fixtureTenderRepository,
      getTender: (id) => {
        const tender = fixtureTenderRepository.getTender(id)
        return tender && { ...tender, permissionDenied: true }
      },
    }
    renderWorkspace(repository, 'tnd-1001')
    expect(await screen.findByText('Access restricted')).toBeInTheDocument()
    expect(screen.queryByText('overview page')).not.toBeInTheDocument()
  })

  it('shows an unrestricted tender as open, without the warning sign', async () => {
    renderWorkspace(fixtureTenderRepository, 'tnd-1002')
    expect(await screen.findByText('overview page')).toBeInTheDocument()
    expect(screen.getByText('Open')).toBeInTheDocument()
    expect(screen.queryByText('⚠️')).not.toBeInTheDocument()
  })
})
