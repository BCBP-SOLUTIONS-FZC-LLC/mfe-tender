// Documents, key information, risk, stages, submission and overview: the paths the shell journeys
// do not reach (refusals, keyboard selection, step-up, rows with optional fields missing).
import { createHash } from 'node:crypto'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { KtiField, RiskItem, StageWorkflow, TenderDocument } from '../../../src/domain/entities/tender'
import { createWorkflowServices } from '../../../src/app/providers/composition'
import { MOCK_KTI_FIELDS, MOCK_RISKS, MOCK_STAGES, MOCK_SUBMISSION } from '../../../src/infrastructure/api/tender-fixtures'
import DocumentsPage from '../../../src/presentation/pages/tender/DocumentsPage'
import KeyInformationPage from '../../../src/presentation/pages/tender/KeyInformationPage'
import RiskBidPage from '../../../src/presentation/pages/tender/RiskBidPage'
import StagesPage from '../../../src/presentation/pages/tender/StagesPage'
import SubmissionPage from '../../../src/presentation/pages/tender/SubmissionPage'
import TenderOverviewPage from '../../../src/presentation/pages/tender/TenderOverviewPage'
import { startPlatform } from '../../fixtures/platform'
import { fakeRepository, renderPage, tenderDetail } from '../../fixtures/workspace-pages'

afterEach(() => {
  vi.useRealTimers()
})

describe('DocumentsPage', () => {
  const doc = (over: Partial<TenderDocument>): TenderDocument => ({
    id: 'doc-x',
    name: 'Doc.pdf',
    role: 'Client Documents',
    version: 'v1',
    parseStatus: 'Indexed',
    language: 'English',
    translationAvailable: false,
    evidenceStatus: 'Verified',
    ...over,
  })
  const docs = [
    doc({ id: 'doc-q', name: 'Scan.pdf', parseStatus: 'Quarantined', version: 'draft', role: 'Bidder Uploads' }),
    doc({ id: 'doc-t', name: 'Arabic.pdf', translationAvailable: true, parseStatus: 'Parsing' }),
    doc({ id: 'doc-c', name: 'Plain.pdf', parseStatus: 'Failed' }),
  ]

  const file = (name: string, body = `%PDF ${name}`) => new File([body], name, { type: 'application/pdf' })
  const sha = (body: string) => createHash('sha256').update(body).digest('hex')
  const choose = (label: string, chosen: File) => fireEvent.change(screen.getByLabelText(label), { target: { files: [chosen] } })

  it('filters by role, opens a translation and a comparison, and replaces an unversioned quarantined file', async () => {
    const save = vi.fn()
    const { telemetry } = renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => docs, saveRows: save }) })
    fireEvent.click(await screen.findByRole('button', { name: 'Translate' }))
    expect(screen.getByText('Translation viewer opened for Arabic.pdf.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Compare' }))
    expect(screen.getByText('Version comparison for Plain.pdf.')).toBeInTheDocument()
    expect(screen.getByText('Processing')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Bidder Uploads (1)' }))
    expect(screen.queryByText('Plain.pdf')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
    choose('Choose the replacement file', file('Scan-v2.pdf', 'clean scan'))
    expect(await screen.findByText('Quarantined file doc-q replaced and re-queued for parsing.')).toBeInTheDocument()
    expect(screen.getByText('Scan-v2.pdf')).toBeInTheDocument()
    expect(screen.getByText('v2')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('document_replace', 'success')
    expect(save).toHaveBeenLastCalledWith('tnd-1001.documents', expect.arrayContaining([expect.objectContaining({ id: 'doc-q', sha256: sha('clean scan') })]))

    fireEvent.click(screen.getByRole('button', { name: 'All (3)' }))
    expect(screen.getByText('Plain.pdf')).toBeInTheDocument()
  })

  it('adds the chosen file with its SHA-256 and records the upload', async () => {
    const save = vi.fn()
    const { telemetry } = renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => docs, saveRows: save }) })
    await screen.findByText('Plain.pdf')
    choose('Choose a document to upload', file('Tender.pdf', 'tender body'))
    expect(screen.getByText('Reading and hashing the file…')).toBeInTheDocument()
    expect(await screen.findByText('Tender.pdf added. SHA-256 recorded ✓')).toBeInTheDocument()
    expect(screen.getByText('Tender.pdf')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('document_upload', 'success')
    expect(save).toHaveBeenLastCalledWith(
      'tnd-1001.documents',
      expect.arrayContaining([expect.objectContaining({ name: 'Tender.pdf', version: 'v1', parseStatus: 'Queued', sha256: sha('tender body') })]),
    )
  })

  it('does nothing when the file dialog is closed without a file', async () => {
    const { telemetry } = renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => docs }) })
    await screen.findByText('Plain.pdf')
    fireEvent.change(screen.getByLabelText('Choose a document to upload'), { target: { files: [] } })
    expect(screen.queryByText('Reading and hashing the file…')).not.toBeInTheDocument()
    expect(telemetry.recordAction).not.toHaveBeenCalled()
  })

  it('says so when a file cannot be read', async () => {
    const { telemetry } = renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => docs }) })
    await screen.findByText('Plain.pdf')
    const broken = file('Broken.pdf')
    broken.arrayBuffer = () => Promise.reject(new Error('unreadable'))
    choose('Choose a document to upload', broken)
    expect(await screen.findByText('Broken.pdf could not be read.')).toBeInTheDocument()
    expect(telemetry.recordAction).not.toHaveBeenCalled()
  })

  it('drops a file still being read when the page goes away: nothing is recorded or saved', async () => {
    const save = vi.fn()
    const { telemetry, unmount } = renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => docs, saveRows: save }) })
    await screen.findByText('Plain.pdf')
    choose('Choose a document to upload', file('Late.pdf'))
    unmount()
    save.mockClear()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(telemetry.recordAction).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
  })
})

