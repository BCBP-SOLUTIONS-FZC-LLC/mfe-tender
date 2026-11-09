import type { GapItem, GapResolution, IntakeItem, KtiField, KtiOutcome } from './model'
import type { TenderPatch } from './patch'

export type RuleFailure =
  | 'reason-required'
  | 'owner-required'
  | 'outcome-required'
  | 'fields-required'
  | 'choice-required'
  | 'rationale-required'
  | 'note-required'
  | 'question-required'

type Ok<T extends object = Record<string, never>> = { ok: true } & T
type Err<F extends RuleFailure = RuleFailure> = { ok: false; failure: F }

function text(value: string): string {
  return value.trim()
}

export function planWorkflowAssignment(workflowName: string): TenderPatch {
  return { workflowName }
}

export function planOwnerReassignment(raw: string): Ok<{ name: string; patch: TenderPatch }> | Err<'owner-required'> {
  const name = text(raw)
  if (!name) return { ok: false, failure: 'owner-required' }
  return { ok: true, name, patch: { assignedTo: name } }
}

export function planOutcome(
  outcome: string,
): Ok<{ statusLabel: string; patch: TenderPatch }> | Err<'outcome-required'> {
  if (!outcome) return { ok: false, failure: 'outcome-required' }
  const lifecycle = outcome === 'Awarded' || outcome === 'Lost' ? outcome : undefined
  return {
    ok: true,
    statusLabel: outcome,
    patch: { statusLabel: outcome, ...(lifecycle ? { lifecycleState: lifecycle } : {}) },
  }
}

export function planWithdrawal(
  raw: string,
): Ok<{ reason: string; patch: TenderPatch }> | Err<'reason-required'> {
  const reason = text(raw)
  if (!reason) return { ok: false, failure: 'reason-required' }
  return { ok: true, reason, patch: { lifecycleState: 'Withdrawn', statusLabel: 'Withdrawn' } }
}

export function planRestriction(input: {
  reason: string
  actor: string
  at: string
}): Ok<{ reason: string; patch: TenderPatch }> | Err<'reason-required'> {
  const reason = text(input.reason)
  if (!reason) return { ok: false, failure: 'reason-required' }
  return {
    ok: true,
    reason,
    patch: { restricted: true, restrictedAt: input.at, restrictedBy: input.actor },
  }
}

export function planIntakeAcceptance(
  items: readonly IntakeItem[],
  id: string,
  classification: string,
  regime: string,
): IntakeItem[] {
  return items.map((item) =>
    item.id === id ? { ...item, status: 'Accepted', proposedClassification: classification, proposedRegime: regime } : item,
  )
}

export function planIntakeRejection(
  items: readonly IntakeItem[],
  id: string,
  raw: string,
): Ok<{ items: IntakeItem[]; reason: string }> | Err<'reason-required'> {
  const reason = text(raw)
  if (!reason) return { ok: false, failure: 'reason-required' }
  return {
    ok: true,
    reason,
    items: items.map((item) => (item.id === id ? { ...item, status: 'Rejected' } : item)),
  }
}

export function planAccessGrant(user: string, reason: string): Ok<{ user: string; reason: string }> | Err<'fields-required'> {
  const name = text(user)
  const why = text(reason)
  if (!name || !why) return { ok: false, failure: 'fields-required' }
  return { ok: true, user: name, reason: why }
}

export function planDecision(input: {
  decision: string
  decider: string
  rationale: string
  inputs: string
}): Ok<{ decision: string; decider: string; rationale: string; inputs: string }> | Err<'fields-required'> {
  const decision = text(input.decision)
  const decider = text(input.decider)
  const rationale = text(input.rationale)
  if (!decision || !decider || !rationale) return { ok: false, failure: 'fields-required' }
  return { ok: true, decision, decider, rationale, inputs: text(input.inputs) || '—' }
}

export function planGapResolution(
  outcome: GapResolution,
  rawNote: string,
): Ok<{ status: GapItem['status']; resolutionOutcome: GapResolution; resolutionNote?: string; note: string }> | Err<'note-required'> {
  const note = text(rawNote)
  if ((outcome === 'Provide information' || outcome === 'Accept assumption') && !note) {
    return { ok: false, failure: 'note-required' }
  }
  return {
    ok: true,
    status: outcome === 'Await external input' ? 'In progress' : 'Resolved',
    resolutionOutcome: outcome,
    resolutionNote: note || undefined,
    note,
  }
}

export function planClarification(raw: string): Ok<{ question: string }> | Err<'question-required'> {
  const question = text(raw)
  if (!question) return { ok: false, failure: 'question-required' }
  return { ok: true, question }
}

export function planStageOverride(
  assignees: readonly string[],
  rawAssignee: string,
  rawReason: string,
): Ok<{ assignees: string[]; assignee: string; reason: string }> | Err<'fields-required'> {
  const assignee = text(rawAssignee)
  const reason = text(rawReason)
  if (!assignee || !reason) return { ok: false, failure: 'fields-required' }
  return { ok: true, assignee, reason, assignees: [...new Set([assignee, ...assignees])] }
}

export function planDeliverableAbandon(raw: string): Ok<{ reason: string }> | Err<'reason-required'> {
  const reason = text(raw)
  if (!reason) return { ok: false, failure: 'reason-required' }
  return { ok: true, reason }
}

export function planBidDecision(input: {
  choice: string
  rationale: string
  decider: string
}): Ok<{ choice: string; decider: string }> | Err<'choice-required' | 'rationale-required'> {
  if (!input.choice) return { ok: false, failure: 'choice-required' }
  const rationale = text(input.rationale)
  const decider = text(input.decider)
  if (!rationale || !decider) return { ok: false, failure: 'rationale-required' }
  return { ok: true, choice: input.choice, decider }
}

export function planKtiValue(value: string, actor: string): Pick<KtiField, 'value' | 'correctedBy' | 'outcome'> {
  return { value, correctedBy: actor, outcome: 'Found' }
}

export function planKtiOutcome(outcome: KtiOutcome, actor: string): Pick<KtiField, 'outcome' | 'correctedBy'> {
  return { outcome, correctedBy: actor }
}

export function planKtiNotApplicable(actor: string): Pick<KtiField, 'outcome' | 'value' | 'correctedBy'> {
  return { outcome: 'Not applicable', value: '—', correctedBy: actor }
}

export function planKtiReextract(): Pick<KtiField, 'reextractQueued'> {
  return { reextractQueued: true }
}
