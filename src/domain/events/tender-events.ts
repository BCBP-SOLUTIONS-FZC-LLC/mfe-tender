// Tender actions as domain events: what a user completed or attempted, and how it ended. The
// vocabulary is the domain's; infrastructure/telemetry/metrics.ts turns each event into a Tier 3
// counter, and presentation is handed a TenderTelemetry by the composition root.

/** Tender workflow actions a user completes or attempts in this remote. */
export const TENDER_ACTIONS = [
  'intake_accept',
  'intake_reject',
  'bid_decision',
  'document_upload',
  'document_replace',
  'document_set_role',
  'document_retry',
  'kti_reextract',
  'kti_accept_suggestion',
  'generation_start',
  'clarification_draft',
  'clarification_respond',
  'clarification_accept',
  'clarification_follow_up',
  'decision_record',
  'gap_resolve',
  'stage_override',
  'stage_workflow_start',
  'deliverable_abandon',
  'access_restrict',
  'access_grant',
  'access_revoke',
  'tender_withdraw',
] as const
export type TenderAction = (typeof TENDER_ACTIONS)[number]

/** How an action ended: success, or failure (refused by a business rule). */
export const ACTION_OUTCOMES = ['success', 'failure'] as const
export type ActionOutcome = (typeof ACTION_OUTCOMES)[number]

/** Approver actions that require a fresh MFA login (the SDK's useStepUp). */
export const STEP_UP_ACTIONS = ['bid_decision', 'access_restrict', 'access_grant', 'access_revoke'] as const
export type StepUpAction = (typeof STEP_UP_ACTIONS)[number]

/** What a screen loads: the tender list, one tender, the intake inbox, a workspace register, a tender's workflow runs, a run's activity, R&G's required-input check, or the AI access diagnosis. */
export const LOAD_RESOURCES = ['tender_list', 'tender_detail', 'intake', 'workspace_register', 'stage_runs', 'stage_activity', 'llm_preflight', 'llm_grants'] as const
export type LoadResource = (typeof LOAD_RESOURCES)[number]

/** The R&G calls this remote makes (LLM spec §5.5, §5.7, C4, C16): the label of `llm_calls_total` and its duration. */
export const LLM_OPERATIONS = ['propose_role', 're_extract', 'required_input_check', 'start_generation', 'collection_for_tender', 'collection_grants'] as const
export type LlmOperation = (typeof LLM_OPERATIONS)[number]

/** How a load ended: success, or error (an API, network or timeout fault, or a throw). */
export const LOAD_OUTCOMES = ['success', 'error'] as const
export type LoadOutcome = (typeof LOAD_OUTCOMES)[number]

/** Where tender action and load events go. Infrastructure records them as metrics. */
export interface TenderTelemetry {
  recordAction(action: TenderAction, outcome: ActionOutcome): void
  recordStepUpRequired(action: StepUpAction): void
  /** Marks the start of a load; call the returned function once with how it ended. Timing is the adapter's. */
  loadStarted(resource: LoadResource): (outcome: LoadOutcome) => void
  /** Marks the start of an R&G call; call the returned function once: `error` for a system or transport fault, else `success`. */
  llmCallStarted(operation: LlmOperation): (outcome: LoadOutcome) => void
}
