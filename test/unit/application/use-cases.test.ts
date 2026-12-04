// The use cases over an in-memory repository: no React, no SDK runtime, no infrastructure (ADR 0001,
// 0005). Queries hand out copies the caller may edit; commands save the rule's patch only when the rule
// accepts, and return the rule's decision either way.
import { describe, expect, it } from 'vitest'
import type {
  AccessGrant,
  ClarificationItem,
  DecisionItem,
  DeliverableItem,
  GapItem,
  IntakeItem,
  KtiField,
  StageWorkflow,
  SubmissionRecord,
  TenderDetail,
  TenderDocument,
  TenderListItem,
} from '../../../src/domain/entities/tender'
import type { TenderRepository } from '../../../src/domain/repositories/tender-repository'
import type { TenderPatch } from '../../../src/domain/value-objects/tender-patch'
import * as useCases from '../../../src/application/use-cases/tender'

/** A repository held in memory: one row of each kind, and every write recorded. */
function memoryRepository() {
  const patches: Array<[string, TenderPatch]> = []
  const rows = new Map<string, unknown[]>()
  const intake = [{ id: 'in-1', packageLabel: 'Pkg', status: 'Pending' }] as unknown as IntakeItem[]
  const stage = { id: 'st-1', assignees: ['Ann'], runs: [] } as unknown as StageWorkflow
  const deliverable = { id: 'dl-1', dependencies: ['dl-0'] } as unknown as DeliverableItem
  const repo: TenderRepository = {
    listTenders: () => [{ id: 'tnd-1' }] as unknown as TenderListItem[],
    getTender: (id) => (id === 'tnd-1' ? ({ id } as unknown as TenderDetail) : null),
    listIntake: () => intake,
    savePatch: (id, patch) => void patches.push([id, patch]),
    readPatches: () => Object.fromEntries(patches),
    subscribePatches: () => () => {},
    readRows: <T,>(key: string) => rows.get(key) as T[] | undefined,
    saveRows: (key, value) => void rows.set(key, [...value]),
    clarifications: () => [{ id: 'cl-1' }] as unknown as ClarificationItem[],
    documents: () => [{ id: 'doc-1' }] as unknown as TenderDocument[],
    ktiFields: () => [{ id: 'kti-1' }] as unknown as KtiField[],
    grants: () => [{ id: 'gr-1' }] as unknown as AccessGrant[],
    stages: () => [stage],
    deliverables: () => [deliverable],
    decisions: () => [{ id: 'dc-1' }] as unknown as DecisionItem[],
    gaps: () => [{ id: 'gap-1' }] as unknown as GapItem[],
    risks: () => [],
    submission: () => ({ id: 'sub' }) as unknown as SubmissionRecord,
    activity: () => [],
  }
  return { repo, patches, rows, intake, stage, deliverable }
}

describe('queries', () => {
  it('pass the repository\'s tenders, tender, risks, submission and activity through', () => {
    const { repo } = memoryRepository()
    expect(useCases.listTenders(repo)).toEqual([{ id: 'tnd-1' }])
    expect(useCases.getTender(repo, 'tnd-1')).toEqual({ id: 'tnd-1' })
    expect(useCases.getTender(repo, 'nope')).toBeNull()
    expect(useCases.listRisks(repo)).toEqual([])
    expect(useCases.getSubmission(repo)).toEqual({ id: 'sub' })
    expect(useCases.listActivity(repo)).toEqual([])
  })

  it.each([
    ['listIntake', 'in-1'],
    ['listClarifications', 'cl-1'],
    ['listDocuments', 'doc-1'],
    ['listKtiFields', 'kti-1'],
    ['listGrants', 'gr-1'],
    ['listDecisions', 'dc-1'],
    ['listGaps', 'gap-1'],
  ] as const)('%s returns copies, so an edit cannot reach the repository\'s row', (name, id) => {
    const { repo } = memoryRepository()
    const first = useCases[name](repo) as Array<{ id: string }>
    expect(first.map((r) => r.id)).toEqual([id])
    first[0]!.id = 'edited'
    expect((useCases[name](repo) as Array<{ id: string }>)[0]!.id).toBe(id)
  })

  it('copies the nested lists of stages and deliverables too', () => {
    const { repo, stage, deliverable } = memoryRepository()
    const [s] = useCases.listStages(repo)
    const [d] = useCases.listDeliverables(repo)
    s!.assignees.push('Bob')
    d!.dependencies.push('dl-9')
    expect(stage.assignees).toEqual(['Ann'])
    expect(deliverable.dependencies).toEqual(['dl-0'])
  })

  it('stores intake rows under one key and reads them back; nothing stored is undefined', () => {
    const { repo, rows } = memoryRepository()
    expect(useCases.loadStoredIntake(repo)).toBeUndefined()
    const edited = [{ id: 'in-1', status: 'Accepted' }] as unknown as IntakeItem[]
    useCases.storeIntake(repo, edited)
    expect([...rows.keys()]).toEqual(['intake.packages'])
    expect(useCases.loadStoredIntake(repo)).toEqual(edited)
  })
})

