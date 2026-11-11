import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TenderListItem } from '../../../src/domain/entities/tender'
import { VIEWER, startPlatform } from '../../fixtures/platform'
import { serviceUnavailable } from '../../fixtures/problem'
import { overrides, renderAt } from '../../fixtures/list-pages'

vi.mock('../../../src/app/providers/composition', async (importOriginal) =>
  (await import('../../fixtures/repo-overrides')).withOverrides(await importOriginal()),
)

afterEach(() => {
  overrides.repo = {}
  vi.useRealTimers()
})

const LIST = '/t/demo/tenders'

/** The tender rows on the current page, by their T- link. */
function shown(): string[] {
  return screen.queryAllByRole('link', { name: /^(T-|TN-)/ }).map((a) => a.textContent ?? '')
}

async function opened() {
  await screen.findByRole('link', { name: 'T-482' })
}

function openFilters() {
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  return screen.getByRole('dialog', { name: 'Filters' })
}

describe('tender list (C1)', () => {
  it('shows loading, then every tender on one page', async () => {
    renderAt(LIST)
    expect(screen.getByText('Loading tenders…')).toBeInTheDocument()
    await opened()
    expect(shown()).toEqual(['T-482', 'T-483', 'TN-2026-033', 'TN-2026-019'])
    expect(screen.getByText('4 tenders · page 1 of 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '>' })).toBeDisabled()
  })

  it('opens the upload dialog note and bulk assignment for the selection', async () => {
    renderAt(LIST)
    await opened()
    fireEvent.click(screen.getByRole('button', { name: '+ Upload Enquiry' }))
    expect(screen.getByText('Enquiry upload dialog ready (mock).')).toBeInTheDocument()

    const bulk = screen.getByRole('button', { name: 'Bulk assignment' })
    expect(bulk).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select TENDER-2026-00482' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select TN-2026-033' }))
    fireEvent.click(bulk)
    expect(screen.getByText('Bulk assignment opened for 2 tenders (mock).')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select TENDER-2026-00482' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select TN-2026-033' }))
    expect(bulk).toBeDisabled()
  })

  it.each([
    ['aviation', ['T-483']],
    ['tn-2026-019', ['TN-2026-019']],
    ['petrochem', ['TN-2026-019']],
  ])('searches title, reference and client: %s', async (query, expected) => {
    renderAt(LIST)
    await opened()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Smart search' }), { target: { value: query } })
    expect(shown()).toEqual(expected)
  })

  it('says nothing matches', async () => {
    renderAt(LIST)
    await opened()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Smart search' }), { target: { value: 'zzz' } })
    expect(screen.getByText('No tenders match the current filters.')).toBeInTheDocument()
  })

  it('takes the shell header search into the page search', async () => {
    renderAt(LIST)
    await opened()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search tenders' }), { target: { value: 'water' } })
    expect(screen.getByRole('searchbox', { name: 'Smart search' })).toHaveValue('water')
    expect(shown()).toEqual(['TN-2026-033'])
  })

  it.each([
    ['Restricted only', ['T-482', 'TN-2026-019']],
    ['My assignments', ['T-482', 'T-483', 'TN-2026-019']],
    ['Deadline < 14d', ['T-482', 'TN-2026-033']],
    ['All tenders', ['T-482', 'T-483', 'TN-2026-033', 'TN-2026-019']],
  ])('applies the saved view %s', async (view, expected) => {
    // 1 Dec 2026: T-482 is due in 11 days, TN-2026-033 in 1, T-483 in 17, TN-2026-019 is past.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))
    renderAt(LIST)
    await opened()
    fireEvent.change(screen.getByRole('combobox', { name: 'Saved view' }), { target: { value: view } })
    expect(shown()).toEqual(expected)
  })
})

describe('tender list filters', () => {
  it.each([
    ['State', 'Qualification', ['T-483']],
    ['Stage', 'Submission', ['TN-2026-019']],
    ['Client', 'Ministry of Transport', ['T-482']],
    ['Department', 'Water', ['TN-2026-033']],
    ['Owner', 'S. Patel', ['TN-2026-019']],
    ['Restriction', 'open', ['T-483', 'TN-2026-033']],
    ['Restriction', 'restricted', ['T-482', 'TN-2026-019']],
    ['Deadline', '7d', ['TN-2026-033']],
  ])('filters by %s = %s', async (label, value, expected) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))
    renderAt(LIST)
    await opened()
    const drawer = openFilters()
    fireEvent.change(within(drawer).getByLabelText(label), { target: { value } })
    fireEvent.click(within(drawer).getByRole('button', { name: 'Apply' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(shown()).toEqual(expected)
    expect(screen.getByRole('button', { name: /^Filters/ })).toHaveTextContent('1')
  })

  it('clears every filter', async () => {
    renderAt(LIST)
    await opened()
    const drawer = openFilters()
    fireEvent.change(within(drawer).getByLabelText('Client'), { target: { value: 'Airport Authority' } })
    fireEvent.change(within(drawer).getByLabelText('Restriction'), { target: { value: 'open' } })
    expect(shown()).toEqual(['T-483'])
    expect(screen.getByRole('button', { name: /^Filters/ })).toHaveTextContent('2')
    fireEvent.click(within(drawer).getByRole('button', { name: 'Clear' }))
    expect(shown()).toHaveLength(4)
  })

  it('closes on Escape, the backdrop and the close button, and not on other keys', async () => {
    renderAt(LIST)
    await opened()
    openFilters()
    fireEvent.keyDown(document, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Filters/ })).toHaveFocus()

    openFilters()
    fireEvent.click(screen.getByRole('button', { name: 'Close filters' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    openFilters()
    fireEvent.click(screen.getByRole('button', { name: 'Close filters panel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('tender list pages and failures', () => {
  it('pages through more than five tenders', async () => {
    overrides.repo = {
      listTenders: () => {
        const base = overrides.real!.listTenders()
        const extra: TenderListItem[] = [0, 1, 2].map((i) => ({
          ...base[1]!,
          id: `tnd-90${i}`,
          reference: `TN-2026-90${i}`,
          title: `Extra tender ${i}`,
        }))
        return [...base, ...extra]
      },
    }
    renderAt(LIST)
    await opened()
    expect(shown()).toHaveLength(5)
    expect(screen.getByText('7 tenders · page 1 of 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '>' }))
    expect(shown()).toEqual(['TN-2026-901', 'TN-2026-902'])
    expect(screen.getByText('7 tenders · page 2 of 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '>' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: '1' }))
    expect(shown()).toHaveLength(5)
  })

  it('reports a failed load and loads again on retry', async () => {
    overrides.repo = {
      listTenders: () => {
        throw serviceUnavailable()
      },
    }
    renderAt(LIST)
    expect(await screen.findByRole('alert')).toHaveTextContent('Tenders could not be loaded.')
    overrides.repo = {}
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await opened()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('hides upload and bulk assignment from a viewer', async () => {
    const { Wrapper } = startPlatform({ permissions: VIEWER })
    renderAt(LIST, Wrapper)
    await opened()
    expect(screen.queryByRole('button', { name: '+ Upload Enquiry' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bulk assignment' })).not.toBeInTheDocument()
  })
})
