// Answers the services give, as the Swagger describes them. Each is validated against the pinned Swagger by the
// contract tests, so a fixture that drifts from the contract fails there.
const T = '6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b'
export const ID = {
  workflow: '7ca648b2-b432-4744-884c-35fd556a310c',
  workflow2: '9bd648b2-b432-4744-884c-35fd556a310d',
  version: '8fa88cde-824c-47bc-836b-665cd42c2222',
  instance: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  instance2: '4fa85f64-5717-4562-b3fc-2c963f66afa7',
  task: '5fa85f64-5717-4562-b3fc-2c963f66afa8',
  user: '018f2d3c-0000-7000-8000-0000000000a1',
  user2: '018f2d3c-0000-7000-8000-0000000000a2',
  dept: '0198c0a2-5b1e-7c3d-8a11-2f4e6d9b7a10',
} as const

const workflow = (id: string, key: string) => ({
  id,
  key,
  name: `Workflow ${key}`,
  description: '',
  active_version_id: ID.version,
  active_version_number: 3,
  has_draft: false,
  created_at: '2026-11-01T08:00:00Z',
  updated_at: '2026-11-02T08:00:00Z',
})

export const workflowPage = (rows: ReturnType<typeof workflow>[], total = rows.length) => ({ workflows: rows, pagination: { total_count: total, page: 1, limit: 100 } })
export const activeWorkflows = workflowPage([workflow(ID.workflow, 'review'), workflow(ID.workflow2, 'fast-track')])
export const invalidWorkflows = workflowPage([workflow(ID.workflow2, 'fast-track')])

export const versionNodes = {
  workflow_id: ID.workflow,
  version_id: ID.version,
  version_number: 3,
  nodes: [
    {
      node_key: 'Engineering/Review_Task',
      node_id: 'Review_Task',
      name: 'Review',
      stage_type: 'review',
      role_level: 'reviewer',
      department: { id: 'Engineering', label: 'Engineering', iam_department_id: ID.dept },
      default_user_ids: [ID.user],
    },
  ],
  waits: [{ key: 'Engineering/Prepare#Boundary_Withdraw', kind: 'message_boundary', message: 'withdraw' }],
}

export const versionDetail = {
  id: ID.version,
  workflow_id: ID.workflow,
  version_number: 3,
  status: 'PUBLISHED',
  is_valid: true,
  bpmn_xml: '<bpmn:definitions/>',
}

export const instance = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  tenant_id: T,
  workflow_id: ID.workflow,
  workflow_version_id: ID.version,
  subject_id: 'tnd-1001',
  business_key: 'st-3',
  current_node_keys: ['Engineering/Review_Task'],
  saved_node_keys: [],
  status: 'RUNNING',
  started_by_user_id: ID.user,
  started_at: '2026-11-03T09:00:00Z',
  record_version: 2,
  created_at: '2026-11-03T09:00:00Z',
  updated_at: '2026-11-03T09:05:00Z',
  ...over,
})

export const task = {
  id: ID.task,
  workflow_instance_id: ID.instance,
  tenant_id: T,
  node_key: 'Engineering/Review_Task',
  task_type: 'userTask',
  department_id: ID.dept,
  status: 'IN_PROGRESS',
  record_version: 2,
  assignee_mode: 'single',
  assignee_count: 1,
  created_at: '2026-11-03T09:00:00Z',
}

export const instanceDetail = { ...instance(ID.instance), tasks: [task], has_context: false, override_map: null }

export const taskDetail = {
  ...task,
  payload_json: {},
  assignments: [
    { id: ID.task, user_id: ID.user, is_lead: true, assigned_at: '2026-11-03T09:00:00Z', is_active: true },
    { id: ID.instance, user_id: ID.user2, is_lead: false, assigned_at: '2026-11-03T09:00:00Z', is_active: false },
  ],
}

export const events = {
  items: [
    { id: ID.task, workflow_instance_id: ID.instance, tenant_id: T, event_type: 'INSTANCE_PAUSED', actor_user_id: ID.user, payload_json: { reason: 'Client hold' }, occurred_at: '2026-11-04T09:00:00Z' },
    { id: ID.instance2, workflow_instance_id: ID.instance, tenant_id: T, event_type: 'TASK_CREATED', task_id: ID.task, actor_user_id: null, node_key: 'Engineering/Review_Task', occurred_at: '2026-11-03T09:00:00Z' },
  ],
  next_cursor: 'c2',
}

export const members = { items: [{ user_id: ID.user, level: 'reviewer' }, { user_id: ID.user2, level: 'approver' }] }
export const labels = { items: [{ role_code: 'reviewer', display_name: 'Manager', record_version: 1 }] }
export const userBatch = {
  users: [{ id: ID.user, display_name: 'Ada Lovelace', email: 'ada@example.test', status: 'active', source: 'local', record_version: 1 }],
  missing: [ID.user2],
}

export const problem = (status: number, code: string, extra: Record<string, unknown> = {}) => ({
  type: `https://errors.bcbp.io/execution/${code.toLowerCase().replaceAll('_', '-')}`,
  title: code,
  status,
  detail: 'x',
  instance: '/api/v1/instances',
  code,
  ...extra,
})

const aclEntry = (id: string, userId: string, level: string, over: Record<string, unknown> = {}) => ({
  id,
  tenant_id: T,
  tender_id: 'a1b2c3d4-0000-4000-8000-000000000001',
  user_id: userId,
  access_level: level,
  granted_by: ID.user,
  reason: 'Package lead',
  record_version: 3,
  created_at: '2026-11-03T09:00:00Z',
  updated_at: '2026-11-03T09:00:00Z',
  ...over,
})

export const TENDER = 'a1b2c3d4-0000-4000-8000-000000000001'
export const aclPage = (entries: ReturnType<typeof aclEntry>[], hasMore = false, offset = 0) => ({ entries, has_more: hasMore, limit: 500, offset })
export const aclEntries = [
  aclEntry(ID.task, ID.user, 'edit', { expires_at: '2026-12-31T23:59:59Z' }),
  aclEntry(ID.instance, ID.user2, 'approve', { reason: undefined }),
]
export const aclCreated = aclEntry(ID.task, ID.user2, 'view', { record_version: 1 })
export const memberPage = (items: { user_id: string; status: string }[], next?: string) => ({
  items: items.map((m) => ({ ...m, record_version: 1, tenant_roles: ['member'], departments: [], updated_at: '2026-11-03T09:00:00Z' })),
  ...(next ? { next_cursor: next } : {}),
})