describe('KeyInformationPage', () => {
  const sourced: KtiField = { ...MOCK_KTI_FIELDS[0]!, id: 'kti-a', label: 'Sourced field' }
  const bare: KtiField = {
    ...MOCK_KTI_FIELDS[0]!,
    id: 'kti-b',
    label: 'Bare field',
    sourceDocument: undefined,
    extractedBy: undefined,
    correctedBy: undefined,
    translated: true,
    sourceLanguage: undefined,
  }

  it('selects a field with its label button (a card holds buttons of its own, so it is not one) and shows what is missing', async () => {
    renderPage(<KeyInformationPage />, { repository: fakeRepository({ ktiFields: () => [sourced, bare] }) })
    const card = (await screen.findByText('Bare field')).closest('[data-field]') as HTMLElement
    expect(within(card).getByText(/Translated from source language/)).toBeInTheDocument()
    const bareLabel = within(card).getByRole('button', { name: 'Bare field' })
    expect(bareLabel).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(bareLabel)
    expect(bareLabel).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('No source linked')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sourced field' }))
    expect(screen.queryByText('No source linked')).not.toBeInTheDocument()
  })

  it('changes the selected field outcome', async () => {
    renderPage(<KeyInformationPage />, { repository: fakeRepository({ ktiFields: () => [bare] }) })
    fireEvent.click(await screen.findByText('Bare field'))
    fireEvent.change(screen.getByLabelText('Outcome'), { target: { value: 'Not found' } })
    expect(screen.getAllByText('Not found').length).toBeGreaterThan(0)
  })
})

