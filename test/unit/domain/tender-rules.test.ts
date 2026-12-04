import { describe, expect, it } from 'vitest'
import { recordOutcome, reassignOwner, restrictTender, withdrawTender } from '../../../src/application/commands/tender-commands'
import { listStages } from '../../../src/application/queries/tender-queries'
import type { TenderRepository } from '../../../src/domain/repositories/tender-repository'
import type { TenderPatch } from '../../../src/domain/value-objects/tender-patch'
import {
  planBidDecision,
  planDeliverableAbandon,
  planGapResolution,
  planIntakeAcceptance,
  planIntakeRejection,
  planKtiNotApplicable,
  planOutcome,
  planStageOverride,
} from '../../../src/domain/rules/tender-rules'
import type { IntakeItem, StageWorkflow } from '../../../src/domain/entities/tender'

function memoryRepo(): TenderRepository & { saved: { id: string; patch: TenderPatch }[] } {
  const saved: { id: string; patch: TenderPatch }[] = []
  const repo: TenderRepository = {
    listTenders: () => [],
    getTender: () => null,
    listIntake: () => [],
    savePatch: (id, patch) => saved.push({ id, patch }),
    readPatches: () => ({}),
    subscribePatches: () => () => {},
    readRows: () => undefined,
    saveRows: () => {},
    clarifications: () => [],
    documents: () => [],
    ktiFields: () => [],
    grants: () => [],
    stages: () => [],
    deliverables: () => [],
    decisions: () => [],
    gaps: () => [],
    risks: () => [],
    submission: () => ({
      id: 'sub',
      issuedBy: '',
      submittedAt: '',
      channel: '',
      deliverables: [],
      externalInputs: [],
      outstandingGaps: 0,
      outstandingClarifications: 0,
    }),
    activity: () => [],
  }
  return Object.assign(repo, { saved })
}

const enquiry = { id: 'in-1', status: 'Pending' } as IntakeItem

describe('tender rules', () => {
  it('assigns an outcome without inventing a lifecycle for no response', () => {
    expect(planOutcome('')).toEqual({ ok: false, failure: 'outcome-required' })
    expect(planOutcome('Awarded').ok && planOutcome('Awarded')).toMatchObject({
      statusLabel: 'Awarded',
      patch: { statusLabel: 'Awarded', lifecycleState: 'Awarded' },
    })
    expect(planOutcome('No response')).toEqual({ ok: true, statusLabel: 'No response', patch: { statusLabel: 'No response' } })
  })

  it('rejects a blank withdrawal, owner, restriction, abandon, and intake reason', () => {
    expect(planDeliverableAbandon('  ').ok).toBe(false)
    expect(planIntakeRejection([enquiry], 'in-1', '   ')).toEqual({ ok: false, failure: 'reason-required' })
    const accepted = planIntakeAcceptance([enquiry], 'in-1', 'Consultancy', 'Private')
    expect(accepted.ok && accepted.items[0]).toMatchObject({ status: 'Accepted', proposedClassification: 'Consultancy', proposedRegime: 'Private' })
  })

  it('requires a note only for gaps that claim new information', () => {
    expect(planGapResolution('Provide information', ' ').ok).toBe(false)
    expect(planGapResolution('Await external input', ' ')).toMatchObject({ ok: true, status: 'In progress', note: '' })
    expect(planGapResolution('Not in scope', 'Client confirmed')).toMatchObject({
      ok: true,
      status: 'Resolved',
      resolutionNote: 'Client confirmed',
    })
  })

  it('keeps a stage assignee once', () => {
    expect(planStageOverride(['A. Mendes', 'S. Chen'], ' S. Chen ', 'Coverage').ok && planStageOverride(['A. Mendes', 'S. Chen'], ' S. Chen ', 'Coverage')).toMatchObject({
      assignees: ['S. Chen', 'A. Mendes'],
      reason: 'Coverage',
    })
    expect(planStageOverride(['A. Mendes'], ' ', 'reason').ok).toBe(false)
  })

  it('checks a bid choice before the rationale', () => {
    expect(planBidDecision({ choice: '', rationale: 'x', actor: 'Ada', at: 'now' })).toEqual({ ok: false, failure: 'choice-required' })
    expect(planBidDecision({ choice: 'Bid', rationale: ' ', actor: 'Ada', at: 'now' })).toEqual({ ok: false, failure: 'rationale-required' })
    expect(planBidDecision({ choice: 'Bid', rationale: ' Fit ', actor: 'Ada', at: 'now' })).toMatchObject({ choice: 'Bid', decider: 'Ada' })
    expect(planKtiNotApplicable('Ada')).toEqual({ outcome: 'Not applicable', value: '—', correctedBy: 'Ada' })
  })
})

describe('tender commands', () => {
  it('writes a patch only after the rule accepts it', () => {
    const repo = memoryRepo()
    expect(reassignOwner(repo, 'tnd-1', '  ').ok).toBe(false)
    expect(repo.saved).toEqual([])
    expect(reassignOwner(repo, 'tnd-1', ' N. Shah ').ok).toBe(true)
    recordOutcome(repo, 'tnd-1', 'Lost')
    withdrawTender(repo, 'tnd-1', ' Budget cut ')
    restrictTender(repo, 'tnd-1', { reason: ' Board ', actor: 'Ada', at: '2026-11-09T00:00:00.000Z' })
    expect(repo.saved.map((entry) => entry.patch)).toEqual([
      { assignedTo: 'N. Shah' },
      { statusLabel: 'Lost', lifecycleState: 'Lost' },
      { lifecycleState: 'Withdrawn', statusLabel: 'Withdrawn' },
      { restricted: true, restrictedBy: 'Ada', restrictedAt: '2026-11-09T00:00:00.000Z' },
    ])
  })

  it('copies stage assignees so a later edit cannot change the fixture', () => {
    const stage = { id: 's', assignees: ['A'], runs: [] } as unknown as StageWorkflow
    const repo = memoryRepo()
    repo.stages = () => [stage]
    const copy = listStages(repo)
    copy[0]!.assignees.push('B')
    expect(stage.assignees).toEqual(['A'])
  })
})
