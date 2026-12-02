// Rules for a Stage's workflow run (LLD §6.5). Pure: no clock, no React, no SDK. Engine codes in, plain values out.
import type {
  InstanceStatus,
  InstanceStatusLabel,
  Intervention,
  RunEvent,
  StageRun,
  VersionNode,
} from '../entities/stage-run'

type Ok<T extends object> = { ok: true } & T
type Err<F extends string> = { ok: false; failure: F }

const LIVE: readonly InstanceStatus[] = ['RUNNING', 'PAUSED', 'DEGRADED']

export function isLiveStatus(status: InstanceStatus): boolean {
  return LIVE.includes(status)
}

/**
 * The run a Stage shows and the ones before it. A Stage key (business_key) is unique among live instances, so at
 * most one run is live; the rest are "Earlier runs", newest first.
 */
export function runForStage(runs: readonly StageRun[], stageKey: string): { live?: StageRun; earlier: StageRun[] } {
  const mine = runs.filter((r) => r.businessKey === stageKey).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
  const live = mine.find((r) => isLiveStatus(r.status))
  return { live, earlier: mine.filter((r) => r !== live) }
}

/**
 * Whole-number percentage of the version's steps that are done, or null when the steps are unknown (the
 * Definition read failed) so the page says "Details unavailable" instead of showing a made-up zero.
 */
export function stageProgress(run: StageRun): number | null {
  if (run.status === 'COMPLETED') return 100
  const total = run.versionNodes?.length
  if (!total) return null
  const done = new Set(run.tasks.filter((t) => t.status === 'COMPLETED').map((t) => t.nodeKey))
  const counted = [...done].filter((key) => run.versionNodes!.some((n) => n.nodeKey === key)).length
  return Math.min(100, Math.round((counted / total) * 100))
}

export function instanceStatusLabel(status: string): InstanceStatusLabel {
  switch (status) {
    case 'RUNNING':
      return 'running'
    case 'PAUSED':
      return 'paused'
    case 'COMPLETED':
      return 'completed'
    case 'TERMINATED':
      return 'terminated'
    case 'FAILED':
      return 'failed'
    case 'DEGRADED':
      return 'degraded'
    default:
      return 'unknown'
  }
}

/**
 * Why a run is paused, from its events: the latest INSTANCE_PAUSED not followed by INSTANCE_RESUMED. A pause with no
 * actor was made by the system (a park); one with an actor was an admin's, with the reason they gave when they did.
 */
export function pauseReason(events: readonly RunEvent[]): { initiator: 'system' | 'admin'; actorUserId?: string; reason?: string } | undefined {
  const ordered = [...events].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
  let held: RunEvent | undefined
  for (const e of ordered) {
    if (e.eventType === 'INSTANCE_PAUSED') held = e
    else if (e.eventType === 'INSTANCE_RESUMED') held = undefined
  }
  if (!held) return undefined
  const reason = typeof held.payload.reason === 'string' && held.payload.reason.trim() ? held.payload.reason.trim() : undefined
  return held.actor ? { initiator: 'admin', actorUserId: held.actor.userId, reason } : { initiator: 'system', reason }
}

/**
 * The branches that failed in a DEGRADED run: the node keys its INSTANCE_DEGRADED events name. The Swagger does not
 * list a failed-branch field (LLD §15 item 21), so an event without a node key adds none and the banner still shows.
 */
export function failedBranches(run: Pick<StageRun, 'status'>, events: readonly RunEvent[]): string[] {
  if (run.status !== 'DEGRADED') return []
  return [...new Set(events.filter((e) => e.eventType === 'INSTANCE_DEGRADED' && e.nodeKey).map((e) => e.nodeKey!))]
}

/**
 * The start request's `override_map` from the people picked per step. Every key must be a step of the version;
 * a step picked back to its default is left out. `overrideMap` is undefined when nothing changes.
 */
export function planStartOverrides(
  nodes: readonly VersionNode[],
  picks: Readonly<Record<string, string | undefined>>,
): Ok<{ overrideMap?: Record<string, string> }> | Err<'unknown-node'> {
  const overrideMap: Record<string, string> = {}
  for (const [nodeKey, userId] of Object.entries(picks)) {
    if (!userId) continue
    const node = nodes.find((n) => n.nodeKey === nodeKey)
    if (!node) return { ok: false, failure: 'unknown-node' }
    if (node.defaultUserIds.length === 1 && node.defaultUserIds[0] === userId) continue
    overrideMap[nodeKey] = userId
  }
  return Object.keys(overrideMap).length > 0 ? { ok: true, overrideMap } : { ok: true }
}

