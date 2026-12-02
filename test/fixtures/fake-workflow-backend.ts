// A fake Definition, Execution and IAM behind `fetch`, for the e2e test that runs the real routes over the real API
// adapters and the real SDK client. It answers the paths the Stages screens read, records every request, and fails
// where a test wants a failure: a 403 on a run's activity, a version whose steps are gone (404), a task whose
// assignees cannot be read (500) and a user IAM does not know.
import { vi } from 'vitest'

export const TENANT = '6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b'

const T = TENANT
const instance = (id: string, businessKey: string, over: Record<string, unknown>) => ({
  id, tenant_id: T, workflow_id: 'w-ok', workflow_version_id: 'v-ok', subject_id: 'tnd-1001', business_key: businessKey,
  current_node_keys: [], saved_node_keys: [], status: 'RUNNING', started_by_user_id: 'u-ada', started_at: '2026-11-03T09:00:00Z',
  record_version: 2, created_at: '2026-11-03T09:00:00Z', updated_at: '2026-11-03T09:00:00Z', ...over,
})
const task = (id: string, instanceId: string, nodeKey: string, status: string) => ({
  id, workflow_instance_id: instanceId, tenant_id: T, node_key: nodeKey, task_type: 'userTask', department_id: 'dept-1',
  status, record_version: 1, assignee_mode: 'single', assignee_count: 2, created_at: '2026-11-03T09:00:00Z',
})

const RUNS = {
  'r-done': instance('r-done', 'st-1', { status: 'COMPLETED', workflow_version_id: 'v-gone', completed_at: '2026-10-20T00:00:00Z', started_at: '2026-10-01T09:00:00Z' }),
  'r-paused': instance('r-paused', 'st-2', { status: 'PAUSED' }),
  'r-degraded': instance('r-degraded', 'st-3', { status: 'DEGRADED', current_node_keys: ['D/n2'] }),
}

const NODES = {
  workflow_id: 'w-ok', version_id: 'v-ok', version_number: 3, waits: [{ key: 'D/n2#Boundary_Withdraw', kind: 'message_boundary', message: 'withdraw' }],
  nodes: [
    { node_key: 'D/n1', node_id: 'n1', name: 'Prepare', stage_type: 'prep', role_level: 'preparator', department: { id: 'D', label: 'Drafting dept', iam_department_id: 'dept-1' }, default_user_ids: ['u-ada'] },
    { node_key: 'D/n2', node_id: 'n2', name: 'Review', stage_type: 'review', role_level: 'reviewer', department: { id: 'D', label: 'Drafting dept', iam_department_id: 'dept-1' }, default_user_ids: [] },
  ],
}

