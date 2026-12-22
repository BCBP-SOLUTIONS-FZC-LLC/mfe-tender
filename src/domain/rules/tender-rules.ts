import type { RunPerson, StageRun } from '../entities/stage-run'
import type {
  AccessGrant,
  BidChoice,
  ClarificationItem,
  DeliverableItem,
  GapItem,
  GapResolution,
  IntakeItem,
  KtiField,
  KtiOutcome,
  StageWorkflow,
  TenderDocument,
} from '../entities/tender'
import type { ExtractionResult, StartGenerationInput } from '../entities/llm'
import { canGenerateWhole, isRunLive } from './evidence-rules'
import type { TenderPatch } from '../value-objects/tender-patch'

export type RuleFailure =
  | 'reason-required'
  | 'owner-required'
  | 'outcome-required'
  | 'fields-required'
  | 'choice-required'
  | 'rationale-required'
  | 'no-recipient'
  | 'note-required'
  | 'question-required'
  | 'response-required'
  | 'already-decided'
  | 'expiry-invalid'
  | 'stage-closed'
  | 'not-quarantined'
  | 'role-required'
  | 'not-generatable'
  | 'run-live'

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

/** Accepts a pending package with the (possibly corrected) classification and regime. A decided package stays decided. */
export function planIntakeAcceptance(
  items: readonly IntakeItem[],
  id: string,
  rawClassification: string,
  rawRegime: string,
): Ok<{ items: IntakeItem[] }> | Err<'fields-required' | 'already-decided'> {
  const item = items.find((i) => i.id === id)
  if (!item || item.status !== 'Pending') return { ok: false, failure: 'already-decided' }
  const classification = text(rawClassification)
  const regime = text(rawRegime)
  if (!classification || !regime) return { ok: false, failure: 'fields-required' }
  return {
    ok: true,
    items: items.map((i) =>
      i.id === id ? { ...i, status: 'Accepted', proposedClassification: classification, proposedRegime: regime } : i,
    ),
  }
}

export function planIntakeRejection(
  items: readonly IntakeItem[],
  id: string,
  raw: string,
): Ok<{ items: IntakeItem[]; reason: string }> | Err<'reason-required' | 'already-decided'> {
  const item = items.find((i) => i.id === id)
  if (!item || item.status !== 'Pending') return { ok: false, failure: 'already-decided' }
  const reason = text(raw)
  if (!reason) return { ok: false, failure: 'reason-required' }
  return {
    ok: true,
    reason,
    items: items.map((i) => (i.id === id ? { ...i, status: 'Rejected' } : i)),
  }
}

/** A grant needs a user, a reason and an expiry from today on (`YYYY-MM-DD`, compared as calendar days). */
export function planAccessGrant(input: {
  user: string
  reason: string
  level: AccessGrant['level']
  expiresAt: string
  grantor: string
  today: string
}): Ok<{ grant: Omit<AccessGrant, 'id'> }> | Err<'fields-required' | 'expiry-invalid'> {
  const user = text(input.user)
  const reason = text(input.reason)
  if (!user || !reason) return { ok: false, failure: 'fields-required' }
  if (!validExpiry(input.expiresAt, input.today)) return { ok: false, failure: 'expiry-invalid' }
  return { ok: true, grant: { user, reason, level: input.level, expiresAt: input.expiresAt, grantor: input.grantor } }
}

/** A new expiry for an existing grant: a calendar date from today on. */
export function planGrantExpiry(expiresAt: string, today: string): Ok<{ expiresAt: string }> | Err<'expiry-invalid'> {
  return validExpiry(expiresAt, today) ? { ok: true, expiresAt } : { ok: false, failure: 'expiry-invalid' }
}

