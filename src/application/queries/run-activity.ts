// One page of a run's activity (C7a), with the actors named. The page must load; the names are best effort, so an
// actor whose name cannot be read stays unnamed ("Unknown user"), and an event with no actor is the system's. No React, no HTTP.
import type { RunEvent } from '../../domain/entities/stage-run'
import type { PeoplePort, WorkflowRunPort } from '../../domain/repositories/workflow-ports'

export const ACTIVITY_PAGE_SIZE = 25

export type ActivityPage = { events: RunEvent[]; nextCursor?: string }

export async function loadActivityPage(
  ports: { runs: WorkflowRunPort; people: PeoplePort },
  instanceId: string,
  cursor: string | undefined,
  signal?: AbortSignal,
): Promise<ActivityPage> {
  const page = await ports.runs.listEvents(instanceId, { ...(cursor ? { cursor } : {}), limit: ACTIVITY_PAGE_SIZE }, signal)
  const ids = [...new Set(page.events.flatMap((e) => (e.actor ? [e.actor.userId] : [])))]
  const names = new Map<string, string>()
  if (ids.length > 0) {
    try {
      for (const u of (await ports.people.users(ids, signal)).users) names.set(u.userId, u.displayName)
    } catch (error) {
      if (signal?.aborted) throw error
    }
  }
  return {
    events: page.events.map((e) => (e.actor && names.has(e.actor.userId) ? { ...e, actor: { userId: e.actor.userId, name: names.get(e.actor.userId)! } } : e)),
    ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
  }
}
