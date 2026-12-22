import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'

function go(path: string) {
  return render(
    <MemoryRouter basename="/t/demo" initialEntries={[path]}>
      <Routes>
        <Route path="/tenders/*" element={<App userLabel="Admin" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('workspace actions', { timeout: 20_000 }, () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('covers overview authorized actions', async () => {
    go('/t/demo/tenders/tnd-1001')
    fireEvent.click(await screen.findByRole('button', { name: 'Assign workflow' }))
    expect(screen.getByText('Workflow assignment')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save workflow' }))
    expect(screen.getByText(/Workflow assigned: Government Tender Review V5/)).toBeInTheDocument()
    fireEvent.change(screen.getByDisplayValue('Select…'), { target: { value: 'Awarded' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save outcome' }))
    expect(screen.getByText(/Outcome recorded: Awarded/)).toBeInTheDocument()
    expect(screen.getByText('Awarded', { selector: 'strong' })).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText(/Withdrawal reason/), {
      target: { value: 'Client cancelled' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw tender' }))
    expect(screen.getByText(/Withdrawal requested/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Restrict tender' }))
    expect(await screen.findByRole('heading', { name: 'Restriction & Access' })).toBeInTheDocument()
  })

  it('covers key information corrections', async () => {
    go('/t/demo/tenders/tnd-1001/key-information')
    fireEvent.change(await screen.findByLabelText('Group'), {
      target: { value: 'Correspondence' },
    })
    fireEvent.click((await screen.findAllByRole('button', { name: 'Edit' }))[0]!)
    fireEvent.change(screen.getByPlaceholderText('Value'), { target: { value: 'Updated contact' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Mark N/A' })[0]!)
    expect(screen.getByText(/Marked kti-.*not applicable/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Re-extract' })[0]!)
    expect(screen.getByText(/Re-extraction queued/)).toBeInTheDocument()
  })

  it('covers stages overrides and deliverable abandon', async () => {
    go('/t/demo/tenders/tnd-1001/stages')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Manage' }))[2]!)
    // The picker lists the active workflows; the one needing attention cannot be picked.
    const picker = await screen.findByLabelText('Workflow')
    expect(screen.queryByRole('option', { name: /Technical Deep Dive/ })).not.toBeInTheDocument()
    expect(screen.getByText('Open in designer')).toBeInTheDocument()
    fireEvent.change(picker, { target: { value: 'wf-government-review' } })
    expect((await screen.findAllByText(/Legal Review/)).length).toBeGreaterThan(0)
    expect((await screen.findAllByText(/Tender Management, Reviewer/)).length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByRole('button', { name: 'Change' })[0]!)
    fireEvent.change(await screen.findByLabelText('Person for Legal Review'), { target: { value: 'u-Civil Lead' } })
    expect(await screen.findByText('Changed to Civil Lead')).toBeInTheDocument()
    expect(screen.getByText('Starting is not live yet: nothing is sent to the workflow engine.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start workflow' }))
    expect(screen.getByText(/Started Government Tender Review on Drafting \(not sent to the workflow engine\). Steps given to someone else: 1\./)).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Senior Counsel'), {
      target: { value: 'S. Chen' },
    })
    fireEvent.change(screen.getByLabelText(/^Reason$/), {
      target: { value: 'Coverage for leave' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Apply override' }))
    expect(screen.getByText(/Override applied/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Deliverables' }))
    fireEvent.click((await screen.findAllByRole('button', { name: 'Open Sections' }))[0]!)
    expect(screen.getByText(/mock deep link/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Generate whole Deliverable' })[0]!)
    expect(await screen.findByText('What each section needs before the AI writes it')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Abandon' })[0]!)
    fireEvent.change(screen.getByPlaceholderText('Reason…'), {
      target: { value: 'Out of scope' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm abandon' }))
    expect(screen.getByText(/abandoned/)).toBeInTheDocument()
  })

  it('covers clarifications, decisions, access and submission download', async () => {
    go('/t/demo/tenders/tnd-1001/clarifications')
    fireEvent.change(await screen.findByLabelText('Question'), {
      target: { value: 'Confirm night works?' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Raise' }))
    expect(screen.getByText(/Clarification clr-/)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Select' })[0]!)
    fireEvent.change(screen.getByLabelText('Client response'), {
      target: { value: 'Yes with notice' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Record response' }))
    expect(screen.getByText(/Response recorded/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByText(/Accepted clr-/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Follow-up round' }))
    expect(screen.getByText(/Opened follow-up/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Decisions' }))
    fireEvent.change(screen.getByPlaceholderText('e.g. Bid'), { target: { value: 'Proceed' } })
    fireEvent.change(screen.getAllByLabelText('Decider')[1]!, { target: { value: 'Admin' } })
    fireEvent.change(screen.getByLabelText('Required rationale'), {
      target: { value: 'Ready' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create decision' }))
    expect(screen.getByText('Decision recorded.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Restrictions' }))
    fireEvent.change(screen.getByPlaceholderText('email@example.com'), {
      target: { value: 'new.user@bcbp.example' },
    })
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Temporary access' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(screen.getByText('Grant added.')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Revoke' })[0]!)
    expect(screen.getByText(/Revoked access/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Submission Record' }))
    fireEvent.click((await screen.findAllByRole('button', { name: 'Download' }))[0]!)
    expect(screen.getByText(/Download started/)).toBeInTheDocument()
  })

  it('covers list new enquiry', async () => {
    go('/t/demo/tenders')
    fireEvent.click(await screen.findByRole('button', { name: /\+ Upload Enquiry/i }))
    expect(screen.getByText(/Enquiry upload dialog ready/)).toBeInTheDocument()
  })

  it('covers quarantined replace and risk validation paths', async () => {
    go('/t/demo/tenders/tnd-1001/documents')
    // Several documents are quarantined in the fixtures (one per Ingestion reason): replace the first.
    fireEvent.click((await screen.findAllByRole('button', { name: 'Replace file' }))[0]!)
    fireEvent.change(screen.getByLabelText('Choose the replacement file'), {
      target: { files: [new File(['clean'], 'Clean-scan.pdf', { type: 'application/pdf' })] },
    })
    expect(await screen.findByText(/replaced and re-queued/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Risk & Bid' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit Decision' }))
    expect(screen.getByText(/explicitly choose/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'No-Bid' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit Decision' }))
    expect(screen.getByText('A decision rationale is required.')).toBeInTheDocument()
  })
})