function validExpiry(expiresAt: string, today: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(expiresAt) && expiresAt >= today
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

export function planClarification(input: {
  question: string
  department: string
  id: string
  today: string
}): Ok<{ question: string; item: ClarificationItem }> | Err<'question-required'> {
  const question = text(input.question)
  if (!question) return { ok: false, failure: 'question-required' }
  return {
    ok: true,
    question,
    item: {
      id: input.id,
      question,
      raisingDepartment: text(input.department),
      round: 1,
      issuedDate: input.today,
      responseStatus: 'Draft',
    },
  }
}

/** Records the client's answer to a clarification. */
export function planClarificationResponse(
  raw: string,
): Ok<{ patch: Pick<ClarificationItem, 'clientResponse' | 'responseStatus'> }> | Err<'response-required'> {
  const response = text(raw)
  if (!response) return { ok: false, failure: 'response-required' }
  return { ok: true, patch: { clientResponse: response, responseStatus: 'Responded' } }
}

/** Accepts the client's answer; there must be one. */
export function planClarificationAcceptance(
  item: ClarificationItem,
): Ok<{ patch: Pick<ClarificationItem, 'responseStatus'> }> | Err<'response-required'> {
  if (!item.clientResponse) return { ok: false, failure: 'response-required' }
  return { ok: true, patch: { responseStatus: 'Accepted' } }
}

/** Opens the next round on the same question; the source is marked as followed up. */
export function planClarificationFollowUp(
  source: ClarificationItem,
  input: { id: string; question: string; today: string },
): { followUp: ClarificationItem; sourcePatch: Pick<ClarificationItem, 'responseStatus'> } {
  return {
    followUp: {
      id: input.id,
      question: input.question,
      raisingDepartment: source.raisingDepartment,
      round: source.round + 1,
      issuedDate: input.today,
      responseStatus: 'Draft',
      linkedGap: source.linkedGap,
    },
    sourcePatch: { responseStatus: 'Follow-up' },
  }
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

/**
 * Binds a workflow to a stage and starts it (the fixture action: nothing is sent to the engine until Tender's start
 * route exists, LLD §15 item 15). A complete or abandoned stage cannot be restarted. The run id, the clock and the
 * starter are inputs.
 */
export function planWorkflowStart(
  stage: StageWorkflow,
  workflow: string,
  started: { runId: string; now: string; by: RunPerson },
): Ok<{ patch: Pick<StageWorkflow, 'workflowBinding' | 'stageState' | 'runs'> }> | Err<'stage-closed' | 'fields-required'> {
  if (stage.stageState === 'Complete' || stage.stageState === 'Abandoned') return { ok: false, failure: 'stage-closed' }
  const binding = text(workflow)
  if (!binding) return { ok: false, failure: 'fields-required' }
  const run: StageRun = {
    id: started.runId,
    workflowId: `fixture-${binding}`,
    workflowVersionId: `fixture-${binding}`,
    workflowName: binding,
    businessKey: stage.id,
    status: 'RUNNING',
    currentNodeKeys: [],
    savedNodeKeys: [],
    startedBy: started.by,
    startedAt: started.now,
    recordVersion: 1,
    tasks: [],
  }
  return { ok: true, patch: { workflowBinding: binding, stageState: 'In progress', runs: [run, ...stage.runs] } }
}

/** A newly uploaded file: queued for parsing, evidence pending, version 1. */
export function planDocumentUpload(input: {
  id: string
  name: string
  sha256: string
  role: string
}): Ok<{ document: TenderDocument }> | Err<'fields-required'> {
  const name = text(input.name)
  if (!name || !input.sha256) return { ok: false, failure: 'fields-required' }
  return {
    ok: true,
    document: {
      id: input.id,
      name,
      role: input.role,
      version: 'v1',
      parseStatus: 'Queued',
      language: 'English',
      translationAvailable: false,
      evidenceStatus: 'Pending',
      sha256: input.sha256,
    },
  }
}

/** Replaces a quarantined document with a new file: the next version, queued for parsing again. */
export function planDocumentReplacement(
  doc: TenderDocument,
  file: { name: string; sha256: string },
): Ok<{ patch: Pick<TenderDocument, 'name' | 'version' | 'parseStatus' | 'evidenceStatus' | 'sha256' | 'ingestion'> }> | Err<'not-quarantined' | 'fields-required'> {
  if (doc.parseStatus !== 'Quarantined') return { ok: false, failure: 'not-quarantined' }
  const name = text(file.name)
  if (!name || !file.sha256) return { ok: false, failure: 'fields-required' }
  const current = Number(doc.version.replace(/\D/g, '')) || 1
  return {
    ok: true,
    patch: {
      name,
      version: `v${current + 1}`,
      parseStatus: 'Queued',
      evidenceStatus: 'Pending',
      sha256: file.sha256,
      ingestion: { state: 'received' },
    },
  }
}

/** Sets the role of a version Ingestion quarantined as `out_of_taxonomy`, and queues it for processing again. */
export function planDocumentRole(
  doc: TenderDocument,
  role: string,
): Ok<{ patch: Pick<TenderDocument, 'role' | 'parseStatus' | 'ingestion'> }> | Err<'not-quarantined' | 'role-required'> {
  if (doc.parseStatus !== 'Quarantined') return { ok: false, failure: 'not-quarantined' }
  const chosen = text(role)
  if (!chosen) return { ok: false, failure: 'role-required' }
  return { ok: true, patch: { role: chosen, parseStatus: 'Queued', ingestion: { state: 'received' } } }
}

/** "Retry processing" on a quarantined version: Tender asks Ingestion to run it again; it goes back to `received`. */
export function planDocumentRetry(
  doc: TenderDocument,
): Ok<{ patch: Pick<TenderDocument, 'parseStatus' | 'ingestion'> }> | Err<'not-quarantined'> {
  if (doc.parseStatus !== 'Quarantined') return { ok: false, failure: 'not-quarantined' }
  return { ok: true, patch: { parseStatus: 'Queued', ingestion: { state: 'received' } } }
}

/** The approver's own bid decision. The decider is the signed-in approver, never typed. */
export function planBidDecision(input: {
  choice: BidChoice | ''
  rationale: string
  actor: string
  at: string
}): Ok<{ choice: BidChoice; decider: string; patch: TenderPatch }> | Err<'choice-required' | 'rationale-required'> {
  if (!input.choice) return { ok: false, failure: 'choice-required' }
  const rationale = text(input.rationale)
  if (!rationale) return { ok: false, failure: 'rationale-required' }
  return {
    ok: true,
    choice: input.choice,
    decider: input.actor,
    patch: { bidDecision: input.choice, bidRationale: rationale, bidDecidedBy: input.actor, bidDecidedAt: input.at },
  }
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

/** Puts a new extraction's values beside the current ones as unaccepted suggestions. A value equal to the current one is no suggestion. */
export function planKtiSuggestions(fields: readonly KtiField[], result: ExtractionResult): KtiField[] {
  if (result.refused) return [...fields]
  return fields.map((field) => {
    const value = result.fields[field.id]?.['value']
    if (typeof value !== 'string' || !value.trim() || value.trim() === field.value) return { ...field, reextractQueued: false }
    return { ...field, reextractQueued: false, suggestion: { value: value.trim(), evidenceTier: result.tier } }
  })
}

/** A person accepts one suggestion: it becomes the value, with the AI as extractor and the person's name on the correction. */
export function planKtiAcceptSuggestion(field: KtiField, actor: string): Partial<KtiField> | undefined {
  if (!field.suggestion) return undefined
  return {
    value: field.suggestion.value,
    outcome: 'Found',
    evidenceTier: field.suggestion.evidenceTier,
    correctedBy: actor,
    suggestion: undefined,
  }
}

/** What Start sends: the Deliverable's own capability, its section types, and the people the run is for. */
export function planGeneration(input: {
  deliverable: DeliverableItem
  tenderId: string
  me: string
  reviewers: readonly string[]
  idempotencyKey: string
  now: number
}): Ok<{ request: StartGenerationInput; sectionTypes: string[] }> | Err<'not-generatable' | 'run-live' | 'no-recipient'> {
  const { deliverable } = input
  if (isRunLive(deliverable.liveRun, input.now)) return { ok: false, failure: 'run-live' }
  if (!canGenerateWhole(deliverable.eligibility)) return { ok: false, failure: 'not-generatable' }
  const ids = [...new Set([input.me, ...input.reviewers].filter(Boolean))].slice(0, 50)
  if (ids.length === 0) return { ok: false, failure: 'no-recipient' }
  return {
    ok: true,
    sectionTypes: [...new Set(deliverable.sections.map((s) => s.type))].slice(0, 100),
    request: {
      tenderId: input.tenderId,
      capability: deliverable.capability,
      targetRef: deliverable.id,
      requestedMode: 'automation',
      recipients: ids.map((id) => ({ kind: 'user' as const, id })),
      idempotencyKey: input.idempotencyKey,
    },
  }
}
