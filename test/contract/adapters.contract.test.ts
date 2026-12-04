// Each Workflow and IAM adapter against the pinned Swagger (test/contract/swagger/PIN.json): the request it sends
// exists in the Swagger (method, path, declared query, no identity header), the fixture it is given is a valid
// answer for that status, and what it returns is the domain value the screens expect. LLD §14.
import { createTestPlatform } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPeopleAdapter } from '../../src/infrastructure/api/iam-people'
import { createTenderAccessAdapter } from '../../src/infrastructure/api/iam-tender-acl'
import { createWorkflowCatalogAdapter } from '../../src/infrastructure/api/workflow-definition'
import { createWorkflowRunAdapter } from '../../src/infrastructure/api/workflow-execution'
import { MappingError } from '../../src/infrastructure/api/readers'
import { client, conformance, stubServer, TENANT } from './harness'
import * as f from './fixtures'

const scope = (tenantId: () => string | undefined = () => TENANT) => ({ client: client(), tenantId })

beforeEach(() => {
  createTestPlatform()
})
afterEach(() => {
  vi.unstubAllGlobals()
})

/** Runs `call` against queued answers, then checks every request/answer pair against the Swagger. */
async function run<T>(answers: { status: number; body?: unknown }[], call: () => Promise<T>) {
  const server = stubServer()
  for (const a of answers) server.reply(a.status, a.body)
  const result = await call()
  const checked = server.calls.map((c, i) => ({ call: c, ...conformance(c, answers[i]!) }))
  for (const c of checked) expect(c.problems, `${c.call.method} ${c.swaggerPath}`).toEqual([])
  return { result, calls: server.calls, checked }
}

describe('Definition', () => {
  const catalog = () => createWorkflowCatalogAdapter(scope())

  it('lists active workflows across pages and marks the invalid ones', async () => {
    const { result, calls } = await run(
      [
        { status: 200, body: f.activeWorkflows },
        { status: 200, body: f.invalidWorkflows },
      ],
      () => catalog().listActiveWorkflows(),
    )
    expect(calls.map((c) => `${c.method} ${c.pathname}?${new URLSearchParams(c.query)}`)).toEqual([
      'GET /api/v1/workflows?status=active&page=1&limit=100',
      'GET /api/v1/workflows?status=active&is_valid=false&page=1&limit=100',
    ])
    expect(result.map((w) => [w.name, w.isValid])).toEqual([['Workflow review', true], ['Workflow fast-track', false]])
    expect(result[0]).toMatchObject({ activeVersionId: f.ID.version, activeVersionNumber: 3, hasDraft: false })
  })

  it('keeps reading pages until the reported total is reached', async () => {
    const { calls, result } = await run(
      [
        { status: 200, body: f.workflowPage([f.activeWorkflows.workflows[0]!], 2) },
        { status: 200, body: f.invalidWorkflows },
        { status: 200, body: f.workflowPage([f.activeWorkflows.workflows[1]!], 2) },
      ],
      () => catalog().listActiveWorkflows(),
    )
    expect(result).toHaveLength(2)
    expect(calls.map((c) => Object.fromEntries(c.query).page)).toEqual(['1', '1', '2'])
  })

  it('reads a version\'s steps and outside waits, with the node key as sent', async () => {
    const { result, calls } = await run([{ status: 200, body: f.versionNodes }], () => catalog().getVersionNodes(f.ID.workflow, f.ID.version))
    expect(calls[0]!.pathname).toBe(`/api/v1/workflows/${f.ID.workflow}/versions/${f.ID.version}/nodes`)
    expect(result.nodes[0]).toEqual({
      nodeKey: 'Engineering/Review_Task',
      nodeId: 'Review_Task',
      name: 'Review',
      stageType: 'review',
      roleLevel: 'reviewer',
      departmentLabel: 'Engineering',
      iamDepartmentId: f.ID.dept,
      defaultUserIds: [f.ID.user],
    })
    expect(result.waits).toEqual([{ key: 'Engineering/Prepare#Boundary_Withdraw', kind: 'message_boundary', message: 'withdraw' }])
  })

  it('reads a version\'s BPMN XML', async () => {
    const { result, calls } = await run([{ status: 200, body: f.versionDetail }], () => catalog().getVersionBpmn(f.ID.workflow, f.ID.version))
    expect(calls[0]!.pathname).toBe(`/api/v1/workflows/${f.ID.workflow}/versions/${f.ID.version}`)
    expect(result).toBe('<bpmn:definitions/>')
  })

  it('refuses an answer with a missing field instead of drawing half of it', async () => {
    const server = stubServer()
    server.reply(200, { workflows: [{ id: 'x' }], pagination: { total_count: 1 } })
    await expect(catalog().listActiveWorkflows()).rejects.toBeInstanceOf(MappingError)
  })
})

