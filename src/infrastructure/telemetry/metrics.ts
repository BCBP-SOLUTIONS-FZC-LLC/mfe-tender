// This remote's metrics under the Enterprise Platform Observability Standard. Everything here is
// Tier 3 (service-specific): the registry has no tender_management_* (Tier 2) entry, and the SDK
// records the browser's Tier 1 platform_web_* metrics itself. Names are
// <ownerDomain>_<remote>_<metric> = tender_management_tenders_*; the SDK's getServiceMeter checks the
// name, suffix and labels at registration and injects domain, service and environment. This file is
// the service's metric contract: names, help, labels and their allowed values. docs/observability.md
// documents it; the CI inventory check (test/unit/metrics) feeds gincommon's metricslint.
import { getLogger } from '@bcbp-solutions-fzc-llc/frontend-sdk/logging'
import { getServiceMeter, type Counter, type Histogram } from '@bcbp-solutions-fzc-llc/frontend-sdk/metrics'
import type {
  ActionOutcome,
  LlmOperation,
  LoadOutcome,
  LoadResource,
  StepUpAction,
  TenderAction,
  TenderTelemetry,
} from '../../domain/events/tender-events'
import { APP_ID } from '../../shared/constants/app'

// The vocabularies are the domain's (domain/events/tender-events.ts). They are re-exported because this
// file is the metric contract the inventory test and docs/observability.md read.
export { ACTION_OUTCOMES, LLM_OPERATIONS, LOAD_OUTCOMES, LOAD_RESOURCES, STEP_UP_ACTIONS, TENDER_ACTIONS } from '../../domain/events/tender-events'
export type { ActionOutcome, LlmOperation, LoadOutcome, LoadResource, StepUpAction, TenderAction } from '../../domain/events/tender-events'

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
  loads: {
    name: 'tender_management_tenders_loads_total',
    help: 'Screen data loads that finished, by resource and outcome (success, or error for an API, network or timeout fault). The availability SLI.',
    labels: ['resource', 'outcome'],
  },
  loadDuration: {
    name: 'tender_management_tenders_load_duration_seconds',
    help: 'Time from starting a screen data load to its result, by resource and outcome. The latency SLI.',
    labels: ['resource', 'outcome'],
  },
  llmCalls: {
    name: 'tender_management_tenders_llm_calls_total',
    help: 'Calls this remote made to LLM Retrieval & Generation that finished, by operation and outcome (error for a system or transport fault: 5xx, timeout, network; an answer such as a 403 or 429 is success here). The availability SLI of the AI features.',
    labels: ['operation', 'outcome'],
  },
  llmCallDuration: {
    name: 'tender_management_tenders_llm_call_duration_seconds',
    help: 'Time from starting a call to LLM Retrieval & Generation to its result, by operation and outcome. The latency SLI of the AI features.',
    labels: ['operation', 'outcome'],
  },
} as const

type TenderMetrics = { actions: Counter; stepUpRequired: Counter; loads: Counter; loadDuration: Histogram; llmCalls: Counter; llmCallDuration: Histogram }

/** Creates the instruments. Throws InvalidMetricError when a definition breaks the standard. */
export function defineTenderMetrics(): TenderMetrics {
  const meter = getServiceMeter({ mfe: APP_ID })
  return {
    actions: meter.counter(METRICS.actions.name, METRICS.actions.help, METRICS.actions.labels),
    stepUpRequired: meter.counter(METRICS.stepUpRequired.name, METRICS.stepUpRequired.help, METRICS.stepUpRequired.labels),
    loads: meter.counter(METRICS.loads.name, METRICS.loads.help, METRICS.loads.labels),
    loadDuration: meter.histogram(METRICS.loadDuration.name, METRICS.loadDuration.help, METRICS.loadDuration.labels),
    llmCalls: meter.counter(METRICS.llmCalls.name, METRICS.llmCalls.help, METRICS.llmCalls.labels),
    llmCallDuration: meter.histogram(METRICS.llmCallDuration.name, METRICS.llmCallDuration.help, METRICS.llmCallDuration.labels),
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

/** One finished load: counted, and its duration observed, under the same resource and outcome. */
export function recordLoad(resource: LoadResource, outcome: LoadOutcome, seconds: number): void {
  record((m) => {
    m.loads.add(1, { resource, outcome })
    m.loadDuration.record(seconds, { resource, outcome })
  })
}

/** One finished R&G call: counted, and its duration observed, under the same operation and outcome. */
export function recordLlmCall(operation: LlmOperation, outcome: LoadOutcome, seconds: number): void {
  record((m) => {
    m.llmCalls.add(1, { operation, outcome })
    m.llmCallDuration.record(seconds, { operation, outcome })
  })
}

/** Starts an R&G call's clock; the returned function records it once. `record` is recordLlmCall; a test passes its own. */
export function llmCallStarted(operation: LlmOperation, record: typeof recordLlmCall = recordLlmCall): (outcome: LoadOutcome) => void {
  const started = performance.now()
  let done = false
  return (outcome) => {
    if (done) return
    done = true
    record(operation, outcome, (performance.now() - started) / 1000)
  }
}

/**
 * Starts a load's clock; the returned function records it once (a second call is ignored). `record`
 * is recordLoad; a test passes its own to see the measured seconds.
 */
export function loadStarted(resource: LoadResource, record: typeof recordLoad = recordLoad): (outcome: LoadOutcome) => void {
  const started = performance.now()
  let done = false
  return (outcome) => {
    if (done) return
    done = true
    record(resource, outcome, (performance.now() - started) / 1000)
  }
}

/** The TenderTelemetry the composition root hands to presentation. */
export const tenderTelemetry: TenderTelemetry = { recordAction, recordStepUpRequired, loadStarted, llmCallStarted }
