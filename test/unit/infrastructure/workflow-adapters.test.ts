// The Workflow problem reader, the fixture adapters, the polling event source and the composition switch.
import { NetworkError, TimeoutError, parseProblemResponse, typeForStatus, type ProblemDetails } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { mockProblem } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkflowServices, lazyApiClient } from '../../../src/app/providers/composition'
import { fixtureEventSource, fixturePeople, fixtureStageStart, fixtureWorkflowCatalog, fixtureWorkflowRuns } from '../../../src/infrastructure/api/fixture-workflow'
import { createPollingEventSource } from '../../../src/infrastructure/api/polling-event-source'
import { isRetryableRead, readFailure } from '../../../src/application/queries/read-failure'
import { readWorkflowProblem } from '../../../src/infrastructure/api/workflow-problem'
import { toKeysetPage, toRunEvent, toStageRun, toVersionNodes, toWorkflowSummary } from '../../../src/infrastructure/api/workflow-mappers'
import { MappingError } from '../../../src/infrastructure/api/readers'

const problem = (status: number, extra: Partial<ProblemDetails> = {}) => parseProblemResponse(mockProblem(typeForStatus(status)!, extra))

describe('readWorkflowProblem', () => {
  it('reads the SDK fields first and the raw Workflow members second', async () => {
    expect(readWorkflowProblem(await problem(409, { errorCode: 'record_version_conflict', traceId: 'tr1', validationErrors: [{ field: 'reason', message: 'too long' }] }))).toEqual({
      status: 409,
      code: 'RECORD_VERSION_CONFLICT',
      invalidParams: [{ name: 'reason', reason: 'too long' }],
      traceId: 'tr1',
    })
    expect(
      readWorkflowProblem(await problem(400, { extensions: { code: 'BAD_REQUEST', trace_id: 'tr2', invalid_params: [{ name: 'limit', reason: 'range' }, { name: 'page' }, { reason: 'no name' }, null] } })),
    ).toEqual({ status: 400, code: 'BAD_REQUEST', invalidParams: [{ name: 'limit', reason: 'range' }, { name: 'page', reason: '' }], traceId: 'tr2' })
    expect(readWorkflowProblem(await problem(500))).toEqual({ status: 500, code: 'INTERNAL_ERROR', invalidParams: [], traceId: undefined })
    expect(readWorkflowProblem(new Error('x'))).toBeUndefined()
  })

  it('names what a failed read shows', async () => {
    expect(await Promise.all([403, 404, 503].map(async (s) => readFailure(await problem(s))))).toEqual(['forbidden', 'not-found', 'unavailable'])
    expect(readFailure(new Error('x'))).toBe('unavailable')
  })

  it('retries a read only on no response, a timeout, 429 or 503, and twice at most', async () => {
    expect(isRetryableRead(0, new NetworkError(false, 'r'))).toBe(true)
    expect(isRetryableRead(1, new TimeoutError(1000, 'r'))).toBe(true)
    expect(isRetryableRead(0, await problem(429))).toBe(true)
    expect(isRetryableRead(0, await problem(503))).toBe(true)
    expect(isRetryableRead(0, await problem(409))).toBe(false)
    expect(isRetryableRead(0, await problem(500))).toBe(false)
    expect(isRetryableRead(2, await problem(503))).toBe(false)
    expect(isRetryableRead(0, new Error('x'))).toBe(false)
  })
})

describe('mappers', () => {
  it('leave optional fields out, and read a cursor page with and without a next cursor', () => {
    expect(toWorkflowSummary({ id: 'a', key: 'k', name: 'n' })).toEqual({ id: 'a', key: 'k', name: 'n', description: '', hasDraft: false })
    expect(toKeysetPage({ items: [] }, 'p')).toEqual({ items: [] })
    expect(toKeysetPage({ items: [], next_cursor: '' }, 'p')).toEqual({ items: [] })
    expect(() => toKeysetPage({}, 'p')).toThrow(MappingError)
    expect(toVersionNodes({ version_id: 'v', version_number: 1 })).toEqual({ versionId: 'v', versionNumber: 1, nodes: [], waits: [] })
    expect(() => toVersionNodes({ version_id: 'v', version_number: 1, waits: [{ key: 'k', kind: 'other', message: 'm' }] })).toThrow(MappingError)
    expect(() => toStageRun({ id: 'x', workflow_id: 'w', workflow_version_id: 'v', business_key: 'b', status: 'RUNNING', current_node_keys: [1], started_by_user_id: 'u', started_at: 't', record_version: 1 })).toThrow(MappingError)
    expect(toRunEvent({ id: 'e', workflow_instance_id: 'i', event_type: 'X', occurred_at: 't', payload_json: [1] }).payload).toEqual({})
  })
})

