/** Compatibility path. The metric contract lives in infrastructure/telemetry. */
export {
  ACTION_OUTCOMES,
  METRICS,
  STEP_UP_ACTIONS,
  TENDER_ACTIONS,
  defineTenderMetrics,
  recordAction,
  recordStepUpRequired,
} from './infrastructure/telemetry/metrics'
export type { ActionOutcome, StepUpAction, TenderAction } from './infrastructure/telemetry/metrics'
