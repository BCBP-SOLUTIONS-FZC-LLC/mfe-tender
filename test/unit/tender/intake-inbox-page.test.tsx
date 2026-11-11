import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serviceUnavailable } from '../../fixtures/problem'
import { overrides, renderAt } from '../../fixtures/list-pages'

vi.mock('../../../src/app/providers/composition', async (importOriginal) =>
  (await import('../../fixtures/repo-overrides')).withOverrides(await importOriginal()),
)

afterEach(() => {
  overrides.repo = {}
})

const INBOX = '/t/demo/tenders/intake'

/** The package buttons in the inbox list, by label. */
function pkg(label: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(label) })
}

async function opened() {
  await screen.findByRole('heading', { name: 'Enquiry Package #781', level: 2 })
}

describe('intake inbox (C2)', () => {
  it('shows loading, then the first package with its documents and extraction steps', async () => {
    renderAt(INBOX)
    expect(screen.getByText('Loading intake…')).toBeInTheDocument()
    await opened()
    expect(screen.getByText('Pending Review (3)')).toBeInTheDocument()
    expect(screen.getByText('Uploaded Documents (14)')).toBeInTheDocument()
    expect(screen.getByText(/Doc-6\.pdf…/)).toBeInTheDocument()
    expect(screen.getByText(/Risks\s+In Progress/)).toBeInTheDocument()
    expect(screen.getByText(/Documents\s+✓/)).toBeInTheDocument()
  })

  it('selects another package and accepts it with an edited classification', async () => {
    renderAt(INBOX)
    await opened()
    fireEvent.click(pkg('Enquiry Package #803'))
    expect(screen.getByRole('heading', { name: 'Enquiry Package #803', level: 2 })).toBeInTheDocument()
    expect(screen.getByText('Consultancy')).toBeInTheDocument()
    expect(screen.getByText(/Deadlines\s*$/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Edit Classification' }))
    fireEvent.change(screen.getByLabelText('Tender Type'), { target: { value: 'Supply only' } })
    fireEvent.change(screen.getByLabelText('Regime'), { target: { value: 'Defence' } })
    fireEvent.click(screen.getByRole('button', { name: 'Done editing' }))
    expect(screen.queryByLabelText('Tender Type')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByText('Accepted Enquiry Package #803 as Supply only / Defence.')).toBeInTheDocument()
    expect(within(pkg('Enquiry Package #803')).getByText('Accepted')).toBeInTheDocument()
    expect(screen.getByText('Pending Review (2)')).toBeInTheDocument()
  })

  it('requires a reason to reject, then rejects', async () => {
    renderAt(INBOX)
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    expect(screen.getByText('Rejection requires a mandatory reason.')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Explain why this enquiry is rejected…'), {
      target: { value: 'Outside our sectors' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    expect(screen.getByText('Rejected Enquiry Package #781: Outside our sectors')).toBeInTheDocument()
    expect(within(pkg('Enquiry Package #781')).getByText('Rejected')).toBeInTheDocument()
  })

  it('keeps decisions after the page is opened again', async () => {
    const first = renderAt(INBOX)
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(within(pkg('Enquiry Package #781')).getByText('Accepted')).toBeInTheDocument()
    first.unmount()

    renderAt(INBOX)
    expect(await screen.findByText('Pending Review (2)')).toBeInTheDocument()
    expect(within(pkg('Enquiry Package #781')).getByText('Accepted')).toBeInTheDocument()
  })

  it('accepts the first package with its own classification when the page is opened again', async () => {
    const first = renderAt(INBOX)
    await opened()
    fireEvent.click(pkg('Enquiry Package #803'))
    fireEvent.change(screen.getByPlaceholderText('Explain why this enquiry is rejected…'), { target: { value: 'Duplicate' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    first.unmount()

    renderAt(INBOX)
    await opened()
    expect(screen.getByText('Open Procurement')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(
      screen.getByText('Accepted Enquiry Package #781 as Open Procurement / Public Sector Procurement.'),
    ).toBeInTheDocument()
  })

  it('refuses to accept or reject a package already decided', async () => {
    renderAt(INBOX)
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByText('This package has already been accepted or rejected.')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Explain why this enquiry is rejected…'), { target: { value: 'Late' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    expect(screen.getByText('This package has already been accepted or rejected.')).toBeInTheDocument()
    expect(within(pkg('Enquiry Package #781')).getByText('Accepted')).toBeInTheDocument()
  })

  it('needs a classification and a regime to accept', async () => {
    overrides.repo = {
      listIntake: () =>
        overrides.real!.listIntake().map((item) => ({ ...item, proposedClassification: '', proposedRegime: '' })),
    }
    renderAt(INBOX)
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByText('Choose a tender type and a regime before accepting.')).toBeInTheDocument()
  })

  it('says so when there are no packages', async () => {
    overrides.repo = { listIntake: () => [] }
    renderAt(INBOX)
    expect(await screen.findByText('Select an enquiry package.')).toBeInTheDocument()
    expect(screen.getByText('Pending Review (0)')).toBeInTheDocument()
  })

  it('reports a failed load and loads again on retry', async () => {
    overrides.repo = {
      listIntake: () => {
        throw serviceUnavailable()
      },
    }
    renderAt(INBOX)
    expect(await screen.findByRole('alert')).toHaveTextContent('Intake packages could not be loaded.')
    expect(screen.queryByText('Loading intake…')).not.toBeInTheDocument()
    expect(screen.queryByText('Select an enquiry package.')).not.toBeInTheDocument()

    overrides.repo = {}
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await opened()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
