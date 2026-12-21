// C4: Ingestion's state on each document version (LLM spec C4, §9.5): the six state labels, every quarantine
// remedy, a hold, partly-read pages, and the three actions. Tender relays the fields; the fixture port stands in.
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DocumentIngestion, TenderDocument } from '../../../src/domain/entities/tender'
import type { LlmPort } from '../../../src/domain/repositories/llm-port'
import { createFixtureLlm } from '../../../src/infrastructure/api/fixture-llm'
import DocumentsPage from '../../../src/presentation/pages/tender/DocumentsPage'
import { startPlatform } from '../../fixtures/platform'
import { rgProblem } from '../../fixtures/problem'
import { fakeRepository, renderPage } from '../../fixtures/workspace-pages'

const doc = (id: string, ingestion: DocumentIngestion, over: Partial<TenderDocument> = {}): TenderDocument => ({
  id,
  name: `${id}.pdf`,
  role: 'Client Documents',
  version: 'v1',
  parseStatus: ingestion.state === 'quarantined' ? 'Quarantined' : ingestion.state === 'indexed' ? 'Indexed' : 'Parsing',
  language: 'English',
  translationAvailable: false,
  evidenceStatus: 'Pending',
  ingestion,
  ...over,
})
const q = (reason: string, cause?: string): DocumentIngestion => ({ state: 'quarantined', quarantine: { reason, cause } })
const render = (docs: TenderDocument[], save = vi.fn()) =>
  renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => docs, saveRows: save }) })

afterEach(() => vi.restoreAllMocks())

describe('C4 index status', () => {
  it('labels the six Ingestion states and says only Ready for AI feeds AI', async () => {
    render(
      (['received', 'parsing', 'indexed', 'superseded', 'quarantined', 'purged'] as const).map((state) =>
        doc(state, state === 'quarantined' ? q('unsupported_format') : { state }),
      ),
    )
    await screen.findByText('received.pdf')
    for (const label of ['Received', 'Processing', 'Ready for AI', 'Replaced by a newer version', "Couldn't be processed", 'Deleted']) {
      expect(screen.getByText(label, { selector: 'span' })).toBeInTheDocument()
    }
    expect(screen.getByText('AI answers use only documents marked Ready for AI.')).toBeInTheDocument()
  })

  it('shows a hold as waiting, with the date and no action; frozen and key-denied have their own words', async () => {
    render([
      doc('held', { state: 'parsing', holdReason: 'rg_unavailable', heldSince: '2026-12-18T09:30:00Z' }),
      doc('frozen', { state: 'received', holdReason: 'collection_frozen' }),
      doc('key', { state: 'received', holdReason: 'key_access_denied' }),
    ])
    expect(await screen.findByText(/^Processing — waiting for a service since .*2026/)).toBeInTheDocument()
    expect(screen.getByText("Waiting — this tender's documents are frozen (workspace suspended or tender closed)")).toBeInTheDocument()
    expect(screen.getByText(/our team has been alerted/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Replace|Retry|Copy|Contact/ })).not.toBeInTheDocument()
  })

  it('says how many pages of an indexed version AI will not use', async () => {
    render([doc('scan', { state: 'indexed', pagesNeedsReview: 3 })])
    expect(await screen.findByText("3 pages couldn't be read; AI answers won't use them")).toBeInTheDocument()
  })
})

