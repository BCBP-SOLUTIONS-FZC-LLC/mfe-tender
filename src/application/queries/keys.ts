// Query keys, built in one place as plain arrays that start with the workspace (ADR 0007), so two workspaces never
// share a cache entry and a key can be invalidated by prefix.
export const stageRunKeys = {
  all: (workspace: string) => ['stage-runs', workspace] as const,
  /** The joined runs of one tender. */
  tender: (workspace: string, tenderId: string) => ['stage-runs', workspace, 'tender', tenderId] as const,
  /** A pinned version's BPMN XML: immutable once published, so it is cached for the session. */
  bpmn: (workspace: string, workflowId: string, versionId: string) => ['stage-runs', workspace, 'bpmn', workflowId, versionId] as const,
  /** One run's activity pages. */
  activity: (workspace: string, instanceId: string) => ['stage-runs', workspace, 'activity', instanceId] as const,
  /** Active workflows a Stage can start. */
  workflows: (workspace: string) => ['stage-runs', workspace, 'workflows'] as const,
  /** A version's steps and outside waits (immutable once published). */
  plan: (workspace: string, workflowId: string, versionId: string) => ['stage-runs', workspace, 'plan', workflowId, versionId] as const,
  /** The members of one department with their level (IAM P-9). */
  members: (workspace: string, departmentId: string) => ['stage-runs', workspace, 'members', departmentId] as const,
  /** The tenant's level labels (IAM P-12). */
  levelLabels: (workspace: string) => ['stage-runs', workspace, 'level-labels'] as const,
  /** Names for a set of user ids (IAM users:batch), keyed by the sorted ids. */
  names: (workspace: string, ids: readonly string[]) => ['stage-runs', workspace, 'names', [...ids].sort().join(',')] as const,
  /** Whether a cached key is one a poll tick or a live event should re-read: a tender's runs and a run's activity. */
  isRefreshable: (workspace: string | undefined, key: readonly unknown[]) => key[0] === 'stage-runs' && key[1] === workspace && (key[2] === 'tender' || key[2] === 'activity'),
}

/** A tender's access grants and the member picker (IAM Tender ACL), keyed by workspace like every other query. */
export const accessKeys = {
  grants: (workspace: string, tenderId: string) => ['tender-access', workspace, 'grants', tenderId] as const,
  members: (workspace: string) => ['tender-access', workspace, 'members'] as const,
}
