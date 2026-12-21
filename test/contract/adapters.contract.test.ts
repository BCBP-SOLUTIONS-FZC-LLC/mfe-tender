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
import * as rgModule from '../../src/infrastructure/api/rg-client'
import { client, conformance, requestProblems, stubServer, TENANT } from './harness'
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

describe('R&G', () => {
  const { createRgAdapter } = rgModule
  /** R&G's RFC 9457 problem: `errorCode` and `traceId`. */
  const problem = (code: string, status: number) => ({ type: `https://errors.bcbp.io/retrieval-generation/${code.toLowerCase().replaceAll('_', '-')}`, title: code, status, detail: 'x', instance: '/api/v1/x', errorCode: code, traceId: 't-1' })
  const rg = () => createRgAdapter(scope())
  const ID = { tender: '3f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b', artefact: '4a1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b', generation: '5b1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b', collection: '6c1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b' }
  const eligibility = { state: 'GENERATABLE', requested_mode: 'automation', effective_mode: 'automation', clamped: false, clamp_reason: null, profile_version: 'p-1' }
  const extraction = {
    artefact_id: ID.artefact,
    artefact_version_id: null,
    generation_id: ID.generation,
    retrieval_set_id: null,
    schema_version: 's-1',
    fields: { 'kti-1': { value: 'SAR 2,500,000' } },
    evidence_tier: 'PARTIAL',
    eligibility,
    degradation_markers: [{ stage: 'rerank', applied_fallback: 'fused_order' }],
  }
  const handle = { generation_id: ID.generation, artefact_id: ID.artefact, status: 'queued', eligibility, domain_profile_version: 'd-1', language_pack_version: 'l-1' }

  /** Like `run`, and checks the request body against the operation's schema too. */
  async function checked<T>(answers: { status: number; body?: unknown }[], call: () => Promise<T>) {
    const out = await run(answers, call)
    for (const c of out.calls) expect(requestProblems(c), `${c.method} ${c.pathname} body`).toEqual([])
    return out
  }

  it('R-6 proposes a role, and treats unknown, 429 and 503 as no suggestion', async () => {
    const proposed = { proposed_role: 'Commercial Documents', confidence: 0.86, alternatives: [{ role: 'Technical Documents', confidence: 0.09 }], taxonomy_version: 't-1' }
    const { result, calls } = await checked([{ status: 200, body: proposed }], () => rg().proposeRole({ content: 'BoQ', filename: 'boq.xlsx' }))
    expect(calls[0]).toMatchObject({ method: 'POST', pathname: '/api/v1/classification/propose', body: { content: 'BoQ', filename: 'boq.xlsx' } })
    expect(result).toMatchObject({ role: 'Commercial Documents', confidence: 0.86, taxonomyVersion: 't-1' })
    const none = await checked([{ status: 200, body: { ...proposed, proposed_role: 'unknown', confidence: 0, alternatives: [] } }], () => rg().proposeRole({ content: 'x' }))
    expect(none.result).toBeUndefined()
    for (const status of [429, 503]) {
      const busy = await run([{ status, body: problem(status === 429 ? 'QUOTA_EXHAUSTED' : 'INFERENCE_UNAVAILABLE', status) }], () => rg().proposeRole({ content: 'x' }))
      expect(busy.result).toBeUndefined()
    }
  })

  it('R-6 sends at most 1,000,000 characters and rejects another failure', async () => {
    const { calls } = await run([{ status: 200, body: { proposed_role: 'unknown', confidence: 0, alternatives: [], taxonomy_version: 't' } }], () => rg().proposeRole({ content: 'a'.repeat(1_000_050) }))
    expect((calls[0]!.body as { content: string }).content).toHaveLength(1_000_000)
    stubServer().reply(500, problem('INTERNAL_ERROR', 500))
    await expect(rg().proposeRole({ content: 'x' })).rejects.toMatchObject({ status: 500 })
  })

  it('R-4 re-extracts with an Idempotency-Key and a 100 s wait; 206 is reduced quality', async () => {
    const { result, calls } = await checked([{ status: 206, body: extraction }], () => rg().reExtract({ tenderId: ID.tender, schemaRef: 'kti', idempotencyKey: 'key-1' }))
    expect(calls[0]).toMatchObject({ method: 'POST', pathname: '/api/v1/extractions', body: { tender_id: ID.tender, schema_ref: 'kti', scope: { tender_id: ID.tender } } })
    expect(calls[0]!.headers['idempotency-key']).toBe('key-1')
    expect(result).toMatchObject({ tier: 'PARTIAL', reduced: true, refused: false, markers: [{ stage: 'rerank', fallback: 'fused_order' }], fields: { 'kti-1': { value: 'SAR 2,500,000' } } })
    const ok = await checked([{ status: 200, body: { ...extraction, evidence_tier: 'SOMETHING_NEW', degradation_markers: [], refusal: { reason: 'x' } } }], () => rg().reExtract({ tenderId: ID.tender, schemaRef: 'kti', idempotencyKey: 'key-2' }))
    expect(ok.result).toMatchObject({ tier: 'NOT_COMPUTED', reduced: false, refused: true })
  })

  it('R-4 surfaces EXTRACTION_SCHEMA_VIOLATION as a problem with its code', async () => {
    const server = stubServer()
    server.reply(422, problem('EXTRACTION_SCHEMA_VIOLATION', 422))
    await expect(rg().reExtract({ tenderId: ID.tender, schemaRef: 'kti', idempotencyKey: 'k' })).rejects.toMatchObject({ status: 422, errorCode: 'EXTRACTION_SCHEMA_VIOLATION' })
    expect(conformance(server.calls[0]!, { status: 422, body: problem('EXTRACTION_SCHEMA_VIOLATION', 422) }).problems).toEqual([])
  })

  it('R-7 always answers, with a blocking gap included', async () => {
    const answer = {
      per_section: {
        bill_of_quantities: { missing_roles: ['Bill of quantities'], unresolved_entities: ['a referenced standard'], empty_collections: ['Company history'], blocking: true },
        method_statement: { missing_roles: [], unresolved_entities: [], empty_collections: [], blocking: false },
      },
      profile_version: 'p-1',
    }
    const { result, calls } = await checked([{ status: 200, body: answer }], () => rg().requiredInputCheck({ tenderId: ID.tender, capability: 'technical-proposal', sectionTypes: ['bill_of_quantities', 'method_statement'] }))
    expect(calls[0]).toMatchObject({ method: 'POST', pathname: '/api/v1/required-input-checks', body: { capability: 'technical-proposal', section_types: ['bill_of_quantities', 'method_statement'] } })
    expect(result.perSection['bill_of_quantities']).toEqual({ missingRoles: ['Bill of quantities'], unresolvedEntities: ['a referenced standard'], emptyCollections: ['Company history'], blocking: true })
    expect(result.profileVersion).toBe('p-1')
  })

  it('W-1 starts a generation with a required Idempotency-Key, and 200 is a replay', async () => {
    const input = { tenderId: ID.tender, capability: 'technical-proposal', targetRef: 'del-1', requestedMode: 'automation' as const, recipients: [{ kind: 'user' as const, id: 'u-1' }], idempotencyKey: 'click-1' }
    const first = await checked([{ status: 202, body: handle }], () => rg().startGeneration(input))
    expect(first.calls[0]).toMatchObject({
      method: 'POST',
      pathname: '/api/v1/generations',
      body: { tender_id: ID.tender, capability: 'technical-proposal', requested_mode: 'automation', outline_gate: true, target_ref: 'del-1', recipients: [{ kind: 'user', id: 'u-1' }] },
    })
    expect(first.calls[0]!.headers['idempotency-key']).toBe('click-1')
    expect(first.result).toMatchObject({ generationId: ID.generation, replay: false })
    const again = await checked([{ status: 200, body: handle }], () => rg().startGeneration(input))
    expect(again.calls[0]!.headers['idempotency-key']).toBe('click-1')
    expect(again.result.replay).toBe(true)
  })

  it('W-1 failures keep their errorCode', async () => {
    for (const [status, code] of [[403, 'GENERATION_NOT_PERMITTED'], [403, 'PLAN_NOT_RECOGNISED'], [409, 'IDEMPOTENCY_KEY_CONFLICT'], [409, 'TENDER_CLOSED'], [503, 'WORKFLOW_ENGINE_UNAVAILABLE']] as const) {
      stubServer().reply(status, problem(code, status))
      await expect(rg().startGeneration({ tenderId: ID.tender, capability: 'c', targetRef: 't', requestedMode: 'automation', recipients: [], idempotencyKey: 'k' })).rejects.toMatchObject({ status, errorCode: code })
    }
  })

  it('P-1 finds the tender\'s collection across pages, and P-3 reads its grants', async () => {
    const col = (id: string, tender: string) => ({ id, type: 'tender', knowledge_level: 'tender', tender_id: tender, status: 'active', restricted: true, active_index_generation: 1, weight_override: null, promoted_from: null, tender_closed_at: null, record_version: 1, created_at: null, updated_at: null })
    const full = Array.from({ length: 500 }, (_, i) => col(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, `other-${i}`))
    const { result, calls } = await run(
      [
        { status: 200, body: { collections: full, limit: 500, offset: 0 } },
        { status: 200, body: { collections: [col(ID.collection, ID.tender)], limit: 500, offset: 500 } },
      ],
      () => rg().collectionForTender(ID.tender),
    )
    expect(calls.map((c) => `${c.pathname}?${new URLSearchParams(c.query)}`)).toEqual(['/api/v1/collections?limit=500&offset=0', '/api/v1/collections?limit=500&offset=500'])
    expect(result).toEqual({ id: ID.collection, tenderId: ID.tender, status: 'active', restricted: true })
    const none = await run([{ status: 200, body: { collections: [], limit: 500, offset: 0 } }], () => rg().collectionForTender(ID.tender))
    expect(none.result).toBeUndefined()

    const grants = {
      authoritative: false,
      limit: 500,
      offset: 0,
      projection_freshness: { as_of: '2026-12-21T08:00:00Z', bound_seconds: 60 },
      entries: [
        { subject_type: 'user', subject_id: 'u-1', level: 'generate', source: 'iam_tender_acl', projected_at: '2026-12-21T08:00:00Z', expires_at: null },
        { subject_type: 'user', subject_id: 'u-2', level: 'answer', source: 'iam_tender_acl', projected_at: '2026-12-21T08:00:00Z', expires_at: '2026-12-31T00:00:00Z' },
      ],
    }
    const read = await run([{ status: 200, body: grants }], () => rg().collectionGrants(ID.collection))
    expect(read.calls[0]!.pathname).toBe(`/api/v1/collections/${ID.collection}/grants`)
    expect(read.result).toEqual({
      asOf: '2026-12-21T08:00:00Z',
      boundSeconds: 60,
      entries: [
        { subjectType: 'user', subjectId: 'u-1', level: 'generate', source: 'iam_tender_acl', projectedAt: '2026-12-21T08:00:00Z' },
        { subjectType: 'user', subjectId: 'u-2', level: 'answer', source: 'iam_tender_acl', projectedAt: '2026-12-21T08:00:00Z', expiresAt: '2026-12-31T00:00:00Z' },
      ],
    })
    const never = await run([{ status: 200, body: { ...grants, entries: [], projection_freshness: { as_of: null, bound_seconds: 60 } } }], () => rg().collectionGrants(ID.collection))
    expect(never.result.asOf).toBeUndefined()
  })

  it('P-3 403 FORBIDDEN and 404 COLLECTION_NOT_FOUND keep their code', async () => {
    for (const [status, code] of [[403, 'FORBIDDEN'], [404, 'COLLECTION_NOT_FOUND']] as const) {
      stubServer().reply(status, problem(code, status))
      await expect(rg().collectionGrants(ID.collection)).rejects.toMatchObject({ status, errorCode: code })
    }
  })

  it('never sends an identity header, and refuses an answer that is missing a field', async () => {
    const server = stubServer()
    server.reply(200, { collections: [{ id: 'x', status: 'active' }], limit: 500, offset: 0 })
    await expect(rg().collectionForTender(ID.tender)).rejects.toBeInstanceOf(MappingError)
    expect(Object.keys(server.calls[0]!.headers).filter((h) => /^x-(user|tenant|roles?|department)/i.test(h))).toEqual([])
  })
})
