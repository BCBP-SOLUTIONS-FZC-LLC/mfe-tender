// Reads Definition, Execution and IAM answers into domain types, and fails loudly (MappingError) when a field the
// screens depend on is missing. Unknown extra fields are ignored; a status code a newer service adds is a
// MappingError, so a half-understood run is never drawn.
import type { InstanceStatus, RunEvent, RunTask, StageRun, TaskStatus, VersionNode, VersionWait } from '../../domain/entities/stage-run'
import type { DepartmentLevel, DepartmentMember, LevelLabel, PersonBatch, WorkflowSummary } from '../../domain/entities/workflow'
import type { VersionNodes } from '../../domain/repositories/workflow-ports'
import {
  MappingError,
  array,
  arrayOrEmpty,
  integer,
  object,
  oneOf,
  optBoolean,
  optInteger,
  optString,
  string,
  type Json,
} from './readers'

const INSTANCE_STATUSES = ['RUNNING', 'PAUSED', 'COMPLETED', 'TERMINATED', 'FAILED', 'DEGRADED'] as const satisfies readonly InstanceStatus[]
const TASK_STATUSES = ['READY', 'IN_PROGRESS', 'COMPLETED', 'DEFERRED', 'FAILED', 'SUPERSEDED'] as const satisfies readonly TaskStatus[]
const LEVELS = ['preparator', 'reviewer', 'approver'] as const satisfies readonly DepartmentLevel[]

const strings = (v: unknown, path: string): string[] =>
  arrayOrEmpty(v, path).map((s, i) => {
    if (typeof s !== 'string') throw new MappingError(`${path}[${i}]`, 'a string')
    return s
  })

// ── Definition ─────────────────────────────────────────────────────────────────────────────────

export function toWorkflowSummary(body: unknown, path = 'workflow'): Omit<WorkflowSummary, 'isValid'> {
  const o = object(body, path)
  return {
    id: string(o, 'id', path),
    key: string(o, 'key', path),
    name: string(o, 'name', path),
    description: optString(o, 'description') ?? '',
    ...(optString(o, 'active_version_id') ? { activeVersionId: optString(o, 'active_version_id')! } : {}),
    ...(optInteger(o, 'active_version_number') !== undefined ? { activeVersionNumber: optInteger(o, 'active_version_number')! } : {}),
    hasDraft: optBoolean(o, 'has_draft') === true,
  }
}

/** A page of `GET /workflows`: the workflows and the total, so the caller knows when it has them all. */
export function toWorkflowPage(body: unknown): { workflows: Omit<WorkflowSummary, 'isValid'>[]; totalCount: number } {
  const o = object(body, 'workflows')
  const pagination = object(o['pagination'], 'workflows.pagination')
  return {
    workflows: arrayOrEmpty(o['workflows'], 'workflows.workflows').map((w, i) => toWorkflowSummary(w, `workflows.workflows[${i}]`)),
    totalCount: integer(pagination, 'total_count', 'workflows.pagination'),
  }
}

function toNode(body: unknown, path: string): VersionNode {
  const o = object(body, path)
  const dept = object(o['department'], `${path}.department`)
  return {
    nodeKey: string(o, 'node_key', path),
    nodeId: string(o, 'node_id', path),
    ...(optString(o, 'name') ? { name: optString(o, 'name')! } : {}),
    stageType: string(o, 'stage_type', path),
    roleLevel: string(o, 'role_level', path),
    departmentLabel: string(dept, 'label', `${path}.department`),
    ...(optString(dept, 'iam_department_id') ? { iamDepartmentId: optString(dept, 'iam_department_id')! } : {}),
    defaultUserIds: strings(o['default_user_ids'], `${path}.default_user_ids`),
  }
}

function toWait(body: unknown, path: string): VersionWait {
  const o = object(body, path)
  return { key: string(o, 'key', path), kind: oneOf(o, 'kind', ['receive_task', 'message_boundary'] as const, path), message: string(o, 'message', path) }
}

export function toVersionNodes(body: unknown): VersionNodes {
  const o = object(body, 'version nodes')
  return {
    versionId: string(o, 'version_id', 'version nodes'),
    versionNumber: integer(o, 'version_number', 'version nodes'),
    nodes: arrayOrEmpty(o['nodes'], 'version nodes.nodes').map((n, i) => toNode(n, `version nodes.nodes[${i}]`)),
    waits: arrayOrEmpty(o['waits'], 'version nodes.waits').map((w, i) => toWait(w, `version nodes.waits[${i}]`)),
  }
}

/** The BPMN XML of `GET /workflows/{id}/versions/{version_id}`. */
export function toVersionBpmn(body: unknown): string {
  return string(object(body, 'version'), 'bpmn_xml', 'version')
}

