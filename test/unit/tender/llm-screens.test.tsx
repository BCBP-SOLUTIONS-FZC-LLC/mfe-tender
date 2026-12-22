// The LLM parts of C5, C6, C8, C12 and C16 (LLM spec §5.5, §5.7, C-screens): evidence tiers and roll-ups, re-extraction
// as suggestions, the Deliverable pre-flight and Start, the gap report, and the AI access diagnosis. R&G stands behind
// the LlmPort: the fixture adapter, or a fake that fails, so each state is shown with no service.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { registerNavigator } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { describe, expect, it, vi } from 'vitest'
import type { DeliverableItem, GapItem } from '../../../src/domain/entities/tender'
import type { LlmPort } from '../../../src/domain/repositories/llm-port'
import { createFixtureLlm } from '../../../src/infrastructure/api/fixture-llm'
import { MOCK_DELIVERABLES } from '../../../src/infrastructure/api/tender-fixtures'
import AccessPage from '../../../src/presentation/pages/tender/AccessPage'
import DeliverablesPage from '../../../src/presentation/pages/tender/DeliverablesPage'
import GapsPage from '../../../src/presentation/pages/tender/GapsPage'
import KeyInformationPage from '../../../src/presentation/pages/tender/KeyInformationPage'
import RiskBidPage from '../../../src/presentation/pages/tender/RiskBidPage'
import { rgProblem } from '../../fixtures/problem'
import { VIEWER, startPlatform } from '../../fixtures/platform'
import { fakeRepository, renderPage, tenderDetail } from '../../fixtures/workspace-pages'

const llmWith = (over: Partial<LlmPort>): LlmPort => ({ ...createFixtureLlm(), ...over })
/** The Generate button of one Deliverable's card, once the page has loaded. */
const generateFor = async (name = 'Technical Proposal') => {
  const card = (await screen.findByRole('heading', { name })).closest('section') as HTMLElement
  return within(card).getByRole('button', { name: 'Generate whole Deliverable' })
}
const cardOf = (label: string) => screen.getAllByText(label)[0]!.closest('[data-field]') as HTMLElement

describe('C5 Key Tender Information: provenance and evidence', () => {
  it('shows the evidence tier of each found value, and the source of the one selected', async () => {
    renderPage(<KeyInformationPage />)
    await screen.findByText(/^Submission mechanics \(\d+\)$/)
    expect(screen.getAllByText('Supported').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Partly supported').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Not graded').length).toBeGreaterThan(0)
    fireEvent.click(within(cardOf('Submission deadline')).getByRole('button', { name: 'Submission deadline' }))
    const sources = await screen.findByLabelText('Sources')
    expect(within(sources).getByText('RFP.pdf v3')).toBeInTheDocument()
    expect(within(sources).getByText('page 2, Clause 2.2')).toBeInTheDocument()
    expect(within(sources).getByText(/^Excerpt: …submission deadline is stated in clause 2\.2/)).toBeInTheDocument()
  })

  it('shows no tier and no source for a value that was not found', async () => {
    renderPage(<KeyInformationPage />, {
      repository: fakeRepository({ ktiFields: () => [{ id: 'k', group: 'Commercial terms', label: 'Bid Bond', value: '', outcome: 'Not found', translated: false }] }),
    })
    await screen.findByText('Bid Bond')
    fireEvent.click(within(cardOf('Bid Bond')).getByRole('button', { name: 'Bid Bond' }))
    expect(screen.queryByText('Not graded')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Sources')).not.toBeInTheDocument()
  })
})

