import type { TenderRepository } from '../../domain/tender/repository'
import {
  planAccessGrant,
  planBidDecision,
  planClarification,
  planDecision,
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
} from '../../domain/tender/rules'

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

export {
  planAccessGrant,
  planBidDecision,
  planClarification,
  planDecision,
  planDeliverableAbandon,
  planGapResolution,
  planIntakeAcceptance,
  planIntakeRejection,
  planKtiNotApplicable,
  planKtiOutcome,
  planKtiReextract,
  planKtiValue,
  planStageOverride,
}