// ── Execution ──────────────────────────────────────────────────────────────────────────────────

function toTask(body: unknown, path: string): RunTask {
  const o = object(body, path)
  return {
    id: string(o, 'id', path),
    nodeKey: string(o, 'node_key', path),
    status: oneOf(o, 'status', TASK_STATUSES, path),
    assigneeMode: oneOf(o, 'assignee_mode', ['single', 'all'] as const, path),
    assigneeCount: optInteger(o, 'assignee_count') ?? 0,
    recordVersion: integer(o, 'record_version', path),
    ...(optString(o, 'due_at') ? { dueAt: optString(o, 'due_at')! } : {}),
    ...(optString(o, 'completed_at') ? { completedAt: optString(o, 'completed_at')! } : {}),
    assignees: [],
  }
}

/** An instance (summary or detail). A summary carries no tasks; a detail's `tasks` are read when present. */
export function toStageRun(body: unknown, path = 'instance'): StageRun {
  const o = object(body, path)
  return {
    id: string(o, 'id', path),
    workflowId: string(o, 'workflow_id', path),
    workflowVersionId: string(o, 'workflow_version_id', path),
    businessKey: string(o, 'business_key', path),
    status: oneOf(o, 'status', INSTANCE_STATUSES, path),
    currentNodeKeys: strings(o['current_node_keys'], `${path}.current_node_keys`),
    savedNodeKeys: strings(o['saved_node_keys'], `${path}.saved_node_keys`),
    startedBy: { userId: string(o, 'started_by_user_id', path) },
    startedAt: string(o, 'started_at', path),
    ...(optString(o, 'completed_at') ? { completedAt: optString(o, 'completed_at')! } : {}),
    recordVersion: integer(o, 'record_version', path),
    tasks: arrayOrEmpty(o['tasks'], `${path}.tasks`).map((t, i) => toTask(t, `${path}.tasks[${i}]`)),
  }
}

/** A page of a keyset list: the items, and the cursor for the next page (absent or null on the last). */
export function toKeysetPage(body: unknown, path: string): { items: unknown[]; nextCursor?: string } {
  const o = object(body, path)
  const next = o['next_cursor']
  return { items: array(o['items'], `${path}.items`), ...(typeof next === 'string' && next !== '' ? { nextCursor: next } : {}) }
}

export function toRunEvent(body: unknown, path = 'event'): RunEvent {
  const o = object(body, path)
  const payload = o['payload_json']
  const actor = optString(o, 'actor_user_id')
  return {
    id: string(o, 'id', path),
    instanceId: string(o, 'workflow_instance_id', path),
    ...(optString(o, 'task_id') ? { taskId: optString(o, 'task_id')! } : {}),
    eventType: string(o, 'event_type', path),
    ...(actor ? { actor: { userId: actor } } : {}),
    ...(optString(o, 'node_key') ? { nodeKey: optString(o, 'node_key')! } : {}),
    payload: payload && typeof payload === 'object' && !Array.isArray(payload) ? (payload as Json) : {},
    occurredAt: string(o, 'occurred_at', path),
  }
}

/** The user ids on a task's active assignments (`GET /tasks/{id}`). */
export function toAssigneeIds(body: unknown): string[] {
  const o = object(body, 'task')
  return arrayOrEmpty(o['assignments'], 'task.assignments').flatMap((a, i) => {
    const r = object(a, `task.assignments[${i}]`)
    return optBoolean(r, 'is_active') === false ? [] : [string(r, 'user_id', `task.assignments[${i}]`)]
  })
}

// ── IAM ────────────────────────────────────────────────────────────────────────────────────────

export function toDepartmentMembers(body: unknown): DepartmentMember[] {
  const o = object(body, 'members')
  return array(o['items'], 'members.items').map((m, i) => {
    const r = object(m, `members.items[${i}]`)
    return { userId: string(r, 'user_id', `members.items[${i}]`), level: oneOf(r, 'level', LEVELS, `members.items[${i}]`) }
  })
}

export function toLevelLabels(body: unknown): LevelLabel[] {
  const o = object(body, 'labels')
  return array(o['items'], 'labels.items').map((l, i) => {
    const r = object(l, `labels.items[${i}]`)
    return { code: string(r, 'role_code', `labels.items[${i}]`), displayName: string(r, 'display_name', `labels.items[${i}]`) }
  })
}

export function toPersonBatch(body: unknown): PersonBatch {
  const o = object(body, 'batch')
  return {
    users: arrayOrEmpty(o['users'], 'batch.users').map((u, i) => {
      const r = object(u, `batch.users[${i}]`)
      return { userId: string(r, 'id', `batch.users[${i}]`), displayName: string(r, 'display_name', `batch.users[${i}]`) }
    }),
    missing: strings(o['missing'], 'batch.missing'),
  }
}
