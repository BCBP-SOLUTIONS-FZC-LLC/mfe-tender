// The read side of a Stage's workflow run: the domain rules the Stages pages call (LLD §6.5).
export type { ActivityKind, StepState } from '../../domain/rules/stage-runs'
export { activityKind, eventConcerns, failedBranches, instanceStatusLabel, openTaskOn, pauseReason, planStartOverrides, runForStage, stageProgress, stepStates } from '../../domain/rules/stage-runs'