const workflow = (id: string, key: string) => ({ id, key, name: `Flow ${key}`, description: '', active_version_id: 'v-ok', active_version_number: 3, has_draft: false, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z' })

const EVENTS: Record<string, unknown[]> = {
  'r-paused': [{ id: 'e1', workflow_instance_id: 'r-paused', tenant_id: T, event_type: 'INSTANCE_PAUSED', actor_user_id: 'u-ada', payload_json: { reason: 'Client hold' }, occurred_at: '2026-11-04T09:00:00Z' }],
  'r-degraded': [
    { id: 'e2', workflow_instance_id: 'r-degraded', tenant_id: T, event_type: 'INSTANCE_DEGRADED', node_key: 'D/n2', occurred_at: '2026-11-05T09:00:00Z' },
    { id: 'e3', workflow_instance_id: 'r-degraded', tenant_id: T, event_type: 'TASK_CREATED', task_id: 't1', actor_user_id: null, node_key: 'D/n2', occurred_at: '2026-11-03T09:00:00Z' },
  ],
}

type Reply = { status: number; body?: unknown }
const problem = (status: number, code: string): Reply => ({ status, body: { type: `https://errors.bcbp.io/x/${code}`, title: code, status, detail: 'x', instance: '/x', code } })

export type Recorded = { method: string; path: string; query: URLSearchParams; headers: Headers }

/** Replaces `fetch`. Returns the recorded requests. */
export function installFakeWorkflowBackend() {
  const calls: Recorded[] = []
  const route = (method: string, path: string, query: URLSearchParams): Reply => {
    let m: RegExpMatchArray | null
    if (method === 'GET' && path === '/api/v1/instances') return { status: 200, body: { items: query.get('subject_id') === 'tnd-1001' ? Object.values(RUNS) : [] } }
    if (method === 'GET' && (m = path.match(/^\/api\/v1\/instances\/([^/]+)$/))) {
      const run = RUNS[m[1] as keyof typeof RUNS]
      if (!run) return problem(404, 'INSTANCE_NOT_FOUND')
      return { status: 200, body: { ...run, tasks: m[1] === 'r-degraded' ? [task('t1', 'r-degraded', 'D/n2', 'READY')] : [], has_context: false, override_map: null } }
    }
    if (method === 'GET' && (m = path.match(/^\/api\/v1\/instances\/([^/]+)\/events$/))) {
      if (m[1] === 'r-done') return problem(403, 'NOT_AUTHORIZED_FOR_RESOURCE')
      return { status: 200, body: { items: EVENTS[m[1]!] ?? [] } }
    }
    if (method === 'GET' && path === '/api/v1/tasks/t1') {
      return { status: 200, body: { ...task('t1', 'r-degraded', 'D/n2', 'READY'), payload_json: {}, assignments: [
        { id: 'a1', user_id: 'u-x', is_lead: true, assigned_at: '2026-11-03T09:00:00Z', is_active: true },
        { id: 'a2', user_id: 'u-ada', is_lead: false, assigned_at: '2026-11-03T09:00:00Z', is_active: true },
      ] } }
    }
    if (method === 'GET' && path === '/api/v1/workflows') {
      return { status: 200, body: query.get('is_valid') === 'false' ? { workflows: [workflow('w-bad', 'bad')], pagination: { total_count: 1, page: 1, limit: 100 } } : { workflows: [workflow('w-ok', 'review'), workflow('w-bad', 'bad')], pagination: { total_count: 2, page: 1, limit: 100 } } }
    }
    if (method === 'GET' && path === '/api/v1/workflows/w-ok/versions/v-ok/nodes') return { status: 200, body: NODES }
    if (method === 'GET' && path === '/api/v1/workflows/w-ok/versions/v-gone/nodes') return problem(404, 'NOT_FOUND')
    if (method === 'GET' && path === '/api/v1/workflows/w-ok/versions/v-ok') return { status: 200, body: { id: 'v-ok', workflow_id: 'w-ok', version_number: 3, status: 'PUBLISHED', is_valid: true, bpmn_xml: 'not a diagram' } }
    if (method === 'GET' && path === `/api/v1/tenants/${T}/roles`) return { status: 200, body: { items: [{ role_code: 'reviewer', display_name: 'Manager', record_version: 1 }] } }
    if (method === 'GET' && path === `/api/v1/tenants/${T}/departments/dept-1/members`) return { status: 200, body: { items: [{ user_id: 'u-ada', level: 'reviewer' }, { user_id: 'u-bob', level: 'reviewer' }, { user_id: 'u-cy', level: 'approver' }] } }
    return problem(404, 'NOT_FOUND')
  }

  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input instanceof Request ? input : new URL(String(input), 'http://localhost/'), init)
    const url = new URL(req.url)
    const path = decodeURIComponent(url.pathname)
    calls.push({ method: req.method, path, query: url.searchParams, headers: req.headers })
    let reply = route(req.method, path, url.searchParams)
    // IAM names ada and bob; any other id (u-x) is one it does not know.
    if (req.method === 'POST' && path === '/api/v1/users:batch') {
      const ids: string[] = ((await req.json()) as { ids: string[] }).ids
      const known: Record<string, string> = { 'u-ada': 'Ada Lovelace', 'u-bob': 'Bob Stone' }
      reply = { status: 200, body: { users: ids.filter((i) => known[i]).map((id) => ({ id, display_name: known[id], email: `${id}@x.test`, status: 'active', source: 'local', record_version: 1 })), missing: ids.filter((i) => !known[i]) } }
    }
    return reply.body === undefined
      ? new Response(null, { status: reply.status })
      : new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'content-type': reply.status >= 400 ? 'application/problem+json' : 'application/json' } })
  })
  return { calls }
}
