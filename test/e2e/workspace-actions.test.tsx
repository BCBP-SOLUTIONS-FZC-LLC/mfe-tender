import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'

function go(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/t/:slug/tenders/*" element={<App userLabel="Admin" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('workspace actions', { timeout: 20_000 }, () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('covers overview authorized actions', () => {
    go('/t/demo/tenders/tnd-1001')
    fireEvent.click(screen.getByRole('button', { name: 'Assign workflow' }))
    expect(screen.getByText(/Workflow assignment/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Restrict tender' }))
    expect(screen.getByText(/Restriction flow → see Restrictions/)).toBeInTheDocument()
    fireEvent.change(screen.getByDisplayValue('Select…'), { target: { value: 'Awarded' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save outcome' }))
    expect(screen.getByText(/Outcome recorded: Awarded/)).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText(/Withdrawal reason/), {
      target: { value: 'Client cancelled' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw tender' }))
    expect(screen.getByText(/Withdrawal requested/)).toBeInTheDocument()
  })

  it('covers key information corrections', () => {
    go('/t/demo/tenders/tnd-1001/key-information')
    fireEvent.change(screen.getByLabelText('Group'), {
      target: { value: 'Correspondence' },
    })
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]!)
    fireEvent.change(screen.getByPlaceholderText('Value'), { target: { value: 'Updated contact' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Mark N/A' })[0]!)
    expect(screen.getByText(/Marked kti-.*not applicable/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Re-extract' })[0]!)
    expect(screen.getByText(/Re-extraction queued/)).toBeInTheDocument()
  })

  it('covers stages overrides and deliverable abandon', () => {
    go('/t/demo/tenders/tnd-1001/stages')
    fireEvent.click(screen.getAllByRole('button', { name: 'Manage' })[2]!)
    fireEvent.click(screen.getByRole('button', { name: 'Preview Steps' }))
    expect(screen.getByText(/Step preview/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start workflow' }))
    expect(screen.getByText(/Started workflow/)).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Senior Counsel'), {
      target: { value: 'S. Chen' },
    })
    fireEvent.change(screen.getByLabelText(/^Reason$/), {
      target: { value: 'Coverage for leave' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Apply override' }))
    expect(screen.getByText(/Override applied/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Deliverables' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Open Sections' })[0]!)
    expect(screen.getByText(/mock deep link/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Request generation' })[0]!)
    expect(screen.getByText(/Automated generation requested/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Abandon' })[0]!)
    fireEvent.change(screen.getByPlaceholderText('Reason…'), {
      target: { value: 'Out of scope' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm abandon' }))
    expect(screen.getByText(/abandoned/)).toBeInTheDocument()
  })

  it('covers clarifications, decisions, access and submission download', () => {
    go('/t/demo/tenders/tnd-1001/clarifications')
    fireEvent.change(screen.getByLabelText('Question'), {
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
    fireEvent.click(screen.getAllByRole('button', { name: 'Download' })[0]!)
    expect(screen.getByText(/Download started/)).toBeInTheDocument()
  })

  it('covers list new enquiry and theme controls', () => {
    go('/t/demo/tenders')
    fireEvent.click(screen.getByRole('button', { name: /\+ Upload Enquiry/i }))
    expect(screen.getByText(/Enquiry upload dialog ready/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Choose theme' }))
    expect(screen.getByRole('listbox', { name: 'Themes' })).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('option')[0]!)
  })

  it('covers quarantined replace and risk validation paths', async () => {
    go('/t/demo/tenders/tnd-1001/documents')
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
    expect(screen.getByText(/replaced and re-queued/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Risk & Bid' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit Decision' }))
    expect(screen.getByText(/explicitly choose/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'No-Bid' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit Decision' }))
    expect(screen.getByText(/Rationale and named decider/)).toBeInTheDocument()
  })
})
