// Execution Service reads over the SDK ApiClient (workflow-execution-service.yaml). Identity, roles and
// departments are never sent by this code: the gateway adds them (WF-UX-1). Starting and every other write is not
// here: starting goes through Tender (LLD §15 item 15), the C7b interventions are gated.
import type { WorkflowRunPort } from '../../domain/repositories/workflow-ports'
import { withSignal, type ApiScope } from './scope'
import { toAssigneeIds, toKeysetPage, toRunEvent, toStageRun } from './workflow-mappers'

const PAGE_SIZE = 100

export function createWorkflowRunAdapter(scope: ApiScope): WorkflowRunPort {
  const { client } = scope
  const sig = withSignal

  return {
    async listRuns(subjectId, signal) {
      const runs = []
      let cursor: string | undefined
      do {
        const res = await client.get('/v1/instances', { query: { subject_id: subjectId, limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) }, ...sig(signal) })
        const page = toKeysetPage(res.data, 'instances')
        runs.push(...page.items.map((i, n) => toStageRun(i, `instances.items[${n}]`)))
        cursor = page.nextCursor
      } while (cursor)
      return runs
    },
    async getRun(instanceId, signal) {
      const res = await client.get('/v1/instances/:id', { params: { id: instanceId }, ...sig(signal) })
      return toStageRun(res.data)
    },
    async listTaskAssignees(taskId, signal) {
      const res = await client.get('/v1/tasks/:id', { params: { id: taskId }, ...sig(signal) })
      return toAssigneeIds(res.data)
    },
    async listEvents(instanceId, page = {}, signal) {
      const res = await client.get('/v1/instances/:id/events', {
        params: { id: instanceId },
        query: { limit: page.limit ?? 25, ...(page.cursor ? { cursor: page.cursor } : {}) },
        ...sig(signal),
      })
      const body = toKeysetPage(res.data, 'events')
      return { events: body.items.map((e, i) => toRunEvent(e, `events.items[${i}]`)), ...(body.nextCursor ? { nextCursor: body.nextCursor } : {}) }
    },
  }
}