describe('Execution', () => {
  const runs = () => createWorkflowRunAdapter(scope())

  it('lists every run of a tender by following the cursor until it is absent, even past a short page', async () => {
    const { result, calls } = await run(
      [
        { status: 200, body: { items: [f.instance(f.ID.instance)], next_cursor: 'c1' } },
        { status: 200, body: { items: [], next_cursor: 'c2' } },
        { status: 200, body: { items: [f.instance(f.ID.instance2, { status: 'COMPLETED', completed_at: '2026-11-05T00:00:00Z' })], next_cursor: null } },
      ],
      () => runs().listRuns('tnd-1001'),
    )
    expect(calls.map((c) => Object.fromEntries(c.query).cursor)).toEqual([undefined, 'c1', 'c2'])
    expect(calls.every((c) => Object.fromEntries(c.query).subject_id === 'tnd-1001')).toBe(true)
    expect(result.map((r) => [r.id, r.status, r.businessKey, r.completedAt])).toEqual([
      [f.ID.instance, 'RUNNING', 'st-3', undefined],
      [f.ID.instance2, 'COMPLETED', 'st-3', '2026-11-05T00:00:00Z'],
    ])
  })

  it('reads one run with its tasks, without the user\'s name (that is joined later)', async () => {
    const { result } = await run([{ status: 200, body: f.instanceDetail }], () => runs().getRun(f.ID.instance))
    expect(result.startedBy).toEqual({ userId: f.ID.user })
    expect(result.tasks).toEqual([
      { id: f.ID.task, nodeKey: 'Engineering/Review_Task', status: 'IN_PROGRESS', assigneeMode: 'single', assigneeCount: 1, recordVersion: 2, assignees: [] },
    ])
    expect(result.currentNodeKeys).toEqual(['Engineering/Review_Task'])
  })

  it('reads a task\'s active assignees', async () => {
    const { result } = await run([{ status: 200, body: f.taskDetail }], () => runs().listTaskAssignees(f.ID.task))
    expect(result).toEqual([f.ID.user])
  })

  it('reads activity newest first with the cursor it was given, and passes the next cursor on', async () => {
    const { result, calls } = await run([{ status: 200, body: f.events }], () => runs().listEvents(f.ID.instance, { cursor: 'c1', limit: 2 }))
    expect(Object.fromEntries(calls[0]!.query)).toEqual({ limit: '2', cursor: 'c1' })
    expect(result.nextCursor).toBe('c2')
    expect(result.events.map((e) => [e.eventType, e.actor?.userId, e.nodeKey])).toEqual([
      ['INSTANCE_PAUSED', f.ID.user, undefined],
      ['TASK_CREATED', undefined, 'Engineering/Review_Task'],
    ])
    expect(result.events[0]!.payload).toEqual({ reason: 'Client hold' })
  })

  it('shows an event type it does not know as sent, and refuses an unknown run status', async () => {
    const server = stubServer()
    server.reply(200, { items: [{ ...f.events.items[0]!, event_type: 'SOMETHING_NEW' }] })
    expect((await runs().listEvents(f.ID.instance)).events[0]!.eventType).toBe('SOMETHING_NEW')
    server.reply(200, { items: [f.instance(f.ID.instance, { status: 'EXPLODED' })] })
    await expect(runs().listRuns('tnd-1001')).rejects.toBeInstanceOf(MappingError)
  })
})

describe('IAM', () => {
  const people = () => createPeopleAdapter(scope())

  it('lists the members of a department with their level (P-9)', async () => {
    const { result, calls } = await run([{ status: 200, body: f.members }], () => people().departmentMembers(f.ID.dept))
    expect(calls[0]!.pathname).toBe(`/api/v1/tenants/${TENANT}/departments/${f.ID.dept}/members`)
    expect(result).toEqual([{ userId: f.ID.user, level: 'reviewer' }, { userId: f.ID.user2, level: 'approver' }])
  })

  it('lists the tenant\'s level labels (P-12)', async () => {
    const { result } = await run([{ status: 200, body: f.labels }], () => people().levelLabels())
    expect(result).toEqual([{ code: 'reviewer', displayName: 'Manager' }])
  })

  it('names users in one batch, sending `users:batch` and listing the ones it cannot find', async () => {
    const { result, calls } = await run([{ status: 200, body: f.userBatch }], () => people().users([f.ID.user, f.ID.user2]))
    expect(calls[0]!.pathname).toBe('/api/v1/users:batch')
    expect(calls[0]!.body).toEqual({ ids: [f.ID.user, f.ID.user2] })
    expect(result).toEqual({ users: [{ userId: f.ID.user, displayName: 'Ada Lovelace' }], missing: [f.ID.user2] })
  })

  it('sends nothing for no ids and refuses more than 200', async () => {
    const server = stubServer()
    expect(await people().users([])).toEqual({ users: [], missing: [] })
    await expect(people().users(Array.from({ length: 201 }, (_, i) => `u${i}`))).rejects.toBeInstanceOf(RangeError)
    expect(server.calls).toHaveLength(0)
  })

  it('does not call IAM with no workspace', async () => {
    const server = stubServer()
    await expect(createPeopleAdapter(scope(() => undefined)).levelLabels()).rejects.toThrow('no tenant ID')
    expect(server.calls).toHaveLength(0)
  })
})

