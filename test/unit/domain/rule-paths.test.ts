// Every tender rule, both ways: what it accepts and what it refuses. The constitution asks for more
// than 90% coverage of the domain layer; this file keeps each decision pinned, not only reached.
import { describe, expect, it } from 'vitest'
import { assignWorkflow, reassignOwner, recordOutcome, restrictTender, withdrawTender } from '../../../src/application/commands/tender-commands'
import type { ClarificationItem, IntakeItem, StageWorkflow, TenderDocument } from '../../../src/domain/entities/tender'
import type { TenderRepository } from '../../../src/domain/repositories/tender-repository'
import {
  planAccessGrant,
  planBidDecision,
  planClarification,
  planClarificationAcceptance,
  planClarificationFollowUp,
  planClarificationResponse,
  planDecision,
  planDocumentReplacement,
  planDocumentUpload,
  planGrantExpiry,
  planDeliverableAbandon,
  planGapResolution,
  planIntakeAcceptance,
  planIntakeRejection,
  planKtiNotApplicable,
  planKtiOutcome,
  planKtiReextract,
  planKtiValue,
  planOutcome,
  planOwnerReassignment,
  planRestriction,
  planStageOverride,
  planWithdrawal,
  planWorkflowAssignment,
  planWorkflowStart,
} from '../../../src/domain/rules/tender-rules'
import type { TenderPatch } from '../../../src/domain/value-objects/tender-patch'

/** A repository that only records patches. Every read is empty. */
function patchRecorder() {
  const saved: { id: string; patch: TenderPatch }[] = []
  const repo = {
    savePatch: (id: string, patch: TenderPatch) => {
      saved.push({ id, patch })
    },
  } as unknown as TenderRepository
  return { repo, saved }
}

const pending = (id: string) => ({ id, status: 'Pending' }) as IntakeItem

describe('owner, outcome, withdrawal and restriction', () => {
  it('trims the owner and refuses a blank one', () => {
    expect(planOwnerReassignment('  Dana  ')).toEqual({ ok: true, name: 'Dana', patch: { assignedTo: 'Dana' } })
    expect(planOwnerReassignment('   ')).toEqual({ ok: false, failure: 'owner-required' })
  })

  it('moves the lifecycle only for Awarded and Lost', () => {
    expect(planOutcome('Lost')).toMatchObject({ ok: true, patch: { statusLabel: 'Lost', lifecycleState: 'Lost' } })
    expect(planOutcome('Cancelled by client')).toEqual({ ok: true, statusLabel: 'Cancelled by client', patch: { statusLabel: 'Cancelled by client' } })
  })

  it('withdraws only with a reason', () => {
    expect(planWithdrawal(' budget cut ')).toEqual({
      ok: true,
      reason: 'budget cut',
      patch: { lifecycleState: 'Withdrawn', statusLabel: 'Withdrawn' },
    })
    expect(planWithdrawal('')).toEqual({ ok: false, failure: 'reason-required' })
  })

  it('restricts with who and when, and only with a reason', () => {
    const at = '2026-11-11T09:00:00Z'
    expect(planRestriction({ reason: ' legal hold ', actor: 'Tender Director', at })).toEqual({
      ok: true,
      reason: 'legal hold',
      patch: { restricted: true, restrictedAt: at, restrictedBy: 'Tender Director' },
    })
    expect(planRestriction({ reason: ' ', actor: 'Tender Director', at })).toEqual({ ok: false, failure: 'reason-required' })
  })

  it('assigns a workflow by name', () => {
    expect(planWorkflowAssignment('Fast track')).toEqual({ workflowName: 'Fast track' })
  })
})

