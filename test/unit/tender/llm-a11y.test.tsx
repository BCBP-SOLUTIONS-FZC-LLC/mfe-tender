// WCAG 2.1 A/AA structure (names, labels, roles, headings, ids) of the LLM states, with axe-core. These states need
// use:ai-drafting, which the standalone page in test/browser (anonymous) never has, so they are checked here. happy-dom
// has no layout, so colour contrast is not measured: the colours are the shared tokens test/browser already checks.
import { fireEvent, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { registerNavigator } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { MOCK_DOCUMENTS } from '../../../src/infrastructure/api/tender-fixtures'
import AccessPage from '../../../src/presentation/pages/tender/AccessPage'
import DeliverablesPage from '../../../src/presentation/pages/tender/DeliverablesPage'
import DocumentsPage from '../../../src/presentation/pages/tender/DocumentsPage'
import GapsPage from '../../../src/presentation/pages/tender/GapsPage'
import KeyInformationPage from '../../../src/presentation/pages/tender/KeyInformationPage'
import { fakeRepository, renderPage, tenderDetail } from '../../fixtures/workspace-pages'

async function violations(): Promise<string[]> {
  const result = await axe.run(document.body, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  })
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
}

describe('LLM states: axe-core structure', () => {
  it('C4 with a held, a quarantined and a partly read document', async () => {
    renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => MOCK_DOCUMENTS }) })
    await screen.findAllByText('Retry processing')
    expect(await violations()).toEqual([])
  })

  it('C4 with a proposed role waiting for confirmation', async () => {
    renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => [] }) })
    fireEvent.change(await screen.findByLabelText('Choose a document to upload'), { target: { files: [new File(['Bill of quantities'], 'BoQ.txt', { type: 'text/plain' })] } })
    await screen.findByText('Choose the role for BoQ.txt')
    expect(await violations()).toEqual([])
  })

  it('C5 with suggestions, the quality notice and a selected value with its sources', async () => {
    renderPage(<KeyInformationPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Re-extract with AI' }))
    await screen.findAllByText('Suggested:')
    fireEvent.click(screen.getAllByRole('button', { name: 'Submission deadline' })[0]!)
    await screen.findByLabelText('Sources')
    expect(await violations()).toEqual([])
  })

  it('C8 with the roll-up, the section chips and the Generate dialog open', async () => {
    registerNavigator(vi.fn())
    renderPage(<DeliverablesPage />)
    fireEvent.click(within((await screen.findByRole('heading', { name: 'Technical Proposal' })).closest('section') as HTMLElement).getByRole('button', { name: 'Generate whole Deliverable' }))
    await screen.findByText('Missing documents: Bill of quantities')
    expect(await violations()).toEqual([])
  })

  it('C12 with a gap found by the AI pre-check', async () => {
    renderPage(<GapsPage />)
    await screen.findByText('Found by: AI pre-check')
    expect(await violations()).toEqual([])
  })

  it('C16 with the AI access diagnosis', async () => {
    renderPage(<AccessPage />, { tender: tenderDetail('tnd-1001', { restricted: true }) })
    await screen.findByText('Diagnostic — not the source of truth')
    expect(await violations()).toEqual([])
  })
})