describe('RiskBidPage', () => {
  const commercial = (id: string, severity: RiskItem['severity']): RiskItem => ({
    ...MOCK_RISKS[0]!,
    id,
    category: 'Commercial',
    severity,
    title: `Risk ${id}`,
    evidence: `Evidence for ${id}`,
    departmentInput: undefined,
  })

  it('rates a category by its worst risk, and falls back to the default advice', async () => {
    const tender = tenderDetail('tnd-1001', { advisoryOutcome: undefined, advisoryConfidence: undefined })
    renderPage(<RiskBidPage />, {
      tender,
      repository: fakeRepository({ risks: () => [commercial('r-low', 'Low'), commercial('r-crit', 'Critical')] }),
    })
    expect(await screen.findByText('Evidence for r-crit')).toBeInTheDocument()
    // No advisory: nothing is invented.
    expect(screen.queryByText('BID')).not.toBeInTheDocument()
    expect(screen.queryByText('83%')).not.toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(2)
    expect(screen.getAllByText('Critical').length).toBeGreaterThan(0)
  })

  it('saves the bid decision as the signed-in approver and shows it', async () => {
    const savePatch = vi.fn()
    const { telemetry } = renderPage(<RiskBidPage />, {
      tender: tenderDetail('tnd-1001', { advisoryOutcome: 'NO-BID', advisoryConfidence: 61 }),
      repository: fakeRepository({ risks: () => [commercial('r-1', 'Medium')], savePatch }),
    })
    expect(await screen.findByText('NO-BID')).toBeInTheDocument()
    expect(screen.getByText('61%')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Jane Smith')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'No-Bid' }))
    fireEvent.change(screen.getByPlaceholderText('Decision rationale…'), { target: { value: 'Margin too thin' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit Decision' }))
    expect(savePatch).toHaveBeenCalledWith(
      'tnd-1001',
      expect.objectContaining({ bidDecision: 'No-Bid', bidRationale: 'Margin too thin', bidDecidedAt: expect.any(String) }),
    )
    expect(telemetry.recordAction).toHaveBeenCalledWith('bid_decision', 'success')
    expect(screen.getByText(/No-Bid recorded by/)).toBeInTheDocument()
  })

  it('shows a decision already recorded on the tender', async () => {
    renderPage(<RiskBidPage />, {
      tender: tenderDetail('tnd-1001', {
        bidDecision: 'Reject',
        bidRationale: 'Out of scope',
        bidDecidedBy: 'Ada',
        bidDecidedAt: '2026-11-01T09:00:00Z',
      }),
      repository: fakeRepository({ risks: () => [] }),
    })
    expect(await screen.findByText('Recorded decision: Reject')).toBeInTheDocument()
    expect(screen.getByText('Out of scope')).toBeInTheDocument()
    expect(screen.getByText(/^By Ada · /)).toBeInTheDocument()
  })

  it('holds the decision for step-up MFA and starts re-authentication', async () => {
    const { Wrapper } = startPlatform({
      user: { sub: 'u-1', email: 'ada@example.com', authTime: Math.floor(Date.now() / 1000) - 3600 },
      context: { mfaFreshnessSeconds: 300 },
    })
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {})
    const { telemetry } = renderPage(<RiskBidPage />, { wrapper: Wrapper })
    fireEvent.click(await screen.findByRole('button', { name: 'Submit Decision' }))
    expect(telemetry.recordStepUpRequired).toHaveBeenCalledWith('bid_decision')
    expect(telemetry.recordAction).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Re-authenticate' }))
    })
    assign.mockRestore()
  })
})

describe('StagesPage', () => {
  it('reads a Stage row saved before Stages carried their runs as having none, instead of failing', async () => {
    const legacy = { id: 'old-1', stageName: 'Legacy stage', workflowBinding: 'x', stageState: 'In progress', assignees: [], workflowInstanceState: 'Running', progress: 40 } as unknown as StageWorkflow
    renderPage(<StagesPage />, { repository: fakeRepository({ stages: () => [legacy] }) })
    expect((await screen.findAllByText('Legacy stage')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('No run yet').length).toBeGreaterThan(0)
  })

  const paused: StageWorkflow = {
    ...MOCK_STAGES[0]!,
    id: 'stg-p',
    assignees: [],
    runs: [
      {
        ...MOCK_STAGES[2]!.runs[0]!,
        id: 'run-p',
        businessKey: 'stg-p',
        status: 'PAUSED',
        currentNodeKeys: [],
        events: [
          { id: 'e1', instanceId: 'run-p', eventType: 'INSTANCE_PAUSED', actor: { userId: 'u1', name: 'Ada' }, payload: { reason: 'Waiting on client' }, occurredAt: '2026-11-01T10:00:00Z' },
        ],
      },
    ],
  }

  it('hides the Stage override from someone without manage:workflow-runs, even one who can update tenders', async () => {
    const platform = startPlatform({ permissions: ['read:tender', 'update:tender', 'start:workflows'] })
    renderPage(<StagesPage />, {
      repository: fakeRepository({ stages: () => [paused, MOCK_STAGES[1]!] }),
      wrapper: platform.Wrapper,
    })
    expect(await screen.findByText('Paused: Waiting on client')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apply override' })).not.toBeInTheDocument()
  })

  it('shows the Stage override to someone holding manage:workflow-runs', async () => {
    const platform = startPlatform({ permissions: ['read:tender', 'manage:workflow-runs'] })
    renderPage(<StagesPage />, {
      repository: fakeRepository({ stages: () => [paused, MOCK_STAGES[1]!] }),
      wrapper: platform.Wrapper,
    })
    expect(await screen.findByRole('button', { name: 'Apply override' })).toBeInTheDocument()
  })

  it('selects the first of two stages, shows its pause and default steps, and refuses an empty override', async () => {
    const { telemetry } = renderPage(<StagesPage />, {
      repository: fakeRepository({ stages: () => [paused, MOCK_STAGES[1]!] }),
    })
    expect(await screen.findByText('Paused: Waiting on client')).toBeInTheDocument()
    expect(screen.getByText('Unassigned')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apply override' }))
    expect(screen.getByText('Override requires assignee and reason.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('stage_override', 'failure')
  })

  it('starts a workflow on an open stage and refuses a complete one', async () => {
    const open: StageWorkflow = { ...paused, id: 'stg-o', stageName: 'Qualification', stageState: 'Not started', runs: [] }
    const done: StageWorkflow = { ...paused, id: 'stg-d', stageName: 'Intake', stageState: 'Complete', runs: [] }
    const { telemetry } = renderPage(<StagesPage />, { repository: fakeRepository({ stages: () => [open, done] }), workflow: { ...createWorkflowServices(), workspace: '/t/test', basePath: '/t/test' } })
    await screen.findAllByText('Manage')
    fireEvent.change(await screen.findByLabelText('Workflow'), { target: { value: 'wf-government-review' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start workflow' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Start workflow' }))
    expect(telemetry.recordAction).toHaveBeenCalledWith('stage_workflow_start', 'success')
    expect(screen.getAllByText('Running').length).toBeGreaterThan(0)

    fireEvent.click(screen.getAllByRole('button', { name: 'Manage' })[1]!)
    fireEvent.click(screen.getByRole('button', { name: 'Start workflow' }))
    expect(screen.getByText('Intake is complete or abandoned; its workflow cannot be started again.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('stage_workflow_start', 'failure')
  })
})

describe('SubmissionPage', () => {
  it('marks an unverified artifact pending and leaves an unsealed state blank', async () => {
    const record = {
      ...MOCK_SUBMISSION,
      finalWorkflowState: undefined,
      deliverables: [{ name: 'Draft.pdf', sha256: '00…', verified: false }],
    }
    renderPage(<SubmissionPage />, { repository: fakeRepository({ submission: () => record }) })
    expect(await screen.findByText('Draft.pdf')).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByText(/Final workflow state:\s*$/)).toBeInTheDocument()
  })
})

describe('TenderOverviewPage', () => {
  it('shows an open tender, and refuses an empty owner, outcome and withdrawal', async () => {
    const tender = tenderDetail('tnd-1002')
    expect(tender.restricted).toBe(false)
    const { telemetry } = renderPage(<TenderOverviewPage />, { tender })
    expect(await screen.findByText('Open', { selector: 'p' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reassign ownership' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save owner' }))
    expect(screen.getByText('Enter the new owner.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('New owner'), { target: { value: 'R. Patel' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save owner' }))
    expect(screen.getByText('Ownership reassigned to R. Patel.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reassign ownership' }))
    expect(screen.queryByRole('button', { name: 'Save owner' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save outcome' }))
    expect(screen.getByText('Select an outcome first.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw tender' }))
    expect(screen.getByText('Withdrawal requires a reason.')).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('tender_withdraw', 'failure')
  })
})