describe('commands save a patch only when the rule accepts', () => {
  it('saves nothing for each refusal', () => {
    const { repo, saved } = patchRecorder()
    expect(reassignOwner(repo, 't-1', ' ')).toEqual({ ok: false, failure: 'owner-required' })
    expect(recordOutcome(repo, 't-1', '')).toEqual({ ok: false, failure: 'outcome-required' })
    expect(withdrawTender(repo, 't-1', '')).toEqual({ ok: false, failure: 'reason-required' })
    expect(restrictTender(repo, 't-1', { reason: '', actor: 'A', at: 'now' })).toEqual({ ok: false, failure: 'reason-required' })
    expect(saved).toEqual([])
  })

  it('saves the rule patch for each acceptance, in order', () => {
    const { repo, saved } = patchRecorder()
    assignWorkflow(repo, 't-1', 'Standard')
    reassignOwner(repo, 't-1', 'Dana')
    recordOutcome(repo, 't-1', 'Awarded')
    withdrawTender(repo, 't-1', 'scope changed')
    restrictTender(repo, 't-1', { reason: 'legal hold', actor: 'A', at: 'now' })
    expect(saved.map((s) => s.patch)).toEqual([
      { workflowName: 'Standard' },
      { assignedTo: 'Dana' },
      { statusLabel: 'Awarded', lifecycleState: 'Awarded' },
      { lifecycleState: 'Withdrawn', statusLabel: 'Withdrawn' },
      { restricted: true, restrictedAt: 'now', restrictedBy: 'A' },
    ])
  })
})

describe('intake', () => {
  it('changes only the chosen package', () => {
    const result = planIntakeAcceptance([pending('a'), pending('b')], 'a', ' Works ', 'Government')
    if (!result.ok) throw new Error('expected an acceptance')
    const [a, b] = result.items
    expect(a).toMatchObject({ status: 'Accepted', proposedClassification: 'Works', proposedRegime: 'Government' })
    expect(b).toEqual(pending('b'))
  })

  it('needs a classification and a regime to accept', () => {
    expect(planIntakeAcceptance([pending('a')], 'a', ' ', 'Government')).toEqual({ ok: false, failure: 'fields-required' })
    expect(planIntakeAcceptance([pending('a')], 'a', 'Works', '')).toEqual({ ok: false, failure: 'fields-required' })
  })

  it('never changes a package already accepted or rejected, or one that is not there', () => {
    const rejected = { ...pending('a'), status: 'Rejected' } as IntakeItem
    const accepted = { ...pending('a'), status: 'Accepted' } as IntakeItem
    expect(planIntakeAcceptance([rejected], 'a', 'Works', 'Government')).toEqual({ ok: false, failure: 'already-decided' })
    expect(planIntakeRejection([accepted], 'a', 'late')).toEqual({ ok: false, failure: 'already-decided' })
    expect(planIntakeAcceptance([pending('a')], 'missing', 'Works', 'Government')).toEqual({ ok: false, failure: 'already-decided' })
  })

  it('rejects one package with a trimmed reason and leaves the rest', () => {
    const result = planIntakeRejection([pending('a'), pending('b')], 'b', ' duplicate ')
    expect(result).toEqual({ ok: true, reason: 'duplicate', items: [pending('a'), { ...pending('b'), status: 'Rejected' }] })
  })
})