describe('commands', () => {
  it('assigns a workflow unconditionally', () => {
    const { repo, patches } = memoryRepository()
    useCases.assignWorkflow(repo, 'tnd-1', 'Review V5')
    expect(patches).toEqual([['tnd-1', { workflowName: 'Review V5' }]])
  })

  it('saves nothing and returns the refusal for each blank input', () => {
    const { repo, patches } = memoryRepository()
    expect(useCases.reassignOwner(repo, 'tnd-1', '  ')).toEqual({ ok: false, failure: 'owner-required' })
    expect(useCases.recordOutcome(repo, 'tnd-1', '')).toEqual({ ok: false, failure: 'outcome-required' })
    expect(useCases.withdrawTender(repo, 'tnd-1', '')).toEqual({ ok: false, failure: 'reason-required' })
    expect(useCases.restrictTender(repo, 'tnd-1', { reason: ' ', actor: 'Ada', at: '2026-01-01' })).toEqual({
      ok: false,
      failure: 'reason-required',
    })
    expect(useCases.recordBidDecision(repo, 'tnd-1', { choice: 'Bid', rationale: ' ', actor: 'Ada', at: 'now' })).toEqual({
      ok: false,
      failure: 'rationale-required',
    })
    expect(patches).toEqual([])
  })

  it('saves the rule\'s patch for each acceptance and returns the decision', () => {
    const { repo, patches } = memoryRepository()
    expect(useCases.reassignOwner(repo, 'tnd-1', ' Ada ')).toMatchObject({ ok: true, name: 'Ada' })
    expect(useCases.recordOutcome(repo, 'tnd-1', 'Awarded')).toMatchObject({ ok: true, statusLabel: 'Awarded' })
    expect(useCases.withdrawTender(repo, 'tnd-1', 'Client cancelled')).toMatchObject({ ok: true, reason: 'Client cancelled' })
    expect(useCases.restrictTender(repo, 'tnd-1', { reason: 'Legal', actor: 'Ada', at: '2026-01-01' })).toMatchObject({ ok: true })
    expect(useCases.recordBidDecision(repo, 'tnd-1', { choice: 'No-Bid', rationale: 'Margin', actor: 'Ada', at: '2026-01-02' })).toMatchObject({
      ok: true,
      decider: 'Ada',
    })
    expect(patches.map(([, p]) => p)).toEqual([
      { assignedTo: 'Ada' },
      { statusLabel: 'Awarded', lifecycleState: 'Awarded' },
      { lifecycleState: 'Withdrawn', statusLabel: 'Withdrawn' },
      { restricted: true, restrictedAt: '2026-01-01', restrictedBy: 'Ada' },
      { bidDecision: 'No-Bid', bidRationale: 'Margin', bidDecidedBy: 'Ada', bidDecidedAt: '2026-01-02' },
    ])
  })

  it('re-exports the planning rules the pages call', () => {
    for (const name of [
      'planAccessGrant',
      'planBidDecision',
      'planClarification',
      'planClarificationAcceptance',
      'planClarificationFollowUp',
      'planClarificationResponse',
      'planDecision',
      'planDocumentReplacement',
      'planDocumentUpload',
      'planGrantExpiry',
      'planDeliverableAbandon',
      'planGapResolution',
      'planIntakeAcceptance',
      'planIntakeRejection',
      'planKtiNotApplicable',
      'planKtiOutcome',
      'planKtiReextract',
      'planKtiValue',
      'planStageOverride',
      'planWorkflowStart',
    ] as const) {
      expect(typeof useCases[name], name).toBe('function')
    }
  })
})
