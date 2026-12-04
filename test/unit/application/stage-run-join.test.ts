import { describe, expect, it, vi } from 'vitest'
import type { RunEvent, StageRun } from '../../../src/domain/entities/stage-run'
import { loadStageRuns, type StageRunPorts } from '../../../src/application/queries/stage-run-join'
import { stageRunKeys } from '../../../src/application/queries/keys'

const run = (id: string, over: Partial<StageRun> = {}): StageRun => ({
  id, workflowId: 'w1', workflowVersionId: 'v1', businessKey: 'st-1', status: 'RUNNING', currentNodeKeys: ['a'], savedNodeKeys: [],
  startedBy: { userId: 'u1' }, startedAt: '2026-11-01T00:00:00Z', recordVersion: 1, tasks: [], ...over,
})
const task = (id: string, status: 'READY' | 'COMPLETED') => ({ id, nodeKey: 'a', status, assigneeMode: 'single' as const, assigneeCount: 1, recordVersion: 1, assignees: [] })
const ev = (over: Partial<RunEvent>): RunEvent => ({ id: 'e', instanceId: 'r', eventType: 'INSTANCE_PAUSED', payload: {}, occurredAt: '2026-11-02T00:00:00Z', ...over })

function ports(over: Partial<{ [K in keyof StageRunPorts]: Partial<StageRunPorts[K]> }> = {}): StageRunPorts {
  return {
    runs: {
      listRuns: async () => [run('r1', { status: 'PAUSED' }), run('r2', { status: 'COMPLETED' })],
      getRun: async (id) => run(id, { status: 'PAUSED', tasks: [task('t1', 'READY'), task('t2', 'COMPLETED')] }),
      listTaskAssignees: async () => ['u2', 'u3'],
      listEvents: async () => ({ events: [ev({ actor: { userId: 'u4' }, payload: { reason: 'Hold' } })] }),
      ...over.runs,
    },
    catalog: {
      listActiveWorkflows: async () => [{ id: 'w1', key: 'k', name: 'Review', description: '', hasDraft: false, isValid: true }],
      getVersionNodes: async () => ({ versionId: 'v1', versionNumber: 4, nodes: [{ nodeKey: 'a', nodeId: 'a', stageType: 'review', roleLevel: 'x', departmentLabel: 'D', defaultUserIds: [] }], waits: [] }),
      getVersionBpmn: async () => '<x/>',
      ...over.catalog,
    },
    people: {
      departmentMembers: async () => [],
      levelLabels: async () => [],
      users: async (ids) => ({ users: ids.filter((i) => i !== 'u3').map((userId) => ({ userId, displayName: `Name ${userId}` })), missing: ['u3'] }),
      ...over.people,
    },
  }
}

describe('loadStageRuns', () => {
  it('joins workflow, version, tasks, assignees, names and the pause events, and leaves an unknown user unnamed', async () => {
    const out = await loadStageRuns(ports(), 'tnd-1')
    const live = out.find((r) => r.id === 'r1')!
    expect(live).toMatchObject({ workflowName: 'Review', versionNumber: 4, startedBy: { userId: 'u1', name: 'Name u1' } })
    expect(live.versionNodes).toHaveLength(1)
    expect(live.tasks.find((t) => t.id === 't1')!.assignees).toEqual([{ userId: 'u2', name: 'Name u2' }, { userId: 'u3' }])
    expect(live.tasks.find((t) => t.id === 't2')!.assignees).toEqual([])
    expect(live.events![0]!.actor).toEqual({ userId: 'u4', name: 'Name u4' })
    // A finished run is not read in detail.
    expect(out.find((r) => r.id === 'r2')!.tasks).toEqual([])
    expect(out.find((r) => r.id === 'r2')!.events).toBeUndefined()
  })

  it('does not read events for a running run, and does read a degraded one', async () => {
    const listEvents = vi.fn(async () => ({ events: [] }))
    await loadStageRuns(ports({ runs: { listRuns: async () => [run('a'), run('b', { status: 'DEGRADED' })], listEvents } }), 't')
    expect(listEvents).toHaveBeenCalledTimes(1)
    expect(listEvents).toHaveBeenCalledWith('b', { limit: 25 }, undefined)
  })

  it('fails when the run list fails', async () => {
    await expect(loadStageRuns(ports({ runs: { listRuns: async () => Promise.reject(new Error('boom')) } }), 't')).rejects.toThrow('boom')
  })

  it('leaves each field absent when its join fails, never failing the page', async () => {
    const bad = async () => Promise.reject(new Error('down'))
    const out = await loadStageRuns(
      ports({ catalog: { listActiveWorkflows: bad, getVersionNodes: bad }, runs: { getRun: bad, listEvents: bad }, people: { users: bad } }),
      't',
    )
    const r = out.find((x) => x.id === 'r1')!
    expect(r.workflowName).toBeUndefined()
    expect(r.versionNodes).toBeUndefined()
    expect(r.versionNumber).toBeUndefined()
    expect(r.startedBy).toEqual({ userId: 'u1' })
    expect(r.events).toBeUndefined()
    const noAssignees = await loadStageRuns(ports({ runs: { listTaskAssignees: bad } }), 't')
    expect(noAssignees.find((x) => x.id === 'r1')!.tasks[0]!.assignees).toEqual([])
  })

  it('names people in batches of 200 and ignores an empty page of runs', async () => {
    const users = vi.fn(async (ids: readonly string[]) => ({ users: [], missing: [...ids] }))
    const many = Array.from({ length: 450 }, (_, i) => `u${i}`)
    await loadStageRuns(ports({ runs: { listTaskAssignees: async () => many }, people: { users } }), 't')
    expect(users.mock.calls.map((c) => c[0].length)).toEqual([200, 200, 50])
    expect(await loadStageRuns(ports({ runs: { listRuns: async () => [] } }), 't')).toEqual([])
  })

  it('lets an abort through instead of treating it as a failed join', async () => {
    const controller = new AbortController()
    controller.abort()
    const abort = async () => Promise.reject(new DOMException('aborted', 'AbortError'))
    await expect(loadStageRuns(ports({ catalog: { listActiveWorkflows: abort } }), 't', controller.signal)).rejects.toThrow('aborted')
  })
})

describe('stageRunKeys', () => {
  it('starts every key with the workspace', () => {
    expect(stageRunKeys.tender('/t/acme', 'tnd-1')).toEqual(['stage-runs', '/t/acme', 'tender', 'tnd-1'])
    expect(stageRunKeys.tender('/t/acme', 'x').slice(0, 2)).toEqual(stageRunKeys.all('/t/acme'))
  })
})