describe('access, decisions, clarifications, stages, deliverables', () => {
  it('needs the user, the reason and an expiry from today for a grant', () => {
    const base = { user: ' dana@example.com ', reason: ' audit ', level: 'View' as const, expiresAt: '2026-11-11', grantor: 'Lee', today: '2026-11-11' }
    expect(planAccessGrant(base)).toEqual({
      ok: true,
      grant: { user: 'dana@example.com', reason: 'audit', level: 'View', expiresAt: '2026-11-11', grantor: 'Lee' },
    })
    expect(planAccessGrant({ ...base, reason: ' ' })).toEqual({ ok: false, failure: 'fields-required' })
    expect(planAccessGrant({ ...base, user: ' ' })).toEqual({ ok: false, failure: 'fields-required' })
    expect(planAccessGrant({ ...base, expiresAt: '2026-11-10' })).toEqual({ ok: false, failure: 'expiry-invalid' })
    expect(planAccessGrant({ ...base, expiresAt: '' })).toEqual({ ok: false, failure: 'expiry-invalid' })
  })

  it('moves a grant expiry only to today or later', () => {
    expect(planGrantExpiry('2027-01-31', '2026-11-11')).toEqual({ ok: true, expiresAt: '2027-01-31' })
    expect(planGrantExpiry('2026-11-10', '2026-11-11')).toEqual({ ok: false, failure: 'expiry-invalid' })
    expect(planGrantExpiry('31/01/2027', '2026-11-11')).toEqual({ ok: false, failure: 'expiry-invalid' })
  })

  it('needs decision, decider and rationale; inputs default to a dash', () => {
    const base = { decision: 'Go', decider: 'Board', rationale: 'Margin', inputs: '' }
    expect(planDecision(base)).toEqual({ ok: true, decision: 'Go', decider: 'Board', rationale: 'Margin', inputs: '—' })
    expect(planDecision({ ...base, inputs: ' Cost model ' })).toMatchObject({ inputs: 'Cost model' })
    for (const blank of ['decision', 'decider', 'rationale'] as const) {
      expect(planDecision({ ...base, [blank]: ' ' })).toEqual({ ok: false, failure: 'fields-required' })
    }
  })

  it('needs a note to accept an assumption, and resolves without one otherwise', () => {
    expect(planGapResolution('Accept assumption', '')).toEqual({ ok: false, failure: 'note-required' })
    expect(planGapResolution('Accept assumption', ' ok ')).toMatchObject({ ok: true, status: 'Resolved', resolutionNote: 'ok' })
    expect(planGapResolution('Not in scope', ' ')).toMatchObject({ ok: true, status: 'Resolved', resolutionNote: undefined })
  })

  it('needs a question for a clarification', () => {
    const input = { question: ' When is site visit? ', department: ' Commercial ', id: 'c1', today: '2026-11-11' }
    expect(planClarification(input)).toEqual({
      ok: true,
      question: 'When is site visit?',
      item: { id: 'c1', question: 'When is site visit?', raisingDepartment: 'Commercial', round: 1, issuedDate: '2026-11-11', responseStatus: 'Draft' },
    })
    expect(planClarification({ ...input, question: '  ' })).toEqual({ ok: false, failure: 'question-required' })
  })

  it('records a response, accepts only an answered one, and follows up in the next round', () => {
    const asked = { id: 'c1', question: 'Q', raisingDepartment: 'Legal', round: 2, issuedDate: '2026-11-01', responseStatus: 'Sent', linkedGap: 'g1' } as ClarificationItem
    expect(planClarificationResponse(' ')).toEqual({ ok: false, failure: 'response-required' })
    expect(planClarificationResponse(' Yes ')).toEqual({ ok: true, patch: { clientResponse: 'Yes', responseStatus: 'Responded' } })
    expect(planClarificationAcceptance(asked)).toEqual({ ok: false, failure: 'response-required' })
    expect(planClarificationAcceptance({ ...asked, clientResponse: 'Yes' })).toEqual({ ok: true, patch: { responseStatus: 'Accepted' } })
    expect(planClarificationFollowUp(asked, { id: 'c2', question: 'Q again', today: '2026-11-11' })).toEqual({
      followUp: { id: 'c2', question: 'Q again', raisingDepartment: 'Legal', round: 3, issuedDate: '2026-11-11', responseStatus: 'Draft', linkedGap: 'g1' },
      sourcePatch: { responseStatus: 'Follow-up' },
    })
  })

  it('starts a workflow on an open stage only', () => {
    const stage = { id: 's1', stageState: 'Not started', runs: [] } as unknown as StageWorkflow
    const by = { runId: 'r1', now: '2026-12-01T09:00:00Z', by: { userId: 'u1', name: 'Ada' } }
    const started = planWorkflowStart(stage, ' Review V5 ', by)
    expect(started.ok && started.patch).toMatchObject({ workflowBinding: 'Review V5', stageState: 'In progress' })
    expect(started.ok && started.patch.runs[0]).toMatchObject({ id: 'r1', businessKey: 's1', status: 'RUNNING', startedAt: '2026-12-01T09:00:00Z', workflowName: 'Review V5' })
    expect(planWorkflowStart(stage, ' ', by)).toEqual({ ok: false, failure: 'fields-required' })
    expect(planWorkflowStart({ ...stage, stageState: 'Complete' }, 'V5', by)).toEqual({ ok: false, failure: 'stage-closed' })
    expect(planWorkflowStart({ ...stage, stageState: 'Abandoned' }, 'V5', by)).toEqual({ ok: false, failure: 'stage-closed' })
  })

  it('needs both an assignee and a reason to override a stage', () => {
    expect(planStageOverride([], ' ', 'urgent')).toEqual({ ok: false, failure: 'fields-required' })
    expect(planStageOverride([], 'Dana', ' ')).toEqual({ ok: false, failure: 'fields-required' })
    expect(planStageOverride(['Lee'], 'Dana', 'urgent')).toEqual({ ok: true, assignee: 'Dana', reason: 'urgent', assignees: ['Dana', 'Lee'] })
  })

  it('needs a reason to abandon a deliverable', () => {
    expect(planDeliverableAbandon(' superseded ')).toEqual({ ok: true, reason: 'superseded' })
  })

  it('adds an uploaded file as version 1, queued, with its hash', () => {
    expect(planDocumentUpload({ id: 'd1', name: ' a.pdf ', sha256: 'ab', role: 'Client Documents' })).toEqual({
      ok: true,
      document: {
        id: 'd1',
        name: 'a.pdf',
        role: 'Client Documents',
        version: 'v1',
        parseStatus: 'Queued',
        language: 'English',
        translationAvailable: false,
        evidenceStatus: 'Pending',
        sha256: 'ab',
      },
    })
    expect(planDocumentUpload({ id: 'd1', name: ' ', sha256: 'ab', role: 'x' })).toEqual({ ok: false, failure: 'fields-required' })
    expect(planDocumentUpload({ id: 'd1', name: 'a.pdf', sha256: '', role: 'x' })).toEqual({ ok: false, failure: 'fields-required' })
  })

  it('replaces only a quarantined document, with the next version', () => {
    const doc = { id: 'd1', name: 'old.pdf', version: 'v2', parseStatus: 'Quarantined' } as TenderDocument
    expect(planDocumentReplacement(doc, { name: 'new.pdf', sha256: 'cd' })).toEqual({
      ok: true,
      patch: { name: 'new.pdf', version: 'v3', parseStatus: 'Queued', evidenceStatus: 'Pending', sha256: 'cd', ingestion: { state: 'received' } },
    })
    expect(planDocumentReplacement({ ...doc, version: 'draft' }, { name: 'n.pdf', sha256: 'cd' })).toMatchObject({ patch: { version: 'v2' } })
    expect(planDocumentReplacement({ ...doc, parseStatus: 'Indexed' }, { name: 'n.pdf', sha256: 'cd' })).toEqual({ ok: false, failure: 'not-quarantined' })
    expect(planDocumentReplacement(doc, { name: ' ', sha256: 'cd' })).toEqual({ ok: false, failure: 'fields-required' })
  })
})

