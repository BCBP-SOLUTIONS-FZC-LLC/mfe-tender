import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import type { TenderAppProps } from '../../src/App'

function renderEmbedded(path: string, props: TenderAppProps = {}) {
  return render(
    <MemoryRouter basename="/t/demo" initialEntries={[path]}>
      <Routes>
        <Route path="/tenders/*" element={<App {...props} />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('tender app flows', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('lists tenders, filters, opens intake, and logs out when embedded', async () => {
    const onLogout = vi.fn()
    renderEmbedded('/t/demo/tenders', {
      userLabel: 'tender.admin@bcbp.example',
      onLogout,
    })

    expect(screen.getByRole('heading', { name: /Tenders\s+All tenders/ })).toBeInTheDocument()
    expect(await screen.findByText('T-482')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Filters/ }))
    fireEvent.change(screen.getByLabelText('Restriction'), { target: { value: 'restricted' } })
    fireEvent.click(screen.getByRole('button', { name: /Apply/ }))
    expect(screen.getByText('T-482')).toBeInTheDocument()
    expect(screen.queryByText('T-483')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /\+ Upload Enquiry/i }))
    expect(screen.getByText(/Enquiry upload dialog ready/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Intake inbox' }))
    expect(screen.getByRole('heading', { name: /Tenders\s+Intake inbox/ })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Accept' })).toBeInTheDocument()
    expect(screen.getAllByText(/Open Procurement/).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByText(/Accepted Enquiry Package/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Enquiry Package #802/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    expect(screen.getByText(/mandatory reason/i)).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText(/Explain why/i), {
      target: { value: 'Incomplete pack' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    expect(screen.getByText(/Rejected Enquiry Package/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))
    expect(onLogout).toHaveBeenCalled()
  }, 20_000)

  it('opens workspace screens from the tender overview', async () => {
    renderEmbedded('/t/demo/tenders/tnd-1001')

    expect(await screen.findByRole('heading', { name: 'Digital Transformation Program' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Tender workspace' })).toBeInTheDocument()

    const paths: [string, RegExp][] = [
      ['Documents', /Documents & Addenda/],
      ['KTI', /Key Tender Information/],
      ['Risk & Bid', /Risk & Bid/],
      ['Stages', /Stages & Workflows/],
      ['Deliverables', /^Deliverables$/],
      ['Gaps', /^Gaps$/],
      ['Clarifications', /Clarification Register/],
      ['Decisions', /^Decisions$/],
      ['Submission Record', /Submission Record/],
      ['Restrictions', /Restriction & Access/],
      ['Activity', /^Activity$/],
    ]

    for (const [link, heading] of paths) {
      fireEvent.click(screen.getByRole('link', { name: link }))
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    }
  }, 40_000)

  it('exercises document upload, risk decision, and gap resolution', async () => {
    renderEmbedded('/t/demo/tenders/tnd-1001/documents')
    await screen.findByRole('button', { name: /Upload \/ Drag & drop/i })
    fireEvent.change(screen.getByLabelText('Choose a document to upload'), {
      target: { files: [new File(['%PDF'], 'Addendum-5.pdf', { type: 'application/pdf' })] },
    })
    expect(await screen.findByText(/Addendum-5.pdf added/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Risk & Bid' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Bid' }))
    fireEvent.change(screen.getByPlaceholderText(/Decision rationale/), {
      target: { value: 'Strategic client' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Submit Decision' }))
    expect(screen.getByText(/Bid recorded/)).toBeInTheDocument()
    // Saved on the tender, so it is still there after leaving the tab and coming back.
    fireEvent.click(screen.getByRole('link', { name: 'Overview' }))
    fireEvent.click(await screen.findByRole('link', { name: 'Risk & Bid' }))
    expect(await screen.findByText('Recorded decision: Bid')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Gaps' }))
    await screen.findByText('G-102')
    fireEvent.change(screen.getByLabelText('Resolution outcome'), { target: { value: 'Re-extract' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply resolution' }))
    expect(screen.getByText(/G-102: Re-extract/)).toBeInTheDocument()
  }, 20_000)

  it('shows not found for an unknown tender id', async () => {
    renderEmbedded('/t/demo/tenders/missing')
    expect(await screen.findByText(/Tender not found/)).toBeInTheDocument()
  })

  it('redirects standalone mode to the demo tenders list', async () => {
    render(<App />)
    expect(await screen.findByRole('heading', { name: /Tenders\s+All tenders/ })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/tenders')
  })

  it('opens a tender from the list in standalone mode', async () => {
    window.history.replaceState({}, '', '/tenders')
    render(<App />)
    expect(await screen.findByRole('heading', { name: /Tenders\s+All tenders/ })).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('link', { name: 'T-482' }))
    expect(await screen.findByRole('heading', { name: 'Digital Transformation Program' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/tenders/tnd-1001')
  })

  it('uses default logout navigation when onLogout is omitted', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/t/demo/tenders' })
    renderEmbedded('/t/demo/tenders')
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))
    // useSignOut rejects without a shell provider; the fallback runs on the rejection. The test
    // platform's runtime config names no auth.signInUrl, so the page reloads at its root.
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/'))
  })
})