describe('C5 Re-extract', () => {
  it('keeps the values, adds the new ones as suggestions, and applies one only when a person accepts it', async () => {
    const { telemetry } = renderPage(<KeyInformationPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Re-extract with AI' }))
    expect(await screen.findAllByText('Suggested:')).toHaveLength(2)
    expect(screen.getByText('New values are suggestions beside the current ones: accept each one you want.')).toBeInTheDocument()
    expect(screen.getByText('Ran with reduced quality')).toBeInTheDocument()
    expect(screen.getByText('Sources were not re-ranked for relevance')).toBeInTheDocument()
    expect(screen.getByText('Revised sample value 1')).toBeInTheDocument()
    expect(within(cardOf('Submission deadline')).getByText('Sample value 1')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('kti_reextract', 'success')

    fireEvent.click(within(cardOf('Submission deadline')).getByRole('button', { name: 'Accept' }))
    expect(await screen.findByText('Submission deadline updated from the suggestion.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('kti_accept_suggestion', 'success')
    expect(within(cardOf('Submission deadline')).getByText('Revised sample value 1')).toBeInTheDocument()
    expect(within(cardOf('Submission deadline')).queryByText('Suggested:')).not.toBeInTheDocument()

    fireEvent.click(within(cardOf('Portal URL')).getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText('Suggested:')).not.toBeInTheDocument()
    expect(within(cardOf('Portal URL')).getByText('Sample value 3')).toBeInTheDocument()
  })

  it('says Re-extracting… on every value while it runs, and does not start a second run', async () => {
    let finish: (v: Awaited<ReturnType<LlmPort['reExtract']>>) => void = () => {}
    const reExtract = vi.fn(() => new Promise<Awaited<ReturnType<LlmPort['reExtract']>>>((r) => (finish = r)))
    renderPage(<KeyInformationPage />, { llm: llmWith({ reExtract }) })
    const button = await screen.findByRole('button', { name: 'Re-extract with AI' })
    fireEvent.click(button)
    expect((await screen.findAllByText('Re-extracting…')).length).toBeGreaterThan(1)
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(reExtract).toHaveBeenCalledTimes(1)
    finish({ ...(await createFixtureLlm().reExtract({ tenderId: 't', schemaRef: 's', idempotencyKey: 'k' })), reduced: false, markers: [] })
    await waitFor(() => expect(screen.queryByText('Re-extracting…')).not.toBeInTheDocument())
    expect(screen.queryByText('Ran with reduced quality')).not.toBeInTheDocument()
  })

  it('words a schema violation, keeps every value, and retries with the same Idempotency-Key', async () => {
    const keys: string[] = []
    const reExtract = vi.fn(async (input: { idempotencyKey: string }) => {
      keys.push(input.idempotencyKey)
      if (keys.length === 1) throw await rgProblem('EXTRACTION_SCHEMA_VIOLATION', 422)
      return createFixtureLlm().reExtract({ tenderId: 't', schemaRef: 's', idempotencyKey: input.idempotencyKey })
    })
    const { telemetry } = renderPage(<KeyInformationPage />, { llm: llmWith({ reExtract }) })
    fireEvent.click(await screen.findByRole('button', { name: 'Re-extract with AI' }))
    expect(await screen.findByText("The extraction didn't match the expected fields — try again or enter values by hand. Reference: trace-123")).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('kti_reextract', 'failure')
    expect(screen.queryByText('Suggested:')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Re-extract with AI' }))
    await screen.findAllByText('Suggested:')
    expect(keys[1]).toBe(keys[0])
    expect(keys[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    fireEvent.click(screen.getByRole('button', { name: 'Re-extract with AI' }))
    await waitFor(() => expect(keys).toHaveLength(3))
    expect(keys[2]).not.toBe(keys[0])
  })

  it('proposes nothing when R&G refuses', async () => {
    const refused = { ...(await createFixtureLlm().reExtract({ tenderId: 't', schemaRef: 's', idempotencyKey: 'k' })), refused: true, markers: [], reduced: false }
    renderPage(<KeyInformationPage />, { llm: llmWith({ reExtract: async () => refused }) })
    fireEvent.click(await screen.findByRole('button', { name: 'Re-extract with AI' }))
    await screen.findByText('New values are suggestions beside the current ones: accept each one you want.')
    expect(screen.queryByText('Suggested:')).not.toBeInTheDocument()
  })

  it('disables Re-extract with its reason in a read-only workspace, and offers nothing to a viewer', async () => {
    const readOnly = startPlatform({ context: { readOnly: true } })
    renderPage(<KeyInformationPage />, { wrapper: readOnly.Wrapper })
    expect(await screen.findByRole('button', { name: 'Re-extract with AI' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Re-extract with AI' })).toHaveAttribute('title', 'Workspace is read-only (subscription ended)')
  })

  it('offers nothing without the permission to write', async () => {
    const viewer = startPlatform({ permissions: VIEWER })
    renderPage(<KeyInformationPage />, { wrapper: viewer.Wrapper })
    await screen.findByText(/^Submission mechanics \(\d+\)$/)
    expect(screen.queryByRole('button', { name: 'Re-extract with AI' })).not.toBeInTheDocument()
  })
})

describe('C5 Re-extract: Cancel and leaving', () => {
  const slow = () => {
    const signals: AbortSignal[] = []
    const reExtract = vi.fn((_input: unknown, signal?: AbortSignal) => new Promise<never>((_, reject) => {
      signals.push(signal!)
      signal!.addEventListener('abort', () => reject(new Error('aborted')))
    }))
    return { signals, reExtract }
  }

  it('Cancel aborts the request, says so, changes nothing and counts no failure', async () => {
    const { signals, reExtract } = slow()
    const { telemetry } = renderPage(<KeyInformationPage />, { llm: llmWith({ reExtract }) })
    fireEvent.click(await screen.findByRole('button', { name: 'Re-extract with AI' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Re-extraction cancelled. Your values are unchanged.')).toBeInTheDocument()
    expect(signals[0]!.aborted).toBe(true)
    expect(telemetry.recordAction).not.toHaveBeenCalled()
    expect(screen.queryByText('Re-extracting…')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Re-extract with AI' })).toBeEnabled()
  })

  it('leaving the page aborts the request', async () => {
    const { signals, reExtract } = slow()
    const view = renderPage(<KeyInformationPage />, { llm: llmWith({ reExtract }) })
    fireEvent.click(await screen.findByRole('button', { name: 'Re-extract with AI' }))
    await waitFor(() => expect(signals).toHaveLength(1))
    view.unmount()
    expect(signals[0]!.aborted).toBe(true)
  })

  it('an answer that arrives after Cancel is ignored', async () => {
    let finish: (v: Awaited<ReturnType<LlmPort['reExtract']>>) => void = () => {}
    const reExtract = vi.fn(() => new Promise<Awaited<ReturnType<LlmPort['reExtract']>>>((r) => (finish = r)))
    renderPage(<KeyInformationPage />, { llm: llmWith({ reExtract }) })
    fireEvent.click(await screen.findByRole('button', { name: 'Re-extract with AI' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    finish(await createFixtureLlm().reExtract({ tenderId: 't', schemaRef: 's', idempotencyKey: 'k' }))
    await screen.findByText('Re-extraction cancelled. Your values are unchanged.')
    expect(screen.queryByText('Suggested:')).not.toBeInTheDocument()
  })
})

describe('AI controls need R&G or the preview flag', () => {
  it('hides Re-extract, Generate and the diagnosis while the port is the fixture and the flag is off', async () => {
    const off = startPlatform({ flags: { 'tenders.ai-preview': false } })
    const a = renderPage(<KeyInformationPage />, { wrapper: off.Wrapper })
    await screen.findByText(/^Submission mechanics \(\d+\)$/)
    expect(screen.queryByRole('button', { name: 'Re-extract with AI' })).not.toBeInTheDocument()
    a.unmount()
    const b = renderPage(<DeliverablesPage />, { wrapper: off.Wrapper })
    await screen.findAllByText('Technical Proposal')
    expect(screen.queryByRole('button', { name: 'Generate whole Deliverable' })).not.toBeInTheDocument()
    b.unmount()
    renderPage(<AccessPage />, { tender: tenderDetail('tnd-1001', { restricted: true }), wrapper: off.Wrapper })
    await screen.findByText('Restriction & Access')
    expect(screen.queryByText('AI access diagnosis')).not.toBeInTheDocument()
  })

  it('shows them against a live R&G, with no flag', async () => {
    const off = startPlatform({ flags: { 'tenders.ai-preview': false } })
    renderPage(<KeyInformationPage />, { llm: { ...createFixtureLlm(), live: true }, wrapper: off.Wrapper })
    expect(await screen.findByRole('button', { name: 'Re-extract with AI' })).toBeInTheDocument()
  })
})

describe('C6 bid/no-bid recommendation', () => {
  it('shows the evidence tier above the recommendation, and never a decision pre-selected', async () => {
    renderPage(<RiskBidPage />)
    expect(await screen.findByText('Partly supported')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^Bid/ })).not.toBeChecked()
  })

  it('is Not graded when the recommendation has no tier', async () => {
    renderPage(<RiskBidPage />, { tender: tenderDetail('tnd-1001', { advisoryEvidenceTier: undefined }) })
    expect(await screen.findByText('Not graded')).toBeInTheDocument()
  })
})

describe('C8 Deliverables: evidence and generation', () => {
  it('rolls each Deliverable up to its lowest section and names it; Not graded wins', async () => {
    renderPage(<DeliverablesPage />)
    expect(await screen.findByText('Insufficient evidence — lowest: 4.1 Bill of quantities')).toBeInTheDocument()
    expect(screen.getByText('Not graded — lowest: 2.4 Payment terms')).toBeInTheDocument()
    expect(screen.getByText('Evidence is advisory: it is shown first and never withholds the content.')).toBeInTheDocument()
  })

  it('shows the generation state and the review state as two chips', async () => {
    renderPage(<DeliverablesPage />)
    const row = (await screen.findByText('4.1 Bill of quantities')).closest('li')!
    expect(within(row).getByText('Gap')).toBeInTheDocument()
    expect(within(row).getByText('Draft')).toBeInTheDocument()
    const other = screen.getByText('1.1 Executive summary').closest('li')!
    expect(within(other).getByText('Generated')).toBeInTheDocument()
    expect(within(other).getByText('Approved')).toBeInTheDocument()
    const sections = screen.getByText('5.1 Compliance matrix').closest('li')!
    expect(within(sections).getByText('Generating')).toBeInTheDocument()
    expect(within(screen.getByText('5.2 Legal declarations').closest('li')!).getByText('Pending')).toBeInTheDocument()
  })

  it('words every review state', async () => {
    const items: DeliverableItem[] = [{ ...MOCK_DELIVERABLES[0]!, sections: (['Draft', 'In review', 'Returned', 'Approved', 'Abandoned'] as const).map((reviewState, i) => ({ ref: `r${i}`, type: 't', title: `Sec ${reviewState}`, tier: 'SUPPORTED' as const, generationState: i === 0 ? ('failed' as const) : undefined, reviewState })) }]
    renderPage(<DeliverablesPage />, { repository: fakeRepository({ deliverables: () => items }) })
    await screen.findByText('Sec Draft')
    for (const label of ['Draft', 'In review', 'Returned', 'Approved', 'Abandoned', 'Failed']) expect(screen.getAllByText(label).length).toBeGreaterThan(0)
  })

  it('offers Generate only for a GENERATABLE Deliverable without a run, and opens a live run in Drafting', async () => {
    const navigator = vi.fn()
    renderPage(<DeliverablesPage />)
    registerNavigator(navigator)
    await screen.findAllByText('Technical Proposal')
    // Technical Proposal, and Past Performance Volume, whose recorded run is older than the window.
    expect(screen.getAllByRole('button', { name: 'Generate whole Deliverable' })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Generation in progress — open' }))
    expect(navigator.mock.calls[0]!.slice(0, 2)).toEqual(['drafting', '/drafting/tenders/tnd-1001/generations/gen-live-1'])
  })

  it('shows Generate again when the recorded run is older than the window, and still shows a recent one', async () => {
    const old = { ...MOCK_DELIVERABLES[2]!, liveRun: { generationId: 'gen-old', startedAt: Date.now() - 7 * 3_600_000 } }
    renderPage(<DeliverablesPage />, { repository: fakeRepository({ deliverables: () => [old] }) })
    await screen.findAllByText('Technical Proposal'.replace(/.*/, old.name))
    expect(screen.queryByRole('button', { name: 'Generation in progress — open' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generate whole Deliverable' })).toBeInTheDocument()
  })

  it('shows the pre-flight with blocking gaps, lets the person start anyway, and goes to Drafting', async () => {
    const navigator = vi.fn()
    const startGeneration = vi.fn(createFixtureLlm().startGeneration)
    const { telemetry } = renderPage(<DeliverablesPage />, { llm: llmWith({ startGeneration }) })
    registerNavigator(navigator)
    fireEvent.click(await generateFor())
    expect(await screen.findByText('What each section needs before the AI writes it')).toBeInTheDocument()
    expect(screen.getByText('Missing documents: Bill of quantities')).toBeInTheDocument()
    expect(screen.getByText('Sections with missing inputs will be marked as gaps.')).toBeInTheDocument()
    expect(screen.getAllByText('Inputs ready').length).toBe(2)
    fireEvent.click(screen.getByRole('button', { name: 'Start anyway' }))
    await waitFor(() => expect(navigator).toHaveBeenCalled())
    expect(startGeneration).toHaveBeenCalledWith(expect.objectContaining({ capability: 'technical-proposal', requestedMode: 'automation', targetRef: 'del-1' }))
    expect(navigator.mock.calls[0]!.slice(0, 2)).toEqual(['drafting', '/drafting/tenders/tnd-1001/generations/gen-1'])
    expect(await screen.findByText('Generation started for “Technical Proposal”.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('generation_start', 'success')
    // Technical Proposal now has a run; Past Performance Volume (an expired run) still offers Generate.
    expect(screen.getAllByRole('button', { name: 'Generate whole Deliverable' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Generation in progress — open' })).toHaveLength(2)
  })

  it('offers plain Start when nothing blocks, and says so when the run had already started (200)', async () => {
    const navigator = vi.fn()
    const clear = { perSection: { executive_summary: { missingRoles: [], unresolvedEntities: [], emptyCollections: [], blocking: false } }, profileVersion: 'p' }
    renderPage(<DeliverablesPage />, {
      llm: llmWith({
        requiredInputCheck: async () => clear,
        startGeneration: async (input) => ({ ...(await createFixtureLlm().startGeneration(input)), replay: true }),
      }),
    })
    registerNavigator(navigator)
    fireEvent.click(await generateFor())
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByText('This generation had already started: opening it.')).toBeInTheDocument()
    expect(screen.queryByText('Sections with missing inputs will be marked as gaps.')).not.toBeInTheDocument()
  })

  it('words a refused Start, keeps the dialog, and retries with the same Idempotency-Key', async () => {
    const keys: string[] = []
    const startGeneration = vi.fn(async (input: { idempotencyKey: string }) => {
      keys.push(input.idempotencyKey)
      if (keys.length === 1) throw await rgProblem('PLAN_NOT_RECOGNISED', 403)
      return createFixtureLlm().startGeneration({ tenderId: 't', capability: 'c', targetRef: 'x', requestedMode: 'automation', recipients: [], idempotencyKey: input.idempotencyKey })
    })
    const { telemetry } = renderPage(<DeliverablesPage />, { llm: llmWith({ startGeneration }) })
    registerNavigator(vi.fn())
    fireEvent.click(await generateFor())
    fireEvent.click(await screen.findByRole('button', { name: 'Start anyway' }))
    expect(await screen.findByText("Your plan doesn't include this AI feature. Ask a workspace owner or admin to upgrade. Reference: trace-123")).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('generation_start', 'failure')
    fireEvent.click(screen.getByRole('button', { name: 'Start anyway' }))
    await waitFor(() => expect(keys).toHaveLength(2))
    expect(keys[1]).toBe(keys[0])
  })

  it('says so when the pre-flight cannot run, and still lets the person cancel', async () => {
    renderPage(<DeliverablesPage />, { llm: llmWith({ requiredInputCheck: async () => Promise.reject(await rgProblem('RETRIEVAL_FAILED', 503)) }) })
    fireEvent.click(await generateFor())
    expect(await screen.findByText('Search is unavailable right now. Try again. Reference: trace-123')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText(/Generate Technical Proposal/)).not.toBeInTheDocument()
  })

  it('refuses a Start the rules refuse without calling R&G, and counts it as a failure', async () => {
    const startGeneration = vi.fn()
    const items: DeliverableItem[] = [{ ...MOCK_DELIVERABLES[0]!, eligibility: 'NOT_GENERATABLE' }]
    renderPage(<DeliverablesPage />, { llm: llmWith({ startGeneration }), repository: fakeRepository({ deliverables: () => items }) })
    await screen.findAllByText('Technical Proposal')
    expect(screen.queryByRole('button', { name: 'Generate whole Deliverable' })).not.toBeInTheDocument()
    expect(startGeneration).not.toHaveBeenCalled()
  })

  it('does not start for an unknown user, and says so', async () => {
    const startGeneration = vi.fn()
    const nobody = startPlatform({ user: { sub: '', email: 'x@example.com' } })
    const { telemetry } = renderPage(<DeliverablesPage />, { llm: llmWith({ startGeneration }), wrapper: nobody.Wrapper })
    fireEvent.click(await generateFor())
    fireEvent.click(await screen.findByRole('button', { name: 'Start anyway' }))
    expect(await screen.findByText("We can't tell who is signed in, so the AI can't be started. Sign in again.")).toBeInTheDocument()
    expect(startGeneration).not.toHaveBeenCalled()
    expect(telemetry.recordAction).toHaveBeenCalledWith('generation_start', 'failure')
  })

  it('says when R&G clamped the run to assisted mode', async () => {
    registerNavigator(vi.fn())
    const real = createFixtureLlm()
    renderPage(<DeliverablesPage />, {
      llm: llmWith({
        startGeneration: async (input) => {
          const handle = await real.startGeneration(input)
          return { ...handle, eligibility: { ...handle.eligibility, clamped: true, clampReason: 'your plan' } }
        },
      }),
    })
    fireEvent.click(await generateFor())
    fireEvent.click(await screen.findByRole('button', { name: 'Start anyway' }))
    expect(await screen.findByText(/Generation started for “Technical Proposal”\. .*your plan/)).toBeInTheDocument()
  })

  it('reads a deliverable saved by an earlier build (no sections, no eligibility) as empty and not generatable', async () => {
    const old = { ...MOCK_DELIVERABLES[0]!, sections: undefined, eligibility: undefined } as unknown as DeliverableItem
    renderPage(<DeliverablesPage />, { repository: fakeRepository({ deliverables: () => [old] }) })
    await screen.findAllByText('Technical Proposal')
    expect(screen.getByText('Not graded')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generate whole Deliverable' })).not.toBeInTheDocument()
  })

  it('counts the pre-flight and the diagnosis as loads', async () => {
    const { telemetry, unmount } = renderPage(<DeliverablesPage />)
    fireEvent.click(await generateFor())
    await screen.findByText('Missing documents: Bill of quantities')
    expect(telemetry.loadStarted).toHaveBeenCalledWith('llm_preflight')
    unmount()
    const access = renderPage(<AccessPage />, { tender: tenderDetail('tnd-1001', { restricted: true }) })
    await screen.findByText('AI access diagnosis')
    expect(access.telemetry.loadStarted).toHaveBeenCalledWith('llm_grants')
  })

  it('disables Generate with its reason in a read-only workspace, and hides it without use:ai-drafting', async () => {
    const readOnly = startPlatform({ context: { readOnly: true } })
    const { unmount } = renderPage(<DeliverablesPage />, { wrapper: readOnly.Wrapper })
    const button = await generateFor()
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('title', 'Workspace is read-only (subscription ended)')
    unmount()
    const none = startPlatform({ permissions: ['read:tender', 'update:tender'] })
    renderPage(<DeliverablesPage />, { wrapper: none.Wrapper })
    await screen.findAllByText('Technical Proposal')
    expect(screen.queryByRole('button', { name: 'Generate whole Deliverable' })).not.toBeInTheDocument()
  })
})

describe('C12 Gaps found by the AI', () => {
  const gap = (over: Partial<GapItem>): GapItem => ({ id: 'G-1', summary: 's', type: 'Missing Input', location: 'x', severity: 'High', detectionMethod: 'm', status: 'Open', ...over })

  it('says an AI pre-check found it, in plain words, with Upload document first', async () => {
    renderPage(<GapsPage />)
    expect(await screen.findByText('Found by: AI pre-check')).toBeInTheDocument()
    expect(screen.getByText('Missing documents: Bill of quantities')).toBeInTheDocument()
    expect(screen.getByText('Referenced but not identified: a referenced standard')).toBeInTheDocument()
    expect(screen.getByText('Company history is empty')).toBeInTheDocument()
    expect(screen.getByText('Blocking')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Upload document' })).toHaveAttribute('href', '/documents')
  })

  it('says an AI generation found it, and that it does not block', async () => {
    const gaps = [gap({ foundBy: 'ai_generation', gapReport: { missingRoles: [], unresolvedEntities: [], emptyCollections: ['Reference library'], blocking: false } })]
    renderPage(<GapsPage />, { repository: fakeRepository({ gaps: () => gaps }) })
    expect(await screen.findByText('Found by: AI generation')).toBeInTheDocument()
    expect(screen.getByText('Reference library is empty')).toBeInTheDocument()
    expect(screen.getByText('Not blocking')).toBeInTheDocument()
  })

  it('shows no AI line for a gap people found, nor a report when Tender recorded none', async () => {
    renderPage(<GapsPage />, { repository: fakeRepository({ gaps: () => [gap({})] }) })
    await screen.findByText('Summary')
    expect(screen.queryByText(/^Found by:/)).not.toBeInTheDocument()
    renderPage(<GapsPage />, { repository: fakeRepository({ gaps: () => [gap({ foundBy: 'ai_precheck' })] }) })
    expect((await screen.findAllByText('Found by: AI pre-check')).length).toBe(1)
    expect(screen.getAllByRole('link', { name: 'Upload document' })).toHaveLength(1)
  })
})

describe('C16 AI access diagnosis', () => {
  const restricted = () => tenderDetail('tnd-1001', { restricted: true })
  const admin = () => startPlatform().Wrapper

  it('labels the grants R&G projected as a diagnostic, with their freshness, for a restricted tender', async () => {
    renderPage(<AccessPage />, { tender: restricted(), wrapper: admin() })
    expect(await screen.findByText('AI access diagnosis')).toBeInTheDocument()
    expect(screen.getByText('Diagnostic — not the source of truth')).toBeInTheDocument()
    expect(screen.getByText(/^As of .*2026.*, refreshed within 60 s$/)).toBeInTheDocument()
    expect(screen.getByText('u-john-adams')).toBeInTheDocument()
    expect(screen.getByText('Generate')).toBeInTheDocument()
    expect(screen.getByText('Answer')).toBeInTheDocument()
    expect(within(screen.getByText('AI access diagnosis').closest('section') ?? document.body).getAllByText('Never').length).toBeGreaterThan(0)
    expect(screen.getByText(/Grants are changed above, through IAM's Tender ACL/)).toBeInTheDocument()
  })

  it('shows nothing for a tender that is not restricted', async () => {
    renderPage(<AccessPage />, { tender: tenderDetail('tnd-1002', { restricted: false }), wrapper: admin() })
    await screen.findByText('Restriction & Access')
    expect(screen.queryByText('AI access diagnosis')).not.toBeInTheDocument()
  })

  it('shows nothing to a role without read:collection-grants', async () => {
    renderPage(<AccessPage />, { tender: restricted(), wrapper: startPlatform({ permissions: VIEWER }).Wrapper })
    await screen.findByText('Restriction & Access')
    expect(screen.queryByText('AI access diagnosis')).not.toBeInTheDocument()
  })

  it('is hidden on 403 FORBIDDEN and on 404, and when the tender has no collection', async () => {
    const cases: Partial<LlmPort>[] = [
      { collectionGrants: async () => Promise.reject(await rgProblem('FORBIDDEN', 403)) },
      { collectionGrants: async () => Promise.reject(await rgProblem('COLLECTION_NOT_FOUND', 404)) },
      { collectionForTender: async () => undefined },
    ]
    for (const over of cases) {
      const { unmount } = renderPage(<AccessPage />, { tender: restricted(), llm: llmWith(over), wrapper: admin() })
      await screen.findByText('Restriction & Access')
      await new Promise((r) => setTimeout(r, 20))
      expect(screen.queryByText('AI access diagnosis')).not.toBeInTheDocument()
      unmount()
    }
  })

  it('says the check could not run, never "no access", when R&G cannot check scope', async () => {
    renderPage(<AccessPage />, { tender: restricted(), llm: llmWith({ collectionGrants: async () => Promise.reject(await rgProblem('SCOPE_STORE_UNAVAILABLE', 503)) }), wrapper: admin() })
    expect(await screen.findByRole('alert')).toHaveTextContent("We can't check your access right now. Try again. Reference: trace-123")
  })

  it('says so when nothing has been projected yet, and when no one has AI access', async () => {
    renderPage(<AccessPage />, {
      tender: restricted(),
      llm: llmWith({ collectionGrants: async () => ({ entries: [], boundSeconds: 60 }) }),
      wrapper: admin(),
    })
    expect(await screen.findByText('No grants have been projected for AI yet.')).toBeInTheDocument()
    expect(screen.getByText('No one has AI access projected on this tender.')).toBeInTheDocument()
  })

  it('shows a level it does not know as stored', async () => {
    renderPage(<AccessPage />, {
      tender: restricted(),
      llm: llmWith({ collectionGrants: async () => ({ asOf: '2026-12-21T08:00:00Z', boundSeconds: 30, entries: [{ subjectType: 'user', subjectId: 'u-9', level: 'search', source: 's', projectedAt: '2026-12-21T08:00:00Z' }] }) }),
      wrapper: admin(),
    })
    expect(await screen.findByText('search')).toBeInTheDocument()
  })
})