describe('fixture adapters', () => {
  it('answer from the fixture Stages, and starting starts nothing live', async () => {
    const runs = await fixtureWorkflowRuns.listRuns('tnd-1001')
    expect(runs.length).toBeGreaterThan(0)
    expect(await fixtureWorkflowRuns.listRuns('')).toEqual([])
    const live = runs.find((r) => r.status === 'RUNNING')!
    expect((await fixtureWorkflowRuns.getRun(live.id)).id).toBe(live.id)
    await expect(fixtureWorkflowRuns.getRun('nope')).rejects.toThrow('no fixture run')
    const taskId = live.tasks[0]!.id
    expect((await fixtureWorkflowRuns.listTaskAssignees(taskId)).length).toBeGreaterThan(0)
    expect(await fixtureWorkflowRuns.listTaskAssignees('nope')).toEqual([])
    expect((await fixtureWorkflowRuns.listEvents(live.id)).events).toEqual([])
    expect((await fixtureWorkflowRuns.listEvents('nope')).events).toEqual([])
    expect(fixtureStageStart.live).toBe(false)
    expect((await fixtureStageStart.start({ tenderId: 't', stageKey: 'st-4', workflowId: 'w' })).businessKey).toBe('st-4')
  })

  it('offer workflows (one needing attention), steps, people and no change events', async () => {
    const workflows = await fixtureWorkflowCatalog.listActiveWorkflows()
    expect(workflows.filter((w) => !w.isValid)).toHaveLength(1)
    expect((await fixtureWorkflowCatalog.getVersionNodes('w', 'v')).nodes.length).toBeGreaterThan(0)
    expect((await fixturePeople.departmentMembers('d')).length).toBeGreaterThan(0)
    expect((await fixturePeople.levelLabels()).map((l) => l.code)).toEqual(['preparator', 'reviewer', 'approver'])
    expect(await fixturePeople.users(['u-HSE', 'zzz'])).toEqual({ users: [{ userId: 'u-HSE', displayName: 'HSE' }], missing: ['zzz'] })
    expect(fixtureEventSource.subscribe(() => undefined)()).toBeUndefined()
  })
})

describe('polling event source', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('fires on the interval, focus, online and becoming visible, but not while hidden or offline, and stops on unsubscribe', () => {
    const onChange = vi.fn()
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const stop = createPollingEventSource(30_000).subscribe(onChange)
    vi.advanceTimersByTime(30_000)
    expect(onChange).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    expect(onChange).toHaveBeenCalledTimes(4)
    visibility.mockReturnValue('hidden')
    vi.advanceTimersByTime(60_000)
    expect(onChange).toHaveBeenCalledTimes(4)
    visibility.mockReturnValue('visible')
    online.mockReturnValue(false)
    window.dispatchEvent(new Event('focus'))
    expect(onChange).toHaveBeenCalledTimes(4)
    stop()
    online.mockReturnValue(true)
    vi.advanceTimersByTime(60_000)
    window.dispatchEvent(new Event('focus'))
    expect(onChange).toHaveBeenCalledTimes(4)
  })
})

describe('composition', () => {
  it('uses fixtures by default and each API adapter on its own', async () => {
    const fixtures = createWorkflowServices()
    expect(fixtures.catalog).toBe(fixtureWorkflowCatalog)
    expect(fixtures.runs).toBe(fixtureWorkflowRuns)
    expect(fixtures.people).toBe(fixturePeople)
    expect(fixtures.events).toBe(fixtureEventSource)
    expect(fixtures.start).toBe(fixtureStageStart)

    const get = vi.fn(async () => ({ data: { items: [] } }))
    const client = { get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() }
    const mixed = createWorkflowServices({ adapters: { catalog: 'fixture', runs: 'api', people: 'api', events: 'polling' }, client: client as never, tenantId: () => 'tenant-1' })
    expect(mixed.catalog).toBe(fixtureWorkflowCatalog)
    expect(mixed.runs).not.toBe(fixtureWorkflowRuns)
    await mixed.runs.listRuns('tnd-1')
    await mixed.people.departmentMembers('d1')
    expect(get).toHaveBeenCalledWith('/v1/instances', expect.objectContaining({ query: expect.objectContaining({ subject_id: 'tnd-1' }) }))
    expect(get).toHaveBeenCalledWith('/v1/tenants/:id/departments/:dept_id/members', expect.objectContaining({ params: { id: 'tenant-1', dept_id: 'd1' } }))
    const stop = mixed.events.subscribe(() => undefined)
    stop()

    const apiCatalog = createWorkflowServices({ adapters: { catalog: 'api', runs: 'fixture', people: 'fixture', events: 'fixture' }, client: client as never })
    expect(apiCatalog.catalog).not.toBe(fixtureWorkflowCatalog)
  })

  it('makes the real client only on first use, then keeps it', async () => {
    const real = { get: vi.fn(async () => 1), post: vi.fn(async () => 2), put: vi.fn(async () => 3), patch: vi.fn(async () => 4), delete: vi.fn(async () => 5) }
    const make = vi.fn(() => real as never)
    const lazy = lazyApiClient(make)
    expect(make).not.toHaveBeenCalled()
    expect(await Promise.all([lazy.get('/a' as never), lazy.post('/a' as never), lazy.put('/a' as never), lazy.patch('/a' as never), lazy.delete('/a' as never)])).toEqual([1, 2, 3, 4, 5])
    expect(make).toHaveBeenCalledTimes(1)
  })
})