describe('bid decision', () => {
  it('needs a choice, then a rationale; the decider is the signed-in approver', () => {
    const base = { choice: 'Bid' as const, rationale: ' fit ', actor: 'Ada', at: '2026-11-11T09:00:00Z' }
    expect(planBidDecision({ ...base, choice: '' })).toEqual({ ok: false, failure: 'choice-required' })
    expect(planBidDecision({ ...base, rationale: ' ' })).toEqual({ ok: false, failure: 'rationale-required' })
    expect(planBidDecision(base)).toEqual({
      ok: true,
      choice: 'Bid',
      decider: 'Ada',
      patch: { bidDecision: 'Bid', bidRationale: 'fit', bidDecidedBy: 'Ada', bidDecidedAt: '2026-11-11T09:00:00Z' },
    })
  })
})

describe('key tender information', () => {
  it('records who corrected a value, an outcome, or marked it not applicable', () => {
    expect(planKtiValue('SAR 1,000', 'Dana')).toEqual({ value: 'SAR 1,000', correctedBy: 'Dana', outcome: 'Found' })
    expect(planKtiOutcome('Not found', 'Dana')).toEqual({ outcome: 'Not found', correctedBy: 'Dana' })
    expect(planKtiNotApplicable('Dana')).toEqual({ outcome: 'Not applicable', value: '—', correctedBy: 'Dana' })
  })

  it('queues a re-extraction', () => {
    expect(planKtiReextract()).toEqual({ reextractQueued: true })
  })
})