describe('IAM Tender ACL (C16)', () => {
  const access = () => createTenderAccessAdapter(scope())
  const ACL = `/api/v1/tenants/${TENANT}/tenders/${f.TENDER}/acl`

  it('lists the grants (TAC-1) with offset paging up to 500, mapping levels and expiry, and names the users', async () => {
    const { result, calls } = await run(
      [
        { status: 200, body: f.aclPage([f.aclEntries[0]!], true) },
        { status: 200, body: f.aclPage([f.aclEntries[1]!], false, 1) },
        { status: 200, body: f.userBatch },
      ],
      () => access().list(f.TENDER),
    )
    expect(calls.slice(0, 2).map((c) => `${c.method} ${c.pathname}?${new URLSearchParams(c.query)}`)).toEqual([`GET ${ACL}?limit=500&offset=0`, `GET ${ACL}?limit=500&offset=1`])
    expect(result.map((g) => [g.user, g.level, g.expiresAt, g.grantor, g.recordVersion, g.reason])).toEqual([
      ['Ada Lovelace', 'Edit', '2026-12-31', 'Ada Lovelace', 3, 'Package lead'],
      [f.ID.user2, 'Approve', 'Never', 'Ada Lovelace', 3, ''],
    ])
  })

  it('grants access (TAC-2) with a lower-case level, an optional expiry and reason, and nothing else', async () => {
    const { calls } = await run([{ status: 201, body: f.aclCreated }, { status: 201, body: f.aclCreated }], async () => {
      await access().grant(f.TENDER, { userId: f.ID.user2, level: 'View' })
      await access().grant(f.TENDER, { userId: f.ID.user2, level: 'Approve', expiresAt: '2027-01-31', reason: 'Cover' })
    })
    expect(calls[0]!.pathname).toBe(ACL)
    expect(calls[0]!.body).toEqual({ user_id: f.ID.user2, access_level: 'view' })
    expect(calls[1]!.body).toEqual({ user_id: f.ID.user2, access_level: 'approve', expires_at: '2027-01-31T23:59:59Z', reason: 'Cover' })
  })

  it('revokes (TAC-3) by user id with the record_version it read', async () => {
    const { calls } = await run([{ status: 204 }], () => access().revoke(f.TENDER, { userId: f.ID.user, recordVersion: 3 }))
    expect(`${calls[0]!.method} ${calls[0]!.pathname}`).toBe(`DELETE ${ACL}/${f.ID.user}`)
    expect(calls[0]!.body).toEqual({ record_version: 3 })
  })

  it('picks from active members only (P-4, cursor paged) and names them', async () => {
    const { result, calls } = await run(
      [
        { status: 200, body: f.memberPage([{ user_id: f.ID.user, status: 'active' }, { user_id: f.ID.user2, status: 'suspended' }], 'c2') },
        { status: 200, body: f.memberPage([{ user_id: f.ID.user2, status: 'active' }]) },
        { status: 200, body: f.userBatch },
      ],
      () => access().members(),
    )
    expect(calls.slice(0, 2).map((c) => `${c.pathname}?${new URLSearchParams(c.query)}`)).toEqual([`/api/v1/tenants/${TENANT}/members?limit=200`, `/api/v1/tenants/${TENANT}/members?limit=200&cursor=c2`])
    expect(result).toEqual([{ userId: f.ID.user, displayName: 'Ada Lovelace' }, { userId: f.ID.user2, displayName: f.ID.user2 }])
  })

  it('does not call IAM with no workspace', async () => {
    const server = stubServer()
    await expect(createTenderAccessAdapter(scope(() => undefined)).list(f.TENDER)).rejects.toThrow('no tenant ID')
    expect(server.calls).toHaveLength(0)
  })
})
