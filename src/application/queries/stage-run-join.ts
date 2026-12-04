// Joins a tender's workflow runs with what the screens show (WF-UX-2: every id is joined before it is shown). The
// run list must load; every other read is best effort, and a join that fails leaves its field absent so the page
// says "Details unavailable" or "Unknown user" instead of failing or showing an id. No React, no HTTP.
import type { RunEvent, RunPerson, StageRun, VersionNode } from '../../domain/entities/stage-run'
import type { PeoplePort, WorkflowCatalogPort, WorkflowRunPort } from '../../domain/repositories/workflow-ports'

export type StageRunPorts = { runs: WorkflowRunPort; catalog: WorkflowCatalogPort; people: PeoplePort }

const BATCH = 200
const EVENTS_PAGE = 25

/** The value, or undefined when the read failed. An abort is not a failed join: it propagates. */
async function best<T>(signal: AbortSignal | undefined, read: Promise<T>): Promise<T | undefined> {
  try {
    return await read
  } catch (error) {
    if (signal?.aborted) throw error
    return undefined
  }
}

export async function loadStageRuns(ports: StageRunPorts, tenderId: string, signal?: AbortSignal): Promise<StageRun[]> {
  const summaries = await ports.runs.listRuns(tenderId, signal)
  const live = (r: StageRun) => r.status === 'RUNNING' || r.status === 'PAUSED' || r.status === 'DEGRADED'

  // Workflow names, and the steps of each distinct pinned version.
  const [workflows, ...versions] = await Promise.all([
    best(signal, ports.catalog.listActiveWorkflows(signal)),
    ...[...new Map(summaries.map((r) => [`${r.workflowId}/${r.workflowVersionId}`, r])).values()].map(async (r) => ({
      key: `${r.workflowId}/${r.workflowVersionId}`,
      nodes: await best(signal, ports.catalog.getVersionNodes(r.workflowId, r.workflowVersionId, signal)),
    })),
  ])
  const nodesByVersion = new Map(versions.map((v) => [v.key, v.nodes]))
  const nameById = new Map((workflows ?? []).map((w) => [w.id, w.name]))

  // Tasks and, for the open ones, their assignees; events for a run that needs a reason.
  const detailed = await Promise.all(
    summaries.map(async (summary) => {
      if (!live(summary)) return { run: summary, events: undefined as RunEvent[] | undefined }
      const [detail, page] = await Promise.all([
        best(signal, ports.runs.getRun(summary.id, signal)),
        summary.status === 'RUNNING' ? Promise.resolve(undefined) : best(signal, ports.runs.listEvents(summary.id, { limit: EVENTS_PAGE }, signal)),
      ])
      const run = detail ?? summary
      const tasks = await Promise.all(
        run.tasks.map(async (task) => {
          const open = task.status === 'READY' || task.status === 'IN_PROGRESS'
          const ids = open ? await best(signal, ports.runs.listTaskAssignees(task.id, signal)) : undefined
          return { ...task, assignees: (ids ?? []).map((userId): RunPerson => ({ userId })) }
        }),
      )
      return { run: { ...run, tasks }, events: page?.events }
    }),
  )

  // One batch of names for everyone shown.
  const ids = new Set<string>()
  for (const { run, events } of detailed) {
    ids.add(run.startedBy.userId)
    for (const task of run.tasks) for (const a of task.assignees) ids.add(a.userId)
    for (const e of events ?? []) if (e.actor) ids.add(e.actor.userId)
  }
  const names = new Map<string, string>()
  const all = [...ids]
  for (let i = 0; i < all.length; i += BATCH) {
    const batch = await best(signal, ports.people.users(all.slice(i, i + BATCH), signal))
    for (const u of batch?.users ?? []) names.set(u.userId, u.displayName)
  }
  const person = (p: RunPerson): RunPerson => ({ userId: p.userId, ...(names.has(p.userId) ? { name: names.get(p.userId)! } : {}) })

  return detailed.map(({ run, events }) => {
    const nodes: VersionNode[] | undefined = nodesByVersion.get(`${run.workflowId}/${run.workflowVersionId}`)?.nodes
    const name = nameById.get(run.workflowId)
    const version = nodesByVersion.get(`${run.workflowId}/${run.workflowVersionId}`)?.versionNumber
    return {
      ...run,
      ...(name ? { workflowName: name } : {}),
      ...(version !== undefined ? { versionNumber: version } : {}),
      ...(nodes ? { versionNodes: nodes } : {}),
      startedBy: person(run.startedBy),
      tasks: run.tasks.map((t) => ({ ...t, assignees: t.assignees.map(person) })),
      ...(events ? { events: events.map((e) => (e.actor ? { ...e, actor: person(e.actor) } : e)) } : {}),
    }
  })
}
