// Clarifications, decisions, deliverables and gaps: refused actions, empty registers and rows with
// optional fields missing, as the fixture never shows them.
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ClarificationItem, DecisionItem, GapItem } from '../../../src/domain/entities/tender'
import { MOCK_CLARIFICATIONS, MOCK_DECISIONS, MOCK_GAPS } from '../../../src/infrastructure/api/tender-fixtures'
import ClarificationsPage from '../../../src/presentation/pages/tender/ClarificationsPage'
import DecisionsPage from '../../../src/presentation/pages/tender/DecisionsPage'
import DeliverablesPage from '../../../src/presentation/pages/tender/DeliverablesPage'
import GapsPage from '../../../src/presentation/pages/tender/GapsPage'
import { fakeRepository, renderPage } from '../../fixtures/workspace-pages'

describe('ClarificationsPage', () => {
  it('refuses an empty question and an empty response', async () => {
    const { telemetry } = renderPage(<ClarificationsPage />)
    await screen.findAllByRole('button', { name: 'Select' })
    fireEvent.click(screen.getByRole('button', { name: 'Raise' }))
    expect(screen.getByText('Question text is required.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('clarification_draft', 'failure')
    fireEvent.click(screen.getByRole('button', { name: 'Record response' }))
    expect(screen.getByText('Select a row and enter the client response.')).toBeInTheDocument()
  })

  it('selects the only row of a one-row register', async () => {
    const only: ClarificationItem = { ...MOCK_CLARIFICATIONS[0]!, clientResponse: undefined, linkedGap: undefined }
    renderPage(<ClarificationsPage />, { repository: fakeRepository({ clarifications: () => [only] }) })
    expect(await screen.findByText(only.raisingDepartment, { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('Pending', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('—', { selector: 'dd' })).toBeInTheDocument()
  })

  it('accepts only an answered clarification, and opens the next round on a follow-up', async () => {
    const asked: ClarificationItem = {
      id: 'clr-a',
      question: 'Site visit date?',
      raisingDepartment: 'Legal',
      round: 1,
      issuedDate: '2026-11-02',
      responseStatus: 'Sent',
    }
    const { telemetry } = renderPage(<ClarificationsPage />, { repository: fakeRepository({ clarifications: () => [asked] }) })
    expect(await screen.findByText('Sent')).toBeInTheDocument()
    expect(screen.queryByText('2026-11-02')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByText("Record the client's response before accepting it.")).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('clarification_accept', 'failure')

    fireEvent.change(screen.getByLabelText('Client response'), { target: { value: ' 14 November ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Record response' }))
    expect(screen.getByText('Responded')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('clarification_respond', 'success')
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByText('Accepted')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('clarification_accept', 'success')

    fireEvent.click(screen.getByRole('button', { name: 'Follow-up round' }))
    expect(screen.getByText('Follow-up')).toBeInTheDocument()
    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('clarification_follow_up', 'success')
  })

  it('does nothing on accept or follow-up with an empty register', async () => {
    renderPage(<ClarificationsPage />, { repository: fakeRepository({ clarifications: () => [] }) })
    expect(await screen.findByText('Select a clarification.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    fireEvent.click(screen.getByRole('button', { name: 'Follow-up round' }))
    expect(screen.queryByText(/Accepted|Opened follow-up/)).not.toBeInTheDocument()
  })
})

describe('DecisionsPage', () => {
  const untyped: DecisionItem = { ...MOCK_DECISIONS[1]!, id: 'dec-3', kind: undefined, decision: 'Scope Agreed' }
  const rows = [...MOCK_DECISIONS, untyped]

  it('filters by type, stage and decider, and a row without a kind files under its decision', async () => {
    renderPage(<DecisionsPage />, { repository: fakeRepository({ decisions: () => rows }) })
    expect(await screen.findByText('Bid Decision Approved')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Scope Agreed' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Decision type'), { target: { value: 'Scope Agreed' } })
    expect(screen.queryByText('Bid Decision Approved')).not.toBeInTheDocument()
    expect(screen.getAllByText('Scope Agreed').length).toBeGreaterThan(1)

    fireEvent.change(screen.getByLabelText('Decision type'), { target: { value: 'all' } })
    fireEvent.change(screen.getAllByLabelText('Stage')[0]!, { target: { value: 'Bid/No-Bid' } })
    expect(screen.getByText('Bid Decision Approved')).toBeInTheDocument()
    expect(screen.queryByText('Workflow Changed')).not.toBeInTheDocument()

    fireEvent.change(screen.getAllByLabelText('Stage')[0]!, { target: { value: 'all' } })
    fireEvent.change(screen.getAllByLabelText('Decider')[0]!, { target: { value: 'Admin' } })
    expect(screen.queryByText('Bid Decision Approved')).not.toBeInTheDocument()
    expect(screen.getByText('Workflow Changed')).toBeInTheDocument()
  })

  it('records who entered a decision made by someone else', async () => {
    renderPage(<DecisionsPage />)
    await screen.findByText('Bid Decision Approved')
    fireEvent.change(screen.getByPlaceholderText(/e\.g\./i), { target: { value: 'Go to bid' } })
    fireEvent.change(screen.getAllByLabelText('Decider')[1]!, { target: { value: 'Bid Board' } })
    fireEvent.change(screen.getByLabelText('Required rationale'), { target: { value: 'Strategic' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create decision' }))
    expect(screen.getByText(/By: Bid Board/)).toHaveTextContent(/By: Bid Board · recorded by /)
  })

  it('refuses a decision without decider and rationale', async () => {
    const { telemetry } = renderPage(<DecisionsPage />)
    await screen.findByText('Bid Decision Approved')
    fireEvent.click(screen.getByRole('button', { name: 'Create decision' }))
    expect(screen.getByText('Decision, decider and rationale are required.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('decision_record', 'failure')
  })
})

describe('DeliverablesPage', () => {
  it('refuses an abandon without a reason, then cancels it', async () => {
    const { telemetry } = renderPage(<DeliverablesPage />)
    fireEvent.click((await screen.findAllByRole('button', { name: 'Abandon' }))[0]!)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm abandon' }))
    expect(screen.getByText('Abandon requires a reason.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('deliverable_abandon', 'failure')
    fireEvent.change(screen.getByPlaceholderText('Reason…'), { target: { value: 'typed' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('button', { name: 'Confirm abandon' })).not.toBeInTheDocument()
  })
})

describe('GapsPage', () => {
  const bare: GapItem = {
    ...MOCK_GAPS[0]!,
    id: 'gap-bare',
    linkedField: undefined,
    linkedClarification: undefined,
    evidenceHistory: undefined,
  }

  it('selects a clicked row, and shows dashes and no history for a bare gap', async () => {
    renderPage(<GapsPage />, { repository: fakeRepository({ gaps: () => [MOCK_GAPS[0]!, bare] }) })
    fireEvent.click(await screen.findByText('gap-bare'))
    expect(screen.getAllByText('—', { selector: 'dd' })).toHaveLength(2)
    expect(screen.getByText('No history yet')).toBeInTheDocument()
  })

  it('needs a note for an outcome that requires one, and shows the note when given', async () => {
    const { telemetry } = renderPage(<GapsPage />, { repository: fakeRepository({ gaps: () => [bare] }) })
    await screen.findByText('gap-bare')
    fireEvent.change(screen.getByLabelText('Resolution outcome'), { target: { value: 'Provide information' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply resolution' }))
    expect(screen.getByText('This outcome requires a source note or assumption.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('gap_resolve', 'failure')
    fireEvent.change(screen.getByPlaceholderText('Required detail for outcome…'), { target: { value: 'From addendum 4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply resolution' }))
    expect(screen.getByText('gap-bare: Provide information — From addendum 4')).toBeInTheDocument()
  })

  it('does nothing when there is no gap to resolve', async () => {
    const { telemetry } = renderPage(<GapsPage />, { repository: fakeRepository({ gaps: () => [] }) })
    expect(await screen.findByText('Select a gap.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apply resolution' }))
    expect(telemetry.recordAction).not.toHaveBeenCalled()
  })
})