/** The C7b interventions the run's status allows (Execution Swagger: pause, resume, cancel, terminate, force-forward, force-back). */
export function allowedInterventions(run: Pick<StageRun, 'status' | 'savedNodeKeys'>): Intervention[] {
  const out: Intervention[] = []
  if (run.status === 'RUNNING' || run.status === 'DEGRADED') out.push('pause')
  if (run.status === 'PAUSED' || run.status === 'DEGRADED') out.push('resume')
  if (isLiveStatus(run.status)) out.push('cancel', 'terminate')
  if (run.status === 'RUNNING' || run.status === 'DEGRADED') out.push('forceForward')
  if (run.savedNodeKeys.length > 0 || run.status === 'DEGRADED') out.push('forceBack')
  return out
}

/**
 * An outside wait's key as a path segment: its "/" and "#" are percent-encoded (`%2F`, `%23`), as the Execution
 * routes that take it require.
 */
export function encodeWaitKey(key: string): string {
  return encodeURIComponent(key)
}

/** How a step of the pinned version looks in a run (LLD §7.11); each state is also named in text, never colour alone. */
export type StepState = 'current' | 'done' | 'sent-back' | 'skipped' | 'stopped' | 'waiting'

/**
 * The state of each of the version's steps in the run, by node key. A step the run is on is `current`; otherwise its
 * tasks decide, strongest first: FAILED (swept up by a cancel or terminate) `stopped`, DEFERRED `sent-back`,
 * SUPERSEDED (bypassed by an admin force-forward) `skipped`, COMPLETED `done`. A step with no task is `waiting`.
 */
export function stepStates(run: Pick<StageRun, 'currentNodeKeys' | 'tasks' | 'versionNodes'>): Record<string, StepState> {
  const out: Record<string, StepState> = {}
  for (const node of run.versionNodes ?? []) {
    const statuses = run.tasks.filter((t) => t.nodeKey === node.nodeKey).map((t) => t.status)
    out[node.nodeKey] = run.currentNodeKeys.includes(node.nodeKey)
      ? 'current'
      : statuses.includes('FAILED')
        ? 'stopped'
        : statuses.includes('DEFERRED')
          ? 'sent-back'
          : statuses.includes('SUPERSEDED')
            ? 'skipped'
            : statuses.includes('COMPLETED')
              ? 'done'
              : 'waiting'
  }
  return out
}

/** The open task (READY or IN_PROGRESS) on a step, if any: what a click on that step opens in the dashboard. */
export function openTaskOn(run: Pick<StageRun, 'tasks'>, nodeKey: string): string | undefined {
  return run.tasks.find((t) => t.nodeKey === nodeKey && (t.status === 'READY' || t.status === 'IN_PROGRESS'))?.id
}

/** The activity events the log names (Execution `WorkflowEventType`); anything else, or an event the engine reserves, is `other`. */
export type ActivityKind =
  | 'instance-started'
  | 'instance-paused'
  | 'instance-resumed'
  | 'instance-completed'
  | 'instance-terminated'
  | 'instance-cancelled'
  | 'instance-failed'
  | 'instance-degraded'
  | 'instance-force-routed'
  | 'task-created'
  | 'task-assigned'
  | 'task-claimed'
  | 'task-started'
  | 'task-completed'
  | 'task-deferred'
  | 'task-reassigned'
  | 'task-superseded'
  | 'task-failed'
  | 'task-sla-warning'
  | 'task-sla-breached'
  | 'other'

const ACTIVITY_KINDS = new Set<string>([
  'INSTANCE_STARTED', 'INSTANCE_PAUSED', 'INSTANCE_RESUMED', 'INSTANCE_COMPLETED', 'INSTANCE_TERMINATED', 'INSTANCE_CANCELLED',
  'INSTANCE_FAILED', 'INSTANCE_DEGRADED', 'INSTANCE_FORCE_ROUTED', 'TASK_CREATED', 'TASK_ASSIGNED', 'TASK_CLAIMED', 'TASK_STARTED',
  'TASK_COMPLETED', 'TASK_DEFERRED', 'TASK_REASSIGNED', 'TASK_SUPERSEDED', 'TASK_FAILED', 'TASK_SLA_WARNING', 'TASK_SLA_BREACHED',
])

/** The kind of an event type, as a label slug presentation turns into text with one literal t() each. TASK_REJECTED, COMMENT_ADDED and RESOURCE_LINKED are never emitted and read as `other`. */
export function activityKind(eventType: string): ActivityKind {
  return ACTIVITY_KINDS.has(eventType) ? (eventType.toLowerCase().replaceAll('_', '-') as ActivityKind) : 'other'
}

/**
 * Whether a live event is about the tender on screen: its `subject_id` is the tender, or its `workflow_instance_id` is
 * one of the tender's runs. The stream carries every event the caller may see, so the filter is the client's (LLD §7.14).
 * A poll tick carries no event and always means "re-read".
 */
export function eventConcerns(
  event: { subjectId?: string; instanceId?: string } | undefined,
  scope: { subjectId: string; instanceIds: readonly string[] },
): boolean {
  if (!event) return true
  return event.subjectId === scope.subjectId || (event.instanceId !== undefined && scope.instanceIds.includes(event.instanceId))
}