describe('C4 quarantine', () => {
  const texts: [string, string | undefined, string][] = [
    ['unsupported_format', undefined, "This file type can't be processed"],
    ['size_exceeded', undefined, 'The file is too large to process'],
    ['virus_scan_failure', 'infected', 'The file failed the security scan'],
    ['virus_scan_failure', 'scan_inconclusive', "The security scan couldn't finish"],
    ['out_of_taxonomy', undefined, "The document's role isn't recognised"],
    ['empty_extraction', undefined, 'No text could be read (a scan, or an empty file?)'],
    ['parse_timeout', undefined, 'Processing took too long'],
    ['embed_failure', 'retry_exhausted', 'Processing failed'],
    ['store_failure', undefined, 'Processing failed while saving'],
    ['collection_contract_violation', undefined, 'Processing failed (configuration)'],
    ['collection_purging', undefined, "This tender's documents are being deleted"],
    ['input_contract_violation', undefined, "Processing failed (the upload didn't match its record)"],
    ['limit_exceeded', undefined, 'The file exceeds a processing limit (too many pages, or too large when unpacked)'],
    ['stage_failure', 'password_protected', 'The file is password-protected'],
    ['stage_failure', 'corrupt_file', 'The file is damaged'],
    ['stage_failure', 'source_unavailable', "The uploaded file couldn't be read"],
    ['stage_failure', 'hold_timeout', 'Processing waited too long for a service'],
    ['stage_failure', 'stage_timeout', 'A processing step took too long'],
    ['stage_failure', 'unclassified', 'Processing failed'],
    ['never_heard_of_it', undefined, 'Processing failed'],
  ]

  it.each(texts)('words %s / %s', async (reason, cause, text) => {
    render([doc('d', q(reason, cause))])
    expect((await screen.findAllByText(text)).length).toBeGreaterThan(0)
  })

  it('offers Retry processing, which queues the version again and is counted', async () => {
    const save = vi.fn()
    const { telemetry } = render([doc('d', q('parse_timeout'))], save)
    fireEvent.click(await screen.findByRole('button', { name: 'Retry processing' }))
    expect(await screen.findByText('d.pdf queued for processing again.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('document_retry', 'success')
    expect(screen.getByText('Received', { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry processing' })).not.toBeInTheDocument()
  })

  it('offers Set the document\'s role, which sets it and queues the version again', async () => {
    const { telemetry } = render([doc('d', q('out_of_taxonomy'), { role: 'Site Photos' })])
    fireEvent.change(await screen.findByLabelText('Choose a role for d.pdf'), { target: { value: 'Legal Documents' } })
    expect(await screen.findByText('d.pdf set to Legal Documents and queued for processing again.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('document_set_role', 'success')
  })

  it('copies the codes for Contact support, and shows them when the browser refuses', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render([doc('d', q('input_contract_violation', 'role_absent'))])
    fireEvent.click(await screen.findByRole('button', { name: 'Contact support' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('d.pdf v1: input_contract_violation / role_absent'))
    expect(await screen.findByText('Details for d.pdf copied.')).toBeInTheDocument()
    writeText.mockRejectedValue(new Error('denied'))
    fireEvent.click(screen.getByRole('button', { name: 'Contact support' }))
    expect(await screen.findByText('Details for d.pdf could not be copied: input_contract_violation / role_absent')).toBeInTheDocument()
  })

  it('offers Copy details when no remedy is named', async () => {
    render([doc('d', q('collection_purging'))])
    expect(await screen.findByRole('button', { name: 'Copy details' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Replace|Retry/ })).not.toBeInTheDocument()
  })
})

describe('C4 proposed role at upload (R-6)', () => {
  const file = (name: string, body: string) => new File([body], name, { type: 'text/plain' })
  const choose = (chosen: File) => fireEvent.change(screen.getByLabelText('Choose a document to upload'), { target: { files: [chosen] } })
  const llmWith = (proposeRole: LlmPort['proposeRole']): LlmPort => ({ ...createFixtureLlm(), proposeRole })
  const open = (llm: LlmPort, save = vi.fn()) => renderPage(<DocumentsPage />, { llm, repository: fakeRepository({ documents: () => [], saveRows: save }) })

  it('pre-selects the proposed role with a Suggested tag and the alternatives, and the person confirms', async () => {
    const { telemetry } = open(createFixtureLlm())
    await screen.findByLabelText('Choose a document to upload')
    choose(file('BoQ.xlsx', 'Bill of quantities'))
    expect(await screen.findByText('Choose the role for BoQ.xlsx')).toBeInTheDocument()
    const select = screen.getByLabelText('Choose a role for BoQ.xlsx') as HTMLSelectElement
    expect(select.value).toBe('Commercial Documents')
    expect(screen.getByRole('option', { name: 'Commercial Documents (Suggested)' })).toBeInTheDocument()
    expect(screen.getByText('Other likely roles: Technical Documents')).toBeInTheDocument()
    expect(telemetry.recordAction).not.toHaveBeenCalled()
    fireEvent.change(select, { target: { value: 'Technical Documents' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add document' }))
    expect(await screen.findByText(/^BoQ\.xlsx added\./)).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('document_upload', 'success')
    expect(screen.getByRole('button', { name: 'Technical Documents (1)' })).toBeInTheDocument()
    expect(screen.queryByText('Choose the role for BoQ.xlsx')).not.toBeInTheDocument()
  })

  it('adds nothing when the person cancels', async () => {
    const { telemetry } = open(createFixtureLlm())
    await screen.findByLabelText('Choose a document to upload')
    choose(file('boq.csv', 'boq'))
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Choose the role for boq.csv')).not.toBeInTheDocument()
    expect(screen.queryByText('boq.csv')).not.toBeInTheDocument()
    expect(telemetry.recordAction).not.toHaveBeenCalled()
  })

  it('shows a proposed role outside the usual list', async () => {
    open(llmWith(async () => ({ role: 'Site Photos', confidence: 0.5, alternatives: [], taxonomyVersion: 't' })))
    await screen.findByLabelText('Choose a document to upload')
    choose(file('p.txt', 'photos'))
    expect(await screen.findByRole('option', { name: 'Site Photos (Suggested)' })).toBeInTheDocument()
    expect(screen.queryByText(/Other likely roles/)).not.toBeInTheDocument()
  })

  it('is never a blocker: no proposal, a refusal or a failure adds the document with the default role', async () => {
    for (const proposeRole of [async () => undefined, async () => Promise.reject(await rgProblem('QUOTA_EXHAUSTED', 429))] as LlmPort['proposeRole'][]) {
      const { unmount, telemetry } = open(llmWith(proposeRole))
      await screen.findByLabelText('Choose a document to upload')
      choose(file('x.txt', 'some text'))
      expect(await screen.findByText(/^x\.txt added\./)).toBeInTheDocument()
      expect(screen.queryByText(/Choose the role for/)).not.toBeInTheDocument()
      expect(telemetry.recordAction).toHaveBeenCalledWith('document_upload', 'success')
      unmount()
    }
  })

  it('does not send a PDF or a workbook to R&G: it is not text', async () => {
    const proposeRole = vi.fn(async () => undefined)
    open(llmWith(proposeRole))
    await screen.findByLabelText('Choose a document to upload')
    choose(new File(['%PDF-1.7 binary'], 'Tender.pdf', { type: 'application/pdf' }))
    expect(await screen.findByText(/^Tender\.pdf added\./)).toBeInTheDocument()
    expect(proposeRole).not.toHaveBeenCalled()
  })

  it('does not ask for a proposal when AI is off (no preview flag, fixture port)', async () => {
    const proposeRole = vi.fn(async () => undefined)
    const off = startPlatform({ flags: { 'tenders.ai-preview': false } })
    renderPage(<DocumentsPage />, { llm: llmWith(proposeRole), repository: fakeRepository({ documents: () => [] }), wrapper: off.Wrapper })
    await screen.findByLabelText('Choose a document to upload')
    choose(file('boq.txt', 'bill of quantities'))
    expect(await screen.findByText(/^boq\.txt added\./)).toBeInTheDocument()
    expect(proposeRole).not.toHaveBeenCalled()
  })

  it('does not ask for a proposal when the file has no text to read', async () => {
    const proposeRole = vi.fn(async () => undefined)
    open(llmWith(proposeRole))
    await screen.findByLabelText('Choose a document to upload')
    choose(file('empty.txt', ''))
    expect(await screen.findByText(/^empty\.txt added\./)).toBeInTheDocument()
    expect(proposeRole).not.toHaveBeenCalled()
  })
})
