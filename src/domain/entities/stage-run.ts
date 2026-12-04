// A Stage's workflow run as the Execution Service reports it (Workflow Swagger, InstanceSummary, TaskSummary,
// WorkflowEvent) joined with what the Definition Service says about the pinned version. Engine codes stay the
// upper-case strings the services send; presentation translates them, one literal t() per code.

export type InstanceStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'TERMINATED' | 'FAILED' | 'DEGRADED'
export type TaskStatus = 'READY' | 'IN_PROGRESS' | 'COMPLETED' | 'DEFERRED' | 'FAILED' | 'SUPERSEDED'
export type AssigneeMode = 'single' | 'all'

/** One human step of the pinned version (Definition `PlanNode`). */
export type VersionNode = {
  nodeKey: string
  nodeId: string
  name?: string
  stageType: string
  roleLevel: string
  departmentLabel: string
  iamDepartmentId?: string
  defaultUserIds: string[]
}

/** An outside wait of the pinned version (Definition `PlanWait`). */
export type VersionWait = {
  key: string
  kind: 'receive_task' | 'message_boundary'
  message: string
}

/** A person joined for display. `name` is absent when the join failed: show "Unknown user", never the id. */
export type RunPerson = { userId: string; name?: string }

export type RunTask = {
  id: string
  nodeKey: string
  status: TaskStatus
  assigneeMode: AssigneeMode
  assigneeCount: number
  recordVersion: number
  dueAt?: string
  completedAt?: string
  assignees: RunPerson[]
}

export type RunEvent = {
  id: string
  instanceId: string
  taskId?: string
  /** An upper-case event type; one the remote does not know is shown as "Other activity". */
  eventType: string
  /** Null for the system. */
  actor?: RunPerson
  nodeKey?: string
  payload: Record<string, unknown>
  occurredAt: string
}

export type StageRun = {
  id: string
  workflowId: string
  workflowVersionId: string
  /** Joined from Definition; absent when that read failed ("Details unavailable"). */
  workflowName?: string
  versionNumber?: number
  /** The Stage key Tender sent when it started the run. */
  businessKey: string
  status: InstanceStatus
  currentNodeKeys: string[]
  savedNodeKeys: string[]
  startedBy: RunPerson
  startedAt: string
  completedAt?: string
  recordVersion: number
  tasks: RunTask[]
  /** The pinned version's steps; absent when the Definition read failed. */
  versionNodes?: VersionNode[]
  /** The run's activity events as loaded (newest page); the pause reason and failed branches come from them. */
  events?: RunEvent[]
}

/** The label slug a status shows as; presentation turns each into text with its own literal t() call. */
export type InstanceStatusLabel = 'running' | 'paused' | 'completed' | 'terminated' | 'failed' | 'degraded' | 'unknown'

/** A C7b admin intervention the engine offers (LLD §7.13). */
export type Intervention = 'pause' | 'resume' | 'cancel' | 'terminate' | 'forceForward' | 'forceBack'
