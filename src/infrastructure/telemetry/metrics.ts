// This remote's metrics under the Enterprise Platform Observability Standard. Everything here is
// Tier 3 (service-specific): the registry has no tender_management_* (Tier 2) entry, and the SDK
// records the browser's Tier 1 platform_web_* metrics itself. Names are
// <ownerDomain>_<remote>_<metric> = tender_management_tenders_*; the SDK's getServiceMeter checks the
// name, suffix and labels at registration and injects domain, service and environment. This file is
// the service's metric contract: names, help, labels and their allowed values. docs/observability.md
// documents it; the CI inventory check (src/tests/unit/metrics) feeds gincommon's metricslint.
import { getLogger } from '@bcbp-solutions-fzc-llc/frontend-sdk/logging'
import { getServiceMeter, type Counter } from '@bcbp-solutions-fzc-llc/frontend-sdk/metrics'
import { APP_ID } from '../configuration/messages'

/** Tender workflow actions a user completes or attempts in this remote. */
export const TENDER_ACTIONS = [
  'intake_accept',
  'intake_reject',
  'bid_decision',
  'document_upload',
  'clarification_draft',
  'decision_record',
  'gap_resolve',
  'stage_override',
  'deliverable_abandon',
  'access_restrict',
  'access_grant',
  'access_revoke',
  'tender_withdraw',
] as const
export type TenderAction = (typeof TENDER_ACTIONS)[number]

/** The registry's `outcome` values this remote uses: success, or failure (refused by a business rule). */
export const ACTION_OUTCOMES = ['success', 'failure'] as const
export type ActionOutcome = (typeof ACTION_OUTCOMES)[number]

/** Approver actions that require a fresh MFA login (the SDK's useStepUp). */
export const STEP_UP_ACTIONS = ['bid_decision', 'access_restrict'] as const
export type StepUpAction = (typeof STEP_UP_ACTIONS)[number]

export const METRICS = {
  actions: {
    name: 'tender_management_tenders_actions_total',
    help: 'Tender workflow actions a user completed (success) or that a business rule refused (failure), by action.',
    labels: ['action', 'outcome'],
  },
  stepUpRequired: {
    name: 'tender_management_tenders_step_up_required_total',
    help: 'Approver actions held back because the login was older than the tenant MFA window, by action.',
    labels: ['action'],
  },
} as const

/** Creates the instruments. Throws InvalidMetricError when a definition breaks the standard. */
export function defineTenderMetrics(): { actions: Counter; stepUpRequired: Counter } {
  const meter = getServiceMeter({ mfe: APP_ID })
  return {
    actions: meter.counter(METRICS.actions.name, METRICS.actions.help, METRICS.actions.labels),
    stepUpRequired: meter.counter(METRICS.stepUpRequired.name, METRICS.stepUpRequired.help, METRICS.stepUpRequired.labels),
  }
}

const reported = new Set<string>()

// Instruments are looked up per data point (the SDK returns the registered one), so a new SDK runtime
// (a test's createTestPlatform) never receives a previous runtime's instrument. A remote that is not in
// the shell's manifest, or a standalone page, has no owning domain: its points are dropped and logged once.
function record(add: (m: ReturnType<typeof defineTenderMetrics>) => void): void {
  try {
    add(defineTenderMetrics())
  } catch (error) {
    const key = error instanceof Error ? error.message : String(error)
    if (reported.has(key)) return
    reported.add(key)
    getLogger({ mfe: APP_ID }).warn('tender metrics disabled', { error })
  }
}

export function recordAction(action: TenderAction, outcome: ActionOutcome): void {
  record((m) => m.actions.add(1, { action, outcome }))
}

export function recordStepUpRequired(action: StepUpAction): void {
  record((m) => m.stepUpRequired.add(1, { action }))
}
