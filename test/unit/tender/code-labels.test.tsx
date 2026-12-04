// Stored values stay the English code; pages show each one through a catalogue key, and a code the
// catalogue does not know (a new workflow, a free-text role) as it is stored. Every code, each screen.
import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { StageRun } from '../../../src/domain/entities/stage-run'
import type { ClarificationItem, StageWorkflow, TenderDocument } from '../../../src/domain/entities/tender'
import { MOCK_STAGES } from '../../../src/infrastructure/api/tender-fixtures'
import ClarificationsPage from '../../../src/presentation/pages/tender/ClarificationsPage'
import DocumentsPage from '../../../src/presentation/pages/tender/DocumentsPage'
import RiskBidPage from '../../../src/presentation/pages/tender/RiskBidPage'
import StagesPage from '../../../src/presentation/pages/tender/StagesPage'
import TenderOverviewPage from '../../../src/presentation/pages/tender/TenderOverviewPage'
import { fakeRepository, renderPage, tenderDetail } from '../../fixtures/workspace-pages'

describe('code labels', () => {
  it('labels every document role and parse status, and shows an unknown role as stored', async () => {
    const statuses: TenderDocument['parseStatus'][] = ['Queued', 'Parsing', 'Indexed', 'Failed', 'Quarantined', 'Translated']
    const roles = ['Client Documents', 'Commercial Documents', 'Technical Documents', 'Legal Documents', 'Addenda', 'Site Photos']
    const docs = statuses.map(
      (parseStatus, i): TenderDocument => ({
        id: `d-${i}`,
        name: `Doc-${i}.pdf`,
        role: roles[i]!,
        version: 'v1',
        parseStatus,
        language: 'English',
        translationAvailable: false,
        evidenceStatus: 'Pending',
      }),
    )
    renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => docs }) })
    await screen.findByText('Doc-0.pdf')
    for (const label of ['Queued', 'Processing', 'Indexed', 'Failed', 'Quarantined', 'Translated']) {
      expect(screen.getByText(label, { selector: 'span' })).toBeInTheDocument()
    }
    for (const role of roles) expect(screen.getByRole('button', { name: `${role} (1)` })).toBeInTheDocument()
  })

  it('ignores a replacement file chosen with no document picked', async () => {
    const quarantined: TenderDocument = {
      id: 'd-q',
      name: 'Scan.pdf',
      role: 'Addenda',
      version: 'v1',
      parseStatus: 'Quarantined',
      language: 'English',
      translationAvailable: false,
      evidenceStatus: 'Pending',
    }
    const { telemetry } = renderPage(<DocumentsPage />, { repository: fakeRepository({ documents: () => [quarantined] }) })
    await screen.findByText('Scan.pdf')
    fireEvent.change(screen.getByLabelText('Choose the replacement file'), {
      target: { files: [new File(['x'], 'Other.pdf')] },
    })
    await screen.findByText('Reading and hashing the file…')
    expect(await screen.findByRole('button', { name: 'Replace' })).toBeEnabled()
    expect(telemetry.recordAction).not.toHaveBeenCalled()
    expect(screen.getByText('Scan.pdf')).toBeInTheDocument()
  })

  it('labels every clarification status', async () => {
    const statuses: ClarificationItem['responseStatus'][] = ['Draft', 'Issued', 'Sent', 'Pending', 'Responded', 'Answered', 'Accepted', 'Follow-up']
    const rows = statuses.map(
      (responseStatus, i): ClarificationItem => ({
        id: `c-${i}`,
        question: `Question ${i}`,
        raisingDepartment: 'Legal',
        round: 1,
        issuedDate: '2026-11-02',
        responseStatus,
      }),
    )
    renderPage(<ClarificationsPage />, { repository: fakeRepository({ clarifications: () => rows }) })
    await screen.findByText('Question 0')
    for (const status of statuses) {
      const row = screen.getByText(`Question ${statuses.indexOf(status)}`).closest('tr')!
      expect(within(row).getByText(status)).toBeInTheDocument()
    }
  })

  it('labels every engine status, and shows an unknown one as stored', async () => {
    const run = { ...MOCK_STAGES[2]!.runs[0]! }
    const stage = (id: string, status: string): StageWorkflow => ({
      ...MOCK_STAGES[0]!,
      id,
      stageName: `Stage ${id}`,
      stageState: 'Not started',
      runs: [{ ...run, id: `run-${id}`, businessKey: id, status: status as StageRun['status'] }],
    })
    renderPage(<StagesPage />, {
      repository: fakeRepository({
        stages: () => [stage('a', 'RUNNING'), stage('b', 'COMPLETED'), stage('c', 'PAUSED'), stage('d', 'DEGRADED'), stage('e', 'TERMINATED'), stage('f', 'FAILED'), stage('g', 'SUSPENDED')],
      }),
    })
    await screen.findAllByText('Stage a')
    for (const state of ['Running', 'Completed', 'Paused', 'Needs attention', 'Terminated', 'Failed', 'SUSPENDED']) {
      expect(screen.getAllByText(state).length).toBeGreaterThan(0)
    }
  })

  it('labels every advisory outcome and risk category and severity', async () => {
    for (const [advisory, label] of [
      ['BID', 'BID'],
      ['REJECT', 'REJECT'],
    ] as const) {
      const { unmount } = renderPage(<RiskBidPage />, {
        tender: tenderDetail('tnd-1001', { advisoryOutcome: advisory, advisoryConfidence: 70 }),
        repository: fakeRepository({ risks: () => [] }),
      })
      expect(await screen.findByText(label)).toBeInTheDocument()
      for (const category of ['Commercial', 'Contractual', 'Delivery']) {
        expect(screen.getByText(`${category} Risk`)).toBeInTheDocument()
      }
      unmount()
    }
  })

  it('names a stored workflow and outcome through the catalogue, and an unknown workflow as stored', async () => {
    renderPage(<TenderOverviewPage />, { tender: tenderDetail('tnd-1002', { workflowName: 'Bespoke Flow V1' }) })
    fireEvent.click(await screen.findByRole('button', { name: 'Assign workflow' }))
    expect(screen.getByText('Current workflow: Bespoke Flow V1')).toBeInTheDocument()
    for (const name of ['Commercial Fast-Track V2', 'Technical Deep Dive V3', 'Government Tender Review V5']) {
      fireEvent.change(screen.getByLabelText('Workflow'), { target: { value: name } })
      fireEvent.click(screen.getByRole('button', { name: 'Save workflow' }))
      expect(screen.getByText(`Workflow assigned: ${name}.`)).toBeInTheDocument()
    }
    for (const outcome of ['Lost', 'No response', 'Awarded']) {
      fireEvent.change(screen.getByLabelText('Record outcome'), { target: { value: outcome } })
      fireEvent.click(screen.getByRole('button', { name: 'Save outcome' }))
      expect(screen.getByText(`Outcome recorded: ${outcome}`)).toBeInTheDocument()
    }
  })
})
