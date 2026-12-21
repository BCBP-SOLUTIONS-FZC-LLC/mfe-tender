import type { TenderRepository } from '../../domain/repositories/tender-repository'
import {
  planAccessGrant,
  planBidDecision,
  planClarification,
  planClarificationAcceptance,
  planClarificationFollowUp,
  planClarificationResponse,
  planDecision,
  planDocumentReplacement,
  planDocumentRetry,
  planDocumentRole,
  planDocumentUpload,
  planGrantExpiry,
  planDeliverableAbandon,
  planGapResolution,
  planIntakeAcceptance,
  planIntakeRejection,
  planGeneration,
  planKtiAcceptSuggestion,
  planKtiNotApplicable,
  planKtiSuggestions,
  planKtiOutcome,
  planKtiReextract,
  planKtiValue,
  planOutcome,
  planOwnerReassignment,
  planRestriction,
  planStageOverride,
  planWithdrawal,
  planWorkflowStart,
  planWorkflowAssignment,
} from '../../domain/rules/tender-rules'

export function assignWorkflow(repo: TenderRepository, id: string, workflowName: string): void {
  repo.savePatch(id, planWorkflowAssignment(workflowName))
}

export function reassignOwner(repo: TenderRepository, id: string, raw: string) {
  const decision = planOwnerReassignment(raw)
  if (!decision.ok) return decision
  repo.savePatch(id, decision.patch)
  return decision
}

export function recordOutcome(repo: TenderRepository, id: string, outcome: string) {
  const decision = planOutcome(outcome)
  if (!decision.ok) return decision
  repo.savePatch(id, decision.patch)
  return decision
}

export function withdrawTender(repo: TenderRepository, id: string, raw: string) {
  const decision = planWithdrawal(raw)
  if (!decision.ok) return decision
  repo.savePatch(id, decision.patch)
  return decision
}

export function restrictTender(
  repo: TenderRepository,
  id: string,
  input: { reason: string; actor: string; at: string },
) {
  const decision = planRestriction(input)
  if (!decision.ok) return decision
  repo.savePatch(id, decision.patch)
  return decision
}

export function recordBidDecision(
  repo: TenderRepository,
  id: string,
  input: Parameters<typeof planBidDecision>[0],
) {
  const decision = planBidDecision(input)
  if (!decision.ok) return decision
  repo.savePatch(id, decision.patch)
  return decision
}

export {
  planAccessGrant,
  planBidDecision,
  planClarification,
  planClarificationAcceptance,
  planClarificationFollowUp,
  planClarificationResponse,
  planDecision,
  planDocumentReplacement,
  planDocumentRetry,
  planDocumentRole,
  planDocumentUpload,
  planGrantExpiry,
  planDeliverableAbandon,
  planGapResolution,
  planIntakeAcceptance,
  planIntakeRejection,
  planGeneration,
  planKtiAcceptSuggestion,
  planKtiNotApplicable,
  planKtiOutcome,
  planKtiReextract,
  planKtiSuggestions,
  planKtiValue,
  planStageOverride,
  planWorkflowStart,
}
