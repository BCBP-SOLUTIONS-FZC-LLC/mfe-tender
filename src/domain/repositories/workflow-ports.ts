// Ports for the Workflow and identity reads (LLD §6.5, §7.10–§7.14). The Stages screens see these, never an HTTP
// client. Adapters live in infrastructure/api and are wired in app/providers/composition.ts only.
import type { RunEvent, StageRun, VersionNode, VersionWait } from '../entities/stage-run'
import type { DepartmentMember, LevelLabel, PersonBatch, WorkflowSummary } from '../entities/workflow'

export type VersionNodes = { versionId: string; versionNumber: number; nodes: VersionNode[]; waits: VersionWait[] }
export type EventPage = { events: RunEvent[]; nextCursor?: string }

/** Definition Service reads: the workflows a Stage can start and a version's steps. */
export interface WorkflowCatalogPort {
  /** Every active workflow, across all pages. */
  listActiveWorkflows(signal?: AbortSignal): Promise<WorkflowSummary[]>
  getVersionNodes(workflowId: string, versionId: string, signal?: AbortSignal): Promise<VersionNodes>
  /** The version's BPMN 2.0 XML, as stored, for the read-only progress graph. */
  getVersionBpmn(workflowId: string, versionId: string, signal?: AbortSignal): Promise<string>
}

/** Execution Service reads: the runs for a tender, one run with its tasks, and its activity. */
export interface WorkflowRunPort {
  /** Every run whose subject is the tender, across all cursor pages (a short page is not the end). */
  listRuns(subjectId: string, signal?: AbortSignal): Promise<StageRun[]>
  /** One run with its tasks (current and historical). */
  getRun(instanceId: string, signal?: AbortSignal): Promise<StageRun>
  /** The user ids assigned to a task. */
  listTaskAssignees(taskId: string, signal?: AbortSignal): Promise<string[]>
  /** Newest first; a page may hold fewer than `limit` and still have `nextCursor`. */
  listEvents(instanceId: string, page?: { cursor?: string; limit?: number }, signal?: AbortSignal): Promise<EventPage>
}

export type StartRequest = { tenderId: string; stageKey: string; workflowId: string; overrideMap?: Record<string, string> }

/** Starts a Stage's workflow. Only the fixture implements it until Tender's start route exists (LLD §15 item 15). */
export interface StageStartPort {
  readonly live: boolean
  start(request: StartRequest): Promise<StageRun>
}

/** IAM reads: who can be picked for a step, the tenant's level labels, and names for ids. */
export interface PeoplePort {
  departmentMembers(departmentId: string, signal?: AbortSignal): Promise<DepartmentMember[]>
  levelLabels(signal?: AbortSignal): Promise<LevelLabel[]>
  /** Names for up to 200 ids; ids the service does not know come back in `missing`. */
  users(ids: readonly string[], signal?: AbortSignal): Promise<PersonBatch>
}

/** What a live event says about where it happened, for the client-side filter (a poll tick carries none). */
export type RunStreamEvent = { subjectId?: string; instanceId?: string }

/** Tells the Stages pages when to re-read: a poll tick (focus, online, every 30 s) passes no event; a shared live client passes each event it hears. */
export interface RunEventSource {
  /** Calls `onChange` whenever a re-read may be due; returns the unsubscribe. */
  subscribe(onChange: (event?: RunStreamEvent) => void): () => void
}
